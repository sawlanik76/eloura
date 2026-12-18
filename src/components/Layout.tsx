import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import type { Category } from '../types/api';
import { useStore } from '../context/StoreContext';
import { CartDrawer } from './CartDrawer';
import { SearchModal } from './SearchModal';
import { OfferPopups } from './OfferPopups';

function formatCountdown(endsAtIso?: string | null): string {
  if (!endsAtIso) return 'Limited Winter Offer';
  const diff = Math.max(0, new Date(endsAtIso).getTime() - Date.now());
  const hrs = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  return `Ends in ${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

export function Layout({ children }: { children: ReactNode }) {
  const { user, cart, wishlistIds, offers, openCart, openSearch, applyCoupon } = useStore();
  const [countdownText, setCountdownText] = useState('');
  const [footerCategories, setFooterCategories] = useState<Category[]>([]);
  const location = useLocation();

  useEffect(() => {
    apiRequest<{ categories: Category[] }>('/categories')
      .then((res) => setFooterCategories(res.categories))
      .catch(() => {});
  }, [location.pathname]);

  useEffect(() => {
    if (!offers?.winterBar?.endsAt) return;
    setCountdownText(formatCountdown(offers.winterBar.endsAt));
    const interval = setInterval(() => {
      setCountdownText(formatCountdown(offers.winterBar?.endsAt));
    }, 1000);
    return () => clearInterval(interval);
  }, [offers?.winterBar?.endsAt]);

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  const whatsappUrl = offers?.whatsappStylist
    ? `https://wa.me/${offers.whatsappStylist.phone.replace(/\D/g, '')}?text=${encodeURIComponent(offers.whatsappStylist.prefillText)}`
    : 'https://wa.me/919876543210';

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* 1. Winter-Sale Countdown Banner (server-controlled) */}
      {offers?.winterBar && (
        <div className="bg-primary text-on-primary px-4 sm:px-8 py-2 flex items-center justify-center gap-2 sm:gap-3 text-center">
          <span className="material-symbols-outlined text-[18px] text-accent shrink-0" aria-hidden="true">
            ac_unit
          </span>
          <p className="font-label text-[12px] font-semibold">
            <span>{offers.winterBar.title}</span>
            {offers.winterBar.endsAt && (
              <>
                <span className="mx-2 opacity-60 hidden sm:inline">|</span>
                <span className="font-mono text-[12px] tabular-nums block sm:inline">
                  {countdownText}
                </span>
              </>
            )}
          </p>
        </div>
      )}

      {/* Abandoned-cart reminder bar (server-decided) */}
      {offers?.abandonedCartBar && location.pathname !== '/checkout' && (
        <div className="bg-secondary-container text-on-secondary-container border-b border-outline-variant px-4 py-2 flex flex-wrap items-center justify-center gap-3 text-xs">
          <span>{offers.abandonedCartBar.message}</span>
          <button
            type="button"
            onClick={async () => {
              await applyCoupon(offers.abandonedCartBar!.couponCode);
              openCart();
            }}
            className="font-semibold text-primary underline"
          >
            Apply {offers.abandonedCartBar.couponCode} & Open Bag
          </button>
        </div>
      )}

      {/* 2. Header */}
      <header className="sticky top-0 z-30 bg-surface border-b border-outline-variant">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-3 sm:py-4 flex items-center justify-between gap-4 sm:gap-8">
          <Link to="/" className="flex items-center gap-3 shrink-0">
            <img
              src="/src/assets/images/eloura_brand_logo_1797405464957.jpg"
              alt="Eloura — Made by Mother logo"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover border border-outline-variant shadow-xs shrink-0"
            />
            <div className="flex flex-col">
              <span className="font-headline text-[20px] sm:text-[22px] font-semibold text-primary leading-none whitespace-nowrap">
                Eloura
              </span>
              <span className="font-label text-[10px] sm:text-[11px] font-semibold text-on-surface-variant whitespace-nowrap truncate max-w-[155px] sm:max-w-none mt-0.5">
                Made by Mother · Handmade &amp; Academy
              </span>
            </div>
          </Link>

          <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-6">
            <Link
              to="/"
              className={`font-label text-[14px] font-semibold whitespace-nowrap shrink-0 hover:text-primary transition-colors ${isActive('/') ? 'text-primary' : 'text-on-surface'}`}
            >
              Home
            </Link>
            <Link
              to="/shop"
              className={`font-label text-[14px] font-semibold whitespace-nowrap shrink-0 hover:text-primary transition-colors ${isActive('/shop') ? 'text-primary' : 'text-on-surface'}`}
            >
              Shop
            </Link>
            <Link
              to="/about"
              className={`font-label text-[14px] font-semibold whitespace-nowrap shrink-0 hover:text-primary transition-colors ${isActive('/about') ? 'text-primary' : 'text-on-surface'}`}
            >
              Our Craft
            </Link>
            <Link
              to="/blog"
              className={`font-label text-[14px] font-semibold whitespace-nowrap shrink-0 hover:text-primary transition-colors ${isActive('/blog') ? 'text-primary' : 'text-on-surface'}`}
            >
              Journal
            </Link>
            <Link
              to="/track"
              className={`font-label text-[14px] font-semibold whitespace-nowrap shrink-0 hover:text-primary transition-colors ${isActive('/track') ? 'text-primary' : 'text-on-surface'}`}
            >
              Track Order
            </Link>
            <Link
              to="/contact"
              className={`font-label text-[14px] font-semibold whitespace-nowrap shrink-0 hover:text-primary transition-colors ${isActive('/contact') ? 'text-primary' : 'text-on-surface'}`}
            >
              Contact
            </Link>
          </nav>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              aria-label="Search store"
              onClick={openSearch}
              className="inline-flex items-center justify-center min-w-[48px] min-h-[48px] rounded-full text-on-surface hover:bg-surface-warm transition-colors"
            >
              <span className="material-symbols-outlined text-[22px]">search</span>
            </button>
            <Link
              to="/wishlist"
              aria-label="Wishlist"
              className="relative inline-flex items-center justify-center min-w-[48px] min-h-[48px] rounded-full text-on-surface hover:bg-surface-warm transition-colors"
            >
              <span className="material-symbols-outlined text-[22px]">favorite</span>
              {wishlistIds.size > 0 && (
                <span className="absolute top-1.5 right-1.5 inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-secondary text-on-secondary text-[10px] font-semibold tabular-nums">
                  {wishlistIds.size}
                </span>
              )}
            </Link>
            <Link
              to={user ? '/account' : '/login'}
              aria-label={user ? 'My Account' : 'Sign in with OTP'}
              className="inline-flex items-center justify-center min-w-[48px] min-h-[48px] rounded-full text-on-surface hover:bg-surface-warm transition-colors"
            >
              <span className="material-symbols-outlined text-[22px]">person</span>
            </Link>
            {user && ['owner', 'staff'].includes(user.role) && (
              <Link
                to="/admin"
                className="hidden sm:inline-flex items-center justify-center min-h-[40px] px-3 rounded-md bg-secondary text-on-secondary font-label text-xs font-semibold hover:bg-surface-container-high whitespace-nowrap"
              >
                Admin
              </Link>
            )}
            <button
              type="button"
              aria-label="Open shopping bag"
              onClick={openCart}
              className="relative inline-flex items-center justify-center min-w-[48px] min-h-[48px] rounded-full text-on-surface hover:bg-surface-warm transition-colors"
            >
              <span className="material-symbols-outlined text-[22px]">shopping_bag</span>
              <span className="absolute top-1.5 right-1.5 inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-primary text-on-primary font-label text-[11px] font-semibold tabular-nums">
                {cart?.itemCount ?? 0}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col">{children}</main>

      {/* Footer */}
      <footer className="bg-charcoal text-on-charcoal pb-24 lg:pb-8">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <img
                src="/src/assets/images/eloura_brand_logo_1797405464957.jpg"
                alt="Eloura — Made by Mother logo"
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover border border-accent/40 shrink-0"
              />
              <div>
                <span className="font-headline text-[22px] font-semibold block leading-none">Eloura</span>
                <span className="font-label text-[12px] font-semibold text-accent">Made by Mother</span>
              </div>
            </div>
            <p className="font-body text-[12px] text-secondary mt-1">
              Handmade sweaters for kids to adults &amp; Learning Academy for hand knitting sweaters.
            </p>
            <p className="font-body text-[11px] text-secondary/85">
              15/25 Soron Katra Road, Kothi Meena Bazaar, Shahganj, Agra, Uttar Pradesh 282010
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-3 text-xs text-secondary">
              <a
                href="https://instagram.com/eloura"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-accent transition-colors"
              >
                Instagram · @eloura
              </a>
              <span aria-hidden="true" className="opacity-40">/</span>
              <a
                href="https://facebook.com/eloura"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-accent transition-colors"
              >
                Facebook · @eloura
              </a>
            </div>
            <div className="pt-1">
              <Link to="/admin" className="text-xs text-accent hover:underline">
                Staff &amp; Owner Portal
              </Link>
            </div>
          </div>
          <div className="flex flex-col gap-2 text-[13px]">
            <span className="font-label text-[12px] font-semibold text-accent">Collections</span>
            {footerCategories.length > 0 ? (
              footerCategories.slice(0, 6).map((cat) => (
                <Link
                  key={cat.id}
                  to={`/shop?category=${cat.slug}`}
                  className="text-secondary hover:text-on-charcoal"
                >
                  {cat.name}
                </Link>
              ))
            ) : (
              <>
                <Link to="/shop?category=sweaters" className="text-secondary hover:text-on-charcoal">Sweaters &amp; Pullovers</Link>
                <Link to="/shop?category=cardigans" className="text-secondary hover:text-on-charcoal">Merino Cardigans</Link>
                <Link to="/shop?category=shawls" className="text-secondary hover:text-on-charcoal">Shawls &amp; Stoles</Link>
                <Link to="/shop?category=kids-winterwear" className="text-secondary hover:text-on-charcoal">Kids Winterwear</Link>
              </>
            )}
          </div>
          <div className="flex flex-col gap-2 text-[13px]">
            <span className="font-label text-[12px] font-semibold text-accent">Our Craft &amp; Academy</span>
            <Link to="/about" className="text-secondary hover:text-on-charcoal">Made by Mother Story</Link>
            <Link to="/about#academy" className="text-secondary hover:text-on-charcoal">Hand-Knitting Academy</Link>
            <Link to="/blog" className="text-secondary hover:text-on-charcoal">Wool Care &amp; Journal</Link>
            <Link to="/contact" className="text-secondary hover:text-on-charcoal">Bespoke Knitting Inquiry</Link>
          </div>
          <div className="flex flex-col gap-2 text-[13px]">
            <span className="font-label text-[12px] font-semibold text-accent">Customer Care</span>
            <Link to="/track" className="text-secondary hover:text-on-charcoal">Track Your Order</Link>
            <Link to="/account" className="text-secondary hover:text-on-charcoal">My Account &amp; Loyalty</Link>
            <Link to="/wishlist" className="text-secondary hover:text-on-charcoal">Saved Wishlist</Link>
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="text-secondary hover:text-on-charcoal">
              WhatsApp · @eloura
            </a>
          </div>
        </div>
        <div className="border-t border-outline/30">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[12px] text-secondary">
            <span>© 2026 Eloura — Made by Mother. All rights reserved.</span>
            <span>Official Handle: @eloura · Shahganj, Agra, Uttar Pradesh 282010</span>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Button */}
      <a
        href={whatsappUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with Eloura on WhatsApp"
        className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-30 inline-flex items-center gap-2 min-h-[48px] px-4 py-3 rounded-full bg-whatsapp text-on-whatsapp shadow-lg hover:opacity-95 transition-opacity"
      >
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">chat</span>
        <span className="font-label text-[12px] font-semibold hidden sm:inline">WhatsApp Stylist</span>
      </a>

      {/* Mobile Sticky Bottom Nav (<= 15% mobile height) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface border-t border-outline-variant grid grid-cols-5 h-16"
      >
        <Link to="/" className={`flex flex-col items-center justify-center text-[11px] font-medium ${isActive('/') ? 'text-primary' : 'text-on-surface-variant'}`}>
          <span className="material-symbols-outlined text-[22px]">home</span>
          <span>Home</span>
        </Link>
        <Link to="/shop" className={`flex flex-col items-center justify-center text-[11px] font-medium ${isActive('/shop') ? 'text-primary' : 'text-on-surface-variant'}`}>
          <span className="material-symbols-outlined text-[22px]">storefront</span>
          <span>Shop</span>
        </Link>
        <button type="button" onClick={openSearch} className="flex flex-col items-center justify-center text-[11px] font-medium text-on-surface-variant">
          <span className="material-symbols-outlined text-[22px]">search</span>
          <span>Search</span>
        </button>
        <button type="button" onClick={openCart} className="relative flex flex-col items-center justify-center text-[11px] font-medium text-on-surface-variant">
          <span className="material-symbols-outlined text-[22px]">shopping_bag</span>
          <span>Bag ({cart?.itemCount ?? 0})</span>
        </button>
        <Link to={user ? '/account' : '/login'} className={`flex flex-col items-center justify-center text-[11px] font-medium ${isActive('/account') || isActive('/login') ? 'text-primary' : 'text-on-surface-variant'}`}>
          <span className="material-symbols-outlined text-[22px]">person</span>
          <span>Account</span>
        </Link>
      </nav>

      <CartDrawer />
      <SearchModal />
      <OfferPopups />
    </div>
  );
}
