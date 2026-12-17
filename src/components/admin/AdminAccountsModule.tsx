import { useState, type FormEvent } from 'react';
import { apiRequest, ApiError } from '../../lib/api';
import { useStore } from '../../context/StoreContext';
import { MfaSetupCard } from '../MfaSetupCard';
import { formatInr, type AdminAccountItem } from './adminTypes';

export function AdminAccountsControlView({
  accounts,
  onRefresh,
}: {
  accounts: AdminAccountItem[];
  onRefresh: () => Promise<void>;
}) {
  const { user: currentUser, notify } = useStore();
  const isOwner = currentUser?.role === 'owner';

  const [roleFilter, setRoleFilter] = useState<'all' | 'owner' | 'staff' | 'customer'>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Create modal state
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'customer' as 'customer' | 'staff' | 'owner',
    segment: 'new' as 'new' | 'repeat' | 'vip' | 'inactive',
    loyaltyPoints: 0,
  });

  // Edit modal state
  const [editing, setEditing] = useState<AdminAccountItem | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'customer' as 'customer' | 'staff' | 'owner',
    segment: 'new' as 'new' | 'repeat' | 'vip' | 'inactive',
    loyaltyPointsDelta: 0,
    loyaltyReason: '',
  });

  const filtered = accounts.filter((acc) => {
    if (roleFilter !== 'all' && acc.role !== roleFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      acc.name.toLowerCase().includes(q) ||
      (acc.email || '').toLowerCase().includes(q) ||
      (acc.phone || '').toLowerCase().includes(q)
    );
  });

  const openEdit = (acc: AdminAccountItem) => {
    setEditing(acc);
    setEditForm({
      name: acc.name,
      email: acc.email || '',
      phone: acc.phone || '',
      role: acc.role,
      segment: (acc.segment as 'new' | 'repeat' | 'vip' | 'inactive') || 'new',
      loyaltyPointsDelta: 0,
      loyaltyReason: '',
    });
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setBusyId('create');
    try {
      await apiRequest('/admin/accounts', {
        method: 'POST',
        body: JSON.stringify(createForm),
      });
      notify('success', 'Account created.');
      setShowCreate(false);
      setCreateForm({ name: '', email: '', phone: '', role: 'customer', segment: 'new', loyaltyPoints: 0 });
      await onRefresh();
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to create account.');
    } finally {
      setBusyId(null);
    }
  };

  const handleEditSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusyId(editing.id);
    try {
      await apiRequest(`/admin/accounts/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editForm.name,
          email: editForm.email || null,
          phone: editForm.phone || null,
          ...(isOwner ? { role: editForm.role } : {}),
          segment: editForm.segment,
          ...(editForm.loyaltyPointsDelta !== 0
            ? {
                loyaltyPointsDelta: editForm.loyaltyPointsDelta,
                loyaltyReason: editForm.loyaltyReason || undefined,
              }
            : {}),
        }),
      });
      notify('success', 'Account updated.');
      setEditing(null);
      await onRefresh();
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to update account.');
    } finally {
      setBusyId(null);
    }
  };

  const toggleActive = async (acc: AdminAccountItem) => {
    setBusyId(acc.id);
    try {
      await apiRequest(`/admin/accounts/${acc.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !acc.isActive }),
      });
      notify('success', acc.isActive ? `${acc.name} suspended & signed out.` : `${acc.name} reactivated.`);
      await onRefresh();
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const resetMfa = async (acc: AdminAccountItem) => {
    setBusyId(acc.id);
    try {
      await apiRequest(`/admin/accounts/${acc.id}/reset-mfa`, { method: 'POST' });
      notify('success', `MFA reset for ${acc.name}.`);
      await onRefresh();
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to reset MFA.');
    } finally {
      setBusyId(null);
    }
  };

  const revokeSessions = async (acc: AdminAccountItem) => {
    setBusyId(acc.id);
    try {
      const res = await apiRequest<{ revokedCount: number }>(`/admin/accounts/${acc.id}/revoke-sessions`, {
        method: 'POST',
      });
      notify('info', `Revoked ${res.revokedCount} active session(s) for ${acc.name}.`);
      await onRefresh();
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to revoke sessions.');
    } finally {
      setBusyId(null);
    }
  };

  const deleteAccount = async (acc: AdminAccountItem) => {
    if (!window.confirm(`Permanently delete ${acc.name} (${acc.email || acc.phone})?`)) return;
    setBusyId(acc.id);
    try {
      await apiRequest(`/admin/accounts/${acc.id}`, { method: 'DELETE' });
      notify('success', `Deleted account ${acc.name}.`);
      await onRefresh();
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to delete account.');
    } finally {
      setBusyId(null);
    }
  };

  const roleBadge = (role: string) => {
    if (role === 'owner') return 'bg-primary text-on-primary';
    if (role === 'staff') return 'bg-amber-100 text-amber-900 border border-amber-200';
    return 'bg-surface-warm text-on-surface-variant border border-outline-variant';
  };

  return (
    <main className="p-6 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[28px] font-semibold text-on-surface">
            Accounts &amp; MFA Control Center
          </h1>
          <p className="text-[14px] text-on-surface-variant">
            Manage Owner, Staff, and Customer accounts, roles, Google Authenticator MFA, loyalty points, and active sessions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="min-h-[44px] px-4 rounded-md bg-primary text-on-primary text-[13px] font-semibold inline-flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-[18px]">person_add</span>
          Create Account
        </button>
      </div>

      {/* Logged-in Admin's Google Authenticator MFA Card */}
      <MfaSetupCard />

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total Accounts', val: accounts.length },
          { label: 'Owners', val: accounts.filter((a) => a.role === 'owner').length },
          { label: 'Staff', val: accounts.filter((a) => a.role === 'staff').length },
          { label: 'Customers', val: accounts.filter((a) => a.role === 'customer').length },
          { label: 'MFA Protected', val: accounts.filter((a) => a.mfaEnabled).length },
        ].map((k) => (
          <div key={k.label} className="bg-surface rounded-md border border-outline-variant p-4">
            <div className="text-[12px] text-on-surface-variant">{k.label}</div>
            <div className="font-headline text-[24px] font-semibold text-on-surface tabular-nums mt-0.5">
              {k.val}
            </div>
          </div>
        ))}
      </div>

      {/* Filters & Search */}
      <div className="bg-surface rounded-md border border-outline-variant p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(['all', 'owner', 'staff', 'customer'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold capitalize transition ${
                roleFilter === r
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-warm text-on-surface border border-outline-variant hover:bg-secondary/40'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, email, phone..."
          className="min-h-[40px] w-full sm:w-72 px-3 rounded-md bg-surface-warm border border-outline-variant text-[13px]"
        />
      </div>

      {/* Accounts Table */}
      <div className="bg-surface rounded-md border border-outline-variant overflow-x-auto">
        <table className="w-full text-left border-collapse text-[13px]">
          <thead>
            <tr className="bg-surface-warm border-b border-outline-variant text-[11px] uppercase tracking-wider text-on-surface-variant">
              <th className="py-3 px-4">User</th>
              <th className="py-3 px-3">Role</th>
              <th className="py-3 px-3">Security / MFA</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-3">Orders / LTV</th>
              <th className="py-3 px-3">Loyalty</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {filtered.map((acc) => (
              <tr key={acc.id} className="hover:bg-surface-warm/50">
                <td className="py-3 px-4">
                  <div className="font-semibold text-on-surface">
                    {acc.name}
                    {acc.id === currentUser?.id && (
                      <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-secondary text-on-secondary">
                        You
                      </span>
                    )}
                  </div>
                  <div className="text-[12px] text-on-surface-variant">
                    {acc.email || '—'} {acc.phone ? `• ${acc.phone}` : ''}
                  </div>
                  <div className="text-[11px] text-on-surface-variant/80">
                    Sessions: {acc.activeSessionsCount} •{' '}
                    {acc.lastLoginAt
                      ? `Last login ${new Date(acc.lastLoginAt).toLocaleDateString('en-IN')}`
                      : 'Never logged in'}
                  </div>
                </td>
                <td className="py-3 px-3">
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase ${roleBadge(acc.role)}`}>
                    {acc.role}
                  </span>
                </td>
                <td className="py-3 px-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      acc.mfaEnabled
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-surface-warm text-on-surface-variant border border-outline-variant'
                    }`}
                  >
                    {acc.mfaEnabled ? 'Authenticator On' : 'OTP Only'}
                  </span>
                </td>
                <td className="py-3 px-3">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      acc.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {acc.isActive ? 'Active' : 'Suspended'}
                  </span>
                </td>
                <td className="py-3 px-3 tabular-nums">
                  <div className="font-medium">{acc.orderCount} orders</div>
                  <div className="text-[11px] text-on-surface-variant">{formatInr(acc.lifetimeValueInr)}</div>
                </td>
                <td className="py-3 px-3 tabular-nums font-semibold text-primary">
                  {acc.loyaltyPoints} pts
                </td>
                <td className="py-3 px-4 text-right">
                  <div className="inline-flex flex-wrap justify-end gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === acc.id}
                      onClick={() => openEdit(acc)}
                      className="px-2.5 py-1 rounded border border-outline-variant text-[11px] font-semibold hover:bg-surface-warm"
                    >
                      Edit
                    </button>
                    {acc.id !== currentUser?.id && (
                      <button
                        type="button"
                        disabled={busyId === acc.id}
                        onClick={() => void toggleActive(acc)}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                          acc.isActive
                            ? 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                        }`}
                      >
                        {acc.isActive ? 'Suspend' : 'Activate'}
                      </button>
                    )}
                    {isOwner && acc.mfaEnabled && (
                      <button
                        type="button"
                        disabled={busyId === acc.id}
                        onClick={() => void resetMfa(acc)}
                        className="px-2.5 py-1 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold hover:bg-amber-100"
                      >
                        Reset MFA
                      </button>
                    )}
                    {acc.activeSessionsCount > 0 && (
                      <button
                        type="button"
                        disabled={busyId === acc.id}
                        onClick={() => void revokeSessions(acc)}
                        className="px-2.5 py-1 rounded border border-outline-variant text-[11px] font-semibold hover:bg-surface-warm"
                      >
                        Sign Out
                      </button>
                    )}
                    {isOwner && acc.id !== currentUser?.id && acc.orderCount === 0 && (
                      <button
                        type="button"
                        disabled={busyId === acc.id}
                        onClick={() => void deleteAccount(acc)}
                        className="px-2.5 py-1 rounded bg-red-700 text-white text-[11px] font-semibold hover:opacity-90"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Create Account Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-charcoal/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md bg-surface rounded-lg border border-outline-variant p-6 flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-[20px] font-semibold">Create New Account</h3>
              <button type="button" onClick={() => setShowCreate(false)} className="text-on-surface-variant">
                ✕
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="Full Name"
              value={createForm.name}
              onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
              className="min-h-[42px] px-3 rounded border border-outline-variant text-sm"
            />
            <input
              type="email"
              placeholder="Email (optional if phone set)"
              value={createForm.email}
              onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
              className="min-h-[42px] px-3 rounded border border-outline-variant text-sm"
            />
            <input
              type="text"
              placeholder="Phone e.g. +919876543210"
              value={createForm.phone}
              onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
              className="min-h-[42px] px-3 rounded border border-outline-variant text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-on-surface-variant">Role</label>
                <select
                  value={createForm.role}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, role: e.target.value as 'customer' | 'staff' | 'owner' })
                  }
                  disabled={!isOwner}
                  className="mt-1 w-full min-h-[42px] px-3 rounded border border-outline-variant text-sm bg-surface"
                >
                  <option value="customer">Customer</option>
                  {isOwner && <option value="staff">Staff</option>}
                  {isOwner && <option value="owner">Owner</option>}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-on-surface-variant">Initial Loyalty Pts</label>
                <input
                  type="number"
                  min={0}
                  value={createForm.loyaltyPoints}
                  onChange={(e) => setCreateForm({ ...createForm, loyaltyPoints: Number(e.target.value) || 0 })}
                  className="mt-1 w-full min-h-[42px] px-3 rounded border border-outline-variant text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="min-h-[40px] px-4 rounded border border-outline-variant text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === 'create'}
                className="min-h-[40px] px-5 rounded bg-primary text-on-primary text-sm font-semibold"
              >
                {busyId === 'create' ? 'Creating...' : 'Create Account'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Account Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-charcoal/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleEditSave}
            className="w-full max-w-md bg-surface rounded-lg border border-outline-variant p-6 flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-[20px] font-semibold">Edit Account: {editing.name}</h3>
              <button type="button" onClick={() => setEditing(null)} className="text-on-surface-variant">
                ✕
              </button>
            </div>
            <input
              type="text"
              required
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
              placeholder="Full Name"
              className="min-h-[42px] px-3 rounded border border-outline-variant text-sm"
            />
            <input
              type="email"
              value={editForm.email}
              onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              placeholder="Email"
              className="min-h-[42px] px-3 rounded border border-outline-variant text-sm"
            />
            <input
              type="text"
              value={editForm.phone}
              onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
              placeholder="Phone"
              className="min-h-[42px] px-3 rounded border border-outline-variant text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-on-surface-variant">Role</label>
                <select
                  value={editForm.role}
                  disabled={!isOwner || editing.id === currentUser?.id}
                  onChange={(e) =>
                    setEditForm({ ...editForm, role: e.target.value as 'customer' | 'staff' | 'owner' })
                  }
                  className="mt-1 w-full min-h-[42px] px-3 rounded border border-outline-variant text-sm bg-surface disabled:opacity-60"
                >
                  <option value="customer">Customer</option>
                  <option value="staff">Staff</option>
                  <option value="owner">Owner</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-on-surface-variant">Segment</label>
                <select
                  value={editForm.segment}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      segment: e.target.value as 'new' | 'repeat' | 'vip' | 'inactive',
                    })
                  }
                  className="mt-1 w-full min-h-[42px] px-3 rounded border border-outline-variant text-sm bg-surface"
                >
                  <option value="new">New</option>
                  <option value="repeat">Repeat</option>
                  <option value="vip">VIP</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
            <div className="bg-surface-warm p-3 rounded border border-outline-variant flex flex-col gap-2">
              <div className="text-xs font-semibold text-on-surface">
                Adjust Loyalty Points (Current: {editing.loyaltyPoints} pts)
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={editForm.loyaltyPointsDelta}
                  onChange={(e) => setEditForm({ ...editForm, loyaltyPointsDelta: Number(e.target.value) || 0 })}
                  placeholder="+/- Points"
                  className="min-h-[38px] px-2.5 rounded border border-outline-variant bg-surface text-sm"
                />
                <input
                  type="text"
                  value={editForm.loyaltyReason}
                  onChange={(e) => setEditForm({ ...editForm, loyaltyReason: e.target.value })}
                  placeholder="Reason (optional)"
                  className="min-h-[38px] px-2.5 rounded border border-outline-variant bg-surface text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="min-h-[40px] px-4 rounded border border-outline-variant text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === editing.id}
                className="min-h-[40px] px-5 rounded bg-primary text-on-primary text-sm font-semibold"
              >
                {busyId === editing.id ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
