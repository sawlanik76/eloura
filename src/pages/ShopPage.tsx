import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import type { CatalogFacets, Category, Product } from '../types/api';
import { ProductCard } from '../components/ProductCard';
import { ShopFilterDropdown } from '../components/ShopFilterDropdown';

export function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [categories, setCategories] = useState<Category[]>([]);
  const [facets, setFacets] = useState<CatalogFacets>({ colors: [], sizes: [] });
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
    Promise.all([
      apiRequest<{ categories: Category[] }>('/categories'),
      apiRequest<CatalogFacets>('/catalog/facets'),
    ])
      .then(([catRes, facetRes]) => {
        setCategories(catRes.categories);
        setFacets(facetRes);
      })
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

  const colorOptions = [
    { value: '', label: 'All Colours' },
    ...facets.colors.map((c) => ({
      value: c.name,
      label: c.name,
      colorHex: c.hex,
      count: c.count,
    })),
  ];

  const sizeOptions = [
    { value: '', label: 'All Sizes' },
    ...(facets.sizes.length > 0
      ? facets.sizes.map((s) => ({ value: s.name, label: s.name, count: s.count }))
      : ['S', 'M', 'L', 'XL', 'Free Size', '2-4 Yrs', '5-7 Yrs'].map((s) => ({
          value: s,
          label: s,
        }))),
  ];

  const priceOptions = [
    { value: '', label: 'Any Price (INR)' },
    { value: '2000', label: 'Under ₹2,000' },
    { value: '4000', label: 'Under ₹4,000' },
    { value: '6000', label: 'Under ₹6,000' },
  ];

  const ratingOptions = [
    { value: '', label: 'Any Rating' },
    { value: '4.8', label: '4.8 ★ & above' },
    { value: '4.9', label: '4.9 ★ & above' },
  ];

  const sortOptions = [
    { value: 'featured', label: 'Sort: Featured' },
    { value: 'price_asc', label: 'Price: Low to High' },
    { value: 'price_desc', label: 'Price: High to Low' },
    { value: 'rating', label: 'Highest Rated' },
    { value: 'newest', label: 'Newest Arrivals' },
  ];

  const selectedColorFacet = facets.colors.find(
    (c) => c.name.toLowerCase() === color.toLowerCase()
  );
  const hasActiveFilters = Boolean(
    q || (category && category !== 'all') || size || color || maxPrice || minRating
  );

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
          <ShopFilterDropdown
            ariaLabel="Sort products"
            value={sort}
            onChange={(val) => updateParam('sort', val)}
            options={sortOptions}
            placeholder="Sort: Featured"
            className="w-48"
          />
        </div>
      </div>

      {/* Category Filter Tabs (Synced dynamically with Admin Categories) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => updateParam('category', 'all')}
          className={`px-4 py-2 min-h-[42px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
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
            className={`px-4 py-2 min-h-[42px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              category === c.slug
                ? 'bg-primary text-on-primary'
                : 'bg-surface-warm text-on-surface border border-outline-variant hover:border-primary'
            }`}
          >
            {c.name} ({c.productCount})
          </button>
        ))}
      </div>

      {/* Interactive Facet Dropdowns (with live visual colour swatches) */}
      <div className="flex flex-col gap-3 bg-surface-warm p-4 rounded-md border border-outline-variant">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <ShopFilterDropdown
            ariaLabel="Filter by size"
            value={size}
            onChange={(val) => updateParam('size', val)}
            options={sizeOptions}
            placeholder="All Sizes"
          />

          <ShopFilterDropdown
            ariaLabel="Filter by colour"
            value={color}
            onChange={(val) => updateParam('color', val)}
            options={colorOptions}
            placeholder="All Colours"
            showSwatchClusterWhenEmpty
            searchable
          />

          <ShopFilterDropdown
            ariaLabel="Filter by max price"
            value={maxPrice}
            onChange={(val) => updateParam('maxPrice', val)}
            options={priceOptions}
            placeholder="Any Price (INR)"
          />

          <ShopFilterDropdown
            ariaLabel="Filter by minimum rating"
            value={minRating}
            onChange={(val) => updateParam('minRating', val)}
            options={ratingOptions}
            placeholder="Any Rating"
          />
        </div>

        {hasActiveFilters && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-variant/60 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-on-surface-variant font-medium">Active:</span>
              {color && (
                <button
                  type="button"
                  onClick={() => updateParam('color', '')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-surface border border-primary/40 text-on-surface font-medium hover:border-primary cursor-pointer"
                >
                  {selectedColorFacet && (
                    <span
                      className="w-3 h-3 rounded-full border border-charcoal/25"
                      style={{ backgroundColor: selectedColorFacet.hex }}
                    />
                  )}
                  <span>{color}</span>
                  <span className="material-symbols-outlined text-[14px]">close</span>
                </button>
              )}
              {size && (
                <button
                  type="button"
                  onClick={() => updateParam('size', '')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-surface border border-primary/40 text-on-surface font-medium hover:border-primary cursor-pointer"
                >
                  <span>Size: {size}</span>
                  <span className="material-symbols-outlined text-[14px]">close</span>
                </button>
              )}
              {maxPrice && (
                <button
                  type="button"
                  onClick={() => updateParam('maxPrice', '')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-surface border border-primary/40 text-on-surface font-medium hover:border-primary cursor-pointer"
                >
                  <span>Under ₹{Number(maxPrice).toLocaleString('en-IN')}</span>
                  <span className="material-symbols-outlined text-[14px]">close</span>
                </button>
              )}
              {minRating && (
                <button
                  type="button"
                  onClick={() => updateParam('minRating', '')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-surface border border-primary/40 text-on-surface font-medium hover:border-primary cursor-pointer"
                >
                  <span>{minRating} ★ &amp; above</span>
                  <span className="material-symbols-outlined text-[14px]">close</span>
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={clearFilters}
              className="text-primary font-semibold hover:underline cursor-pointer"
            >
              Reset all
            </button>
          </div>
        )}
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
            className="min-h-[44px] px-5 rounded-md bg-primary text-on-primary text-sm font-semibold mt-2 cursor-pointer"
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
                className={`min-w-[44px] min-h-[44px] rounded-md font-semibold text-sm tabular-nums cursor-pointer ${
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
