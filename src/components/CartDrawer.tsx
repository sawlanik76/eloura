import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { SafeImage } from './SafeImage';

export function CartDrawer() {
  const { cart, isCartOpen, closeCart, updateCartItem, removeCartItem, applyCoupon, removeCoupon } = useStore();
  const [couponInput, setCouponInput] = useState('');
  const [applying, setApplying] = useState(false);
  const navigate = useNavigate();

  if (!isCartOpen) return null;

  const handleCouponSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setApplying(true);
    await applyCoupon(couponInput.trim());
    setApplying(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-charcoal/55" role="dialog" aria-modal="true" aria-label="Shopping Bag">
      <div className="fixed inset-0" onClick={closeCart} aria-hidden="true" />
      <aside className="relative z-10 w-full max-w-md bg-surface h-full flex flex-col justify-between shadow-2xl">
        {/* Top */}
        <div className="p-6 border-b border-outline-variant flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-[22px] font-semibold text-on-surface">
              Your Wool Bag ({cart?.itemCount ?? 0})
            </h2>
            <button
              type="button"
              onClick={closeCart}
              aria-label="Close cart drawer"
              className="inline-flex items-center justify-center min-w-[48px] min-h-[48px] rounded-full text-on-surface hover:bg-surface-warm"
            >
              <span className="material-symbols-outlined text-[22px]">close</span>
            </button>
          </div>

          {cart && cart.itemCount > 0 && (
            <div className="bg-surface-warm border border-outline-variant rounded-md p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between text-[12px] font-medium text-on-surface">
                {cart.freeShippingRemainingInr === 0 ? (
                  <span className="text-success font-semibold">Unlocked Free Pan-India Express Shipping</span>
                ) : (
                  <span>
                    Add <strong className="tabular-nums text-primary">₹{cart.freeShippingRemainingInr.toLocaleString('en-IN')}</strong> more for Free Express Shipping
                  </span>
                )}
                <span className="tabular-nums text-on-surface-variant">{cart.freeShippingProgressPercent}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-secondary overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-200"
                  style={{ width: `${cart.freeShippingProgressPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Items list */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-3">
          {!cart || cart.items.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-12 gap-4">
              <span className="material-symbols-outlined text-[48px] text-outline">shopping_bag</span>
              <div>
                <p className="font-headline text-[20px] text-on-surface">Your wool bag is empty</p>
                <p className="text-sm text-on-surface-variant mt-1">
                  Explore 100% pure Himalayan merino sweaters, shawls, and cardigans.
                </p>
              </div>
              <Link
                to="/shop"
                onClick={closeCart}
                className="inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-md bg-primary text-on-primary font-label text-sm font-semibold"
              >
                Browse Woolens
              </Link>
            </div>
          ) : (
            cart.items.map((item) => (
              <div
                key={item.id}
                className="flex gap-3 p-3.5 rounded-md bg-surface-warm border border-outline-variant"
              >
                <Link to={`/product/${item.slug}`} onClick={closeCart} className="w-20 h-24 rounded-sm overflow-hidden shrink-0 bg-surface-container">
                  <SafeImage src={item.image} alt={item.name} className="w-full h-full object-cover" />
                </Link>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Link to={`/product/${item.slug}`} onClick={closeCart} className="font-title text-[14px] font-semibold text-on-surface hover:text-primary truncate">
                        {item.name}
                      </Link>
                      <button
                        type="button"
                        onClick={() => void removeCartItem(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="text-outline hover:text-error p-1"
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </div>
                    <p className="text-[12px] text-on-surface-variant">
                      {item.colorName} · Size {item.size}
                    </p>
                    {item.onlyNLeft && (
                      <p className="text-[11px] font-semibold text-primary mt-0.5">
                        Only {item.onlyNLeft} left in stock
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between mt-2">
                    <div className="inline-flex items-center border border-outline-variant rounded-sm bg-surface">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => void updateCartItem(item.id, item.quantity - 1)}
                        className="w-9 h-9 inline-flex items-center justify-center text-on-surface hover:bg-surface-warm"
                      >
                        -
                      </button>
                      <span className="px-2.5 text-sm font-semibold tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => void updateCartItem(item.id, item.quantity + 1)}
                        className="w-9 h-9 inline-flex items-center justify-center text-on-surface hover:bg-surface-warm"
                      >
                        +
                      </button>
                    </div>
                    <span className="font-title text-[15px] font-semibold text-primary tabular-nums">
                      ₹{item.lineTotalInr.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer totals from server */}
        {cart && cart.items.length > 0 && (
          <div className="border-t border-outline-variant p-6 bg-surface flex flex-col gap-3">
            {cart.couponCode ? (
              <div className="flex items-center justify-between px-3 py-2 rounded-sm bg-secondary-container text-on-secondary-container text-xs">
                <span>
                  Applied <strong>{cart.couponCode}</strong> (-₹{cart.discountInr.toLocaleString('en-IN')})
                </span>
                <button type="button" onClick={() => void removeCoupon()} className="text-primary font-semibold hover:underline">
                  Remove
                </button>
              </div>
            ) : (
              <form onSubmit={handleCouponSubmit} className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Promo code (e.g. WARM15)"
                  className="flex-1 min-h-[44px] px-3 rounded-md bg-surface-warm border border-outline-variant text-sm"
                />
                <button
                  type="submit"
                  disabled={applying}
                  className="min-h-[44px] px-4 rounded-md bg-secondary text-on-secondary font-label text-xs font-semibold hover:bg-surface-container-high"
                >
                  Apply
                </button>
              </form>
            )}

            <div className="flex flex-col gap-1.5 text-sm">
              <div className="flex justify-between text-on-surface-variant">
                <span>Subtotal</span>
                <span className="tabular-nums">₹{cart.subtotalInr.toLocaleString('en-IN')}</span>
              </div>
              {cart.discountInr > 0 && (
                <div className="flex justify-between text-success">
                  <span>Discount ({cart.couponCode})</span>
                  <span className="tabular-nums">-₹{cart.discountInr.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between text-on-surface-variant">
                <span>Estimated GST</span>
                <span className="tabular-nums">₹{cart.gstInr.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-on-surface-variant">
                <span>Shipping</span>
                <span className="tabular-nums">
                  {cart.shippingInr === 0 ? 'FREE' : `₹${cart.shippingInr.toLocaleString('en-IN')}`}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-outline-variant font-title text-base font-semibold text-primary">
                <span>Grand Total</span>
                <span className="tabular-nums">₹{cart.grandTotalInr.toLocaleString('en-IN')}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                closeCart();
                navigate('/checkout');
              }}
              className="w-full min-h-[48px] px-6 py-3 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
