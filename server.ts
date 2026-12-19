import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { prisma } from './server/db/prisma.ts';
import { seedDatabase } from './server/db/seed.ts';
import { seedOperationsData } from './server/db/seed-ops.ts';
import { seedRbacRoles } from './server/db/seed-rbac.ts';
import { attachSession, csrfGuard } from './server/middleware/auth.ts';
import { errorHandler } from './server/utils/errors.ts';
import { notificationService } from './server/services/notification.service.ts';
import { openApiSpec } from './server/openapi.ts';

import authRoutes from './server/routes/auth.routes.ts';
import catalogRoutes from './server/routes/catalog.routes.ts';
import cartRoutes from './server/routes/cart.routes.ts';
import checkoutRoutes from './server/routes/checkout.routes.ts';
import engagementRoutes from './server/routes/engagement.routes.ts';
import adminRoutes from './server/routes/admin.routes.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function runAbandonedCartSweep() {
  try {
    const thirtyMinsAgo = new Date(Date.now() - 30 * 60 * 1000);
    const staleCarts = await prisma.cart.findMany({
      where: {
        updatedAt: { lt: thirtyMinsAgo },
        abandonedReminderSentAt: null,
        items: { some: {} },
      },
      include: {
        user: true,
        items: true,
      },
    });

    for (const cart of staleCarts) {
      const recipient = cart.user?.phone || cart.user?.email;
      if (recipient) {
        const channel = cart.user?.phone ? 'whatsapp' : 'email';
        await notificationService.send(channel, recipient, 'abandoned_cart', {
          itemCount: cart.items.length,
        });
      }
      await prisma.cart.update({
        where: { id: cart.id },
        data: { abandonedReminderSentAt: new Date() },
      });
    }
  } catch (err) {
    console.error('Abandoned cart sweep error:', err);
  }
}

async function startServer() {
  // Ensure database is seeded on first boot
  await seedDatabase();
  await seedOperationsData();
  await seedRbacRoles();

  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
    })
  );

  const allowedOrigins = new Set(
    [
      process.env.APP_URL,
      ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()) : []),
      'http://localhost:3000',
      'http://127.0.0.1:3000',
    ].filter(Boolean) as string[]
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.has(origin) || origin.endsWith('.run.app')) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false,
  });

  // Serve uploaded product & review images safely
  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  app.use('/uploads', express.static(uploadsDir));

  // Dynamic SEO Sitemap
  app.get('/sitemap.xml', async (req, res, next) => {
    try {
      const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
      const products = await prisma.product.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } });
      const staticPaths = ['/', '/shop', '/about', '/contact', '/blog', '/track'];
      const urls = [
        ...staticPaths.map((p) => `<url><loc>${baseUrl}${p}</loc><changefreq>weekly</changefreq></url>`),
        ...products.map(
          (p) =>
            `<url><loc>${baseUrl}/product/${p.slug}</loc><lastmod>${p.updatedAt.toISOString()}</lastmod></url>`
        ),
      ].join('');

      res.setHeader('Content-Type', 'application/xml');
      res.send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
    } catch (err) {
      next(err);
    }
  });

  // API v1
  const api = express.Router();
  api.use(apiLimiter);
  api.use(csrfGuard);
  api.use(attachSession);

  api.get('/health', (_req, res) => res.json({ status: 'ok', service: 'eloura-api' }));
  api.get('/openapi.json', (_req, res) => res.json(openApiSpec));

  api.use('/auth', authRoutes);
  api.use('/', catalogRoutes);
  api.use('/', cartRoutes);
  api.use('/', checkoutRoutes);
  api.use('/', engagementRoutes);
  api.use('/admin', adminRoutes);

  app.use('/api/v1', api);
  app.use('/api/v1', errorHandler);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use('/assets', express.static(path.join(distDir, 'assets'), { maxAge: '1y', immutable: true }));
    app.use('/images', express.static(path.join(distDir, 'images'), { maxAge: '30d' }));
    app.use(express.static(distDir, { maxAge: '1h' }));
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Schedule abandoned cart reminder sweep every 30 minutes
  setInterval(runAbandonedCartSweep, 30 * 60 * 1000);

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Eloura server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
