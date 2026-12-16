# Eloura — Made by Mother E-Commerce & Learning Academy Platform

Handmade pure Himalayan wool garments storefront, checkout, customer portal, and RBAC admin console built with **React + Vite + Tailwind CSS**, **Node.js + Express (TypeScript)**, and **Prisma ORM (SQLite / PostgreSQL portable)**.

## Architecture Highlights
- **Server-Authoritative Pricing & Logic**: All subtotal, coupon discount, loyalty redemption, GST calculation, shipping charges, stock reservation, and order status transition rules execute exclusively on the Express server (`server/utils/pricing.ts`, `server/services/`).
- **Database**: Prisma schema in `prisma/schema.prisma` (SQLite by default via `DATABASE_URL="file:./dev.db"`, portable to PostgreSQL by updating `provider = "postgresql"`).
- **Security**: Passwordless OTP auth (`httpOnly` JWT access + refresh cookies), CSRF origin/header guard, Zod validation on every route, Helmet headers, CORS allow-list, rate-limiting, idempotency keys, and Admin RBAC + Audit Logs.

## Quick Setup
1. Copy `.env.example` to `.env` (or rely on automatic `dev.db` & mock provider defaults for local demo).
2. Install dependencies & push schema:
   ```bash
   npm install
   npx prisma generate
   npm run prisma:push
   npm run prisma:seed
   ```
3. Run development server (Express + Vite middleware on port 3000):
   ```bash
   npm run dev
   ```
4. Build & run in production:
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

## Demo Accounts (Passwordless OTP)
- **Owner Admin**: `owner@eloura.in`
- **Staff Admin**: `staff@eloura.in`
- **Customer**: `ananya.sharma@example.com`
- **Sample Tracking Number**: `MW-2026-000101`
- **Active Promo Codes**: `WARM15`, `FIRST10`, `WINTER500`, `HERITAGE20`

## API Documentation
- OpenAPI 3.0 spec served live at `GET /api/v1/openapi.json`
- XML Sitemap served at `GET /sitemap.xml`
