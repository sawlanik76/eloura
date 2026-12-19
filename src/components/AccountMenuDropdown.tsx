import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';

export function AccountMenuDropdown() {
  const { user, logout, notify } = useStore();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const firstName = user?.name?.trim().split(/\s+/)[0] || 'Patron';

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const handleMouseEnter = () => {
    clearCloseTimer();
    setOpen(true);
  };

  const handleMouseLeave = () => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => setOpen(false), 140);
  };

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
      clearCloseTimer();
    };
  }, []);

  const handleSignOut = async () => {
    setOpen(false);
    await logout();
    notify('info', 'You have been signed out.');
    navigate('/');
  };

  const shoppingLinks = [
    { label: 'My Account', to: '/account', icon: 'person' },
    { label: 'My Orders', to: '/account/orders', icon: 'inventory_2' },
    { label: 'Track Order', to: '/account/tracking', icon: 'local_shipping' },
    { label: 'Returns & Exchanges', to: '/account/returns', icon: 'autorenew' },
    { label: 'My Wishlist', to: '/account/wishlist', icon: 'favorite' },
  ];

  const accountLinks = [
    { label: 'Saved Addresses', to: '/account/addresses', icon: 'location_on' },
    { label: 'Rewards & Loyalty', to: '/account/rewards', icon: 'redeem' },
    { label: 'Account Settings', to: '/account/profile', icon: 'settings' },
    { label: 'Help & Support', to: '/account/support', icon: 'support_agent' },
  ];

  return (
    <div
      ref={containerRef}
      className="relative"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        type="button"
        aria-label={user ? 'My Account menu' : 'Sign in or register menu'}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => {
          // On desktop navigate on second click or directly toggle on mobile
          if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
            setOpen(false);
            navigate(user ? '/account' : '/login');
          } else {
            setOpen((v) => !v);
          }
        }}
        className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-[48px] sm:min-h-[48px] rounded-full transition-colors cursor-pointer ${
          open ? 'bg-secondary text-primary' : 'text-on-surface hover:bg-surface-warm'
        }`}
      >
        <span className="material-symbols-outlined text-[22px]">person</span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full pt-2 w-[276px] sm:w-[290px] z-50"
        >
          <div className="bg-surface rounded-xl border border-outline-variant shadow-[0_18px_48px_-12px_rgba(43,43,43,0.18)] overflow-hidden">
            {user ? (
              <>
                <div className="px-5 py-4 border-b border-outline-variant bg-surface-warm/60">
                  <div className="text-[11px] font-label font-semibold tracking-wider uppercase text-on-surface-variant">
                    Welcome to Eloura
                  </div>
                  <div className="font-display text-[20px] font-semibold text-on-surface mt-0.5 leading-snug">
                    Hello, {firstName}!
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-primary mt-1.5">
                    <span className="text-[13px]" aria-hidden="true">✦</span>
                    <span className="tabular-nums">{user.loyaltyPoints} Wool Loyalty Points</span>
                  </div>
                </div>

                <div className="py-1.5">
                  {shoppingLinks.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      role="menuitem"
                      onClick={() => setOpen(false)}
                      className="px-5 py-2.5 flex items-center justify-between gap-3 text-[14px] text-on-surface hover:bg-surface-warm transition-colors"
                    >
                      <span className="flex items-center gap-3">
                        <span className="material-symbols-outlined text-[19px] text-on-surface-variant">
                          {item.icon}
                        </span>
                        <span className="font-medium">{item.label}</span>
                      </span>
                      <span className="material-symbols-outlined text-[16px] text-outline">
                        chevron_right
                      </span>
                    </Link>
                  ))}
                </div>

                <div className="border-t border-outline-variant py-1.5">
                  {accountLinks.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      role="menuitem"
                      onClick={() => setOpen(false)}
                      className="px-5 py-2.5 flex items-center gap-3 text-[14px] text-on-surface hover:bg-surface-warm transition-colors"
                    >
                      <span className="material-symbols-outlined text-[19px] text-on-surface-variant">
                        {item.icon}
                      </span>
                      <span className="font-medium">{item.label}</span>
                    </Link>
                  ))}
                </div>

                <div className="border-t border-outline-variant py-1.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void handleSignOut()}
                    className="w-full text-left px-5 py-2.5 flex items-center gap-3 text-[14px] font-semibold text-primary hover:bg-primary/5 transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[19px]">logout</span>
                    <span>Sign Out</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="px-5 py-4 border-b border-outline-variant bg-surface-warm/60">
                  <div className="font-display text-[19px] font-semibold text-on-surface">
                    Welcome to Eloura
                  </div>
                  <p className="text-[12px] text-on-surface-variant mt-0.5">
                    Sign in to track orders, save favourites &amp; earn wool rewards.
                  </p>
                  <Link
                    to="/login"
                    role="menuitem"
                    onClick={() => setOpen(false)}
                    className="mt-3 w-full min-h-[42px] rounded-lg bg-primary text-on-primary text-[13px] font-semibold inline-flex items-center justify-center hover:opacity-95"
                  >
                    Login / Register
                  </Link>
                </div>

                <div className="py-1.5">
                  {[
                    { label: 'Track Order', to: '/track', icon: 'local_shipping' },
                    { label: 'My Wishlist', to: '/wishlist', icon: 'favorite' },
                    { label: 'Help & Support', to: '/contact', icon: 'support_agent' },
                  ].map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      role="menuitem"
                      onClick={() => setOpen(false)}
                      className="px-5 py-2.5 flex items-center justify-between gap-3 text-[14px] text-on-surface hover:bg-surface-warm transition-colors"
                    >
                      <span className="flex items-center gap-3">
                        <span className="material-symbols-outlined text-[19px] text-on-surface-variant">
                          {item.icon}
                        </span>
                        <span className="font-medium">{item.label}</span>
                      </span>
                      <span className="material-symbols-outlined text-[16px] text-outline">
                        chevron_right
                      </span>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
