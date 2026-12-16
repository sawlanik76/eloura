import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db/prisma.ts';
import { AppError } from '../utils/errors.ts';
import { validateBody } from '../middleware/validate.ts';

const router = Router();

router.get('/offers/active', async (req, res, next) => {
  try {
    const banners = await prisma.bannerPopup.findMany({
      where: { isActive: true },
      orderBy: { priority: 'asc' },
    });

    const winterBar = banners.find((b) => b.key === 'winter_sale_bar') ?? null;
    const welcomeOffer = banners.find((b) => b.key === 'welcome_offer') ?? null;
    const exitIntent = banners.find((b) => b.key === 'exit_intent') ?? null;

    // Server decides whether abandoned-cart reminder bar should show (read-only lookup)
    let abandonedCartBar: { itemCount: number; message: string; couponCode: string } | null = null;
    try {
      const dbCart = req.user?.id
        ? await prisma.cart.findUnique({ where: { userId: req.user.id }, include: { items: true } })
        : req.guestToken
          ? await prisma.cart.findUnique({ where: { guestToken: req.guestToken }, include: { items: true } })
          : null;

      if (dbCart && dbCart.items.length > 0) {
        const itemCount = dbCart.items.reduce((sum, i) => sum + i.quantity, 0);
        const ageMinutes = (Date.now() - dbCart.updatedAt.getTime()) / 60000;
        if (itemCount > 0 && ageMinutes >= 1) {
          abandonedCartBar = {
            itemCount,
            message: `You have ${itemCount} handmade woolen item(s) waiting in your bag. Complete your order before small-batch stock runs out.`,
            couponCode: 'WARM15',
          };
        }
      }
    } catch {
      // ignore if no cart session yet
    }

    res.json({
      winterBar,
      welcomeOffer,
      exitIntent,
      abandonedCartBar,
      whatsappStylist: {
        phone: '+919876543210',
        prefillText: 'Namaste Eloura, I would like sizing, handmade sweater & knitting academy advice.',
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/leads',
  validateBody(
    z.object({
      contact: z.string().trim().min(5, 'Enter a valid email or WhatsApp number').max(120),
      source: z.enum(['welcome_popup', 'exit_intent']).default('welcome_popup'),
    })
  ),
  async (req, res, next) => {
    try {
      const contact = req.body.contact.toLowerCase();
      const existing = await prisma.lead.findUnique({ where: { contact } });
      if (existing) {
        res.json({
          deduped: true,
          couponCode: existing.couponIssued,
          message: `You have already claimed your welcome code: ${existing.couponIssued}`,
        });
        return;
      }
      const created = await prisma.lead.create({
        data: {
          contact,
          source: req.body.source,
          couponIssued: req.body.source === 'exit_intent' ? 'WINTER500' : 'FIRST10',
        },
      });
      res.status(201).json({
        deduped: false,
        couponCode: created.couponIssued,
        message: `Use code ${created.couponIssued} at checkout!`,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/newsletter',
  validateBody(z.object({ email: z.string().trim().email('Enter a valid email address') })),
  async (req, res, next) => {
    try {
      const email = req.body.email.toLowerCase();
      await prisma.newsletterSubscriber.upsert({
        where: { email },
        update: {},
        create: { email },
      });
      res.status(201).json({ subscribed: true, email });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/contact',
  validateBody(
    z.object({
      name: z.string().trim().min(2).max(100),
      email: z.string().trim().email(),
      phone: z.string().trim().min(10).max(16),
      subject: z.string().trim().min(3).max(150),
      message: z.string().trim().min(10).max(2000),
    })
  ),
  async (req, res, next) => {
    try {
      const inquiry = await prisma.contactInquiry.create({
        data: {
          type: 'contact',
          ...req.body,
        },
      });
      res.status(201).json({
        inquiry,
        message: 'Thank you. Our Shahganj, Agra studio desk will reply within 24 hours.',
      });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/custom-order-inquiry',
  validateBody(
    z.object({
      name: z.string().trim().min(2).max(100),
      email: z.string().trim().email(),
      phone: z.string().trim().min(10).max(16),
      garmentType: z.string().trim().min(2).max(100),
      measurements: z.string().trim().min(3).max(500),
      message: z.string().trim().min(5).max(2000),
    })
  ),
  async (req, res, next) => {
    try {
      const inquiry = await prisma.contactInquiry.create({
        data: {
          type: 'custom_order',
          name: req.body.name,
          email: req.body.email,
          phone: req.body.phone,
          subject: `Bespoke Order: ${req.body.garmentType}`,
          garmentType: req.body.garmentType,
          measurements: req.body.measurements,
          message: req.body.message,
        },
      });
      res.status(201).json({ inquiry, message: 'Bespoke knitting inquiry logged. Our master weaver will contact you.' });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/blog', async (_req, res, next) => {
  try {
    const posts = await prisma.blogPost.findMany({ orderBy: { publishedAt: 'desc' } });
    res.json({ posts });
  } catch (err) {
    next(err);
  }
});

router.get('/blog/:slug', async (req, res, next) => {
  try {
    const post = await prisma.blogPost.findUnique({ where: { slug: req.params.slug } });
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Article not found.');
    res.json({ post });
  } catch (err) {
    next(err);
  }
});

export default router;
