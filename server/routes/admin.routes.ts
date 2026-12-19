import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { prisma } from '../db/prisma.ts';
import { AppError } from '../utils/errors.ts';
import { requireAnyPermission, requirePermission, requireRole } from '../middleware/auth.ts';
import { validateBody } from '../middleware/validate.ts';
import { orderService, ALLOWED_ORDER_TRANSITIONS } from '../services/order.service.ts';
import { notificationService } from '../services/notification.service.ts';
import rbacRoutes from './rbac.routes.ts';

const router = Router();
router.use(requireRole(['owner', 'staff']));
router.use('/rbac', rbacRoutes);

function hasPerm(req: { user?: { isSuperAdmin?: boolean; effectivePermissions?: string[] } }, perm: string): boolean {
  return Boolean(req.user?.isSuperAdmin || req.user?.effectivePermissions?.includes(perm));
}

const PRODUCT_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'products');
fs.mkdirSync(PRODUCT_UPLOAD_DIR, { recursive: true });

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, PRODUCT_UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = MIME_TO_EXT[file.mimetype] || '.jpg';
      cb(null, `prod_${crypto.randomBytes(10).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!MIME_TO_EXT[file.mimetype]) {
      cb(new AppError(400, 'INVALID_FILE_TYPE', 'Only JPG, PNG, and WebP images are allowed.'));
      return;
    }
    cb(null, true);
  },
});

async function recordAudit(
  actor: { id: string; email: string | null },
  action: string,
  entityType: string,
  entityId: string,
  details: unknown
) {
  await prisma.auditLog.create({
    data: {
      actorId: actor.id,
      actorEmail: actor.email || actor.id,
      action,
      entityType,
      entityId,
      detailsJson: JSON.stringify(details ?? {}),
    },
  });
}

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function startOfDayOffset(daysAgo: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return d;
}

// Operations Dashboard (KPIs, 7d/30d Sales Trend, Status Donut, Top Woollens, Recent Orders, Low Stock, Notifications)
router.get('/dashboard', requirePermission('dashboard.view'), async (req, res, next) => {
  try {
    const range = req.query.range === '30d' ? '30d' : '7d';
    const startOfToday = startOfDayOffset(0);
    const startOfYesterday = startOfDayOffset(1);
    const seriesStart = startOfDayOffset(range === '30d' ? 29 : 6);

    const [
      allOrders,
      lowStockVariants,
      allRawMaterials,
      topItemsRaw,
      recentOrders,
      totalCustomers,
      staffMembers,
    ] = await Promise.all([
      prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          orderNumber: true,
          status: true,
          grandTotalInr: true,
          isPriorityExpress: true,
          barcodeVerified: true,
          returnScannedIn: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      prisma.productVariant.findMany({
        where: { isActive: true, stock: { lte: 5 } },
        include: { product: { select: { id: true, name: true, slug: true } } },
        orderBy: { stock: 'asc' },
        take: 15,
      }),
      prisma.rawMaterial.findMany({ orderBy: { stockQty: 'asc' } }),
      prisma.orderItem.groupBy({
        by: ['productId', 'productName'],
        _sum: { quantity: true, lineTotalInr: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 5,
      }),
      prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
        take: 6,
        include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
      }),
      prisma.user.count({ where: { role: 'customer' } }),
      prisma.staffMember.findMany({ orderBy: { employeeCode: 'asc' } }),
    ]);

    const nonCancelled = allOrders.filter((o) => !['Cancelled', 'Refunded'].includes(o.status));
    const ordersToday = nonCancelled.filter((o) => o.createdAt >= startOfToday);
    const ordersYesterday = nonCancelled.filter(
      (o) => o.createdAt >= startOfYesterday && o.createdAt < startOfToday
    );

    const salesTodayInr = ordersToday.reduce((sum, o) => sum + o.grandTotalInr, 0);
    const salesYesterdayInr = ordersYesterday.reduce((sum, o) => sum + o.grandTotalInr, 0);
    const salesDeltaPercent =
      salesYesterdayInr > 0
        ? Number((((salesTodayInr - salesYesterdayInr) / salesYesterdayInr) * 100).toFixed(1))
        : salesTodayInr > 0
          ? 100
          : 0;

    const pendingToPackOrders = allOrders.filter((o) => o.status === 'Placed' || o.status === 'Confirmed');
    const priorityExpressCount = pendingToPackOrders.filter((o) => o.isPriorityExpress).length;

    const packedOrders = allOrders.filter(
      (o) =>
        o.status === 'Packed' ||
        ((o.status === 'Shipped' || o.status === 'Out for delivery' || o.status === 'Delivered') &&
          o.updatedAt >= startOfToday)
    );
    const packedTodayCount = packedOrders.length;
    const barcodeVerifiedCount = packedOrders.filter((o) => o.barcodeVerified).length;
    const barcodeVerifiedPercent =
      packedTodayCount > 0 ? Math.round((barcodeVerifiedCount / packedTodayCount) * 100) : 100;

    const shippedCount = allOrders.filter(
      (o) => o.status === 'Shipped' || o.status === 'Out for delivery'
    ).length;

    const returnedOrders = allOrders.filter((o) => o.status === 'Returned' || o.status === 'Refunded');
    const returnsAwaitingScanIn = allOrders.filter(
      (o) => o.status === 'Returned' && !o.returnScannedIn
    ).length;

    const lowStockMaterials = allRawMaterials.filter((m) => m.stockQty <= m.reorderLevel);
    const lowStockCount = lowStockVariants.length + lowStockMaterials.length;

    const activeStaffCount = staffMembers.filter(
      (s) => s.status === 'on_floor' || s.status === 'present'
    ).length;
    const packersOnFloorCount = staffMembers.filter(
      (s) => s.roleTitle.toLowerCase().includes('packer') && s.status === 'on_floor'
    ).length;

    // Build real sales series for SVG line chart
    const salesSeries: Array<{ label: string; date: string; revenueInr: number; ordersCount: number }> = [];
    if (range === '7d') {
      for (let i = 6; i >= 0; i--) {
        const dayStart = startOfDayOffset(i);
        const dayEnd = new Date(dayStart);
        dayEnd.setDate(dayEnd.getDate() + 1);
        const dayOrders = nonCancelled.filter((o) => o.createdAt >= dayStart && o.createdAt < dayEnd);
        salesSeries.push({
          label: i === 0 ? 'Today' : WEEKDAY_LABELS[dayStart.getDay()],
          date: dayStart.toISOString().slice(0, 10),
          revenueInr: dayOrders.reduce((s, o) => s + o.grandTotalInr, 0),
          ordersCount: dayOrders.length,
        });
      }
    } else {
      // 7 buckets spanning 30 days (~4-5 days per bucket) for crisp chart spacing
      const bucketCount = 7;
      const totalDays = 30;
      const step = Math.floor(totalDays / bucketCount);
      for (let b = 0; b < bucketCount; b++) {
        const startOffset = b === 0 ? totalDays - 1 : totalDays - 1 - b * step;
        const endOffset = b === bucketCount - 1 ? -1 : totalDays - 1 - (b + 1) * step;
        const bStart = startOfDayOffset(startOffset);
        const bEnd = startOfDayOffset(endOffset);
        const bOrders = nonCancelled.filter(
          (o) => o.createdAt >= seriesStart && o.createdAt >= bStart && o.createdAt < bEnd
        );
        salesSeries.push({
          label:
            b === bucketCount - 1
              ? 'Today'
              : `${bStart.getDate()} ${MONTH_LABELS[bStart.getMonth()]}`,
          date: bStart.toISOString().slice(0, 10),
          revenueInr: bOrders.reduce((s, o) => s + o.grandTotalInr, 0),
          ordersCount: bOrders.length,
        });
      }
    }

    // Status breakdown for Donut chart
    const statusBreakdown = {
      Placed: allOrders.filter((o) => o.status === 'Placed').length,
      Confirmed: allOrders.filter((o) => o.status === 'Confirmed').length,
      Packed: allOrders.filter((o) => o.status === 'Packed').length,
      Shipped: allOrders.filter((o) => o.status === 'Shipped' || o.status === 'Out for delivery').length,
      Delivered: allOrders.filter((o) => o.status === 'Delivered').length,
      Cancelled: allOrders.filter((o) => o.status === 'Cancelled').length,
      Returned: returnedOrders.length,
      totalOrders: allOrders.length,
    };

    // Actionable notifications feed
    const notifications: Array<{
      id: string;
      severity: 'high' | 'medium' | 'info';
      title: string;
      detail: string;
      targetSection: string;
    }> = [];

    if (priorityExpressCount > 0) {
      notifications.push({
        id: 'notif-priority-pack',
        severity: 'high',
        title: `${priorityExpressCount} priority express order${priorityExpressCount > 1 ? 's' : ''} awaiting packing`,
        detail: `${pendingToPackOrders.length} total orders in packing queue.`,
        targetSection: 'packing',
      });
    }
    if (returnsAwaitingScanIn > 0) {
      notifications.push({
        id: 'notif-returns',
        severity: 'high',
        title: `${returnsAwaitingScanIn} returned parcel${returnsAwaitingScanIn > 1 ? 's' : ''} awaiting scan-in`,
        detail: 'Verify wool condition and complete return scan-in.',
        targetSection: 'shipping',
      });
    }
    for (const v of lowStockVariants.slice(0, 2)) {
      notifications.push({
        id: `notif-sku-${v.id}`,
        severity: v.stock <= 2 ? 'high' : 'medium',
        title: `Low stock: ${v.product.name} (${v.size})`,
        detail: `SKU ${v.sku} has only ${v.stock} left.`,
        targetSection: 'inventory',
      });
    }
    for (const m of lowStockMaterials.slice(0, 2)) {
      notifications.push({
        id: `notif-mat-${m.id}`,
        severity: 'medium',
        title: `Reorder raw material: ${m.name}`,
        detail: `${m.stockQty} ${m.unit} left (reorder at ${m.reorderLevel} ${m.unit}).`,
        targetSection: 'inventory',
      });
    }

    const canViewFinancials = hasPerm(req, 'dashboard.view_financials');
    const canViewAlerts = hasPerm(req, 'dashboard.view_alerts');

    res.json({
      range,
      kpis: {
        salesTodayInr: canViewFinancials ? salesTodayInr : 0,
        salesYesterdayInr: canViewFinancials ? salesYesterdayInr : 0,
        salesDeltaPercent: canViewFinancials ? salesDeltaPercent : 0,
        ordersTodayCount: ordersToday.length,
        totalRevenueInr: canViewFinancials ? nonCancelled.reduce((sum, o) => sum + o.grandTotalInr, 0) : 0,
        totalOrdersCount: nonCancelled.length,
        pendingToPackCount: pendingToPackOrders.length,
        priorityExpressCount,
        packedTodayCount,
        barcodeVerifiedPercent,
        shippedCount,
        returnsCount: returnedOrders.length,
        returnsAwaitingScanIn,
        lowStockCount,
        activeStaffCount,
        totalStaffCount: staffMembers.length,
        packersOnFloorCount,
        totalCustomers,
      },
      salesSeries: canViewFinancials ? salesSeries : salesSeries.map((pt) => ({ ...pt, revenueInr: 0 })),
      statusBreakdown,
      topProducts: topItemsRaw.map((t) => ({
        productId: t.productId,
        productName: t.productName,
        unitsSold: t._sum.quantity ?? 0,
        revenueInr: canViewFinancials ? (t._sum.lineTotalInr ?? 0) : 0,
      })),
      recentOrders,
      lowStockVariants,
      lowStockMaterials,
      notifications: canViewAlerts ? notifications : [],
    });
  } catch (err) {
    next(err);
  }
});

// Global Admin Search (Orders, SKUs, Customers)
router.get('/search', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q.length < 2) {
      res.json({ orders: [], variants: [], customers: [] });
      return;
    }

    const [orders, variants, customers] = await Promise.all([
      prisma.order.findMany({
        where: {
          OR: [
            { orderNumber: { contains: q } },
            { shippingName: { contains: q } },
            { shippingPhone: { contains: q } },
            { trackingNumber: { contains: q } },
          ],
        },
        include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      prisma.productVariant.findMany({
        where: {
          OR: [
            { sku: { contains: q } },
            { product: { name: { contains: q } } },
          ],
        },
        include: { product: { select: { id: true, name: true, slug: true } } },
        take: 6,
      }),
      prisma.user.findMany({
        where: {
          role: 'customer',
          OR: [
            { name: { contains: q } },
            { email: { contains: q } },
            { phone: { contains: q } },
          ],
        },
        select: { id: true, name: true, email: true, phone: true, segment: true, loyaltyPoints: true },
        take: 5,
      }),
    ]);

    res.json({ orders, variants, customers });
  } catch (err) {
    next(err);
  }
});

// Packing Queue (Placed, Confirmed & recently Packed orders + Packers on floor + Poly Bag stock)
router.get('/packing-queue', requirePermission('packing.view'), async (_req, res, next) => {
  try {
    const [queueOrders, packers, panniMaterial] = await Promise.all([
      prisma.order.findMany({
        where: { status: { in: ['Placed', 'Confirmed', 'Packed'] } },
        include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
        orderBy: [{ isPriorityExpress: 'desc' }, { createdAt: 'asc' }],
      }),
      prisma.staffMember.findMany({
        where: {
          OR: [
            { roleTitle: { contains: 'Packer' } },
            { roleTitle: { contains: 'Dispatch' } },
            { roleTitle: { contains: 'Manager' } },
          ],
        },
        orderBy: { status: 'asc' },
      }),
      prisma.rawMaterial.findUnique({ where: { sku: 'PKG-PANNI-12X16' } }),
    ]);

    res.json({ queueOrders, packers, panniMaterial });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/packing-queue/:orderId/pack',
  requirePermission('packing.mark_packed'),
  validateBody(
    z.object({
      packedBy: z.string().trim().min(2).max(80),
      barcodeVerified: z.boolean().default(true),
      panniUsed: z.number().int().min(0).max(20).default(1),
      note: z.string().trim().max(300).optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const orderId = String(req.params.orderId);
      const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
      if (!['Placed', 'Confirmed'].includes(order.status)) {
        throw new AppError(
          400,
          'INVALID_PACK_STATE',
          `Order ${order.orderNumber} is currently "${order.status}" and cannot be packed.`
        );
      }

      const historyEntries: Array<{ status: string; note: string; actorId: string }> = [];
      if (order.status === 'Placed') {
        historyEntries.push({
          status: 'Confirmed',
          note: `Auto-confirmed at packing bench by ${req.body.packedBy}`,
          actorId: req.user!.id,
        });
      }
      historyEntries.push({
        status: 'Packed',
        note:
          req.body.note ||
          `Packed in branded poly bag (pannī) by ${req.body.packedBy}${req.body.barcodeVerified ? ' • Barcode verified' : ''}`,
        actorId: req.user!.id,
      });

      const updated = await prisma.$transaction(async (tx) => {
        if (req.body.panniUsed > 0) {
          const panni = await tx.rawMaterial.findUnique({ where: { sku: 'PKG-PANNI-12X16' } });
          if (panni && panni.stockQty >= req.body.panniUsed) {
            await tx.rawMaterial.update({
              where: { id: panni.id },
              data: { stockQty: { decrement: req.body.panniUsed } },
            });
          }
        }

        return tx.order.update({
          where: { id: order.id },
          data: {
            status: 'Packed',
            packedBy: req.body.packedBy,
            barcodeVerified: req.body.barcodeVerified,
            history: { create: historyEntries },
          },
          include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
        });
      });

      await notificationService.send('whatsapp', order.shippingPhone, 'order_packed', {
        name: order.shippingName,
        orderNumber: order.orderNumber,
        courier: order.courierPartner ?? 'Delhivery',
        trackingNumber: order.trackingNumber ?? 'Pending',
      });

      await recordAudit(req.user!, 'PACK_ORDER', 'Order', updated.id, {
        orderNumber: updated.orderNumber,
        packedBy: req.body.packedBy,
        barcodeVerified: req.body.barcodeVerified,
        panniUsed: req.body.panniUsed,
      });

      res.json({ order: updated });
    } catch (err) {
      next(err);
    }
  }
);

// Live Barcode & QR Scanner Endpoint
router.post(
  '/scan',
  requirePermission('barcodes.scan_verify'),
  validateBody(
    z.object({
      code: z.string().trim().min(2).max(120),
      mode: z.enum(['lookup', 'pack_verify', 'return_in', 'stock_in']).default('lookup'),
      quantity: z.number().int().min(1).max(500).default(1),
      packedBy: z.string().trim().max(80).optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const code = req.body.code.trim();
      const mode = req.body.mode;

      // 1. Try matching an Order by orderNumber or trackingNumber
      const order = await prisma.order.findFirst({
        where: { OR: [{ orderNumber: code }, { trackingNumber: code }] },
        include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
      });

      if (order) {
        if (mode === 'pack_verify') {
          const updated = await prisma.order.update({
            where: { id: order.id },
            data: {
              barcodeVerified: true,
              ...(req.body.packedBy ? { packedBy: req.body.packedBy } : {}),
            },
            include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
          });
          await recordAudit(req.user!, 'SCAN_VERIFY_ORDER', 'Order', updated.id, {
            code,
            orderNumber: updated.orderNumber,
          });
          res.json({
            matchType: 'order',
            action: 'barcode_verified',
            message: `Order ${updated.orderNumber} verified via barcode scan.`,
            order: updated,
          });
          return;
        }

        if (mode === 'return_in') {
          let targetOrder = order;
          if (order.status === 'Delivered') {
            targetOrder = await orderService.transitionOrderStatus(
              order.id,
              'Returned',
              'Parcel scanned in at Agra returns desk',
              req.user!.id
            );
          }
          const updated = await prisma.order.update({
            where: { id: targetOrder.id },
            data: { returnScannedIn: true },
            include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
          });
          await recordAudit(req.user!, 'SCAN_RETURN_IN', 'Order', updated.id, {
            code,
            orderNumber: updated.orderNumber,
          });
          res.json({
            matchType: 'order',
            action: 'return_scanned_in',
            message: `Return parcel ${updated.orderNumber} scanned in and inspected.`,
            order: updated,
          });
          return;
        }

        res.json({
          matchType: 'order',
          action: 'lookup',
          message: `Found order ${order.orderNumber} (${order.status}).`,
          order,
        });
        return;
      }

      // 2. Try matching a ProductVariant by SKU
      const variant = await prisma.productVariant.findUnique({
        where: { sku: code },
        include: { product: { select: { id: true, name: true, slug: true, woolType: true } } },
      });

      if (variant) {
        if (mode === 'stock_in') {
          const updated = await prisma.productVariant.update({
            where: { id: variant.id },
            data: { stock: { increment: req.body.quantity } },
            include: { product: { select: { id: true, name: true, slug: true, woolType: true } } },
          });
          await recordAudit(req.user!, 'SCAN_STOCK_IN', 'ProductVariant', updated.id, {
            sku: updated.sku,
            added: req.body.quantity,
            newStock: updated.stock,
          });
          res.json({
            matchType: 'variant',
            action: 'stock_incremented',
            message: `Added +${req.body.quantity} unit(s) to ${updated.sku}. Current stock: ${updated.stock}.`,
            variant: updated,
          });
          return;
        }

        const pendingOrdersWithSku = await prisma.order.findMany({
          where: {
            status: { in: ['Placed', 'Confirmed'] },
            items: { some: { sku: variant.sku } },
          },
          select: { id: true, orderNumber: true, shippingName: true, status: true },
          take: 5,
        });

        res.json({
          matchType: 'variant',
          action: mode === 'pack_verify' ? 'sku_verified' : 'lookup',
          message: `SKU ${variant.sku} (${variant.product.name} · ${variant.colorName} / ${variant.size}) — ${variant.stock} in stock.`,
          variant,
          pendingOrdersWithSku,
        });
        return;
      }

      // 3. Try matching a RawMaterial by SKU
      const material = await prisma.rawMaterial.findUnique({ where: { sku: code } });
      if (material) {
        if (mode === 'stock_in') {
          const updated = await prisma.rawMaterial.update({
            where: { id: material.id },
            data: { stockQty: { increment: req.body.quantity } },
          });
          await recordAudit(req.user!, 'SCAN_MATERIAL_STOCK_IN', 'RawMaterial', updated.id, {
            sku: updated.sku,
            added: req.body.quantity,
            newStock: updated.stockQty,
          });
          res.json({
            matchType: 'material',
            action: 'material_stock_incremented',
            message: `Added +${req.body.quantity} ${updated.unit} to ${updated.name}. Total: ${updated.stockQty} ${updated.unit}.`,
            material: updated,
          });
          return;
        }

        res.json({
          matchType: 'material',
          action: 'lookup',
          message: `Raw material ${material.name} (${material.sku}) — ${material.stockQty} ${material.unit} on hand.`,
          material,
        });
        return;
      }

      throw new AppError(404, 'SCAN_NOT_FOUND', `No order, SKU, AWB, or raw material matched "${code}".`);
    } catch (err) {
      next(err);
    }
  }
);

// Orders management
router.get('/orders', requireAnyPermission(['orders.view', 'shipping.view', 'barcodes.view']), async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' && req.query.status !== 'all' ? req.query.status : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const orders = await prisma.order.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(q
          ? {
              OR: [
                { orderNumber: { contains: q } },
                { shippingName: { contains: q } },
                { shippingPhone: { contains: q } },
                { trackingNumber: { contains: q } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
    });
    const canViewPii = hasPerm(req, 'orders.view_customer_pii');
    res.json({
      orders: canViewPii
        ? orders
        : orders.map((o) => ({
            ...o,
            shippingPhone: o.shippingPhone ? `••••••${o.shippingPhone.slice(-4)}` : '',
            shippingLine1: 'Restricted (requires orders.view_customer_pii)',
            shippingLine2: null,
          })),
      allowedTransitions: ALLOWED_ORDER_TRANSITIONS,
    });
  } catch (err) {
    next(err);
  }
});

const STATUS_TRANSITION_PERMISSION: Record<string, string> = {
  Confirmed: 'orders.confirm',
  Cancelled: 'orders.cancel',
  Refunded: 'orders.refund',
  Packed: 'packing.mark_packed',
  Shipped: 'shipping.dispatch',
  'Out for delivery': 'shipping.dispatch',
  Delivered: 'shipping.mark_delivered',
  Returned: 'shipping.process_return',
};

router.patch(
  '/orders/:id/status',
  validateBody(z.object({ status: z.string().min(2), note: z.string().max(300).optional() })),
  async (req, res, next) => {
    try {
      const requiredPerm = STATUS_TRANSITION_PERMISSION[req.body.status] || 'orders.confirm';
      if (!hasPerm(req, requiredPerm)) {
        throw new AppError(403, 'FORBIDDEN_PERMISSION', `Missing required permission: ${requiredPerm}`);
      }
      const updated = await orderService.transitionOrderStatus(
        String(req.params.id),
        req.body.status,
        req.body.note,
        req.user!.id
      );
      await recordAudit(req.user!, 'UPDATE_ORDER_STATUS', 'Order', updated.id, {
        orderNumber: updated.orderNumber,
        status: updated.status,
        note: req.body.note,
      });
      res.json({ order: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/orders/:id/shipping',
  requireAnyPermission(['shipping.dispatch', 'orders.toggle_priority']),
  validateBody(
    z.object({
      courierPartner: z.string().trim().min(2).max(80).optional(),
      trackingNumber: z.string().trim().min(3).max(80).optional(),
      estimatedDelivery: z.string().trim().min(2).max(80).optional(),
      isPriorityExpress: z.boolean().optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const updated = await prisma.order.update({
        where: { id: String(req.params.id) },
        data: req.body,
        include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
      });
      await recordAudit(req.user!, 'UPDATE_ORDER_SHIPPING', 'Order', updated.id, {
        orderNumber: updated.orderNumber,
        ...req.body,
      });
      res.json({ order: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/orders/:id/return-scan-in',
  requirePermission('shipping.scan_return_in'),
  validateBody(
    z.object({
      markRefunded: z.boolean().default(false),
      note: z.string().trim().max(300).optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const orderId = String(req.params.id);
      const existing = await prisma.order.findUnique({ where: { id: orderId } });
      if (!existing) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');

      let updated = await prisma.order.update({
        where: { id: orderId },
        data: {
          returnScannedIn: true,
          history: {
            create: {
              status: existing.status,
              note: req.body.note || 'Return parcel scanned in and quality checked at Agra Hub',
              actorId: req.user!.id,
            },
          },
        },
        include: { items: true, history: { orderBy: { createdAt: 'asc' } } },
      });

      if (req.body.markRefunded && existing.status === 'Returned') {
        updated = await orderService.transitionOrderStatus(
          orderId,
          'Refunded',
          req.body.note || 'Refund initiated after return parcel scan-in',
          req.user!.id
        );
      }

      await recordAudit(req.user!, 'RETURN_SCAN_IN', 'Order', updated.id, {
        orderNumber: updated.orderNumber,
        markRefunded: req.body.markRefunded,
      });
      res.json({ order: updated });
    } catch (err) {
      next(err);
    }
  }
);

// Raw Materials (Wool Yarn, Poly Bags / Pannī, Labels, Cedarwood)
router.get('/materials', requireAnyPermission(['inventory.view', 'barcodes.view']), async (_req, res, next) => {
  try {
    const materials = await prisma.rawMaterial.findMany({ orderBy: [{ category: 'asc' }, { name: 'asc' }] });
    res.json({ materials });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/materials',
  validateBody(
    z.object({
      sku: z.string().trim().min(3).max(40),
      name: z.string().trim().min(3).max(140),
      category: z.enum(['wool_yarn', 'packaging', 'accessories']),
      unit: z.enum(['kg', 'pcs', 'rolls']),
      stockQty: z.number().min(0).max(999999),
      reorderLevel: z.number().min(0).max(999999),
      supplier: z.string().trim().min(2).max(140),
      hubLocation: z.string().trim().min(2).max(100).default('Agra Hub'),
    })
  ),
  async (req, res, next) => {
    try {
      const material = await prisma.rawMaterial.create({
        data: { ...req.body, sku: req.body.sku.toUpperCase() },
      });
      await recordAudit(req.user!, 'CREATE_RAW_MATERIAL', 'RawMaterial', material.id, {
        sku: material.sku,
        stockQty: material.stockQty,
      });
      res.status(201).json({ material });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/materials/:id',
  validateBody(
    z.object({
      stockQty: z.number().min(0).max(999999).optional(),
      reorderLevel: z.number().min(0).max(999999).optional(),
      supplier: z.string().trim().min(2).max(140).optional(),
      hubLocation: z.string().trim().min(2).max(100).optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const updated = await prisma.rawMaterial.update({
        where: { id: String(req.params.id) },
        data: req.body,
      });
      await recordAudit(req.user!, 'UPDATE_RAW_MATERIAL', 'RawMaterial', updated.id, req.body);
      res.json({ material: updated });
    } catch (err) {
      next(err);
    }
  }
);

// HRMS & Staff Management
router.get('/staff', requirePermission('hrms.view'), async (req, res, next) => {
  try {
    const staff = await prisma.staffMember.findMany({ orderBy: { employeeCode: 'asc' } });
    const canViewSalaries = hasPerm(req, 'hrms.view_salaries');
    const summary = {
      total: staff.length,
      onFloor: staff.filter((s) => s.status === 'on_floor').length,
      present: staff.filter((s) => s.status === 'present').length,
      offDuty: staff.filter((s) => s.status === 'off_duty').length,
      onLeave: staff.filter((s) => s.status === 'leave').length,
      monthlyPayrollInr: canViewSalaries ? staff.reduce((sum, s) => sum + s.monthlySalaryInr, 0) : 0,
    };
    res.json({
      staff: canViewSalaries ? staff : staff.map((s) => ({ ...s, monthlySalaryInr: 0 })),
      summary,
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/staff',
  requirePermission('hrms.create_staff'),
  validateBody(
    z.object({
      employeeCode: z.string().trim().min(3).max(24),
      name: z.string().trim().min(2).max(100),
      roleTitle: z.string().trim().min(2).max(80),
      hub: z.string().trim().min(2).max(80).default('Agra Hub'),
      phone: z.string().trim().min(8).max(20),
      shift: z.string().trim().min(2).max(60).default('Day (9 AM - 6 PM)'),
      monthlySalaryInr: z.number().int().min(5000).max(500000),
      status: z.enum(['on_floor', 'present', 'off_duty', 'leave']).default('present'),
    })
  ),
  async (req, res, next) => {
    try {
      const created = await prisma.staffMember.create({
        data: {
          ...req.body,
          employeeCode: req.body.employeeCode.toUpperCase(),
          lastCheckInAt: req.body.status === 'on_floor' || req.body.status === 'present' ? new Date() : null,
        },
      });
      await recordAudit(req.user!, 'CREATE_STAFF', 'StaffMember', created.id, {
        employeeCode: created.employeeCode,
        name: created.name,
        roleTitle: created.roleTitle,
      });
      res.status(201).json({ member: created });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/staff/:id',
  validateBody(
    z.object({
      status: z.enum(['on_floor', 'present', 'off_duty', 'leave']).optional(),
      shift: z.string().trim().min(2).max(60).optional(),
      roleTitle: z.string().trim().min(2).max(80).optional(),
      hub: z.string().trim().min(2).max(80).optional(),
      monthlySalaryInr: z.number().int().min(5000).max(500000).optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const checkingIn = req.body.status === 'on_floor' || req.body.status === 'present';
      const updated = await prisma.staffMember.update({
        where: { id: String(req.params.id) },
        data: {
          ...req.body,
          ...(checkingIn ? { lastCheckInAt: new Date() } : {}),
        },
      });
      await recordAudit(req.user!, 'UPDATE_STAFF', 'StaffMember', updated.id, req.body);
      res.json({ member: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/staff/:id', requirePermission('hrms.delete_staff'), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.staffMember.findUnique({ where: { id } });
    if (!existing) throw new AppError(404, 'STAFF_NOT_FOUND', 'Staff member not found.');
    await prisma.staffMember.delete({ where: { id } });
    await recordAudit(req.user!, 'DELETE_STAFF', 'StaffMember', id, { name: existing.name });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

// Categories CRUD (Synced to Storefront)
router.get('/categories', requireAnyPermission(['products.view', 'products.manage_categories']), async (_req, res, next) => {
  try {
    const categories = await prisma.category.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { _count: { select: { products: true } } },
    });
    res.json({
      categories: categories.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.description,
        imageUrl: c.imageUrl,
        sortOrder: c.sortOrder,
        productCount: c._count.products,
      })),
    });
  } catch (err) {
    next(err);
  }
});

const categorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().min(4).max(240),
  imageUrl: z.string().trim().min(1).default('/src/assets/images/prod_cable_sweater_1797413044767.jpg'),
  sortOrder: z.coerce.number().int().min(0).max(999).default(10),
});

router.post('/categories', requirePermission('products.manage_categories'), validateBody(categorySchema), async (req, res, next) => {
  try {
    const baseSlug = req.body.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = baseSlug || `cat-${crypto.randomBytes(3).toString('hex')}`;
    const existing = await prisma.category.findUnique({ where: { slug } });
    if (existing) {
      throw new AppError(409, 'CATEGORY_EXISTS', `A category named "${existing.name}" already exists.`);
    }

    const created = await prisma.category.create({
      data: {
        name: req.body.name,
        slug,
        description: req.body.description,
        imageUrl: req.body.imageUrl,
        sortOrder: req.body.sortOrder,
      },
      include: { _count: { select: { products: true } } },
    });

    await recordAudit(req.user!, 'CREATE_CATEGORY', 'Category', created.id, {
      name: created.name,
      slug: created.slug,
    });
    res.status(201).json({
      category: {
        id: created.id,
        name: created.name,
        slug: created.slug,
        description: created.description,
        imageUrl: created.imageUrl,
        sortOrder: created.sortOrder,
        productCount: created._count.products,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/categories/:id',
  validateBody(
    z.object({
      name: z.string().trim().min(2).max(60).optional(),
      description: z.string().trim().min(4).max(240).optional(),
      imageUrl: z.string().trim().min(1).optional(),
      sortOrder: z.coerce.number().int().min(0).max(999).optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const updated = await prisma.category.update({
        where: { id },
        data: req.body,
        include: { _count: { select: { products: true } } },
      });
      await recordAudit(req.user!, 'UPDATE_CATEGORY', 'Category', updated.id, req.body);
      res.json({
        category: {
          id: updated.id,
          name: updated.name,
          slug: updated.slug,
          description: updated.description,
          imageUrl: updated.imageUrl,
          sortOrder: updated.sortOrder,
          productCount: updated._count.products,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/categories/:id', requirePermission('products.manage_categories'), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.category.findUnique({
      where: { id },
      include: { _count: { select: { products: true } } },
    });
    if (!existing) {
      throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
    }
    if (existing._count.products > 0) {
      throw new AppError(
        400,
        'CATEGORY_IN_USE',
        `Cannot delete "${existing.name}" because ${existing._count.products} product(s) are assigned to it.`
      );
    }
    await prisma.category.delete({ where: { id } });
    await recordAudit(req.user!, 'DELETE_CATEGORY', 'Category', id, { name: existing.name });
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

// Products & Variants CRUD
router.get('/products', requirePermission('products.view'), async (_req, res, next) => {
  try {
    const products = await prisma.product.findMany({
      orderBy: { createdAt: 'desc' },
      include: { category: true, variants: true },
    });
    res.json({
      products: products.map((p) => ({
        ...p,
        images: JSON.parse(p.imagesJson) as string[],
        variants: p.variants.map((v) => ({
          ...v,
          images: JSON.parse(v.imagesJson || '[]') as string[],
        })),
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/upload', requireAnyPermission(['products.create', 'products.manage_variants_photos', 'products.manage_categories']), upload.single('image'), (req, res, next) => {
  try {
    if (!req.file) throw new AppError(400, 'NO_FILE', 'No image file provided.');
    const resolved = path.resolve(PRODUCT_UPLOAD_DIR, req.file.filename);
    if (!resolved.startsWith(PRODUCT_UPLOAD_DIR + path.sep)) {
      throw new AppError(400, 'INVALID_PATH', 'Invalid upload path.');
    }
    res.status(201).json({ url: `/uploads/products/${req.file.filename}` });
  } catch (err) {
    next(err);
  }
});

const productCreateSchema = z.object({
  name: z.string().trim().min(3).max(140),
  subtitle: z.string().trim().min(2).max(160),
  description: z.string().trim().min(10).max(2000),
  woolType: z.string().trim().min(3).max(120),
  artisanRegion: z.string().trim().min(2).max(120),
  categoryId: z.string().min(1),
  basePriceInr: z.number().int().min(100),
  gstRatePercent: z.number().int().min(0).max(28).default(12),
  isBestSeller: z.boolean().default(false),
  imageUrl: z.string().trim().min(1),
  size: z.string().trim().default('M'),
  colorName: z.string().trim().default('Maroon'),
  colorHex: z.string().trim().default('#7B1E2B'),
  stock: z.number().int().min(0).default(10),
});

router.post('/products', requirePermission('products.create'), validateBody(productCreateSchema), async (req, res, next) => {
  try {
    const slugBase = req.body.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = `${slugBase}-${crypto.randomBytes(2).toString('hex')}`;
    const sku = `MW-${slugBase.slice(0, 6).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const product = await prisma.product.create({
      data: {
        name: req.body.name,
        slug,
        subtitle: req.body.subtitle,
        description: req.body.description,
        woolType: req.body.woolType,
        careInstructions: 'Cold hand wash with mild wool wash. Dry flat.',
        artisanRegion: req.body.artisanRegion,
        categoryId: req.body.categoryId,
        basePriceInr: req.body.basePriceInr,
        gstRatePercent: req.body.gstRatePercent,
        isBestSeller: req.body.isBestSeller,
        imagesJson: JSON.stringify([req.body.imageUrl]),
        variants: {
          create: {
            sku,
            size: req.body.size,
            colorName: req.body.colorName,
            colorHex: req.body.colorHex,
            priceInr: req.body.basePriceInr,
            stock: req.body.stock,
          },
        },
      },
      include: { category: true, variants: true },
    });

    await recordAudit(req.user!, 'CREATE_PRODUCT', 'Product', product.id, {
      name: product.name,
      basePriceInr: product.basePriceInr,
    });
    res.status(201).json({ product: { ...product, images: JSON.parse(product.imagesJson) } });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/products/:id',
  requireAnyPermission(['products.edit', 'products.manage_variants_photos']),
  validateBody(
    z.object({
      name: z.string().trim().min(3).optional(),
      basePriceInr: z.number().int().min(100).optional(),
      isBestSeller: z.boolean().optional(),
      isActive: z.boolean().optional(),
      images: z.array(z.string().trim().min(1)).optional(),
    })
  ),
  async (req, res, next) => {
    try {
      if (req.body.images !== undefined && !hasPerm(req, 'products.manage_variants_photos')) {
        throw new AppError(403, 'FORBIDDEN_PERMISSION', 'Missing required permission: products.manage_variants_photos');
      }
      const { images, ...rest } = req.body;
      const updated = await prisma.product.update({
        where: { id: String(req.params.id) },
        data: {
          ...rest,
          ...(images !== undefined ? { imagesJson: JSON.stringify(images) } : {}),
        },
        include: { category: true, variants: true },
      });
      await recordAudit(req.user!, 'UPDATE_PRODUCT', 'Product', updated.id, req.body);
      res.json({
        product: {
          ...updated,
          images: JSON.parse(updated.imagesJson || '[]') as string[],
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/products/:id', requirePermission('products.archive_restore'), async (req, res, next) => {
  try {
    const updated = await prisma.product.update({
      where: { id: String(req.params.id) },
      data: { isActive: false },
    });
    await recordAudit(req.user!, 'ARCHIVE_PRODUCT', 'Product', updated.id, { name: updated.name });
    res.json({ archived: true });
  } catch (err) {
    next(err);
  }
});

const variantCreateSchema = z.object({
  size: z.string().trim().min(1).max(40),
  colorName: z.string().trim().min(1).max(60),
  colorHex: z.string().trim().min(4).max(16).default('#7B1E2B'),
  priceInr: z.coerce.number().int().min(50),
  stock: z.coerce.number().int().min(0).default(10),
  images: z.array(z.string().trim().min(1)).default([]),
});

router.post('/products/:id/variants', requirePermission('products.manage_variants_photos'), validateBody(variantCreateSchema), async (req, res, next) => {
  try {
    const product = await prisma.product.findUnique({ where: { id: String(req.params.id) } });
    if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');

    const sku = `EL-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const created = await prisma.productVariant.create({
      data: {
        productId: product.id,
        sku,
        size: req.body.size,
        colorName: req.body.colorName,
        colorHex: req.body.colorHex,
        priceInr: req.body.priceInr,
        stock: req.body.stock,
        imagesJson: JSON.stringify(req.body.images),
        isActive: true,
      },
    });

    if (req.body.images.length > 0) {
      const existingImages = JSON.parse(product.imagesJson) as string[];
      const merged = Array.from(new Set([...existingImages, ...req.body.images]));
      await prisma.product.update({
        where: { id: product.id },
        data: { imagesJson: JSON.stringify(merged) },
      });
    }

    await recordAudit(req.user!, 'CREATE_VARIANT', 'ProductVariant', created.id, {
      productId: product.id,
      colorName: created.colorName,
      size: created.size,
    });
    res.status(201).json({ variant: { ...created, images: req.body.images } });
  } catch (err) {
    next(err);
  }
});

const variantUpdateSchema = z.object({
  size: z.string().trim().min(1).max(40).optional(),
  colorName: z.string().trim().min(1).max(60).optional(),
  colorHex: z.string().trim().min(4).max(16).optional(),
  priceInr: z.coerce.number().int().min(50).optional(),
  stock: z.coerce.number().int().min(0).optional(),
  images: z.array(z.string().trim().min(1)).optional(),
  isActive: z.boolean().optional(),
});

router.patch('/variants/:id', requirePermission('products.manage_variants_photos'), validateBody(variantUpdateSchema), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const { images, ...rest } = req.body;
    const updated = await prisma.productVariant.update({
      where: { id },
      data: {
        ...rest,
        ...(images !== undefined ? { imagesJson: JSON.stringify(images) } : {}),
      },
    });

    if (images && images.length > 0) {
      const product = await prisma.product.findUnique({ where: { id: updated.productId } });
      if (product) {
        const existingImages = JSON.parse(product.imagesJson) as string[];
        const merged = Array.from(new Set([...existingImages, ...images]));
        await prisma.product.update({
          where: { id: product.id },
          data: { imagesJson: JSON.stringify(merged) },
        });
      }
    }

    await recordAudit(req.user!, 'UPDATE_VARIANT', 'ProductVariant', updated.id, req.body);
    res.json({
      variant: {
        ...updated,
        images: JSON.parse(updated.imagesJson || '[]') as string[],
      },
    });
  } catch (err) {
    next(err);
  }
});

// Inventory & Bulk CSV
router.get('/inventory', requireAnyPermission(['inventory.view', 'barcodes.view']), async (_req, res, next) => {
  try {
    const variants = await prisma.productVariant.findMany({
      include: { product: { select: { id: true, name: true, slug: true, isActive: true } } },
      orderBy: [{ stock: 'asc' }, { sku: 'asc' }],
    });
    res.json({ variants });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/inventory/:variantId',
  validateBody(z.object({ stock: z.number().int().min(0).max(9999), priceInr: z.number().int().min(50).optional() })),
  async (req, res, next) => {
    try {
      const updated = await prisma.productVariant.update({
        where: { id: String(req.params.variantId) },
        data: {
          stock: req.body.stock,
          ...(req.body.priceInr ? { priceInr: req.body.priceInr } : {}),
        },
      });
      await recordAudit(req.user!, 'UPDATE_INVENTORY', 'ProductVariant', updated.id, req.body);
      res.json({ variant: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/inventory/bulk-csv',
  validateBody(z.object({ csv: z.string().min(5) })),
  async (req, res, next) => {
    try {
      const lines = req.body.csv.trim().split(/\r?\n/);
      let updatedCount = 0;
      const errors: string[] = [];

      await prisma.$transaction(async (tx) => {
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line || line.toLowerCase().startsWith('sku')) continue;
          const [skuRaw, stockRaw] = line.split(',').map((s: string) => s.trim());
          const stockNum = Number(stockRaw);
          if (!skuRaw || !Number.isInteger(stockNum) || stockNum < 0) {
            errors.push(`Invalid row: ${line}`);
            continue;
          }
          const existing = await tx.productVariant.findUnique({ where: { sku: skuRaw } });
          if (!existing) {
            errors.push(`SKU not found: ${skuRaw}`);
            continue;
          }
          await tx.productVariant.update({ where: { id: existing.id }, data: { stock: stockNum } });
          updatedCount++;
        }
      });

      await recordAudit(req.user!, 'BULK_INVENTORY_CSV', 'ProductVariant', 'bulk', {
        updatedCount,
        errorsCount: errors.length,
      });
      res.json({ updatedCount, errors });
    } catch (err) {
      next(err);
    }
  }
);

// Customers CRM
router.get('/customers', requirePermission('customers.view'), async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      where: { role: 'customer' },
      include: {
        orders: {
          where: { status: { notIn: ['Cancelled', 'Refunded'] } },
          select: { grandTotalInr: true, createdAt: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    const canViewContact = hasPerm(req, 'customers.view_contact');

    res.json({
      customers: users.map((u) => {
        const ltvInr = u.orders.reduce((sum, o) => sum + o.grandTotalInr, 0);
        return {
          id: u.id,
          name: u.name,
          email: canViewContact ? u.email : u.email ? `••••@${u.email.split('@')[1] || 'hidden'}` : null,
          phone: canViewContact ? u.phone : u.phone ? `••••••${u.phone.slice(-4)}` : null,
          loyaltyPoints: u.loyaltyPoints,
          segment: u.segment,
          orderCount: u.orders.length,
          lifetimeValueInr: ltvInr,
          createdAt: u.createdAt,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

// Coupons CRUD
router.get('/coupons', requirePermission('settings.view'), async (_req, res, next) => {
  try {
    const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
    res.json({ coupons });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/coupons',
  requirePermission('settings.manage_coupons'),
  validateBody(
    z.object({
      code: z.string().trim().min(3).max(24),
      description: z.string().trim().min(4).max(160),
      discountType: z.enum(['percent', 'flat']),
      discountValue: z.number().int().min(1),
      minOrderInr: z.number().int().min(0).default(0),
      maxDiscountInr: z.number().int().min(1).nullable().optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const code = req.body.code.toUpperCase();
      const created = await prisma.coupon.create({
        data: {
          code,
          description: req.body.description,
          discountType: req.body.discountType,
          discountValue: req.body.discountValue,
          minOrderInr: req.body.minOrderInr,
          maxDiscountInr: req.body.maxDiscountInr ?? null,
          isActive: true,
        },
      });
      await recordAudit(req.user!, 'CREATE_COUPON', 'Coupon', created.id, { code });
      res.status(201).json({ coupon: created });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/coupons/:id',
  requirePermission('settings.manage_coupons'),
  validateBody(z.object({ isActive: z.boolean() })),
  async (req, res, next) => {
    try {
      const updated = await prisma.coupon.update({
        where: { id: String(req.params.id) },
        data: { isActive: req.body.isActive },
      });
      await recordAudit(req.user!, 'TOGGLE_COUPON', 'Coupon', updated.id, req.body);
      res.json({ coupon: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/coupons/:id', requirePermission('settings.manage_coupons'), async (req, res, next) => {
  try {
    await prisma.coupon.delete({ where: { id: String(req.params.id) } });
    await recordAudit(req.user!, 'DELETE_COUPON', 'Coupon', String(req.params.id), {});
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

// Banners & Popups Manager
router.get('/banners', requirePermission('settings.view'), async (_req, res, next) => {
  try {
    const banners = await prisma.bannerPopup.findMany({ orderBy: { priority: 'asc' } });
    res.json({ banners });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/banners/:id',
  requirePermission('settings.manage_banners'),
  validateBody(
    z.object({
      title: z.string().trim().min(3).max(200).optional(),
      subtitle: z.string().trim().max(240).optional(),
      couponCode: z.string().trim().max(24).optional(),
      isActive: z.boolean().optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const updated = await prisma.bannerPopup.update({
        where: { id: String(req.params.id) },
        data: req.body,
      });
      await recordAudit(req.user!, 'UPDATE_BANNER', 'BannerPopup', updated.id, req.body);
      res.json({ banner: updated });
    } catch (err) {
      next(err);
    }
  }
);

// Reviews Moderation
router.get('/reviews', requirePermission('settings.view'), async (_req, res, next) => {
  try {
    const reviews = await prisma.review.findMany({
      orderBy: { createdAt: 'desc' },
      include: { product: { select: { name: true, slug: true } } },
    });
    res.json({ reviews });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/reviews/:id',
  requirePermission('settings.moderate_reviews'),
  validateBody(z.object({ status: z.enum(['approved', 'rejected', 'pending']) })),
  async (req, res, next) => {
    try {
      const updated = await prisma.review.update({
        where: { id: String(req.params.id) },
        data: { status: req.body.status },
      });
      await recordAudit(req.user!, 'MODERATE_REVIEW', 'Review', updated.id, req.body);
      res.json({ review: updated });
    } catch (err) {
      next(err);
    }
  }
);

// Reports & CSV Export
router.get('/reports', requirePermission('reports.view'), async (req, res, next) => {
  try {
    const orders = await prisma.order.findMany({ orderBy: { createdAt: 'desc' } });
    const valid = orders.filter((o) => !['Cancelled', 'Refunded'].includes(o.status));
    const returns = orders.filter((o) => ['Cancelled', 'Returned', 'Refunded'].includes(o.status));
    const canViewFin = hasPerm(req, 'reports.view_financials');

    res.json({
      summary: {
        grossSalesInr: canViewFin ? valid.reduce((s, o) => s + o.grandTotalInr, 0) : 0,
        totalGstCollectedInr: canViewFin ? valid.reduce((s, o) => s + o.gstInr, 0) : 0,
        totalDiscountsInr: canViewFin ? valid.reduce((s, o) => s + o.discountInr + o.loyaltyDiscountInr, 0) : 0,
        shippingCollectedInr: canViewFin ? valid.reduce((s, o) => s + o.shippingInr, 0) : 0,
        completedOrderCount: valid.length,
        returnsAndCancelledCount: returns.length,
        returnsValueInr: canViewFin ? returns.reduce((s, o) => s + o.grandTotalInr, 0) : 0,
      },
      orders,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/reports/export.csv', requirePermission('reports.export_csv'), async (_req, res, next) => {
  try {
    const orders = await prisma.order.findMany({ orderBy: { createdAt: 'desc' } });
    const header =
      'OrderNumber,Date,Customer,Status,PackedBy,BarcodeVerified,PaymentMethod,PaymentStatus,SubtotalINR,DiscountINR,GSTINR,ShippingINR,GrandTotalINR\n';
    const rows = orders
      .map((o) =>
        [
          o.orderNumber,
          new Date(o.createdAt).toISOString(),
          `"${o.shippingName.replace(/"/g, '""')}"`,
          o.status,
          `"${(o.packedBy || '').replace(/"/g, '""')}"`,
          o.barcodeVerified ? 'Yes' : 'No',
          o.paymentMethod,
          o.paymentStatus,
          o.subtotalInr,
          o.discountInr + o.loyaltyDiscountInr,
          o.gstInr,
          o.shippingInr,
          o.grandTotalInr,
        ].join(',')
      )
      .join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="eloura-sales-gst-report.csv"');
    res.send(header + rows);
  } catch (err) {
    next(err);
  }
});

router.get('/audit-logs', requireAnyPermission(['reports.view_audit_logs', 'access.view_access_logs']), async (_req, res, next) => {
  try {
    const logs = await prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 60 });
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

// ==========================================
// FULL ACCOUNTS & MFA CONTROL CENTER
// ==========================================
const accountCreateSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().optional().or(z.literal('')),
    phone: z.string().trim().min(8).max(20).optional().or(z.literal('')),
    role: z.enum(['customer', 'staff', 'owner']).default('customer'),
    segment: z.enum(['new', 'repeat', 'vip', 'inactive']).default('new'),
    loyaltyPoints: z.number().int().min(0).max(100000).default(0),
  })
  .refine((d) => Boolean(d.email || d.phone), {
    message: 'Either email or phone number is required.',
  });

const accountUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().email().nullable().optional().or(z.literal('')),
  phone: z.string().trim().min(8).max(20).nullable().optional().or(z.literal('')),
  role: z.enum(['customer', 'staff', 'owner']).optional(),
  segment: z.enum(['new', 'repeat', 'vip', 'inactive']).optional(),
  isActive: z.boolean().optional(),
  loyaltyPointsDelta: z.number().int().min(-50000).max(50000).optional(),
  loyaltyReason: z.string().trim().max(160).optional(),
});

router.get('/accounts', requirePermission('access.view_users'), async (req, res, next) => {
  try {
    const roleFilter = typeof req.query.role === 'string' && req.query.role !== 'all' ? req.query.role : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    const users = await prisma.user.findMany({
      where: roleFilter ? { role: roleFilter } : undefined,
      include: {
        orders: {
          where: { status: { notIn: ['Cancelled', 'Refunded'] } },
          select: { grandTotalInr: true },
        },
        refreshTokens: {
          where: { revokedAt: null, expiresAt: { gt: new Date() } },
          select: { id: true },
        },
      },
      orderBy: [{ role: 'asc' }, { createdAt: 'desc' }],
    });

    const filtered = users.filter((u) => {
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q)
      );
    });

    res.json({
      accounts: filtered.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: u.role,
        isActive: u.isActive,
        mfaEnabled: u.mfaEnabled,
        lastLoginAt: u.lastLoginAt,
        loyaltyPoints: u.loyaltyPoints,
        segment: u.segment,
        orderCount: u.orders.length,
        lifetimeValueInr: u.orders.reduce((sum, o) => sum + o.grandTotalInr, 0),
        activeSessionsCount: u.refreshTokens.length,
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post('/accounts', requirePermission('access.manage_users'), validateBody(accountCreateSchema), async (req, res, next) => {
  try {
    const { name, email, phone, role, segment, loyaltyPoints } = req.body;
    if (['owner', 'staff'].includes(role) && req.user!.role !== 'owner') {
      throw new AppError(403, 'OWNER_ONLY', 'Only the Store Owner can create Owner or Staff accounts.');
    }

    const cleanEmail = email ? email.toLowerCase() : null;
    const cleanPhone = phone || null;

    if (cleanEmail) {
      const exists = await prisma.user.findUnique({ where: { email: cleanEmail } });
      if (exists) throw new AppError(409, 'DUPLICATE_EMAIL', 'An account with this email already exists.');
    }
    if (cleanPhone) {
      const exists = await prisma.user.findUnique({ where: { phone: cleanPhone } });
      if (exists) throw new AppError(409, 'DUPLICATE_PHONE', 'An account with this phone already exists.');
    }

    const created = await prisma.user.create({
      data: {
        name,
        email: cleanEmail,
        phone: cleanPhone,
        role,
        segment,
        loyaltyPoints,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        mfaEnabled: true,
        loyaltyPoints: true,
        segment: true,
        createdAt: true,
      },
    });

    if (loyaltyPoints > 0) {
      await prisma.loyaltyTransaction.create({
        data: {
          userId: created.id,
          pointsDelta: loyaltyPoints,
          reason: `Account created by ${req.user!.name}`,
        },
      });
    }

    await recordAudit(req.user!, 'CREATE_ACCOUNT', 'User', created.id, {
      role: created.role,
      email: created.email,
      phone: created.phone,
    });

    res.status(201).json({ account: created });
  } catch (err) {
    next(err);
  }
});

router.patch('/accounts/:id', requirePermission('access.manage_users'), validateBody(accountUpdateSchema), async (req, res, next) => {
  try {
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target) throw new AppError(404, 'USER_NOT_FOUND', 'Account not found.');

    const { name, email, phone, role, segment, isActive, loyaltyPointsDelta, loyaltyReason } = req.body;

    if (role && role !== target.role) {
      if (req.user!.role !== 'owner') {
        throw new AppError(403, 'OWNER_ONLY', 'Only the Store Owner can change account roles.');
      }
      if (target.id === req.user!.id && role !== 'owner') {
        throw new AppError(400, 'CANNOT_DEMOTE_SELF', 'You cannot demote your own Owner account.');
      }
    }

    if (isActive === false && target.id === req.user!.id) {
      throw new AppError(400, 'CANNOT_SUSPEND_SELF', 'You cannot suspend your own active account.');
    }

    if (target.role === 'owner' && req.user!.role !== 'owner') {
      throw new AppError(403, 'OWNER_ONLY', 'Staff cannot modify an Owner account.');
    }

    const nextEmail = email === undefined ? target.email : email ? email.toLowerCase() : null;
    const nextPhone = phone === undefined ? target.phone : phone || null;
    if (!nextEmail && !nextPhone) {
      throw new AppError(400, 'CONTACT_REQUIRED', 'Account must retain at least an email or phone number.');
    }

    const nextPoints =
      typeof loyaltyPointsDelta === 'number'
        ? Math.max(0, target.loyaltyPoints + loyaltyPointsDelta)
        : target.loyaltyPoints;

    const updated = await prisma.user.update({
      where: { id: target.id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(email !== undefined ? { email: nextEmail } : {}),
        ...(phone !== undefined ? { phone: nextPhone } : {}),
        ...(role !== undefined ? { role } : {}),
        ...(segment !== undefined ? { segment } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
        ...(typeof loyaltyPointsDelta === 'number' ? { loyaltyPoints: nextPoints } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        mfaEnabled: true,
        loyaltyPoints: true,
        segment: true,
        lastLoginAt: true,
      },
    });

    if (typeof loyaltyPointsDelta === 'number' && loyaltyPointsDelta !== 0) {
      await prisma.loyaltyTransaction.create({
        data: {
          userId: target.id,
          pointsDelta: loyaltyPointsDelta,
          reason: loyaltyReason || `Admin adjustment by ${req.user!.name}`,
        },
      });
    }

    if (isActive === false) {
      await prisma.refreshToken.updateMany({
        where: { userId: target.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await recordAudit(req.user!, 'UPDATE_ACCOUNT', 'User', target.id, {
      changes: req.body,
    });

    res.json({ account: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/accounts/:id/reset-mfa', requireRole(['owner']), async (req, res, next) => {
  try {
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target) throw new AppError(404, 'USER_NOT_FOUND', 'Account not found.');

    await prisma.user.update({
      where: { id: target.id },
      data: {
        mfaEnabled: false,
        mfaSecret: null,
        mfaBackupCodesJson: null,
      },
    });

    await recordAudit(req.user!, 'RESET_ACCOUNT_MFA', 'User', target.id, {
      email: target.email,
    });

    res.json({ reset: true, userId: target.id });
  } catch (err) {
    next(err);
  }
});

router.post('/accounts/:id/revoke-sessions', requirePermission('access.manage_users'), async (req, res, next) => {
  try {
    const target = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!target) throw new AppError(404, 'USER_NOT_FOUND', 'Account not found.');
    if (target.role === 'owner' && req.user!.role !== 'owner') {
      throw new AppError(403, 'OWNER_ONLY', 'Staff cannot revoke Owner sessions.');
    }

    const result = await prisma.refreshToken.updateMany({
      where: { userId: target.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await recordAudit(req.user!, 'REVOKE_USER_SESSIONS', 'User', target.id, {
      revokedCount: result.count,
    });

    res.json({ revokedCount: result.count });
  } catch (err) {
    next(err);
  }
});

router.delete('/accounts/:id', requireRole(['owner']), async (req, res, next) => {
  try {
    const target = await prisma.user.findUnique({
      where: { id: req.params.id },
      include: { _count: { select: { orders: true } } },
    });
    if (!target) throw new AppError(404, 'USER_NOT_FOUND', 'Account not found.');
    if (target.id === req.user!.id) {
      throw new AppError(400, 'CANNOT_DELETE_SELF', 'You cannot delete your own account.');
    }
    if (target._count.orders > 0) {
      throw new AppError(
        400,
        'HAS_ORDERS',
        'Cannot delete an account with order history. Suspend the account instead.'
      );
    }

    await prisma.user.delete({ where: { id: target.id } });
    await recordAudit(req.user!, 'DELETE_ACCOUNT', 'User', target.id, {
      email: target.email,
      role: target.role,
    });

    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
