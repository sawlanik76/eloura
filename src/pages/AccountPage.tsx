import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest, ApiError } from '../lib/api';
import { useStore } from '../context/StoreContext';
import type { Order } from '../types/api';
import { MfaSecurityCard } from '../components/MfaSecurityCard';

export function AccountPage() {
  const { user, authLoading, refreshUser, logout, notify } = useStore();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [nameInput, setNameInput] = useState('');
  const [addrOpen, setAddrOpen] = useState(false);
  const [addrForm, setAddrForm] = useState({
    fullName: '',
    phone: '',
    line1: '',
    city: '',
    state: '',
    pincode: '',
  });

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/login');
      return;
    }
    if (user) {
      setNameInput(user.name);
      apiRequest<{ orders: Order[] }>('/orders')
        .then((res) => setOrders(res.orders))
        .catch(() => {});
    }
  }, [user, authLoading, navigate]);

  if (authLoading || !user) {
    return <div className="max-w-[1280px] mx-auto px-4 py-16 text-center text-sm text-on-surface-variant">Loading your account...</div>;
  }

  const updateName = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/auth/me', { method: 'PATCH', body: JSON.stringify({ name: nameInput }) });
      await refreshUser();
      notify('success', 'Profile updated.');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Update failed.');
    }
  };

  const addAddress = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/auth/addresses', { method: 'POST', body: JSON.stringify({ ...addrForm, isDefault: true }) });
      await refreshUser();
      setAddrOpen(false);
      setAddrForm({ fullName: '', phone: '', line1: '', city: '', state: '', pincode: '' });
      notify('success', 'Address saved.');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Could not save address.');
    }
  };

  const deleteAddress = async (id: string) => {
    try {
      await apiRequest(`/auth/addresses/${id}`, { method: 'DELETE' });
      await refreshUser();
      notify('info', 'Address removed.');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Could not delete address.');
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto w-full px-4 sm:px-8 py-8 sm:py-10 flex flex-col gap-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-outline-variant pb-6">
        <div>
          <span className="text-xs font-semibold text-primary uppercase">Patron Profile · {user.segment}</span>
          <h1 className="font-display text-[32px] font-semibold text-on-surface">{user.name}</h1>
          <p className="text-sm text-on-surface-variant">
            {user.email || user.phone} · <strong className="text-primary tabular-nums">{user.loyaltyPoints}</strong> Wool Loyalty Points
          </p>
        </div>
        <div className="flex items-center gap-3">
          {['owner', 'staff'].includes(user.role) && (
            <Link to="/admin" className="min-h-[44px] px-4 rounded-md bg-secondary text-on-secondary inline-flex items-center text-xs font-semibold">
              Open Admin Console
            </Link>
          )}
          <button
            type="button"
            onClick={() => void logout().then(() => navigate('/'))}
            className="min-h-[44px] px-4 rounded-md border border-outline-variant text-xs font-semibold hover:bg-surface-warm"
          >
            Sign Out
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Orders */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          <h2 className="font-headline text-2xl font-semibold text-on-surface">Your Orders ({orders.length})</h2>
          {orders.length === 0 ? (
            <div className="bg-surface-warm p-8 rounded-md border border-outline-variant text-center flex flex-col items-center gap-3">
              <p className="text-sm text-on-surface-variant">You haven’t placed any woolen orders yet.</p>
              <Link to="/shop" className="min-h-[44px] px-5 rounded-md bg-primary text-on-primary inline-flex items-center text-xs font-semibold">
                Browse Collection
              </Link>
            </div>
          ) : (
            orders.map((ord) => (
              <div key={ord.id} className="bg-surface-warm p-5 rounded-md border border-outline-variant flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant pb-3">
                  <div>
                    <span className="font-mono text-sm font-semibold text-primary">{ord.orderNumber}</span>
                    <span className="text-xs text-on-surface-variant ml-3">
                      {new Date(ord.createdAt).toLocaleDateString('en-IN')}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs font-semibold">
                    <span className="px-2.5 py-1 rounded-sm bg-secondary text-on-secondary">{ord.status}</span>
                    <span className="tabular-nums text-sm text-on-surface">₹{ord.grandTotalInr.toLocaleString('en-IN')}</span>
                  </div>
                </div>
                <div className="text-xs text-on-surface-variant flex flex-col gap-1">
                  {ord.items.map((item) => (
                    <span key={item.id}>
                      {item.productName} ({item.variantLabel}) × {item.quantity}
                    </span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-3 pt-1">
                  <Link
                    to={`/track/${ord.orderNumber}`}
                    className="min-h-[40px] px-4 rounded-md bg-primary text-on-primary inline-flex items-center text-xs font-semibold"
                  >
                    Track Shipment
                  </Link>
                  <a
                    href={`/api/v1/orders/${ord.id}/invoice`}
                    className="min-h-[40px] px-4 rounded-md bg-surface border border-outline-variant inline-flex items-center text-xs font-semibold hover:border-primary"
                  >
                    Download GST Invoice (PDF)
                  </a>
                </div>
              </div>
            ))
          )}

          {/* Loyalty History */}
          {user.loyaltyTransactions && user.loyaltyTransactions.length > 0 && (
            <div className="pt-4 flex flex-col gap-3">
              <h3 className="font-headline text-xl font-semibold">Loyalty Points Ledger</h3>
              <div className="bg-surface-warm rounded-md border border-outline-variant divide-y divide-outline-variant">
                {user.loyaltyTransactions.map((tx) => (
                  <div key={tx.id} className="px-4 py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-medium text-on-surface">{tx.reason}</p>
                      <p className="text-on-surface-variant">{new Date(tx.createdAt).toLocaleDateString('en-IN')}</p>
                    </div>
                    <span className={`font-mono font-semibold tabular-nums ${tx.pointsDelta >= 0 ? 'text-success' : 'text-primary'}`}>
                      {tx.pointsDelta >= 0 ? `+${tx.pointsDelta}` : tx.pointsDelta} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Profile & Addresses */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          <form onSubmit={updateName} className="bg-surface-warm p-5 rounded-md border border-outline-variant flex flex-col gap-3">
            <h2 className="font-headline text-lg font-semibold">Profile Details</h2>
            <input
              required
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="min-h-[44px] px-3 rounded-md bg-surface border border-outline-variant text-sm"
            />
            <button type="submit" className="min-h-[44px] rounded-md bg-secondary text-on-secondary text-xs font-semibold">
              Save Name
            </button>
          </form>

          <MfaSecurityCard />

          <div className="bg-surface-warm p-5 rounded-md border border-outline-variant flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-lg font-semibold">Saved Addresses</h2>
              <button type="button" onClick={() => setAddrOpen((v) => !v)} className="text-xs font-semibold text-primary underline">
                {addrOpen ? 'Cancel' : '+ Add New'}
              </button>
            </div>

            {addrOpen && (
              <form onSubmit={addAddress} className="flex flex-col gap-2.5 pt-2">
                <input required placeholder="Full Name" value={addrForm.fullName} onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })} className="min-h-[40px] px-3 rounded-sm bg-surface border border-outline-variant text-xs" />
                <input required placeholder="Phone" value={addrForm.phone} onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })} className="min-h-[40px] px-3 rounded-sm bg-surface border border-outline-variant text-xs" />
                <input required placeholder="Address Line 1" value={addrForm.line1} onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })} className="min-h-[40px] px-3 rounded-sm bg-surface border border-outline-variant text-xs" />
                <div className="grid grid-cols-2 gap-2">
                  <input required placeholder="City" value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })} className="min-h-[40px] px-3 rounded-sm bg-surface border border-outline-variant text-xs" />
                  <input required placeholder="State" value={addrForm.state} onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })} className="min-h-[40px] px-3 rounded-sm bg-surface border border-outline-variant text-xs" />
                </div>
                <input required maxLength={6} placeholder="Pincode" value={addrForm.pincode} onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value.replace(/\D/g, '') })} className="min-h-[40px] px-3 rounded-sm bg-surface border border-outline-variant text-xs" />
                <button type="submit" className="min-h-[40px] rounded-md bg-primary text-on-primary text-xs font-semibold">
                  Save Address
                </button>
              </form>
            )}

            <div className="flex flex-col gap-2">
              {user.addresses?.map((a) => (
                <div key={a.id} className="bg-surface p-3 rounded-sm border border-outline-variant text-xs flex justify-between gap-2">
                  <div>
                    <p className="font-semibold text-on-surface">{a.fullName}</p>
                    <p className="text-on-surface-variant">{a.line1}, {a.city}, {a.state} - {a.pincode}</p>
                    <p className="text-outline">{a.phone}</p>
                  </div>
                  <button type="button" onClick={() => void deleteAddress(a.id)} className="text-outline hover:text-error self-start">
                    <span className="material-symbols-outlined text-[16px]">delete</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
