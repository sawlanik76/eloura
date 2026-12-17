import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { prisma } from '../db/prisma.ts';
import { productRepo } from '../repositories/product.repo.ts';
import { AppError } from '../utils/errors.ts';
import { requireAuth } from '../middleware/auth.ts';

const router = Router();

const REVIEW_UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'reviews');
fs.mkdirSync(REVIEW_UPLOAD_DIR, { recursive: true });

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, REVIEW_UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = MIME_TO_EXT[file.mimetype] || '.jpg';
      const safeName = `rev_${crypto.randomBytes(10).toString('hex')}${ext}`;
      cb(null, safeName);
    },
  }),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!MIME_TO_EXT[file.mimetype]) {
      cb(new AppError(400, 'INVALID_FILE_TYPE', 'Only JPG, PNG, and WebP images are allowed.'));
      return;
    }
    cb(null, true);
  },
});

router.get('/categories', async (_req, res, next) => {
  try {
    const categories = await productRepo.listCategories();
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

router.get('/catalog/facets', async (_req, res, next) => {
  try {
    const facets = await productRepo.getFacets();
    res.json(facets);
  } catch (err) {
    next(err);
  }
});

router.get('/products', async (req, res, next) => {
  try {
    const {
      q,
      category,
      size,
      color,
      minPrice,
      maxPrice,
      minRating,
      bestSeller,
      sort,
      page,
      limit,
    } = req.query;

    const result = await productRepo.listProducts({
      q: typeof q === 'string' ? q : undefined,
      category: typeof category === 'string' ? category : undefined,
      size: typeof size === 'string' ? size : undefined,
      color: typeof color === 'string' ? color : undefined,
      minPrice: typeof minPrice === 'string' && minPrice !== '' ? Number(minPrice) : undefined,
      maxPrice: typeof maxPrice === 'string' && maxPrice !== '' ? Number(maxPrice) : undefined,
      minRating: typeof minRating === 'string' && minRating !== '' ? Number(minRating) : undefined,
      bestSeller: bestSeller === 'true',
      sort: typeof sort === 'string' ? sort : undefined,
      page: typeof page === 'string' ? Number(page) : 1,
      limit: typeof limit === 'string' ? Number(limit) : 12,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/search/suggest', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const suggestions = await productRepo.suggest(q);
    res.json(suggestions);
  } catch (err) {
    next(err);
  }
});

router.get('/products/:slug', async (req, res, next) => {
  try {
    const product = await productRepo.findBySlug(req.params.slug);
    if (!product) {
      throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Woolen product not found.');
    }
    res.json({ product });
  } catch (err) {
    next(err);
  }
});

router.get('/products/:id/related', async (req, res, next) => {
  try {
    const related = await productRepo.findRelated(req.params.id);
    res.json({ products: related });
  } catch (err) {
    next(err);
  }
});

router.get('/products/:id/reviews', async (req, res, next) => {
  try {
    const reviews = await prisma.review.findMany({
      where: { productId: req.params.id, status: 'approved' },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ reviews });
  } catch (err) {
    next(err);
  }
});

const createReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().min(10).max(1200),
  authorCity: z.string().trim().min(2).max(60).optional(),
});

router.post('/products/:id/reviews', requireAuth, upload.single('image'), async (req, res, next) => {
  try {
    const productId = String(req.params.id);
    const parsed = createReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', parsed.error.issues[0]?.message || 'Invalid review input.');
    }

    const verifiedOrder = await prisma.order.findFirst({
      where: {
        userId: req.user!.id,
        status: { notIn: ['Cancelled', 'Returned', 'Refunded'] },
        items: { some: { productId } },
      },
    });

    if (!verifiedOrder) {
      throw new AppError(
        403,
        'VERIFIED_BUYER_REQUIRED',
        'Only verified buyers who have ordered this woolen can leave a review.'
      );
    }

    let imageUrl: string | null = null;
    if (req.file) {
      const resolved = path.resolve(REVIEW_UPLOAD_DIR, req.file.filename);
      if (resolved.startsWith(REVIEW_UPLOAD_DIR + path.sep)) {
        imageUrl = `/uploads/reviews/${req.file.filename}`;
      }
    }

    const review = await prisma.review.create({
      data: {
        productId,
        userId: req.user!.id,
        authorName: req.user!.name,
        authorCity: parsed.data.authorCity || 'India',
        rating: parsed.data.rating,
        title: parsed.data.title,
        body: parsed.data.body,
        imageUrl,
        verifiedPurchase: true,
        status: 'approved',
      },
    });

    const stats = await prisma.review.aggregate({
      where: { productId, status: 'approved' },
      _avg: { rating: true },
      _count: { rating: true },
    });

    await prisma.product.update({
      where: { id: productId },
      data: {
        ratingAvg: Number((stats._avg.rating ?? 5).toFixed(1)),
        ratingCount: stats._count.rating,
      },
    });

    res.status(201).json({ review });
  } catch (err) {
    next(err);
  }
});

export default router;
