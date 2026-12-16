import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import type { Category, Product } from '../types/api';
import { ProductCard } from '../components/ProductCard';

export function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const q = searchParams.get('q') || '';
  const category = searchParams.get('category') || 'all';
  const size = searchParams.get('size') || '';
  const color = searchParams.get('color') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const minRating = searchParams.get('minRating') || '';
  const sort = searchParams.get('sort') || 'featured';
  const page = Number(searchParams.get('page') || '1');

  useEffect(() => {
    apiRequest<{ categories: Category[] }>('/categories')
      .then((res) => setCategories(res.categories))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (category && category !== 'all') params.set('category', category);
    if (size) params.set('size', size);
    if (color) params.set('color', color);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (minRating) params.set('minRating', minRating);
    if (sort) params.set('sort', sort);
    params.set('page', String(page));
    params.set('limit', '12');

    apiRequest<{ items: Product[]; pagination: { page: number; totalPages: number; total: number } }>(
      `/products?${params.toString()}`
    )
      .then((res) => {
        if (!active) return;
        setProducts(res.items);
        setPagination(res.pagination);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [q, category, size, color, maxPrice, minRating, sort, page]);

  const updateParam = (key: string, val: string) => {
    const next = new URLSearchParams(searchParams);
    if (!val || val === 'all') next.delete(key);
    else next.set(key, val);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  const clearFilters = () => setSearchParams({});

  return (
    <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-8 py-8 sm:py-10 flex flex-col gap-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-outline-variant pb-6">
        <div>
          <h1 className="font-display text-[32px] sm:text-[40px] font-semibold text-on-surface">
            Hand-Knitted Pure Woolens
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            {pagination.total} small-batch Himalayan wool garment{pagination.total === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={q}
            onChange={(e) => updateParam('q', e.target.value)}
            placeholder="Filter by keyword..."
            className="min-h-[44px] px-3.5 rounded-md bg-surface-warm border border-outline-variant text-sm w-56"
          />
          <select
            aria-label="Sort products"
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            className="min-h-[44px] px-3.5 rounded-md bg-surface-warm border border-outline-variant text-sm font-medium"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
            <option value="newest">Newest Arrivals</option>
          </select>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => updateParam('category', 'all')}
          className={`px-4 py-2 min-h-[42px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
            category === 'all'
              ? 'bg-primary text-on-primary'
              : 'bg-surface-warm text-on-surface border border-outline-variant hover:border-primary'
          }`}
        >
          All Woolens
        </button>
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => updateParam('category', c.slug)}
            className={`px-4 py-2 min-h-[42px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              category === c.slug
                ? 'bg-primary text-on-primary'
                : 'bg-surface-warm text-on-surface border border-outline-variant hover:border-primary'
            }`}
          >
            {c.name} ({c.productCount})
          </button>
        ))}
      </div>

      {/* Secondary Facets */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-surface-warm p-4 rounded-md border border-outline-variant">
        <select
          aria-label="Filter by size"
          value={size}
          onChange={(e) => updateParam('size', e.target.value)}
          className="min-h-[42px] px-3 rounded-sm bg-surface border border-outline-variant text-xs font-medium"
        >
          <option value="">All Sizes</option>
          {['S', 'M', 'L', 'XL', 'Free Size', '2-4 Yrs', '5-7 Yrs'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>

        <select
          aria-label="Filter by colour"
          value={color}
          onChange={(e) => updateParam('color', e.target.value)}
          className="min-h-[42px] px-3 rounded-sm bg-surface border border-outline-variant text-xs font-medium"
        >
          <option value="">All Colours</option>
          {['Ivory', 'Maroon', 'Beige', 'Charcoal', 'Gold', 'Oatmeal'].map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <select
          aria-label="Filter by max price"
          value={maxPrice}
          onChange={(e) => updateParam('maxPrice', e.target.value)}
          className="min-h-[42px] px-3 rounded-sm bg-surface border border-outline-variant text-xs font-medium"
        >
          <option value="">Any Price (INR)</option>
          <option value="2000">Under ₹2,000</option>
          <option value="4000">Under ₹4,000</option>
          <option value="6000">Under ₹6,000</option>
        </select>

        <select
          aria-label="Filter by minimum rating"
          value={minRating}
          onChange={(e) => updateParam('minRating', e.target.value)}
          className="min-h-[42px] px-3 rounded-sm bg-surface border border-outline-variant text-xs font-medium"
        >
          <option value="">Any Rating</option>
          <option value="4.8">4.8 ★ &amp; above</option>
          <option value="4.9">4.9 ★ &amp; above</option>
        </select>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-[420px] rounded-md bg-surface-warm border border-outline-variant animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="bg-surface-warm border border-outline-variant rounded-md p-12 text-center flex flex-col items-center gap-3">
          <span className="material-symbols-outlined text-[42px] text-outline">search_off</span>
          <h2 className="font-headline text-[22px] text-on-surface">No matching woolens found</h2>
          <p className="text-sm text-on-surface-variant">Try broadening your size, colour, or price filters.</p>
          <button
            type="button"
            onClick={clearFilters}
            className="min-h-[44px] px-5 rounded-md bg-primary text-on-primary text-sm font-semibold mt-2"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-4">
          {Array.from({ length: pagination.totalPages }).map((_, idx) => {
            const pNum = idx + 1;
            return (
              <button
                key={pNum}
                type="button"
                onClick={() => updateParam('page', String(pNum))}
                className={`min-w-[44px] min-h-[44px] rounded-md font-semibold text-sm tabular-nums ${
                  pNum === pagination.page
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-warm border border-outline-variant text-on-surface hover:border-primary'
                }`}
              >
                {pNum}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
