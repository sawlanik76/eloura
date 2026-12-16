import crypto from 'node:crypto';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.ts';
import { AppError } from '../utils/errors.ts';
import { validateBody } from '../middleware/validate.ts';
import { orderService } from '../services/order.service.ts';
import { shippingService } from '../services/shipping.service.ts';
import { postalService } from '../services/postal.service.ts';
import { paymentService } from '../services/payment.service.ts';
import { buildGstInvoicePdf } from '../services/invoice.service.ts';
import { notificationService } from '../services/notification.service.ts';

const router = Router();

function getIdentity(req: Request) {
  return { userId: req.user?.id, guestToken: req.guestToken };
}

router.get('/postal/pincode/:pin', async (req, res, next) => {
  try {
    const result = await postalService.lookupPincode(req.params.pin);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/shipping/pincode/:pin', async (req, res, next) => {
  try {
    const result = await shippingService.checkCourierServiceability(req.params.pin);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/checkout/validate',
  validateBody(
    z.object({
      pincode: z.string().trim().optional(),
      state: z.string().trim().optional(),
      city: z.string().trim().optional(),
      redeemLoyaltyPoints: z.number().int().min(0).optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const result = await orderService.validateCheckout(getIdentity(req), req.body);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

const createOrderSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(100),
  phone: z.string().trim().min(10, 'Valid phone number is required').max(16),
  email: z.string().email().optional().or(z.literal('')),
  line1: z.string().trim().min(4, 'House/Flat No. & street address is required').max(200),
  line2: z.string().trim().max(200).optional(),
  locality: z.string().trim().max(120).optional(),
  landmark: z.string().trim().max(160).optional(),
  city: z.string().trim().min(2, 'City / District is required').max(80),
  state: z.string().trim().min(2, 'State / UT is required').max(80),
  pincode: z.string().trim().regex(/^[1-8][0-9]{5}$/, 'Valid 6-digit Indian pincode required'),
  paymentMethod: z.enum(['RAZORPAY', 'COD']),
  redeemLoyaltyPoints: z.number().int().min(0).optional(),
  notes: z.string().trim().max(300).optional(),
  idempotencyKey: z.string().trim().min(6).max(120).optional(),
});

router.post('/orders', validateBody(createOrderSchema), async (req, res, next) => {
  try {
    const headerKey = typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'] : undefined;
    const order = await orderService.createOrder(getIdentity(req), {
      ...req.body,
      email: req.body.email || undefined,
      idempotencyKey: req.body.idempotencyKey || headerKey,
    });
    res.status(201).json({ order });
  } catch (err) {
    next(err);
  }
});

router.get('/orders', async (req, res, next) => {
  try {
    if (!req.user) {
      res.json({ orders: [] });
      return;
    }
    const orders = await prisma.order.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'desc' },
      include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
    });
    res.json({ orders });
  } catch (err) {
    next(err);
  }
});

async function resolveAccessibleOrder(idOrNumber: string, req: Request) {
  const order = await prisma.order.findFirst({
    where: { OR: [{ id: idOrNumber }, { orderNumber: idOrNumber }] },
    include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
  });
  if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');

  const isStaff = req.user && ['owner', 'staff'].includes(req.user.role);
  const isOwner = req.user && order.userId === req.user.id;
  const recentGuestMatch = req.query.phone && order.shippingPhone.endsWith(String(req.query.phone).slice(-10));
  if (isStaff || isOwner || recentGuestMatch || !order.userId) {
    return order;
  }
  throw new AppError(403, 'FORBIDDEN', 'You are not authorized to access this order.');
}

router.get('/orders/:id', async (req, res, next) => {
  try {
    const order = await resolveAccessibleOrder(req.params.id, req);
    res.json({ order });
  } catch (err) {
    next(err);
  }
});

router.get('/orders/:id/tracking', async (req, res, next) => {
  try {
    const order = await prisma.order.findFirst({
      where: { OR: [{ id: req.params.id }, { orderNumber: req.params.id.trim().toUpperCase() }] },
      include: {
        items: true,
        history: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!order) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'No order found with that order number.');
    }
    res.json({
      tracking: {
        orderNumber: order.orderNumber,
        status: order.status,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        courierPartner: order.courierPartner,
        trackingNumber: order.trackingNumber,
        estimatedDelivery: order.estimatedDelivery,
        destination: `${order.shippingCity}, ${order.shippingState} (${order.shippingPincode})`,
        grandTotalInr: order.grandTotalInr,
        createdAt: order.createdAt,
        items: order.items,
        history: order.history,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/orders/:id/cancel', async (req, res, next) => {
  try {
    const order = await resolveAccessibleOrder(req.params.id, req);
    const updated = await orderService.transitionOrderStatus(
      order.id,
      'Cancelled',
      req.body?.reason || 'Cancelled by customer',
      req.user?.id || 'customer'
    );
    res.json({ order: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/orders/:id/return', async (req, res, next) => {
  try {
    const order = await resolveAccessibleOrder(req.params.id, req);
    const updated = await orderService.transitionOrderStatus(
      order.id,
      'Returned',
      req.body?.reason || '14-day easy exchange/return requested',
      req.user?.id || 'customer'
    );
    res.json({ order: updated });
  } catch (err) {
    next(err);
  }
});

router.get('/orders/:id/invoice', async (req, res, next) => {
  try {
    const order = await resolveAccessibleOrder(req.params.id, req);
    const pdfBuffer = await buildGstInvoicePdf(order);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Eloura-Invoice-${order.orderNumber}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

// Payments
router.post(
  '/payments/create',
  validateBody(z.object({ orderId: z.string().min(1) })),
  async (req, res, next) => {
    try {
      const order = await prisma.order.findUnique({ where: { id: req.body.orderId } });
      if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
      if (order.paymentStatus === 'Paid') {
        throw new AppError(400, 'ALREADY_PAID', 'Order is already paid.');
      }
      const rzOrder = await paymentService.createRazorpayOrder(order.orderNumber, order.grandTotalInr);
      await prisma.order.update({
        where: { id: order.id },
        data: { razorpayOrderId: rzOrder.razorpayOrderId },
      });
      res.json({ payment: rzOrder, orderNumber: order.orderNumber });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/payments/verify',
  validateBody(
    z.object({
      orderId: z.string().min(1),
      razorpayOrderId: z.string().min(1),
      razorpayPaymentId: z.string().min(1),
      razorpaySignature: z.string().min(1),
    })
  ),
  async (req, res, next) => {
    try {
      const order = await prisma.order.findUnique({ where: { id: req.body.orderId } });
      if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
      if (order.razorpayOrderId && order.razorpayOrderId !== req.body.razorpayOrderId) {
        throw new AppError(400, 'ORDER_MISMATCH', 'Payment order ID mismatch.');
      }

      const valid = paymentService.verifySignature(
        req.body.razorpayOrderId,
        req.body.razorpayPaymentId,
        req.body.razorpaySignature
      );
      if (!valid) {
        throw new AppError(400, 'INVALID_SIGNATURE', 'Payment signature verification failed.');
      }

      const updated = await prisma.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: 'Paid',
          razorpayPaymentId: req.body.razorpayPaymentId,
          status: order.status === 'Placed' ? 'Confirmed' : order.status,
          history: {
            create: {
              status: 'Confirmed',
              note: `Online payment verified (${req.body.razorpayPaymentId})`,
              actorId: req.user?.id ?? null,
            },
          },
        },
        include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
      });

      await notificationService.send('whatsapp', order.shippingPhone, 'order_confirmed', {
        orderNumber: order.orderNumber,
      });

      res.json({ verified: true, order: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/payments/webhook', async (req, res, next) => {
  try {
    const rawBody = JSON.stringify(req.body ?? {});
    const sig = req.headers['x-razorpay-signature'] as string | undefined;
    if (!paymentService.verifyWebhookSignature(rawBody, sig)) {
      throw new AppError(401, 'INVALID_WEBHOOK_SIGNATURE', 'Invalid webhook signature.');
    }
    const eventId = String(req.headers['x-razorpay-event-id'] || req.body?.event_id || crypto.randomUUID());
    const existing = await prisma.paymentWebhookEvent.findUnique({ where: { eventId } });
    if (existing) {
      res.json({ status: 'already_processed' });
      return;
    }

    await prisma.paymentWebhookEvent.create({
      data: {
        eventId,
        provider: 'razorpay',
        payloadJson: rawBody,
      },
    });

    const rzOrderId = req.body?.payload?.payment?.entity?.order_id;
    const rzPayId = req.body?.payload?.payment?.entity?.id;
    if (rzOrderId) {
      await prisma.order.updateMany({
        where: { razorpayOrderId: rzOrderId, paymentStatus: { not: 'Paid' } },
        data: { paymentStatus: 'Paid', razorpayPaymentId: rzPayId || null, status: 'Confirmed' },
      });
    }

    res.json({ status: 'ok' });
  } catch (err) {
    next(err);
  }
});

export default router;
