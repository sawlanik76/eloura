import { prisma } from '../db/prisma.ts';
import type { Prisma } from '@prisma/client';

export interface ProductFilterQuery {
  q?: string;
  category?: string;
  size?: string;
  color?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  bestSeller?: boolean;
  sort?: string;
  page?: number;
  limit?: number;
}

export const productRepo = {
  async listCategories() {
    const categories = await prisma.category.findMany({
      orderBy: { sortOrder: 'asc' },
      include: {
        _count: { select: { products: { where: { isActive: true } } } },
      },
    });
    return categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      description: c.description,
      imageUrl: c.imageUrl,
      productCount: c._count.products,
    }));
  },

  async listProducts(filters: ProductFilterQuery) {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(48, Math.max(1, filters.limit ?? 12));
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = { isActive: true };

    if (filters.q) {
      const q = filters.q.trim();
      where.OR = [
        { name: { contains: q } },
        { subtitle: { contains: q } },
        { woolType: { contains: q } },
        { artisanRegion: { contains: q } },
      ];
    }

    if (filters.category && filters.category !== 'all') {
      where.category = { slug: filters.category };
    }

    if (typeof filters.minPrice === 'number' || typeof filters.maxPrice === 'number') {
      where.basePriceInr = {
        ...(typeof filters.minPrice === 'number' ? { gte: filters.minPrice } : {}),
        ...(typeof filters.maxPrice === 'number' ? { lte: filters.maxPrice } : {}),
      };
    }

    if (typeof filters.minRating === 'number') {
      where.ratingAvg = { gte: filters.minRating };
    }

    if (filters.bestSeller) {
      where.isBestSeller = true;
    }

    if (filters.size || filters.color) {
      where.variants = {
        some: {
          isActive: true,
          stock: { gt: 0 },
          ...(filters.size ? { size: filters.size } : {}),
          ...(filters.color ? { colorName: { contains: filters.color } } : {}),
        },
      };
    }

    let orderBy: Prisma.ProductOrderByWithRelationInput[] = [{ isBestSeller: 'desc' }, { createdAt: 'desc' }];
    if (filters.sort === 'price_asc') orderBy = [{ basePriceInr: 'asc' }];
    else if (filters.sort === 'price_desc') orderBy = [{ basePriceInr: 'desc' }];
    else if (filters.sort === 'rating') orderBy = [{ ratingAvg: 'desc' }, { ratingCount: 'desc' }];
    else if (filters.sort === 'newest') orderBy = [{ createdAt: 'desc' }];

    const [total, items] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          category: { select: { id: true, name: true, slug: true } },
          variants: {
            where: { isActive: true },
            orderBy: { priceInr: 'asc' },
          },
        },
      }),
    ]);

    return {
      items: items.map((p) => ({
        ...p,
        images: JSON.parse(p.imagesJson) as string[],
        tags: JSON.parse(p.tagsJson) as string[],
        totalStock: p.variants.reduce((acc, v) => acc + v.stock, 0),
        lowStockCount: p.variants.reduce((acc, v) => acc + v.stock, 0),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  },

  async findBySlug(slug: string) {
    const product = await prisma.product.findUnique({
      where: { slug },
      include: {
        category: true,
        variants: { where: { isActive: true } },
        reviews: {
          where: { status: 'approved' },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!product || !product.isActive) return null;
    return {
      ...product,
      images: JSON.parse(product.imagesJson) as string[],
      tags: JSON.parse(product.tagsJson) as string[],
      totalStock: product.variants.reduce((acc, v) => acc + v.stock, 0),
    };
  },

  async findRelated(productId: string) {
    const target = await prisma.product.findUnique({ where: { id: productId }, select: { categoryId: true } });
    if (!target) return [];
    const related = await prisma.product.findMany({
      where: {
        isActive: true,
        id: { not: productId },
        categoryId: target.categoryId,
      },
      take: 4,
      include: {
        category: { select: { id: true, name: true, slug: true } },
        variants: { where: { isActive: true } },
      },
    });
    return related.map((p) => ({
      ...p,
      images: JSON.parse(p.imagesJson) as string[],
      totalStock: p.variants.reduce((acc, v) => acc + v.stock, 0),
    }));
  },

  async suggest(q: string) {
    const clean = q.trim();
    if (!clean) return { products: [], categories: [] };
    const [products, categories] = await Promise.all([
      prisma.product.findMany({
        where: {
          isActive: true,
          OR: [{ name: { contains: clean } }, { subtitle: { contains: clean } }, { woolType: { contains: clean } }],
        },
        take: 6,
        select: { id: true, name: true, slug: true, basePriceInr: true, imagesJson: true, subtitle: true },
      }),
      prisma.category.findMany({
        where: { name: { contains: clean } },
        take: 4,
        select: { id: true, name: true, slug: true },
      }),
    ]);

    return {
      products: products.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        basePriceInr: p.basePriceInr,
        subtitle: p.subtitle,
        image: (JSON.parse(p.imagesJson) as string[])[0] ?? '',
      })),
      categories,
    };
  },
};
