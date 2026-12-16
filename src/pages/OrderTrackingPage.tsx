import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiRequest, ApiError } from '../lib/api';
import { useStore } from '../context/StoreContext';
import type { OrderItem, OrderStatusHistory } from '../types/api';

interface TrackingPayload {
  orderNumber: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  courierPartner?: string | null;
  trackingNumber?: string | null;
  estimatedDelivery?: string | null;
  destination: string;
  grandTotalInr: number;
  createdAt: string;
  items: OrderItem[];
  history: OrderStatusHistory[];
}

const TIMELINE_STEPS = ['Placed', 'Confirmed', 'Packed', 'Shipped', 'Out for delivery', 'Delivered'];

export function OrderTrackingPage() {
  const { orderNumber: paramOrder } = useParams<{ orderNumber?: string }>();
  const navigate = useNavigate();
  const { notify } = useStore();

  const [queryNum, setQueryNum] = useState(paramOrder || 'MW-2026-000101');
  const [tracking, setTracking] = useState<TrackingPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadTracking = async (ordNum: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiRequest<{ tracking: TrackingPayload }>(`/orders/${encodeURIComponent(ordNum.trim())}/tracking`);
      setTracking(res.tracking);
    } catch (err) {
      setTracking(null);
      setErrorMsg(err instanceof ApiError ? err.message : 'Order not found.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (paramOrder) {
      setQueryNum(paramOrder);
      void loadTracking(paramOrder);
    } else {
      void loadTracking('MW-2026-000101');
    }
  }, [paramOrder]);

  const handleLookup = (e: FormEvent) => {
    e.preventDefault();
    if (!queryNum.trim()) return;
    navigate(`/track/${encodeURIComponent(queryNum.trim().toUpperCase())}`);
  };

  const handleCancelOrReturn = async (action: 'cancel' | 'return') => {
    if (!tracking) return;
    try {
      await apiRequest(`/orders/${encodeURIComponent(tracking.orderNumber)}/${action}`, {
        method: 'POST',
        body: JSON.stringify({ reason: action === 'cancel' ? 'Requested by customer' : '14-day exchange/return' }),
      });
      notify('success', action === 'cancel' ? 'Order cancelled & stock restored.' : 'Return request logged.');
      void loadTracking(tracking.orderNumber);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Action not allowed.');
    }
  };

  const activeIdx = tracking ? TIMELINE_STEPS.indexOf(tracking.status) : -1;

  return (
    <div className="max-w-[960px] mx-auto w-full px-4 sm:px-8 py-8 sm:py-12 flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-[32px] font-semibold text-on-surface">Track Your Order</h1>
        <p className="text-sm text-on-surface-variant">
          Enter your Eloura order number (e.g. <code className="font-mono text-primary">MW-2026-000101</code>) for live shipment milestones.
        </p>
      </div>

      <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          required
          value={queryNum}
          onChange={(e) => setQueryNum(e.target.value)}
          placeholder="Order Number (e.g. MW-2026-000101)"
          className="flex-1 min-h-[48px] px-4 rounded-md bg-surface-warm border border-outline-variant font-mono text-sm"
        />
        <button
          type="submit"
          className="min-h-[48px] px-6 rounded-md bg-primary text-on-primary font-label text-sm font-semibold"
        >
          Track Order
        </button>
      </form>

      {loading && <div className="h-48 rounded-md bg-surface-warm animate-pulse border border-outline-variant" />}

      {errorMsg && (
        <div className="p-6 rounded-md bg-primary-container text-on-primary-container text-sm">
          {errorMsg}
        </div>
      )}

      {tracking && !loading && (
        <div className="bg-surface-warm p-6 sm:p-8 rounded-md border border-outline-variant flex flex-col gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-outline-variant pb-4">
            <div>
              <span className="text-xs text-on-surface-variant">Order Number</span>
              <h2 className="font-mono text-2xl font-semibold text-primary">{tracking.orderNumber}</h2>
              <p className="text-xs text-on-surface-variant mt-1">
                {tracking.destination} · Placed {new Date(tracking.createdAt).toLocaleDateString('en-IN')}
              </p>
            </div>
            <div className="text-right">
              <span className="inline-block px-3 py-1 rounded-sm bg-secondary text-on-secondary text-xs font-semibold">
                {tracking.status}
              </span>
              <p className="text-xs text-on-surface-variant mt-1.5">
                {tracking.courierPartner || 'Courier Pending'} · AWB:{' '}
                <span className="font-mono">{tracking.trackingNumber || 'Allocating'}</span>
              </p>
            </div>
          </div>

          {/* Visual Stepper */}
          {activeIdx >= 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
              {TIMELINE_STEPS.map((step, idx) => {
                const done = idx <= activeIdx;
                return (
                  <div
                    key={step}
                    className={`p-3 rounded-sm border text-center flex flex-col items-center gap-1 ${
                      done ? 'bg-surface border-primary text-primary' : 'bg-surface/40 border-outline-variant text-outline'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {done ? 'check_circle' : 'radio_button_unchecked'}
                    </span>
                    <span className="text-[11px] font-semibold">{step}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Detailed History */}
          <div className="flex flex-col gap-2">
            <h3 className="font-headline text-lg font-semibold">Shipment Log</h3>
            <div className="bg-surface rounded-sm border border-outline-variant divide-y divide-outline-variant">
              {tracking.history.map((h) => (
                <div key={h.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                  <div>
                    <strong className="text-on-surface">{h.status}</strong>
                    <span className="text-on-surface-variant ml-2">{h.note}</span>
                  </div>
                  <span className="text-outline tabular-nums">
                    {new Date(h.createdAt).toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Items & Actions */}
          <div className="border-t border-outline-variant pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-sm">
              <p className="font-semibold text-on-surface">
                {tracking.items.length} item(s) · Total{' '}
                <span className="text-primary tabular-nums">₹{tracking.grandTotalInr.toLocaleString('en-IN')}</span>
              </p>
              <p className="text-xs text-on-surface-variant">
                Payment: {tracking.paymentMethod} ({tracking.paymentStatus})
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a
                href={`/api/v1/orders/${encodeURIComponent(tracking.orderNumber)}/invoice`}
                className="min-h-[44px] px-4 rounded-md bg-secondary text-on-secondary inline-flex items-center text-xs font-semibold"
              >
                Download GST Invoice PDF
              </a>
              {['Placed', 'Confirmed'].includes(tracking.status) && (
                <button
                  type="button"
                  onClick={() => void handleCancelOrReturn('cancel')}
                  className="min-h-[44px] px-4 rounded-md border border-error text-error text-xs font-semibold"
                >
                  Cancel Order
                </button>
              )}
              {tracking.status === 'Delivered' && (
                <button
                  type="button"
                  onClick={() => void handleCancelOrReturn('return')}
                  className="min-h-[44px] px-4 rounded-md border border-primary text-primary text-xs font-semibold"
                >
                  Request 14-Day Return
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
