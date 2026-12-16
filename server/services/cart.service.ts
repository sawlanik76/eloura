import { Prisma, type Cart } from '@prisma/client';
import { prisma } from '../db/prisma.ts';
import { AppError } from '../utils/errors.ts';
import { computeServerPricing, MAX_LOYALTY_REDEEM_PERCENT } from '../utils/pricing.ts';

export interface CartIdentity {
  userId?: string;
  guestToken?: string;
}

const inFlightCartPromises = new Map<string, Promise<Cart>>();

export const cartService = {
  async getOrCreateCart(identity: CartIdentity): Promise<Cart> {
    if (identity.userId) {
      const userId = identity.userId;
      const existing = await prisma.cart.findUnique({ where: { userId } });
      if (existing) return existing;

      const lockKey = `user:${userId}`;
      const pending = inFlightCartPromises.get(lockKey);
      if (pending) return pending;

      const promise = (async () => {
        try {
          return await prisma.cart.upsert({
            where: { userId },
            update: {},
            create: { userId },
          });
        } catch (err) {
          if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
            const recovered = await prisma.cart.findUnique({ where: { userId } });
            if (recovered) return recovered;
          }
          throw err;
        } finally {
          inFlightCartPromises.delete(lockKey);
        }
      })();

      inFlightCartPromises.set(lockKey, promise);
      return promise;
    }

    if (!identity.guestToken) {
      throw new AppError(400, 'MISSING_SESSION', 'Unable to resolve shopping bag session.');
    }

    const guestToken = identity.guestToken;
    const existing = await prisma.cart.findUnique({ where: { guestToken } });
    if (existing) return existing;

    const lockKey = `guest:${guestToken}`;
    const pending = inFlightCartPromises.get(lockKey);
    if (pending) return pending;

    const promise = (async () => {
      try {
        return await prisma.cart.upsert({
          where: { guestToken },
          update: {},
          create: { guestToken },
        });
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          const recovered = await prisma.cart.findUnique({ where: { guestToken } });
          if (recovered) return recovered;
        }
        throw err;
      } finally {
        inFlightCartPromises.delete(lockKey);
      }
    })();

    inFlightCartPromises.set(lockKey, promise);
    return promise;
  },

  async mergeGuestCartToUser(guestToken: string | undefined, userId: string) {
    if (!guestToken) return;
    const guestCart = await prisma.cart.findUnique({
      where: { guestToken },
      include: { items: true },
    });
    if (!guestCart) return;

    const userCart = await this.getOrCreateCart({ userId });

    for (const item of guestCart.items) {
      const existing = await prisma.cartItem.findUnique({
        where: { cartId_variantId: { cartId: userCart.id, variantId: item.variantId } },
      });
      const variant = await prisma.productVariant.findUnique({ where: { id: item.variantId } });
      if (!variant || variant.stock <= 0) continue;

      if (existing) {
        const nextQty = Math.min(variant.stock, existing.quantity + item.quantity);
        await prisma.cartItem.update({ where: { id: existing.id }, data: { quantity: nextQty } });
      } else {
        await prisma.cartItem.create({
          data: {
            cartId: userCart.id,
            productId: item.productId,
            variantId: item.variantId,
            quantity: Math.min(variant.stock, item.quantity),
          },
        });
      }
    }

    if (!userCart.couponCode && guestCart.couponCode) {
      await prisma.cart.update({ where: { id: userCart.id }, data: { couponCode: guestCart.couponCode } });
    }

    await prisma.cart.delete({ where: { id: guestCart.id } });

    // Also merge wishlist items
    const guestWishes = await prisma.wishlistItem.findMany({ where: { guestToken } });
    for (const w of guestWishes) {
      await prisma.wishlistItem.upsert({
        where: { userId_productId: { userId, productId: w.productId } },
        update: {},
        create: { userId, productId: w.productId },
      });
    }
    await prisma.wishlistItem.deleteMany({ where: { guestToken } });
  },

  async getComputedCart(identity: CartIdentity, requestedLoyaltyPoints = 0, shippingOverrideInr?: number) {
    const cart = await this.getOrCreateCart(identity);
    const fullCart = await prisma.cart.findUnique({
      where: { id: cart.id },
      include: {
        items: {
          orderBy: { createdAt: 'desc' },
          include: {
            product: true,
            variant: true,
          },
        },
      },
    });

    const user = identity.userId
      ? await prisma.user.findUnique({ where: { id: identity.userId }, select: { loyaltyPoints: true } })
      : null;

    let coupon = null;
    if (fullCart?.couponCode) {
      const dbCoupon = await prisma.coupon.findUnique({ where: { code: fullCart.couponCode } });
      if (
        dbCoupon &&
        dbCoupon.isActive &&
        (!dbCoupon.expiresAt || dbCoupon.expiresAt > new Date()) &&
        (!dbCoupon.usageLimit || dbCoupon.usedCount < dbCoupon.usageLimit)
      ) {
        coupon = dbCoupon;
      }
    }

    const validItems = (fullCart?.items ?? []).filter((i) => i.product.isActive && i.variant.isActive);
    const pricing = computeServerPricing(
      validItems.map((i) => ({
        unitPriceInr: i.variant.priceInr,
        gstRatePercent: i.product.gstRatePercent,
        quantity: i.quantity,
      })),
      coupon,
      requestedLoyaltyPoints,
      user?.loyaltyPoints ?? 0,
      shippingOverrideInr
    );

    const maxRedeemablePoints = user
      ? Math.min(user.loyaltyPoints, Math.floor(((pricing.subtotalInr - pricing.discountInr) * MAX_LOYALTY_REDEEM_PERCENT) / 100))
      : 0;

    return {
      id: cart.id,
      items: validItems.map((i) => ({
        id: i.id,
        productId: i.productId,
        variantId: i.variantId,
        slug: i.product.slug,
        name: i.product.name,
        subtitle: i.product.subtitle,
        image: (JSON.parse(i.product.imagesJson) as string[])[0] ?? '',
        size: i.variant.size,
        colorName: i.variant.colorName,
        colorHex: i.variant.colorHex,
        sku: i.variant.sku,
        unitPriceInr: i.variant.priceInr,
        gstRatePercent: i.product.gstRatePercent,
        quantity: i.quantity,
        lineTotalInr: i.variant.priceInr * i.quantity,
        stock: i.variant.stock,
        onlyNLeft: i.variant.stock <= i.variant.lowStockThreshold ? i.variant.stock : null,
      })),
      itemCount: validItems.reduce((sum, i) => sum + i.quantity, 0),
      availableLoyaltyPoints: user?.loyaltyPoints ?? 0,
      maxRedeemablePoints: Math.max(0, maxRedeemablePoints),
      ...pricing,
    };
  },

  async addItem(identity: CartIdentity, variantId: string, quantity: number) {
    if (quantity < 1 || quantity > 10) {
      throw new AppError(400, 'INVALID_QUANTITY', 'Quantity must be between 1 and 10.');
    }

    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: true },
    });
    if (!variant || !variant.isActive || !variant.product.isActive) {
      throw new AppError(404, 'VARIANT_NOT_FOUND', 'Selected woolen variant is unavailable.');
    }

    const cart = await this.getOrCreateCart(identity);
    const existing = await prisma.cartItem.findUnique({
      where: { cartId_variantId: { cartId: cart.id, variantId } },
    });

    const desiredQty = (existing?.quantity ?? 0) + quantity;
    if (desiredQty > variant.stock) {
      throw new AppError(
        409,
        'INSUFFICIENT_STOCK',
        variant.stock === 0
          ? 'This size & colour is currently sold out.'
          : `Only ${variant.stock} piece(s) left in stock for ${variant.product.name} (${variant.size}).`
      );
    }

    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: desiredQty },
      });
    } else {
      await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId: variant.productId,
          variantId,
          quantity: desiredQty,
        },
      });
    }

    await prisma.cart.update({
      where: { id: cart.id },
      data: { abandonedReminderSentAt: null },
    });

    return this.getComputedCart(identity);
  },

  async updateItemQuantity(identity: CartIdentity, itemId: string, quantity: number) {
    const cart = await this.getOrCreateCart(identity);
    const item = await prisma.cartItem.findFirst({
      where: { id: itemId, cartId: cart.id },
      include: { variant: true, product: true },
    });
    if (!item) {
      throw new AppError(404, 'CART_ITEM_NOT_FOUND', 'Cart item not found.');
    }

    if (quantity <= 0) {
      await prisma.cartItem.delete({ where: { id: item.id } });
      return this.getComputedCart(identity);
    }

    if (quantity > item.variant.stock) {
      throw new AppError(409, 'INSUFFICIENT_STOCK', `Only ${item.variant.stock} left in stock.`);
    }

    await prisma.cartItem.update({ where: { id: item.id }, data: { quantity } });
    return this.getComputedCart(identity);
  },

  async removeItem(identity: CartIdentity, itemId: string) {
    const cart = await this.getOrCreateCart(identity);
    const item = await prisma.cartItem.findFirst({ where: { id: itemId, cartId: cart.id } });
    if (!item) {
      throw new AppError(404, 'CART_ITEM_NOT_FOUND', 'Cart item not found.');
    }
    await prisma.cartItem.delete({ where: { id: item.id } });
    return this.getComputedCart(identity);
  },

  async applyCoupon(identity: CartIdentity, codeRaw: string) {
    const code = codeRaw.trim().toUpperCase();
    const coupon = await prisma.coupon.findUnique({ where: { code } });
    if (!coupon || !coupon.isActive) {
      throw new AppError(400, 'INVALID_COUPON', `Coupon "${code}" is invalid or no longer active.`);
    }
    if (coupon.expiresAt && coupon.expiresAt < new Date()) {
      throw new AppError(400, 'EXPIRED_COUPON', `Coupon "${code}" has expired.`);
    }
    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
      throw new AppError(400, 'COUPON_EXHAUSTED', `Coupon "${code}" has reached its usage limit.`);
    }

    const current = await this.getComputedCart(identity);
    if (current.subtotalInr < coupon.minOrderInr) {
      throw new AppError(
        400,
        'MIN_ORDER_NOT_MET',
        `Add ₹${(coupon.minOrderInr - current.subtotalInr).toLocaleString('en-IN')} more to unlock ${coupon.code} (minimum ₹${coupon.minOrderInr.toLocaleString('en-IN')}).`
      );
    }

    const cart = await this.getOrCreateCart(identity);
    await prisma.cart.update({ where: { id: cart.id }, data: { couponCode: coupon.code } });
    return this.getComputedCart(identity);
  },

  async removeCoupon(identity: CartIdentity) {
    const cart = await this.getOrCreateCart(identity);
    await prisma.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
    return this.getComputedCart(identity);
  },
};
