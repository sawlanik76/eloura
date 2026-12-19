import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, ApiError } from '../../lib/api';
import { useStore } from '../../context/StoreContext';
import type { Address, Order, UserProfile } from '../../types/api';
import { SafeImage } from '../SafeImage';
import { MfaSecurityCard } from '../MfaSecurityCard';

const STATUS_STEPS = ['Placed', 'Confirmed', 'Packed', 'Shipped', 'Out for delivery', 'Delivered'];

function formatInr(n: number) {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

export function statusBadge(status: string) {
  const s = status.toLowerCase();
  if (s === 'delivered') return 'bg-emerald-100 text-emerald-800 border-emerald-200';
  if (s === 'cancelled' || s === 'refunded' || s === 'returned') return 'bg-red-50 text-red-700 border-red-200';
  if (s === 'shipped' || s === 'out for delivery') return 'bg-amber-100 text-amber-900 border-amber-200';
  return 'bg-surface-warm text-on-surface border-outline-variant';
}

/* 1. OVERVIEW */
export function AccountOverviewSection({ user, orders }: { user: UserProfile; orders: Order[] }) {
  const activeShipment = orders.find((o) => ['Confirmed', 'Packed', 'Shipped', 'Out for delivery'].includes(o.status));
  const recentOrders = orders.slice(0, 3);

  const quickLinks = [
    { title: 'My Orders', sub: 'View order history', icon: 'inventory_2', to: '/account/orders' },
    { title: 'Track Order', sub: 'Delivery updates', icon: 'local_shipping', to: '/account/tracking' },
    { title: 'My Wishlist', sub: 'Your favourites', icon: 'favorite', to: '/account/wishlist' },
    { title: 'Returns', sub: 'Manage requests', icon: 'autorenew', to: '/account/returns' },
    { title: 'Addresses', sub: 'Delivery locations', icon: 'location_on', to: '/account/addresses' },
    { title: 'Need Help?', sub: "We're here for you", icon: 'support_agent', to: '/account/support' },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Burgundy Rewards Hero Card */}
      <div className="rounded-xl bg-primary text-on-primary p-6 sm:p-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-label font-semibold uppercase tracking-[0.12em] text-white/75">
            Eloura Rewards
          </div>
          <div className="font-display text-[30px] sm:text-[34px] font-semibold mt-1 tabular-nums leading-tight">
            {user.loyaltyPoints} Wool Points
          </div>
          <p className="text-[13px] text-white/85 mt-1">A little warmth with every purchase.</p>
        </div>
        <Link
          to="/account/rewards"
          className="px-4 py-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[13px] font-semibold transition-colors"
        >
          View Rewards →
        </Link>
      </div>

      {/* Quick Access 2x3 Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {quickLinks.map((card) => (
          <Link
            key={card.to}
            to={card.to}
            className="bg-surface rounded-xl border border-outline-variant hover:border-primary/60 p-4 sm:p-5 flex flex-col gap-1.5 transition-colors group"
          >
            <span className="material-symbols-outlined text-[22px] text-primary">{card.icon}</span>
            <div className="font-title text-[16px] font-semibold text-on-surface group-hover:text-primary transition-colors mt-1">
              {card.title}
            </div>
            <div className="text-[13px] text-on-surface-variant">{card.sub}</div>
          </Link>
        ))}
      </div>

      {/* Active Shipment Banner */}
      {activeShipment && (
        <div className="bg-surface rounded-xl border border-outline-variant p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-[24px] text-primary mt-0.5">local_shipping</span>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                Active Shipment
              </div>
              <div className="font-semibold text-[15px] text-on-surface">
                Order {activeShipment.orderNumber} · {activeShipment.status}
              </div>
              <div className="text-[12px] text-on-surface-variant mt-0.5">
                {activeShipment.courierPartner || 'Eloura Dispatch'}
                {activeShipment.trackingNumber ? ` · AWB: ${activeShipment.trackingNumber}` : ''}
              </div>
            </div>
          </div>
          <Link
            to="/account/tracking"
            className="px-4 py-2 rounded-lg bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-surface-container-high"
          >
            Track Order
          </Link>
        </div>
      )}

      {/* Recent Orders */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-[22px] font-semibold text-on-surface">Recent Orders</h2>
          {orders.length > 0 && (
            <Link to="/account/orders" className="text-[13px] font-semibold text-primary hover:underline">
              View all ({orders.length}) →
            </Link>
          )}
        </div>

        {recentOrders.length === 0 ? (
          <div className="bg-surface rounded-xl border border-outline-variant py-12 px-6 text-center flex flex-col items-center gap-3">
            <span className="material-symbols-outlined text-[40px] text-outline">shopping_bag</span>
            <h3 className="font-headline text-[22px] font-semibold text-on-surface">Your wardrobe awaits</h3>
            <p className="text-[14px] text-on-surface-variant">No orders placed yet.</p>
            <Link
              to="/shop"
              className="mt-2 inline-flex items-center justify-center min-h-[44px] px-6 rounded-lg bg-primary text-on-primary text-[14px] font-semibold hover:opacity-95"
            >
              Explore Collection
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {recentOrders.map((ord) => (
              <Link
                key={ord.id}
                to={`/account/orders/${ord.id}`}
                className="bg-surface rounded-xl border border-outline-variant hover:border-primary/50 p-4 flex flex-wrap items-center justify-between gap-3 transition-colors"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-[13px] font-semibold text-on-surface">{ord.orderNumber}</span>
                    <span className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${statusBadge(ord.status)}`}>
                      {ord.status}
                    </span>
                  </div>
                  <div className="text-[12px] text-on-surface-variant mt-1">
                    {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}{' '}
                    · {ord.items.length} item(s)
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-semibold text-[15px] text-primary tabular-nums">
                    {formatInr(ord.grandTotalInr)}
                  </div>
                  <span className="text-[12px] text-on-surface-variant">View Details →</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* 2. MY ORDERS & ORDER DETAIL */
export function AccountOrdersSection({
  orders,
  selectedOrderId,
  onReload,
}: {
  orders: Order[];
  selectedOrderId?: string;
  onReload: () => Promise<void>;
}) {
  const { addToCart, notify } = useStore();
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleAction = async (orderId: string, action: 'cancel' | 'return') => {
    const label = action === 'cancel' ? 'cancel this order' : 'request a return/exchange for this order';
    if (!window.confirm(`Are you sure you want to ${label}?`)) return;
    setBusyId(orderId);
    try {
      await apiRequest(`/orders/${orderId}/${action}`, { method: 'POST' });
      notify('success', action === 'cancel' ? 'Order cancelled.' : 'Return request submitted.');
      await onReload();
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleBuyAgain = async (ord: Order) => {
    setBusyId(ord.id);
    try {
      for (const item of ord.items) {
        if (item.variantId) await addToCart(item.variantId, item.quantity);
      }
      notify('success', 'Items added back to your bag.');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Some items may be out of stock.');
    } finally {
      setBusyId(null);
    }
  };

  const detailOrder = selectedOrderId ? orders.find((o) => o.id === selectedOrderId || o.orderNumber === selectedOrderId) : null;

  if (selectedOrderId && detailOrder) {
    return (
      <div className="flex flex-col gap-5">
        <Link to="/account/orders" className="text-xs font-semibold text-primary hover:underline">
          ← Back to My Orders
        </Link>
        <div className="bg-surface rounded-xl border border-outline-variant p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-outline-variant pb-4">
            <div>
              <div className="font-mono text-[16px] font-semibold text-on-surface">{detailOrder.orderNumber}</div>
              <div className="text-[12px] text-on-surface-variant mt-0.5">
                Placed on {new Date(detailOrder.createdAt).toLocaleDateString('en-IN')} · {detailOrder.paymentMethod} ({detailOrder.paymentStatus})
              </div>
            </div>
            <span className={`px-3 py-1 rounded-full border text-xs font-semibold ${statusBadge(detailOrder.status)}`}>
              {detailOrder.status}
            </span>
          </div>

          <div className="divide-y divide-outline-variant">
            {detailOrder.items.map((item) => (
              <div key={item.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                <div>
                  <div className="font-semibold text-on-surface">{item.productName}</div>
                  <div className="text-xs text-on-surface-variant">
                    {item.variantLabel} · SKU: {item.sku} · Qty {item.quantity}
                  </div>
                </div>
                <div className="font-semibold tabular-nums">{formatInr(item.lineTotalInr)}</div>
              </div>
            ))}
          </div>

          <div className="bg-surface-warm rounded-lg p-4 border border-outline-variant grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <div className="font-semibold text-on-surface mb-1">Delivery Address</div>
              <p className="text-on-surface-variant">
                {detailOrder.shippingName}<br />
                {detailOrder.shippingLine1}{detailOrder.shippingLine2 ? `, ${detailOrder.shippingLine2}` : ''}<br />
                {detailOrder.shippingCity}, {detailOrder.shippingState} - {detailOrder.shippingPincode}<br />
                {detailOrder.shippingPhone}
              </p>
            </div>
            <div className="flex flex-col gap-1 sm:text-right tabular-nums">
              <div>Subtotal: {formatInr(detailOrder.subtotalInr)}</div>
              {detailOrder.discountInr > 0 && <div>Discount: -{formatInr(detailOrder.discountInr)}</div>}
              {detailOrder.loyaltyDiscountInr > 0 && <div>Wool Points: -{formatInr(detailOrder.loyaltyDiscountInr)}</div>}
              <div>GST: {formatInr(detailOrder.gstInr)}</div>
              <div>Shipping: {detailOrder.shippingInr === 0 ? 'FREE' : formatInr(detailOrder.shippingInr)}</div>
              <div className="font-semibold text-sm text-primary pt-1">Total: {formatInr(detailOrder.grandTotalInr)}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <a
              href={`/api/v1/orders/${detailOrder.id}/invoice`}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 rounded-lg border border-outline-variant text-xs font-semibold hover:bg-surface-warm"
            >
              Download GST Invoice
            </a>
            <Link to="/account/tracking" className="px-4 py-2 rounded-lg bg-secondary text-on-secondary text-xs font-semibold">
              Track Order
            </Link>
            <button
              type="button"
              disabled={busyId === detailOrder.id}
              onClick={() => void handleBuyAgain(detailOrder)}
              className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold cursor-pointer"
            >
              Buy Again
            </button>
            {['Placed', 'Confirmed', 'Packed'].includes(detailOrder.status) && (
              <button
                type="button"
                disabled={busyId === detailOrder.id}
                onClick={() => void handleAction(detailOrder.id, 'cancel')}
                className="px-4 py-2 rounded-lg border border-red-200 text-red-700 text-xs font-semibold cursor-pointer"
              >
                Cancel Order
              </button>
            )}
            {detailOrder.status === 'Delivered' && (
              <button
                type="button"
                disabled={busyId === detailOrder.id}
                onClick={() => void handleAction(detailOrder.id, 'return')}
                className="px-4 py-2 rounded-lg border border-amber-300 text-amber-900 text-xs font-semibold cursor-pointer"
              >
                Request Return / Exchange
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="font-headline text-[24px] font-semibold">My Orders</h2>
      {orders.length === 0 ? (
        <div className="bg-surface rounded-xl border border-outline-variant p-10 text-center flex flex-col items-center gap-3">
          <span className="material-symbols-outlined text-[40px] text-outline">inventory_2</span>
          <p className="text-sm text-on-surface-variant">You have not placed any orders yet.</p>
          <Link to="/shop" className="px-6 py-2.5 rounded-lg bg-primary text-on-primary text-sm font-semibold">
            Explore Collection
          </Link>
        </div>
      ) : (
        orders.map((ord) => (
          <article key={ord.id} className="bg-surface rounded-xl border border-outline-variant p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant pb-3">
              <div>
                <span className="font-mono text-sm font-semibold text-on-surface">{ord.orderNumber}</span>
                <span className="text-xs text-on-surface-variant ml-2">
                  {new Date(ord.createdAt).toLocaleDateString('en-IN')}
                </span>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full border text-xs font-semibold ${statusBadge(ord.status)}`}>
                {ord.status}
              </span>
            </div>
            <div className="flex flex-col gap-1.5 text-sm">
              {ord.items.map((item) => (
                <div key={item.id} className="flex justify-between gap-2">
                  <span className="text-on-surface-variant">
                    {item.productName} ({item.variantLabel}) × {item.quantity}
                  </span>
                  <span className="font-medium tabular-nums">{formatInr(item.lineTotalInr)}</span>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-outline-variant">
              <div className="font-semibold text-primary tabular-nums">
                Total: {formatInr(ord.grandTotalInr)}{' '}
                <span className="text-xs font-normal text-on-surface-variant">· {ord.paymentMethod}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to={`/account/orders/${ord.id}`} className="px-3 py-1.5 rounded-lg border border-outline-variant text-xs font-semibold hover:bg-surface-warm">
                  View Details
                </Link>
                <a href={`/api/v1/orders/${ord.id}/invoice`} target="_blank" rel="noreferrer" className="px-3 py-1.5 rounded-lg border border-outline-variant text-xs font-semibold hover:bg-surface-warm">
                  Invoice
                </a>
                <button
                  type="button"
                  onClick={() => void handleBuyAgain(ord)}
                  className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold cursor-pointer"
                >
                  Buy Again
                </button>
              </div>
            </div>
          </article>
        ))
      )}
    </div>
  );
}

/* 3. TRACK ORDER */
export function AccountTrackingSection({ orders }: { orders: Order[] }) {
  const [selectedId, setSelectedId] = useState(orders[0]?.id || '');
  const ord = orders.find((o) => o.id === selectedId) || orders[0];

  return (
    <div className="flex flex-col gap-5">
      <h2 className="font-headline text-[24px] font-semibold">Track Order</h2>
      {orders.length === 0 ? (
        <div className="bg-surface rounded-xl border border-outline-variant p-10 text-center">
          <p className="text-sm text-on-surface-variant">No active orders to track yet.</p>
          <Link to="/track" className="mt-3 inline-block text-sm font-semibold text-primary underline">
            Track by Order Number →
          </Link>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {orders.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setSelectedId(o.id)}
                className={`px-3.5 py-2 rounded-lg border text-xs font-mono font-semibold cursor-pointer ${
                  ord?.id === o.id ? 'bg-primary text-on-primary border-primary' : 'bg-surface border-outline-variant'
                }`}
              >
                {o.orderNumber}
              </button>
            ))}
          </div>

          {ord && (
            <div className="bg-surface rounded-xl border border-outline-variant p-6 flex flex-col gap-6">
              <div className="flex flex-wrap justify-between gap-3">
                <div>
                  <div className="font-mono text-base font-semibold">{ord.orderNumber}</div>
                  <div className="text-xs text-on-surface-variant mt-0.5">
                    Courier: {ord.courierPartner || 'Confirmed at dispatch'}
                    {ord.trackingNumber ? ` · Tracking: ${ord.trackingNumber}` : ''}
                    {ord.estimatedDelivery ? ` · ETA: ${ord.estimatedDelivery}` : ''}
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full border text-xs font-semibold h-fit ${statusBadge(ord.status)}`}>
                  {ord.status}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                {STATUS_STEPS.map((st, idx) => {
                  const activeIdx = STATUS_STEPS.indexOf(ord.status);
                  const reached = activeIdx >= idx;
                  return (
                    <div key={st} className={`p-3 rounded-lg border text-center text-xs ${reached ? 'border-primary bg-primary/5 text-primary font-semibold' : 'border-outline-variant text-on-surface-variant'}`}>
                      <div className={`w-6 h-6 rounded-full mx-auto mb-1.5 flex items-center justify-center text-[11px] ${reached ? 'bg-primary text-white' : 'bg-surface-warm'}`}>
                        {reached ? '✓' : idx + 1}
                      </div>
                      {st}
                    </div>
                  );
                })}
              </div>

              {ord.history?.length > 0 && (
                <div className="border-t border-outline-variant pt-4 flex flex-col gap-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Shipment Events</div>
                  {ord.history.map((h) => (
                    <div key={h.id} className="text-xs flex justify-between gap-3 py-1.5 border-b border-outline-variant/60 last:border-0">
                      <span><strong>{h.status}:</strong> {h.note}</span>
                      <span className="text-on-surface-variant shrink-0">{new Date(h.createdAt).toLocaleString('en-IN')}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* 4. RETURNS & EXCHANGES */
export function AccountReturnsSection({ orders, onReload }: { orders: Order[]; onReload: () => Promise<void> }) {
  const { notify } = useStore();
  const [busyId, setBusyId] = useState<string | null>(null);
  const eligible = orders.filter((o) => o.status === 'Delivered');
  const existingReturns = orders.filter((o) => ['Returned', 'Refunded', 'Cancelled'].includes(o.status));

  const requestReturn = async (id: string) => {
    if (!window.confirm('Submit a 14-day return/exchange request for this order?')) return;
    setBusyId(id);
    try {
      await apiRequest(`/orders/${id}/return`, { method: 'POST' });
      notify('success', 'Return request submitted. Our Agra studio team will confirm pickup.');
      await onReload();
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to submit return.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <h2 className="font-headline text-[24px] font-semibold">Returns &amp; Exchanges</h2>
      <div className="bg-surface-warm border border-outline-variant rounded-xl p-4 text-[13px] text-on-surface-variant">
        <strong className="text-on-surface">Eloura Return Policy:</strong> Unworn standard garments with original tags are eligible for 14-day easy size exchange or return. Custom-knitted / bespoke pieces are final sale unless damaged on arrival.
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="font-title text-[16px] font-semibold">Eligible Delivered Orders</h3>
        {eligible.length === 0 ? (
          <p className="text-sm text-on-surface-variant bg-surface p-5 rounded-xl border border-outline-variant">
            No delivered orders eligible for return right now.
          </p>
        ) : (
          eligible.map((ord) => (
            <div key={ord.id} className="bg-surface p-4 rounded-xl border border-outline-variant flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-mono text-sm font-semibold">{ord.orderNumber}</div>
                <div className="text-xs text-on-surface-variant">{formatInr(ord.grandTotalInr)} · Delivered</div>
              </div>
              <button
                type="button"
                disabled={busyId === ord.id}
                onClick={() => void requestReturn(ord.id)}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold cursor-pointer"
              >
                Request Return / Exchange
              </button>
            </div>
          ))
        )}
      </div>

      {existingReturns.length > 0 && (
        <div className="flex flex-col gap-3">
          <h3 className="font-title text-[16px] font-semibold">Past Returns &amp; Cancellations</h3>
          {existingReturns.map((ord) => (
            <div key={ord.id} className="bg-surface p-4 rounded-xl border border-outline-variant flex items-center justify-between gap-3">
              <div>
                <div className="font-mono text-sm font-semibold">{ord.orderNumber}</div>
                <div className="text-xs text-on-surface-variant">{formatInr(ord.grandTotalInr)} · Payment: {ord.paymentStatus}</div>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full border text-xs font-semibold ${statusBadge(ord.status)}`}>
                {ord.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* 5. WISHLIST */
export function AccountWishlistSection() {
  const { wishlistProducts, toggleWishlist, addToCart } = useStore();
  return (
    <div className="flex flex-col gap-4">
      <h2 className="font-headline text-[24px] font-semibold">My Wishlist</h2>
      {wishlistProducts.length === 0 ? (
        <div className="bg-surface rounded-xl border border-outline-variant p-10 text-center flex flex-col items-center gap-3">
          <span className="material-symbols-outlined text-[40px] text-outline">favorite</span>
          <p className="text-sm text-on-surface-variant">Save pieces you love to revisit them anytime.</p>
          <Link to="/shop" className="px-6 py-2.5 rounded-lg bg-primary text-on-primary text-sm font-semibold">
            Explore Collection
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {wishlistProducts.map((p) => {
            const firstVariant = p.variants.find((v) => v.stock > 0) || p.variants[0];
            return (
              <div key={p.id} className="bg-surface rounded-xl border border-outline-variant overflow-hidden flex flex-col">
                <Link to={`/product/${p.slug}`} className="aspect-[3/4] block overflow-hidden bg-surface-container">
                  <SafeImage src={p.images[0] || ''} alt={p.name} thumb className="w-full h-full object-cover" />
                </Link>
                <div className="p-4 flex flex-col gap-2">
                  <Link to={`/product/${p.slug}`} className="font-semibold text-sm line-clamp-1 hover:text-primary">
                    {p.name}
                  </Link>
                  <div className="text-sm font-semibold text-primary tabular-nums">{formatInr(p.basePriceInr)}</div>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      disabled={!firstVariant || firstVariant.stock === 0}
                      onClick={() => firstVariant && void addToCart(firstVariant.id, 1)}
                      className="flex-1 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold disabled:opacity-50 cursor-pointer"
                    >
                      {firstVariant?.stock ? 'Add to Bag' : 'Out of Stock'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleWishlist(p.id)}
                      className="px-3 py-2 rounded-lg border border-outline-variant text-xs font-semibold cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* 6. REWARDS & LOYALTY */
export function AccountRewardsSection({ user }: { user: UserProfile }) {
  const txns = user.loyaltyTransactions || [];
  const earned = txns.filter((t) => t.pointsDelta > 0).reduce((s, t) => s + t.pointsDelta, 0);
  const redeemed = Math.abs(txns.filter((t) => t.pointsDelta < 0).reduce((s, t) => s + t.pointsDelta, 0));

  return (
    <div className="flex flex-col gap-5">
      <h2 className="font-headline text-[24px] font-semibold">Rewards &amp; Loyalty</h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-primary text-on-primary rounded-xl p-5">
          <div className="text-xs text-white/75 uppercase tracking-wider">Available Balance</div>
          <div className="font-display text-[32px] font-semibold mt-1 tabular-nums">{user.loyaltyPoints} pts</div>
          <div className="text-xs text-white/80">Worth {formatInr(user.loyaltyPoints)} at checkout</div>
        </div>
        <div className="bg-surface rounded-xl border border-outline-variant p-5">
          <div className="text-xs text-on-surface-variant uppercase tracking-wider">Total Earned</div>
          <div className="font-display text-[28px] font-semibold mt-1 tabular-nums text-emerald-700">+{earned}</div>
        </div>
        <div className="bg-surface rounded-xl border border-outline-variant p-5">
          <div className="text-xs text-on-surface-variant uppercase tracking-wider">Total Redeemed</div>
          <div className="font-display text-[28px] font-semibold mt-1 tabular-nums text-primary">-{redeemed}</div>
        </div>
      </div>

      <div className="bg-surface-warm rounded-xl border border-outline-variant p-4 text-xs text-on-surface-variant">
        <strong className="text-on-surface">How it works:</strong> Earn <strong>1 Wool Point</strong> for every ₹50 spent on delivered orders. Redeem up to <strong>20%</strong> of your subtotal at checkout (1 point = ₹1).
      </div>

      <div className="bg-surface rounded-xl border border-outline-variant divide-y divide-outline-variant">
        {txns.length === 0 ? (
          <div className="p-6 text-sm text-on-surface-variant text-center">No loyalty transactions yet.</div>
        ) : (
          txns.map((tx) => (
            <div key={tx.id} className="px-5 py-3.5 flex items-center justify-between gap-3 text-sm">
              <div>
                <div className="font-medium text-on-surface">{tx.reason}</div>
                <div className="text-xs text-on-surface-variant">{new Date(tx.createdAt).toLocaleDateString('en-IN')}</div>
              </div>
              <span className={`font-mono font-semibold tabular-nums ${tx.pointsDelta >= 0 ? 'text-emerald-700' : 'text-primary'}`}>
                {tx.pointsDelta >= 0 ? `+${tx.pointsDelta}` : tx.pointsDelta} pts
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* 7. PERSONAL DETAILS */
export function AccountProfileSection({ user }: { user: UserProfile }) {
  const { refreshUser, notify } = useStore();
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ name, email, phone }),
      });
      await refreshUser();
      notify('success', 'Personal details updated.');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="bg-surface rounded-xl border border-outline-variant p-6 flex flex-col gap-4 max-w-xl">
      <h2 className="font-headline text-[24px] font-semibold">Personal Details</h2>
      <div>
        <label className="text-xs font-semibold text-on-surface-variant">Full Name</label>
        <input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full min-h-[44px] px-3.5 rounded-lg bg-surface-warm border border-outline-variant text-sm" />
      </div>
      <div>
        <label className="text-xs font-semibold text-on-surface-variant">Email Address</label>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full min-h-[44px] px-3.5 rounded-lg bg-surface-warm border border-outline-variant text-sm" />
      </div>
      <div>
        <label className="text-xs font-semibold text-on-surface-variant">Mobile Number</label>
        <input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 w-full min-h-[44px] px-3.5 rounded-lg bg-surface-warm border border-outline-variant text-sm" />
      </div>
      <button type="submit" disabled={saving} className="self-start min-h-[44px] px-6 rounded-lg bg-primary text-on-primary text-sm font-semibold cursor-pointer">
        {saving ? 'Saving...' : 'Save Changes'}
      </button>
    </form>
  );
}

/* 8. SAVED ADDRESSES */
export function AccountAddressesSection({ user }: { user: UserProfile }) {
  const { refreshUser, notify } = useStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    line1: '',
    city: '',
    state: '',
    pincode: '',
    isDefault: false,
  });

  const openAdd = () => {
    setEditingId(null);
    setForm({ fullName: user.name, phone: user.phone || '', line1: '', city: '', state: '', pincode: '', isDefault: false });
    setShowForm(true);
  };

  const openEdit = (a: Address) => {
    setEditingId(a.id);
    setForm({
      fullName: a.fullName,
      phone: a.phone,
      line1: a.line1,
      city: a.city,
      state: a.state,
      pincode: a.pincode,
      isDefault: a.isDefault,
    });
    setShowForm(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await apiRequest(`/auth/addresses/${editingId}`, { method: 'PATCH', body: JSON.stringify(form) });
        notify('success', 'Address updated.');
      } else {
        await apiRequest('/auth/addresses', { method: 'POST', body: JSON.stringify(form) });
        notify('success', 'New address saved.');
      }
      setShowForm(false);
      await refreshUser();
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to save address.');
    }
  };

  const setDefault = async (id: string) => {
    await apiRequest(`/auth/addresses/${id}`, { method: 'PATCH', body: JSON.stringify({ isDefault: true }) });
    await refreshUser();
    notify('success', 'Default address updated.');
  };

  const removeAddr = async (id: string) => {
    if (!window.confirm('Delete this saved address?')) return;
    await apiRequest(`/auth/addresses/${id}`, { method: 'DELETE' });
    await refreshUser();
    notify('info', 'Address deleted.');
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-headline text-[24px] font-semibold">Saved Addresses</h2>
        <button type="button" onClick={openAdd} className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold cursor-pointer">
          + Add Address
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSave} className="bg-surface rounded-xl border border-outline-variant p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="min-h-[42px] px-3 rounded-lg bg-surface-warm border border-outline-variant text-sm" />
          <input required placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="min-h-[42px] px-3 rounded-lg bg-surface-warm border border-outline-variant text-sm" />
          <input required placeholder="Street Address" value={form.line1} onChange={(e) => setForm({ ...form, line1: e.target.value })} className="sm:col-span-2 min-h-[42px] px-3 rounded-lg bg-surface-warm border border-outline-variant text-sm" />
          <input required placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="min-h-[42px] px-3 rounded-lg bg-surface-warm border border-outline-variant text-sm" />
          <input required placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="min-h-[42px] px-3 rounded-lg bg-surface-warm border border-outline-variant text-sm" />
          <input required maxLength={6} placeholder="6-digit PIN code" value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, '') })} className="min-h-[42px] px-3 rounded-lg bg-surface-warm border border-outline-variant text-sm" />
          <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} className="accent-primary" />
            Set as default address
          </label>
          <div className="sm:col-span-2 flex gap-2 justify-end pt-1">
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 rounded-lg border border-outline-variant text-xs font-semibold cursor-pointer">Cancel</button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold cursor-pointer">
              {editingId ? 'Update Address' : 'Save Address'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(user.addresses || []).map((a) => (
          <div key={a.id} className="bg-surface rounded-xl border border-outline-variant p-5 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-on-surface">{a.fullName}</span>
                {a.isDefault && <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[11px] font-semibold">Default</span>}
              </div>
              <p className="text-xs text-on-surface-variant mt-1.5 leading-relaxed">
                {a.line1}<br />
                {a.city}, {a.state} - {a.pincode}<br />
                {a.phone}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 pt-2 border-t border-outline-variant">
              <button type="button" onClick={() => openEdit(a)} className="text-xs font-semibold text-primary hover:underline cursor-pointer">Edit</button>
              {!a.isDefault && (
                <button type="button" onClick={() => void setDefault(a.id)} className="text-xs font-semibold text-on-surface hover:underline cursor-pointer">Set Default</button>
              )}
              <button type="button" onClick={() => void removeAddr(a.id)} className="text-xs font-semibold text-red-700 hover:underline ml-auto cursor-pointer">Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* 9. LOGIN & SECURITY */
export function AccountSecuritySection() {
  const { notify } = useStore();
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSetPassword = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/auth/set-password', {
        method: 'POST',
        body: JSON.stringify({ password: newPassword }),
      });
      setNewPassword('');
      notify('success', 'Password updated successfully.');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to update password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <h2 className="font-headline text-[24px] font-semibold">Login &amp; Security</h2>
      <MfaSecurityCard />
      <form onSubmit={handleSetPassword} className="bg-surface rounded-xl border border-outline-variant p-6 flex flex-col gap-3 max-w-xl">
        <h3 className="font-headline text-[19px] font-semibold">Set or Change Password</h3>
        <p className="text-xs text-on-surface-variant">Add a strong password (min 8 characters) to sign in alongside OTP.</p>
        <input
          type="password"
          required
          minLength={8}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="New password (min 8 characters)"
          className="min-h-[44px] px-3.5 rounded-lg bg-surface-warm border border-outline-variant text-sm"
        />
        <button type="submit" disabled={saving} className="self-start px-5 py-2.5 rounded-lg bg-primary text-on-primary text-xs font-semibold cursor-pointer">
          {saving ? 'Updating...' : 'Save Password'}
        </button>
      </form>
    </div>
  );
}

/* 10. COMMUNICATION PREFERENCES */
export function AccountPreferencesSection({ user }: { user: UserProfile }) {
  const { refreshUser, notify } = useStore();
  const [prefs, setPrefs] = useState({
    emailPrefsOrderUpdates: user.emailPrefsOrderUpdates ?? true,
    emailPrefsPromotions: user.emailPrefsPromotions ?? false,
    whatsappPrefsOrderUpdates: user.whatsappPrefsOrderUpdates ?? true,
    whatsappPrefsPromotions: user.whatsappPrefsPromotions ?? false,
  });
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await apiRequest('/auth/preferences', { method: 'PATCH', body: JSON.stringify(prefs) });
      await refreshUser();
      notify('success', 'Communication preferences saved.');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-surface rounded-xl border border-outline-variant p-6 flex flex-col gap-5 max-w-2xl">
      <h2 className="font-headline text-[24px] font-semibold">Communication Preferences</h2>
      <div className="flex flex-col gap-3">
        <div className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Essential Order &amp; Security Alerts</div>
        <label className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-surface-warm border border-outline-variant cursor-pointer">
          <span className="text-sm font-medium">Email order confirmations, invoices &amp; shipping updates</span>
          <input type="checkbox" checked={prefs.emailPrefsOrderUpdates} onChange={(e) => setPrefs({ ...prefs, emailPrefsOrderUpdates: e.target.checked })} className="accent-primary w-4 h-4" />
        </label>
        <label className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-surface-warm border border-outline-variant cursor-pointer">
          <span className="text-sm font-medium">WhatsApp dispatch &amp; delivery updates</span>
          <input type="checkbox" checked={prefs.whatsappPrefsOrderUpdates} onChange={(e) => setPrefs({ ...prefs, whatsappPrefsOrderUpdates: e.target.checked })} className="accent-primary w-4 h-4" />
        </label>
      </div>
      <div className="flex flex-col gap-3">
        <div className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Optional Offers &amp; New Launches</div>
        <label className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-surface border border-outline-variant cursor-pointer">
          <span className="text-sm font-medium">Email seasonal collection launches &amp; subscriber coupons</span>
          <input type="checkbox" checked={prefs.emailPrefsPromotions} onChange={(e) => setPrefs({ ...prefs, emailPrefsPromotions: e.target.checked })} className="accent-primary w-4 h-4" />
        </label>
        <label className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-surface border border-outline-variant cursor-pointer">
          <span className="text-sm font-medium">WhatsApp restock alerts &amp; festive previews</span>
          <input type="checkbox" checked={prefs.whatsappPrefsPromotions} onChange={(e) => setPrefs({ ...prefs, whatsappPrefsPromotions: e.target.checked })} className="accent-primary w-4 h-4" />
        </label>
      </div>
      <button type="button" disabled={saving} onClick={() => void save()} className="self-start px-6 py-2.5 rounded-lg bg-primary text-on-primary text-sm font-semibold cursor-pointer">
        {saving ? 'Saving...' : 'Save Preferences'}
      </button>
    </div>
  );
}

/* 11. HELP & SUPPORT */
export function AccountSupportSection() {
  return (
    <div className="flex flex-col gap-5">
      <h2 className="font-headline text-[24px] font-semibold">Help &amp; Support</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-surface rounded-xl border border-outline-variant p-5 flex flex-col gap-2">
          <div className="font-title text-[16px] font-semibold text-primary">Eloura Studio — Agra</div>
          <p className="text-sm text-on-surface-variant">15/25 Soron Katra Road, Kothi Meena Bazaar, Shahganj, Agra, UP 282010</p>
          <div className="flex flex-wrap gap-2 pt-2">
            <Link to="/contact" className="px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold">Contact Form</Link>
            <a href="https://wa.me/919876543210" target="_blank" rel="noreferrer" className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold">WhatsApp Support</a>
          </div>
        </div>
        <div className="bg-surface rounded-xl border border-outline-variant p-5 flex flex-col gap-2">
          <div className="font-title text-[16px] font-semibold">Shipping &amp; 14-Day Exchange</div>
          <p className="text-xs text-on-surface-variant leading-relaxed">
            Free pan-India shipping on orders above ₹1,999. Standard unworn garments qualify for easy 14-day size exchange.
          </p>
        </div>
      </div>
      <div className="bg-surface rounded-xl border border-outline-variant divide-y divide-outline-variant">
        {[
          { q: 'How do I wash handmade woollen sweaters?', a: 'Gentle hand wash in cold water with mild wool cleanser and dry flat in shade.' },
          { q: 'How do I redeem Wool Loyalty Points?', a: 'Apply your points directly on the Checkout page (1 point = ₹1, up to 20% of subtotal).' },
          { q: 'Can I request a custom size or color?', a: 'Yes! Visit our Contact page or message us on WhatsApp with your measurements.' },
        ].map((faq) => (
          <div key={faq.q} className="p-4">
            <div className="font-semibold text-sm text-on-surface">{faq.q}</div>
            <p className="text-xs text-on-surface-variant mt-1">{faq.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
