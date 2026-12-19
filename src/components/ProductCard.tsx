import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types/api';
import { SafeImage } from './SafeImage';

export function ProductCard({ product }: { product: Product }) {
  const { wishlistIds, toggleWishlist, addToCart } = useStore();
  const isSaved = wishlistIds.has(product.id);
  const colors = Array.from(new Map(product.variants.map((v) => [v.colorName, v])).values());
  const [activeColor, setActiveColor] = useState<string>(colors[0]?.colorName || '');
  const colorVariants = product.variants.filter((v) => v.colorName === activeColor);
  const defaultVariant =
    colorVariants.find((v) => v.stock > 0) ||
    colorVariants[0] ||
    product.variants.find((v) => v.stock > 0) ||
    product.variants[0];
  const cardImage =
    (defaultVariant?.images && defaultVariant.images[0]) || product.images[0] || '';
  const inStockCount = defaultVariant?.stock ?? 0;
  const lowStock = inStockCount > 0 && inStockCount <= (defaultVariant?.lowStockThreshold ?? 4);

  return (
    <article className="bg-surface rounded-md overflow-hidden border border-outline-variant shadow-[0_8px_24px_-4px_rgba(43,43,43,0.06)] hover:-translate-y-0.5 transition-transform duration-150 flex flex-col justify-between h-full">
      <div className="relative aspect-[3/4] bg-surface-container overflow-hidden group">
        <Link to={`/product/${product.slug}`} className="block w-full h-full">
          <SafeImage
            src={cardImage}
            alt={product.name}
            thumb
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
          />
        </Link>
        <button
          type="button"
          aria-label={isSaved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          onClick={() => void toggleWishlist(product.id)}
          className={`absolute top-3 right-3 inline-flex items-center justify-center min-w-[48px] min-h-[48px] rounded-full bg-surface/90 shadow-sm transition-colors ${
            isSaved ? 'text-primary' : 'text-on-surface hover:text-primary'
          }`}
        >
          <span
            className="material-symbols-outlined text-[20px]"
            style={{ fontVariationSettings: isSaved ? "'FILL' 1" : "'FILL' 0" }}
            aria-hidden="true"
          >
            favorite
          </span>
        </button>
        {lowStock && (
          <span className="absolute bottom-3 left-3 inline-flex items-center px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container text-[11px] font-semibold">
            Only {inStockCount} left
          </span>
        )}
        {inStockCount === 0 && (
          <span className="absolute bottom-3 left-3 inline-flex items-center px-2.5 py-1 rounded-full bg-charcoal/85 text-on-charcoal text-[11px] font-semibold">
            Sold Out
          </span>
        )}
      </div>

      <div className="p-4 sm:p-5 flex flex-col gap-3">
        <Link to={`/product/${product.slug}`} className="flex flex-col gap-1 group">
          <h3 className="font-title text-[16px] font-semibold leading-snug text-on-surface group-hover:text-primary transition-colors line-clamp-1">
            {product.name}
          </h3>
          <p className="font-body text-[12px] text-on-surface-variant line-clamp-1">
            {product.subtitle}
          </p>
        </Link>

        {colors.length > 1 && (
          <div className="flex items-center gap-1.5" aria-label="Available colours">
            {colors.map((c) => (
              <button
                key={c.colorName}
                type="button"
                title={c.colorName}
                aria-label={`Preview ${c.colorName}`}
                onClick={() => setActiveColor(c.colorName)}
                className={`w-5 h-5 rounded-full border-2 transition-transform ${
                  activeColor === c.colorName ? 'border-primary scale-110' : 'border-outline/40'
                }`}
                style={{ backgroundColor: c.colorHex }}
              />
            ))}
            <span className="text-[11px] text-on-surface-variant ml-1 truncate">{activeColor}</span>
          </div>
        )}

        <div className="flex items-center justify-between">
          <div className="flex items-baseline gap-2">
            <span className="font-title text-[18px] font-semibold text-primary tabular-nums">
              ₹{(defaultVariant?.priceInr ?? product.basePriceInr).toLocaleString('en-IN')}
            </span>
            {product.compareAtPriceInr && (
              <span className="text-[12px] text-outline line-through tabular-nums">
                ₹{product.compareAtPriceInr.toLocaleString('en-IN')}
              </span>
            )}
          </div>
          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-on-surface tabular-nums">
            <span
              className="material-symbols-outlined text-[16px] text-accent"
              style={{ fontVariationSettings: "'FILL' 1" }}
              aria-hidden="true"
            >
              star
            </span>
            {product.ratingAvg.toFixed(1)}
          </span>
        </div>

        <button
          type="button"
          disabled={!defaultVariant || inStockCount === 0}
          onClick={() => defaultVariant && void addToCart(defaultVariant.id, 1)}
          className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            shopping_bag
          </span>
          <span>{inStockCount === 0 ? 'Out of Stock' : 'Add to Bag'}</span>
        </button>
      </div>
    </article>
  );
}
