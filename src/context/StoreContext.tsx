import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest, ApiError } from '../lib/api';
import type { ActiveOffersResponse, CartSummary, Product, UserProfile } from '../types/api';

interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface StoreContextValue {
  user: UserProfile | null;
  authLoading: boolean;
  cart: CartSummary | null;
  cartLoading: boolean;
  wishlistIds: Set<string>;
  wishlistProducts: Product[];
  offers: ActiveOffersResponse | null;
  isCartOpen: boolean;
  isSearchOpen: boolean;
  activePopup: 'welcome' | 'exit' | null;
  openCart: () => void;
  closeCart: () => void;
  openSearch: () => void;
  closeSearch: () => void;
  openWelcomePopup: () => void;
  closePopup: () => void;
  refreshUser: () => Promise<void>;
  refreshCart: () => Promise<void>;
  refreshWishlist: () => Promise<void>;
  refreshOffers: () => Promise<void>;
  addToCart: (variantId: string, quantity?: number) => Promise<void>;
  updateCartItem: (itemId: string, quantity: number) => Promise<void>;
  removeCartItem: (itemId: string) => Promise<void>;
  applyCoupon: (code: string) => Promise<void>;
  removeCoupon: () => Promise<void>;
  toggleWishlist: (productId: string) => Promise<void>;
  logout: () => Promise<void>;
  notify: (type: ToastItem['type'], message: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cart, setCart] = useState<CartSummary | null>(null);
  const [cartLoading, setCartLoading] = useState(true);
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());
  const [wishlistProducts, setWishlistProducts] = useState<Product[]>([]);
  const [offers, setOffers] = useState<ActiveOffersResponse | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [activePopup, setActivePopup] = useState<'welcome' | 'exit' | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((type: ToastItem['type'], message: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiRequest<{ user: UserProfile | null }>('/auth/me');
      setUser(res.user);
    } catch {
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const res = await apiRequest<{ cart: CartSummary }>('/cart');
      setCart(res.cart);
    } catch {
      // ignore
    } finally {
      setCartLoading(false);
    }
  }, []);

  const refreshWishlist = useCallback(async () => {
    try {
      const res = await apiRequest<{ items: { productId: string; product: Product }[] }>('/wishlist');
      setWishlistIds(new Set(res.items.map((i) => i.productId)));
      setWishlistProducts(res.items.map((i) => i.product));
    } catch {
      // ignore
    }
  }, []);

  const refreshOffers = useCallback(async () => {
    try {
      const res = await apiRequest<ActiveOffersResponse>('/offers/active');
      setOffers(res);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void refreshUser();
    void refreshCart();
    void refreshWishlist();
    void refreshOffers();
  }, [refreshUser, refreshCart, refreshWishlist, refreshOffers]);

  // Welcome popup after 5s on first visit only + Exit intent on desktop & upward scroll on mobile
  useEffect(() => {
    if (!offers) return;
    const seenWelcome = sessionStorage.getItem('mw_seen_welcome');
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (!seenWelcome && offers.welcomeOffer) {
      timer = setTimeout(() => {
        sessionStorage.setItem('mw_seen_welcome', '1');
        setActivePopup('welcome');
      }, 5000);
    }

    const onMouseLeave = (e: MouseEvent) => {
      if (e.clientY <= 0 && offers.exitIntent && !sessionStorage.getItem('mw_seen_exit')) {
        sessionStorage.setItem('mw_seen_exit', '1');
        setActivePopup('exit');
      }
    };

    let lastY = window.scrollY;
    const onScroll = () => {
      const currentY = window.scrollY;
      if (window.innerWidth < 768 && lastY > 600 && lastY - currentY > 180 && offers.exitIntent && !sessionStorage.getItem('mw_seen_exit')) {
        sessionStorage.setItem('mw_seen_exit', '1');
        setActivePopup('exit');
      }
      lastY = currentY;
    };

    document.addEventListener('mouseleave', onMouseLeave);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener('mouseleave', onMouseLeave);
      window.removeEventListener('scroll', onScroll);
    };
  }, [offers]);

  const addToCart = useCallback(
    async (variantId: string, quantity = 1) => {
      try {
        const res = await apiRequest<{ cart: CartSummary }>('/cart/items', {
          method: 'POST',
          body: JSON.stringify({ variantId, quantity }),
        });
        setCart(res.cart);
        setIsCartOpen(true);
        notify('success', 'Added to your wool bag.');
        void refreshOffers();
      } catch (err) {
        notify('error', err instanceof ApiError ? err.message : 'Unable to add item.');
      }
    },
    [notify, refreshOffers]
  );

  const updateCartItem = useCallback(
    async (itemId: string, quantity: number) => {
      try {
        const res = await apiRequest<{ cart: CartSummary }>(`/cart/items/${itemId}`, {
          method: 'PATCH',
          body: JSON.stringify({ quantity }),
        });
        setCart(res.cart);
      } catch (err) {
        notify('error', err instanceof ApiError ? err.message : 'Unable to update bag.');
      }
    },
    [notify]
  );

  const removeCartItem = useCallback(
    async (itemId: string) => {
      try {
        const res = await apiRequest<{ cart: CartSummary }>(`/cart/items/${itemId}`, {
          method: 'DELETE',
        });
        setCart(res.cart);
        notify('info', 'Item removed from bag.');
      } catch (err) {
        notify('error', err instanceof ApiError ? err.message : 'Unable to remove item.');
      }
    },
    [notify]
  );

  const applyCoupon = useCallback(
    async (code: string) => {
      try {
        const res = await apiRequest<{ cart: CartSummary }>('/cart/coupon', {
          method: 'POST',
          body: JSON.stringify({ code }),
        });
        setCart(res.cart);
        notify('success', `Coupon ${res.cart.couponCode} applied.`);
      } catch (err) {
        notify('error', err instanceof ApiError ? err.message : 'Coupon invalid.');
      }
    },
    [notify]
  );

  const removeCoupon = useCallback(async () => {
    try {
      const res = await apiRequest<{ cart: CartSummary }>('/cart/coupon', { method: 'DELETE' });
      setCart(res.cart);
      notify('info', 'Coupon removed.');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to remove coupon.');
    }
  }, [notify]);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      const saved = wishlistIds.has(productId);
      try {
        if (saved) {
          await apiRequest(`/wishlist/${productId}`, { method: 'DELETE' });
          notify('info', 'Removed from wishlist.');
        } else {
          await apiRequest('/wishlist', { method: 'POST', body: JSON.stringify({ productId }) });
          notify('success', 'Saved to wishlist.');
        }
        await refreshWishlist();
      } catch (err) {
        notify('error', err instanceof ApiError ? err.message : 'Wishlist update failed.');
      }
    },
    [wishlistIds, notify, refreshWishlist]
  );

  const logout = useCallback(async () => {
    await apiRequest('/auth/logout', { method: 'POST' });
    setUser(null);
    await refreshCart();
    await refreshWishlist();
    notify('info', 'Signed out.');
  }, [notify, refreshCart, refreshWishlist]);

  return (
    <StoreContext.Provider
      value={{
        user,
        authLoading,
        cart,
        cartLoading,
        wishlistIds,
        wishlistProducts,
        offers,
        isCartOpen,
        isSearchOpen,
        activePopup,
        openCart: () => setIsCartOpen(true),
        closeCart: () => setIsCartOpen(false),
        openSearch: () => setIsSearchOpen(true),
        closeSearch: () => setIsSearchOpen(false),
        openWelcomePopup: () => setActivePopup('welcome'),
        closePopup: () => setActivePopup(null),
        refreshUser,
        refreshCart,
        refreshWishlist,
        refreshOffers,
        addToCart,
        updateCartItem,
        removeCartItem,
        applyCoupon,
        removeCoupon,
        toggleWishlist,
        logout,
        notify,
      }}
    >
      {children}
      {/* Global Toasts */}
      <div className="fixed top-20 right-4 z-[60] flex flex-col gap-2 max-w-sm pointer-events-none" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto px-4 py-3 rounded-md shadow-lg border text-sm font-medium flex items-center gap-2 ${
              t.type === 'error'
                ? 'bg-error text-on-error border-error'
                : t.type === 'success'
                  ? 'bg-charcoal text-on-charcoal border-accent/40'
                  : 'bg-surface text-on-surface border-outline-variant'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {t.type === 'error' ? 'error' : t.type === 'success' ? 'check_circle' : 'info'}
            </span>
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
