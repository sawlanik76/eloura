import { Router, type Request } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.ts';
import { cartService } from '../services/cart.service.ts';
import { validateBody } from '../middleware/validate.ts';

const router = Router();

function getIdentity(req: Request) {
  return {
    userId: req.user?.id,
    guestToken: req.guestToken,
  };
}

router.get('/cart', async (req, res, next) => {
  try {
    const cart = await cartService.getComputedCart(getIdentity(req));
    res.json({ cart });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/cart/items',
  validateBody(
    z.object({
      variantId: z.string().min(1),
      quantity: z.number().int().min(1).max(10).default(1),
    })
  ),
  async (req, res, next) => {
    try {
      const cart = await cartService.addItem(getIdentity(req), req.body.variantId, req.body.quantity);
      res.status(201).json({ cart });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/cart/items/:id',
  validateBody(
    z.object({
      quantity: z.number().int().min(0).max(10),
    })
  ),
  async (req, res, next) => {
    try {
      const cart = await cartService.updateItemQuantity(getIdentity(req), String(req.params.id), req.body.quantity);
      res.json({ cart });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/cart/items/:id', async (req, res, next) => {
  try {
    const cart = await cartService.removeItem(getIdentity(req), String(req.params.id));
    res.json({ cart });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/cart/coupon',
  validateBody(z.object({ code: z.string().trim().min(2).max(32) })),
  async (req, res, next) => {
    try {
      const cart = await cartService.applyCoupon(getIdentity(req), req.body.code);
      res.json({ cart });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/cart/coupon', async (req, res, next) => {
  try {
    const cart = await cartService.removeCoupon(getIdentity(req));
    res.json({ cart });
  } catch (err) {
    next(err);
  }
});

// Wishlist endpoints
router.get('/wishlist', async (req, res, next) => {
  try {
    const where = req.user ? { userId: req.user.id } : { guestToken: req.guestToken };
    const rows = await prisma.wishlistItem.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        product: {
          include: {
            category: true,
            variants: { where: { isActive: true } },
          },
        },
      },
    });
    res.json({
      items: rows
        .filter((r) => r.product.isActive)
        .map((r) => ({
          id: r.id,
          productId: r.productId,
          product: {
            ...r.product,
            images: JSON.parse(r.product.imagesJson) as string[],
          },
        })),
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/wishlist',
  validateBody(z.object({ productId: z.string().min(1) })),
  async (req, res, next) => {
    try {
      const { productId } = req.body;
      if (req.user) {
        await prisma.wishlistItem.upsert({
          where: { userId_productId: { userId: req.user.id, productId } },
          update: {},
          create: { userId: req.user.id, productId },
        });
      } else if (req.guestToken) {
        await prisma.wishlistItem.upsert({
          where: { guestToken_productId: { guestToken: req.guestToken, productId } },
          update: {},
          create: { guestToken: req.guestToken, productId },
        });
      }
      res.status(201).json({ saved: true, productId });
    } catch (err) {
      next(err);
    }
  }
);

router.delete('/wishlist/:productId', async (req, res, next) => {
  try {
    const productId = String(req.params.productId);
    if (req.user) {
      await prisma.wishlistItem.deleteMany({ where: { userId: req.user.id, productId } });
    } else if (req.guestToken) {
      await prisma.wishlistItem.deleteMany({ where: { guestToken: req.guestToken, productId } });
    }
    res.json({ removed: true, productId });
  } catch (err) {
    next(err);
  }
});

export default router;
