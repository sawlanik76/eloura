import crypto from 'node:crypto';
import { prisma } from '../db/prisma.ts';
import { AppError } from '../utils/errors.ts';
import { computeServerPricing, LOYALTY_EARN_DIVISOR } from '../utils/pricing.ts';
import { shippingService } from './shipping.service.ts';
import { postalService } from './postal.service.ts';
import { notificationService } from './notification.service.ts';
import {
  normalizeIndianStateName,
  validateStateCityPincodeCombination,
} from '../../shared/indiaAddressData.ts';
import type { CartIdentity } from './cart.service.ts';
import { cartService } from './cart.service.ts';

export const ALLOWED_ORDER_TRANSITIONS: Record<string, string[]> = {
  Placed: ['Confirmed', 'Cancelled'],
  Confirmed: ['Packed', 'Cancelled'],
  Packed: ['Shipped', 'Cancelled'],
  Shipped: ['Out for delivery'],
  'Out for delivery': ['Delivered'],
  Delivered: ['Returned'],
  Cancelled: ['Refunded'],
  Returned: ['Refunded'],
  Refunded: [],
};

export interface CheckoutInput {
  fullName: string;
  phone: string;
  email?: string;
  line1: string;
  line2?: string;
  locality?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  paymentMethod: 'RAZORPAY' | 'COD';
  redeemLoyaltyPoints?: number;
  notes?: string;
  idempotencyKey?: string;
}

export const orderService = {
  async validateCheckout(identity: CartIdentity, input: Partial<CheckoutInput>) {
    let postalInfo = null;
    if (input.pincode) {
      postalInfo = await postalService.lookupPincode(input.pincode);
      if (!postalInfo.valid && !postalInfo.apiUnavailable) {
        throw new AppError(400, 'INVALID_PINCODE', postalInfo.message);
      }
      if (input.state && input.city) {
        const combo = validateStateCityPincodeCombination({
          pincode: input.pincode,
          state: input.state,
          city: input.city,
          resolvedPostalState: postalInfo.state,
          resolvedPostalDistrict: postalInfo.district,
          resolvedLocalities: postalInfo.localities.map((l) => l.name),
        });
        if (!combo.valid) {
          throw new AppError(400, 'INVALID_ADDRESS_COMBINATION', combo.reason || 'State, City, and PIN code do not match.');
        }
      }
    }

    const pincodeCheck = input.pincode ? await shippingService.checkCourierServiceability(input.pincode) : null;
    if (pincodeCheck && !pincodeCheck.serviceable) {
      throw new AppError(400, 'PINCODE_UNSERVICEABLE', pincodeCheck.message);
    }

    const cartSummary = await cartService.getComputedCart(
      identity,
      input.redeemLoyaltyPoints ?? 0,
      pincodeCheck?.serviceable ? pincodeCheck.shippingRateInr : undefined
    );

    if (cartSummary.items.length === 0) {
      throw new AppError(400, 'EMPTY_CART', 'Your shopping bag is empty.');
    }

    const stockIssues: string[] = [];
    for (const item of cartSummary.items) {
      if (item.quantity > item.stock) {
        stockIssues.push(`${item.name} (${item.size}): only ${item.stock} available`);
      }
    }

    if (stockIssues.length > 0) {
      throw new AppError(409, 'STOCK_CONFLICT', stockIssues.join('; '), { stockIssues });
    }

    return {
      valid: true,
      pincodeCheck,
      postalInfo,
      quote: cartSummary,
    };
  },

  async createOrder(identity: CartIdentity, input: CheckoutInput) {
    if (input.idempotencyKey) {
      const existingOrder = await prisma.order.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: { items: true, history: true },
      });
      if (existingOrder) {
        return existingOrder;
      }
    }

    // 1. Validate PIN & State/City combination against India Post / dataset
    const postalInfo = await postalService.lookupPincode(input.pincode);
    if (!postalInfo.valid && !postalInfo.apiUnavailable) {
      throw new AppError(400, 'INVALID_PINCODE', postalInfo.message);
    }

    const canonicalState = normalizeIndianStateName(input.state) || input.state.trim();
    const combo = validateStateCityPincodeCombination({
      pincode: input.pincode,
      state: canonicalState,
      city: input.city,
      resolvedPostalState: postalInfo.state,
      resolvedPostalDistrict: postalInfo.district,
      resolvedLocalities: postalInfo.localities.map((l) => l.name),
    });
    if (!combo.valid) {
      throw new AppError(
        400,
        'INVALID_ADDRESS_COMBINATION',
        combo.reason || 'Invalid State, City, and PIN code combination.'
      );
    }

    // 2. Verify courier serviceability separately (a valid PIN is not automatically deliverable)
    const pincodeCheck = await shippingService.checkCourierServiceability(input.pincode);
    if (!pincodeCheck.serviceable) {
      throw new AppError(400, 'PINCODE_UNSERVICEABLE', pincodeCheck.message);
    }
    if (input.paymentMethod === 'COD' && !pincodeCheck.codAvailable) {
      throw new AppError(400, 'COD_UNAVAILABLE', 'Cash on Delivery is unavailable for this pincode.');
    }

    const cart = await cartService.getOrCreateCart(identity);

    const createdOrder = await prisma.$transaction(async (tx) => {
      const fullCart = await tx.cart.findUnique({
        where: { id: cart.id },
        include: {
          items: {
            include: { product: true, variant: true },
          },
        },
      });

      if (!fullCart || fullCart.items.length === 0) {
        throw new AppError(400, 'EMPTY_CART', 'Your shopping bag is empty.');
      }

      // Re-check & reserve stock atomically inside transaction
      for (const item of fullCart.items) {
        const freshVariant = await tx.productVariant.findUnique({ where: { id: item.variantId } });
        if (!freshVariant || !freshVariant.isActive || freshVariant.stock < item.quantity) {
          throw new AppError(
            409,
            'INSUFFICIENT_STOCK',
            `Insufficient stock for ${item.product.name} (${item.variant.size}). Available: ${freshVariant?.stock ?? 0}`
          );
        }
        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { stock: { decrement: item.quantity } },
        });
      }

      // Validate coupon
      let coupon = null;
      if (fullCart.couponCode) {
        const dbCoupon = await tx.coupon.findUnique({ where: { code: fullCart.couponCode } });
        if (
          dbCoupon &&
          dbCoupon.isActive &&
          (!dbCoupon.expiresAt || dbCoupon.expiresAt > new Date()) &&
          (!dbCoupon.usageLimit || dbCoupon.usedCount < dbCoupon.usageLimit)
        ) {
          coupon = dbCoupon;
        }
      }

      const user = identity.userId
        ? await tx.user.findUnique({ where: { id: identity.userId } })
        : null;

      const pricing = computeServerPricing(
        fullCart.items.map((i) => ({
          unitPriceInr: i.variant.priceInr,
          gstRatePercent: i.product.gstRatePercent,
          quantity: i.quantity,
        })),
        coupon,
        input.redeemLoyaltyPoints ?? 0,
        user?.loyaltyPoints ?? 0,
        pincodeCheck.shippingRateInr
      );

      if (pricing.loyaltyRedeemedPoints > 0 && user) {
        await tx.user.update({
          where: { id: user.id },
          data: { loyaltyPoints: { decrement: pricing.loyaltyRedeemedPoints } },
        });
      }

      if (coupon && pricing.discountInr > 0) {
        await tx.coupon.update({
          where: { id: coupon.id },
          data: { usedCount: { increment: 1 } },
        });
      }

      const seq = (await tx.order.count()) + 101;
      const suffix = String(seq).padStart(6, '0');
      const rand = crypto.randomInt(10, 99);
      const orderNumber = `MW-2026-${suffix.slice(0, 4)}${rand}`;

      const shipmentStub = await shippingService.createShipmentStub(orderNumber, input.pincode);

      const localityClean = input.locality?.trim() || null;
      const landmarkClean = input.landmark?.trim() || null;
      const fallbackLine2 =
        input.line2?.trim() ||
        [localityClean, landmarkClean].filter(Boolean).join(', ') ||
        null;

      const order = await tx.order.create({
        data: {
          orderNumber,
          idempotencyKey: input.idempotencyKey ?? null,
          userId: user?.id ?? null,
          guestEmail: input.email ?? user?.email ?? null,
          guestPhone: input.phone,
          status: input.paymentMethod === 'COD' ? 'Confirmed' : 'Placed',
          paymentMethod: input.paymentMethod,
          paymentStatus: input.paymentMethod === 'COD' ? 'COD Pending' : 'Pending',
          subtotalInr: pricing.subtotalInr,
          discountInr: pricing.discountInr,
          couponCode: pricing.couponCode,
          loyaltyRedeemedPoints: pricing.loyaltyRedeemedPoints,
          loyaltyDiscountInr: pricing.loyaltyDiscountInr,
          gstInr: pricing.gstInr,
          shippingInr: pricing.shippingInr,
          grandTotalInr: pricing.grandTotalInr,
          shippingName: input.fullName.trim(),
          shippingPhone: input.phone.trim(),
          shippingLine1: input.line1.trim(),
          shippingLine2: fallbackLine2,
          shippingLocality: localityClean,
          shippingLandmark: landmarkClean,
          shippingCity: input.city.trim(),
          shippingState: canonicalState,
          shippingPincode: input.pincode.trim(),
          courierPartner: shipmentStub.courierPartner,
          trackingNumber: shipmentStub.trackingNumber,
          estimatedDelivery: shipmentStub.estimatedDelivery,
          notes: input.notes?.trim() ?? null,
          items: {
            create: fullCart.items.map((i) => ({
              productId: i.productId,
              variantId: i.variantId,
              productName: i.product.name,
              variantLabel: `${i.variant.colorName} · ${i.variant.size}`,
              sku: i.variant.sku,
              unitPriceInr: i.variant.priceInr,
              gstRatePercent: i.product.gstRatePercent,
              quantity: i.quantity,
              lineTotalInr: i.variant.priceInr * i.quantity,
            })),
          },
          history: {
            create: [
              {
                status: 'Placed',
                note:
                  input.paymentMethod === 'COD'
                    ? 'Order placed with Cash on Delivery'
                    : 'Order placed, awaiting online payment verification',
                actorId: user?.id ?? null,
              },
              ...(input.paymentMethod === 'COD'
                ? [
                    {
                      status: 'Confirmed',
                      note: 'COD order confirmed automatically for serviceable pincode',
                      actorId: user?.id ?? null,
                    },
                  ]
                : []),
            ],
          },
        },
        include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
      });

      if (pricing.loyaltyRedeemedPoints > 0 && user) {
        await tx.loyaltyTransaction.create({
          data: {
            userId: user.id,
            orderId: order.id,
            pointsDelta: -pricing.loyaltyRedeemedPoints,
            reason: `Redeemed on order ${order.orderNumber}`,
          },
        });
      }

      // Clear cart
      await tx.cartItem.deleteMany({ where: { cartId: fullCart.id } });
      await tx.cart.update({ where: { id: fullCart.id }, data: { couponCode: null } });

      return order;
    });

    // Trigger notification outside transaction
    const trackUrl = `/track/${createdOrder.orderNumber}`;
    await notificationService.send('whatsapp', input.phone, 'order_placed', {
      name: input.fullName,
      orderNumber: createdOrder.orderNumber,
      total: createdOrder.grandTotalInr.toLocaleString('en-IN'),
      trackUrl,
    });
    if (input.email) {
      await notificationService.send('email', input.email, 'order_placed', {
        name: input.fullName,
        orderNumber: createdOrder.orderNumber,
        total: createdOrder.grandTotalInr.toLocaleString('en-IN'),
        trackUrl,
      });
    }

    return createdOrder;
  },

  async transitionOrderStatus(orderId: string, nextStatus: string, note: string | undefined, actorId: string) {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
    }

    const allowed = ALLOWED_ORDER_TRANSITIONS[order.status] ?? [];
    if (!allowed.includes(nextStatus)) {
      throw new AppError(
        400,
        'INVALID_STATUS_TRANSITION',
        `Cannot transition order from "${order.status}" to "${nextStatus}". Allowed: ${allowed.join(', ') || 'none'}.`
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      // Restore stock on Cancel or Return
      if (nextStatus === 'Cancelled' || nextStatus === 'Returned') {
        for (const item of order.items) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
          });
        }
      }

      // Award loyalty points when Delivered
      let earnedPoints = 0;
      if (nextStatus === 'Delivered' && order.userId) {
        earnedPoints = Math.max(10, Math.floor(order.grandTotalInr / LOYALTY_EARN_DIVISOR));
        const userOrdersCount = await tx.order.count({ where: { userId: order.userId, status: 'Delivered' } });
        const nextSegment = userOrdersCount >= 2 ? 'vip' : 'repeat';
        await tx.user.update({
          where: { id: order.userId },
          data: {
            loyaltyPoints: { increment: earnedPoints },
            segment: nextSegment,
          },
        });
        await tx.loyaltyTransaction.create({
          data: {
            userId: order.userId,
            orderId: order.id,
            pointsDelta: earnedPoints,
            reason: `Earned on delivered order ${order.orderNumber}`,
          },
        });
      }

      const nextPaymentStatus =
        nextStatus === 'Delivered' && order.paymentMethod === 'COD'
          ? 'Paid'
          : nextStatus === 'Refunded'
            ? 'Refunded'
            : order.paymentStatus;

      const saved = await tx.order.update({
        where: { id: order.id },
        data: {
          status: nextStatus,
          paymentStatus: nextPaymentStatus,
          estimatedDelivery: nextStatus === 'Delivered' ? 'Delivered' : order.estimatedDelivery,
          history: {
            create: {
              status: nextStatus,
              note: note || `Order marked as ${nextStatus}`,
              actorId,
            },
          },
        },
        include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
      });

      return { saved, earnedPoints };
    });

    const templateKey =
      nextStatus === 'Confirmed'
        ? 'order_confirmed'
        : nextStatus === 'Packed'
          ? 'order_packed'
          : nextStatus === 'Shipped'
            ? 'order_shipped'
            : nextStatus === 'Out for delivery'
              ? 'order_out_for_delivery'
              : nextStatus === 'Delivered'
                ? 'order_delivered'
                : null;

    if (templateKey) {
      await notificationService.send('whatsapp', order.shippingPhone, templateKey, {
        name: order.shippingName,
        orderNumber: order.orderNumber,
        courier: order.courierPartner ?? 'Delhivery',
        trackingNumber: order.trackingNumber ?? 'Pending',
        eta: order.estimatedDelivery ?? '2-4 Days',
        phone: order.shippingPhone,
        points: updated.earnedPoints,
      });
    }

    return updated.saved;
  },
};
