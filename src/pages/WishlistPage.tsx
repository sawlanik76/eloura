import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';

export function WishlistPage() {
  const { wishlistProducts } = useStore();

  return (
    <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-8 py-8 sm:py-12 flex flex-col gap-8">
      <div className="border-b border-outline-variant pb-5">
        <h1 className="font-display text-[32px] font-semibold text-on-surface">Saved Woolens</h1>
        <p className="text-sm text-on-surface-variant mt-1">
          {wishlistProducts.length} favourite piece{wishlistProducts.length === 1 ? '' : 's'} saved for winter
        </p>
      </div>

      {wishlistProducts.length === 0 ? (
        <div className="bg-surface-warm p-12 rounded-md border border-outline-variant text-center flex flex-col items-center gap-4">
          <span className="material-symbols-outlined text-[48px] text-outline">favorite</span>
          <h2 className="font-headline text-2xl text-on-surface">Your wishlist is empty</h2>
          <p className="text-sm text-on-surface-variant">Tap the heart icon on any woolen to save it here.</p>
          <Link to="/shop" className="min-h-[48px] px-6 rounded-md bg-primary text-on-primary inline-flex items-center text-sm font-semibold">
            Explore Storefront
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
          {wishlistProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
