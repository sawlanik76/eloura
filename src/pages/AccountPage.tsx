import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import { useStore } from '../context/StoreContext';
import type { Order } from '../types/api';
import {
  AccountAddressesSection,
  AccountOrdersSection,
  AccountOverviewSection,
  AccountPreferencesSection,
  AccountProfileSection,
  AccountReturnsSection,
  AccountRewardsSection,
  AccountSecuritySection,
  AccountSupportSection,
  AccountTrackingSection,
  AccountWishlistSection,
} from '../components/account/AccountSections';

const SHOPPING_NAV = [
  { label: 'Overview', to: '/account', match: (p: string) => p === '/account' || p === '/account/' },
  { label: 'My Orders', to: '/account/orders', match: (p: string) => p.startsWith('/account/orders') },
  { label: 'Track Order', to: '/account/tracking', match: (p: string) => p.startsWith('/account/tracking') },
  { label: 'Returns & Exchanges', to: '/account/returns', match: (p: string) => p.startsWith('/account/returns') },
  { label: 'Wishlist', to: '/account/wishlist', match: (p: string) => p.startsWith('/account/wishlist') },
  { label: 'Rewards', to: '/account/rewards', match: (p: string) => p.startsWith('/account/rewards') },
];

const ACCOUNT_NAV = [
  { label: 'Personal Details', to: '/account/profile', match: (p: string) => p.startsWith('/account/profile') },
  { label: 'Saved Addresses', to: '/account/addresses', match: (p: string) => p.startsWith('/account/addresses') },
  { label: 'Login & Security', to: '/account/security', match: (p: string) => p.startsWith('/account/security') },
  { label: 'Preferences', to: '/account/preferences', match: (p: string) => p.startsWith('/account/preferences') },
  { label: 'Help & Support', to: '/account/support', match: (p: string) => p.startsWith('/account/support') },
];

export function AccountPage() {
  const { user, authLoading, logout, notify } = useStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);

  const loadOrders = useCallback(async () => {
    if (!user) return;
    setOrdersLoading(true);
    try {
      const res = await apiRequest<{ orders: Order[] }>('/orders');
      setOrders(res.orders || []);
    } catch {
      setOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/login', { replace: true, state: { from: location.pathname } });
    }
  }, [authLoading, user, navigate, location.pathname]);

  useEffect(() => {
    if (user) void loadOrders();
  }, [user, loadOrders]);

  if (authLoading || !user) {
    return (
      <div className="max-w-[1200px] mx-auto w-full px-4 sm:px-8 py-12">
        <div className="h-16 w-72 rounded-lg bg-surface-warm animate-pulse mb-6" />
        <div className="h-96 rounded-xl bg-surface-warm animate-pulse" />
      </div>
    );
  }

  const path = location.pathname;
  const firstName = user.name.trim().split(/\s+/)[0] || 'Patron';
  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'E';

  const orderDetailMatch = path.match(/^\/account\/orders\/([^/]+)$/);
  const selectedOrderId = orderDetailMatch ? orderDetailMatch[1] : undefined;

  const allNav = [...SHOPPING_NAV, ...ACCOUNT_NAV];
  const activeItem = allNav.find((n) => n.match(path)) || SHOPPING_NAV[0];

  const handleSignOut = async () => {
    await logout();
    notify('info', 'You have been signed out.');
    navigate('/');
  };

  return (
    <div className="bg-surface-warm/50 flex-1">
      <div className="max-w-[1200px] mx-auto w-full px-4 sm:px-8 py-6 sm:py-10 flex flex-col gap-6 sm:gap-8">
        {/* Breadcrumb & Greeting Header */}
        <div className="flex flex-col gap-4 border-b border-outline-variant pb-6">
          <nav aria-label="Breadcrumb" className="text-xs text-on-surface-variant flex items-center gap-1.5">
            <Link to="/" className="hover:text-primary">Home</Link>
            <span>/</span>
            <Link to="/account" className="hover:text-primary">My Account</Link>
            {activeItem.to !== '/account' && (
              <>
                <span>/</span>
                <span className="text-on-surface font-medium">{activeItem.label}</span>
              </>
            )}
          </nav>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-secondary border border-outline-variant text-primary font-display text-[22px] font-semibold flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div>
                <h1 className="font-display text-[28px] sm:text-[34px] font-semibold text-on-surface leading-tight">
                  Welcome back, {firstName}.
                </h1>
                <p className="text-[14px] text-on-surface-variant mt-0.5">Your personal Eloura space.</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {['owner', 'staff'].includes(user.role) && (
                <Link
                  to="/admin"
                  className="px-4 py-2 rounded-lg bg-secondary text-on-secondary text-xs font-semibold hover:bg-surface-container-high"
                >
                  Open Admin Console
                </Link>
              )}
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="px-4 py-2 rounded-lg border border-outline-variant bg-surface text-xs font-semibold text-primary hover:bg-surface-warm cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Horizontal Pill Navigation */}
        <div className="lg:hidden flex gap-2 overflow-x-auto pb-2 -mx-4 px-4">
          {allNav.map((item) => {
            const active = item.match(path);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                  active
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-surface text-on-surface border-outline-variant'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        {/* Two-column Desktop Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Persistent Desktop Sidebar */}
          <aside className="hidden lg:flex lg:col-span-3 flex-col gap-5 sticky top-24">
            <div className="flex flex-col gap-1">
              <div className="px-3 pb-1 text-[11px] font-label font-semibold uppercase tracking-wider text-on-surface-variant">
                Shopping
              </div>
              {SHOPPING_NAV.map((item) => {
                const active = item.match(path);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`px-3.5 py-2.5 rounded-lg text-[14px] font-medium transition-colors ${
                      active
                        ? 'bg-primary text-on-primary font-semibold'
                        : 'text-on-surface hover:bg-surface-warm'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>

            <div className="border-t border-outline-variant pt-4 flex flex-col gap-1">
              <div className="px-3 pb-1 text-[11px] font-label font-semibold uppercase tracking-wider text-on-surface-variant">
                My Account
              </div>
              {ACCOUNT_NAV.map((item) => {
                const active = item.match(path);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`px-3.5 py-2.5 rounded-lg text-[14px] font-medium transition-colors ${
                      active
                        ? 'bg-primary text-on-primary font-semibold'
                        : 'text-on-surface hover:bg-surface-warm'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </aside>

          {/* Main Account Content Pane */}
          <section className="lg:col-span-9 min-w-0">
            {ordersLoading && (path === '/account' || path.startsWith('/account/orders') || path.startsWith('/account/tracking') || path.startsWith('/account/returns')) ? (
              <div className="h-64 rounded-xl bg-surface border border-outline-variant animate-pulse" />
            ) : path.startsWith('/account/orders') ? (
              <AccountOrdersSection orders={orders} selectedOrderId={selectedOrderId} onReload={loadOrders} />
            ) : path.startsWith('/account/tracking') ? (
              <AccountTrackingSection orders={orders} />
            ) : path.startsWith('/account/returns') ? (
              <AccountReturnsSection orders={orders} onReload={loadOrders} />
            ) : path.startsWith('/account/wishlist') ? (
              <AccountWishlistSection />
            ) : path.startsWith('/account/rewards') ? (
              <AccountRewardsSection user={user} />
            ) : path.startsWith('/account/profile') ? (
              <AccountProfileSection user={user} />
            ) : path.startsWith('/account/addresses') ? (
              <AccountAddressesSection user={user} />
            ) : path.startsWith('/account/security') ? (
              <AccountSecuritySection />
            ) : path.startsWith('/account/preferences') ? (
              <AccountPreferencesSection user={user} />
            ) : path.startsWith('/account/support') ? (
              <AccountSupportSection />
            ) : (
              <AccountOverviewSection user={user} orders={orders} />
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
