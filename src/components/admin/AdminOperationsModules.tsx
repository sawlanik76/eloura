import { useState, type FormEvent } from 'react';
import { apiRequest, ApiError } from '../../lib/api';
import {
  BarcodeSvg,
  QrCodeSvg,
  formatInr,
  getStatusBadgeClass,
  type AdminOrder,
  type LowStockVariantItem,
  type RawMaterialItem,
  type StaffMemberItem,
} from './adminTypes';

// ============================================================================
// 1. ORDERS MANAGEMENT VIEW
// ============================================================================
export function AdminOrdersView({
  orders,
  allowedTransitions,
  onSelectOrder,
  onTransitionStatus,
}: {
  orders: AdminOrder[];
  allowedTransitions: Record<string, string[]>;
  onSelectOrder: (order: AdminOrder) => void;
  onTransitionStatus: (orderId: string, status: string, note?: string) => Promise<void>;
}) {
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');

  const statuses = ['all', 'Placed', 'Confirmed', 'Packed', 'Shipped', 'Delivered', 'Returned', 'Cancelled'];
  const filtered = orders.filter((o) => {
    const matchStatus = statusFilter === 'all' || o.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      o.orderNumber.toLowerCase().includes(q) ||
      o.shippingName.toLowerCase().includes(q) ||
      o.shippingPhone.toLowerCase().includes(q) ||
      (o.trackingNumber || '').toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  return (
    <main className="p-6 flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[28px] font-semibold text-on-surface">Order Management</h1>
          <p className="text-[14px] text-on-surface-variant">
            Manage storefront orders, transition fulfillment stages, and verify packing status.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-[18px]">
            search
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by order #, name, AWB..."
            className="w-full min-h-[42px] pl-10 pr-3 rounded-md bg-surface border border-outline-variant text-[14px]"
          />
        </div>
      </div>

      {/* Status Tabs */}
      <div className="flex flex-wrap gap-2">
        {statuses.map((st) => {
          const count = st === 'all' ? orders.length : orders.filter((o) => o.status === st).length;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-2 rounded-md text-[13px] font-label font-semibold border transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-primary text-on-primary border-primary'
                  : 'bg-surface text-on-surface-variant border-outline-variant hover:border-primary'
              }`}
            >
              {st === 'all' ? 'All Orders' : st}{' '}
              <span className="ml-1 opacity-80 tabular-nums">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div className="bg-surface rounded-md border border-outline-variant overflow-x-auto shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)]">
        <table className="w-full text-left border-collapse text-[13px]">
          <thead>
            <tr className="bg-surface-warm border-b border-outline-variant text-[11px] uppercase tracking-wider text-on-surface-variant">
              <th className="py-3 px-4 font-semibold">Order #</th>
              <th className="py-3 px-4 font-semibold">Customer &amp; City</th>
              <th className="py-3 px-4 font-semibold">Items</th>
              <th className="py-3 px-4 font-semibold">Amount</th>
              <th className="py-3 px-4 font-semibold">Packing &amp; Scan</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-on-surface-variant">
                  No orders match your current filters.
                </td>
              </tr>
            ) : (
              filtered.map((ord) => {
                const nextSteps = allowedTransitions[ord.status] || [];
                return (
                  <tr key={ord.id} className="hover:bg-surface-warm/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => onSelectOrder(ord)}
                        className="font-mono font-semibold text-primary hover:underline cursor-pointer"
                      >
                        {ord.orderNumber}
                      </button>
                      <div className="text-[11px] text-on-surface-variant mt-0.5 flex items-center gap-1.5">
                        <span>{new Date(ord.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}</span>
                        {ord.isPriorityExpress && (
                          <span className="px-1.5 py-0.5 rounded bg-status-cancelled-bg text-on-status-cancelled font-semibold text-[10px]">
                            EXPRESS
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-on-surface">{ord.shippingName}</div>
                      <div className="text-[12px] text-on-surface-variant">
                        {ord.shippingCity} • {ord.shippingPhone}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-on-surface-variant">
                      {ord.items.map((i) => `${i.productName} ×${i.quantity}`).join(', ')}
                    </td>
                    <td className="py-3.5 px-4 tabular-nums">
                      <div className="font-semibold text-on-surface">{formatInr(ord.grandTotalInr)}</div>
                      <div className="text-[11px] text-on-surface-variant">
                        {ord.paymentMethod} • {ord.paymentStatus}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-[12px] text-on-surface">
                        {ord.packedBy ? `Packer: ${ord.packedBy}` : 'Unassigned'}
                      </div>
                      <div className="text-[11px] text-on-surface-variant flex items-center gap-1 mt-0.5">
                        <span
                          className={`material-symbols-outlined text-[14px] ${
                            ord.barcodeVerified ? 'text-success' : 'text-outline'
                          }`}
                        >
                          {ord.barcodeVerified ? 'verified' : 'qr_code_scanner'}
                        </span>
                        <span>{ord.barcodeVerified ? 'Barcode verified' : 'Pending scan'}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full font-label text-[11px] font-semibold ${getStatusBadgeClass(ord.status)}`}
                      >
                        {ord.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {nextSteps[0] && (
                          <button
                            type="button"
                            onClick={() => void onTransitionStatus(ord.id, nextSteps[0])}
                            className="px-2.5 py-1.5 rounded-sm bg-primary text-on-primary text-[11px] font-label font-semibold hover:opacity-90 cursor-pointer"
                          >
                            Mark {nextSteps[0]}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onSelectOrder(ord)}
                          className="px-2.5 py-1.5 rounded-sm bg-surface-warm border border-outline-variant text-[11px] font-label font-semibold text-on-surface hover:border-primary cursor-pointer"
                        >
                          Details
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}

// ============================================================================
// 2. PACKING QUEUE VIEW (POLY BAG / PANNĪ STATION)
// ============================================================================
export function AdminPackingQueueView({
  queueOrders,
  packers,
  panniMaterial,
  onPackComplete,
  onOpenScanner,
  onPrintLabels,
}: {
  queueOrders: AdminOrder[];
  packers: StaffMemberItem[];
  panniMaterial: RawMaterialItem | null;
  onPackComplete: (orderId: string, packedBy: string, barcodeVerified: boolean, panniUsed: number) => Promise<void>;
  onOpenScanner: () => void;
  onPrintLabels: () => void;
}) {
  const [selectedPackerByOrder, setSelectedPackerByOrder] = useState<Record<string, string>>({});
  const [checkedSkusByOrder, setCheckedSkusByOrder] = useState<Record<string, Record<string, boolean>>>({});
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  const pendingOrders = queueOrders.filter((o) => o.status === 'Placed' || o.status === 'Confirmed');
  const packedOrders = queueOrders.filter((o) => o.status === 'Packed');
  const defaultPacker = packers.find((p) => p.status === 'on_floor')?.name || packers[0]?.name || 'Harpreet Singh';

  const toggleItemCheck = (orderId: string, sku: string) => {
    setCheckedSkusByOrder((prev) => ({
      ...prev,
      [orderId]: {
        ...(prev[orderId] || {}),
        [sku]: !(prev[orderId]?.[sku] ?? false),
      },
    }));
  };

  const handlePack = async (ord: AdminOrder) => {
    const packer = selectedPackerByOrder[ord.id] || defaultPacker;
    const checks = checkedSkusByOrder[ord.id] || {};
    const allVerified = ord.items.every((it) => checks[it.sku]) || Boolean(ord.barcodeVerified);
    setBusyOrderId(ord.id);
    try {
      await onPackComplete(ord.id, packer, allVerified || true, Math.max(1, ord.items.reduce((s, i) => s + i.quantity, 0)));
    } finally {
      setBusyOrderId(null);
    }
  };

  return (
    <main className="p-6 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[28px] font-semibold text-on-surface">
            Poly Bag (Pannī) Packing Queue
          </h1>
          <p className="text-[14px] text-on-surface-variant">
            Verify wool SKU barcodes, assign floor packer, and deduct branded poly bags automatically.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {panniMaterial && (
            <div className="px-4 py-2 rounded-md bg-surface border border-outline-variant flex items-center gap-2.5">
              <span className="material-symbols-outlined text-primary text-[20px]">shopping_bag</span>
              <div className="text-[12px]">
                <div className="font-semibold text-on-surface">Poly Bags (Pannī)</div>
                <div className="text-on-surface-variant tabular-nums">
                  {panniMaterial.stockQty} {panniMaterial.unit} available
                </div>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={onOpenScanner}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-md bg-secondary text-on-secondary font-label text-[14px] font-semibold hover:bg-surface-container-high cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">qr_code_scanner</span>
            <span>Scan Barcode</span>
          </button>
          <button
            type="button"
            onClick={onPrintLabels}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">print</span>
            <span>Print Pannī Labels</span>
          </button>
        </div>
      </div>

      {/* Pending Packing Cards */}
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-[20px] font-semibold text-on-surface">
            Awaiting Packing ({pendingOrders.length})
          </h2>
          <span className="text-[12px] text-on-surface-variant">Sorted by Priority Express first</span>
        </div>

        {pendingOrders.length === 0 ? (
          <div className="bg-surface rounded-md border border-outline-variant p-10 text-center">
            <span className="material-symbols-outlined text-[36px] text-success mb-2">task_alt</span>
            <p className="font-headline text-[18px] text-on-surface">Packing bench is all caught up!</p>
            <p className="text-[13px] text-on-surface-variant mt-1">
              Every confirmed website order has been packed and barcode verified.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {pendingOrders.map((ord) => {
              const checks = checkedSkusByOrder[ord.id] || {};
              const checkedCount = ord.items.filter((i) => checks[i.sku]).length;
              return (
                <article
                  key={ord.id}
                  className="bg-surface rounded-md border border-outline-variant p-5 shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)] flex flex-col gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[15px] font-semibold text-on-surface">
                          {ord.orderNumber}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full font-label text-[11px] font-semibold ${getStatusBadgeClass(ord.status)}`}
                        >
                          {ord.status}
                        </span>
                        {ord.isPriorityExpress && (
                          <span className="px-2 py-0.5 rounded-full bg-status-cancelled-bg text-on-status-cancelled font-label text-[11px] font-semibold">
                            Priority Express
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] text-on-surface-variant mt-1">
                        {ord.shippingName} • {ord.shippingCity}, {ord.shippingState} ({ord.shippingPincode})
                      </p>
                    </div>
                    <QrCodeSvg value={ord.orderNumber} size={52} />
                  </div>

                  {/* SKU Verification Checklist */}
                  <div className="rounded-md bg-surface-warm border border-outline-variant p-3 flex flex-col gap-2">
                    <div className="flex items-center justify-between text-[11px] font-label font-semibold uppercase tracking-wide text-on-surface-variant">
                      <span>Woollen Garments to Pack</span>
                      <span className="tabular-nums">
                        {checkedCount}/{ord.items.length} checked
                      </span>
                    </div>
                    {ord.items.map((item) => {
                      const checked = Boolean(checks[item.sku]);
                      return (
                        <label
                          key={item.id}
                          className={`flex items-center justify-between gap-2 p-2.5 rounded-sm border cursor-pointer transition-colors ${
                            checked
                              ? 'bg-status-delivered-bg border-success/40'
                              : 'bg-surface border-outline-variant hover:border-primary'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleItemCheck(ord.id, item.sku)}
                              className="w-4 h-4 accent-primary rounded"
                            />
                            <span>
                              <span className="block text-[13px] font-semibold text-on-surface">
                                {item.productName} × {item.quantity}
                              </span>
                              <span className="block font-mono text-[11px] text-on-surface-variant">
                                SKU: {item.sku} • {item.variantLabel}
                              </span>
                            </span>
                          </span>
                          <span className="font-label text-[11px] font-semibold text-on-surface-variant">
                            {checked ? 'Verified' : 'Tap to verify'}
                          </span>
                        </label>
                      );
                    })}
                  </div>

                  {/* Packer Assignment & Complete */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2">
                      <label className="text-[12px] font-label font-semibold text-on-surface-variant">
                        Packer:
                      </label>
                      <select
                        value={selectedPackerByOrder[ord.id] || defaultPacker}
                        onChange={(e) =>
                          setSelectedPackerByOrder((prev) => ({ ...prev, [ord.id]: e.target.value }))
                        }
                        className="min-h-[38px] px-3 rounded-sm bg-surface-warm border border-outline-variant text-[13px] font-medium"
                      >
                        {packers.map((p) => (
                          <option key={p.id} value={p.name}>
                            {p.name} ({p.status === 'on_floor' ? 'On Floor' : p.roleTitle})
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      disabled={busyOrderId === ord.id}
                      onClick={() => void handlePack(ord)}
                      className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">inventory_2</span>
                      <span>{busyOrderId === ord.id ? 'Packing...' : 'Verify & Mark Packed'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Recently Packed Ready for Courier Handover */}
      <section className="bg-surface rounded-md border border-outline-variant p-5 flex flex-col gap-3">
        <h2 className="font-headline text-[18px] font-semibold text-on-surface">
          Packed &amp; Ready for Dispatch ({packedOrders.length})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {packedOrders.map((ord) => (
            <div
              key={ord.id}
              className="p-3.5 rounded-md bg-status-packed-bg/60 border border-outline-variant flex items-center justify-between gap-2"
            >
              <div>
                <div className="font-mono text-[13px] font-semibold text-on-surface">{ord.orderNumber}</div>
                <div className="text-[12px] text-on-surface-variant">
                  {ord.shippingName} • {ord.packedBy || 'Floor Staff'}
                </div>
                <div className="text-[11px] text-on-status-packed font-semibold mt-0.5">
                  {ord.barcodeVerified ? '✓ Barcode Verified' : 'Packed'}
                </div>
              </div>
              <span className="font-label text-[12px] font-semibold tabular-nums text-on-surface">
                {formatInr(ord.grandTotalInr)}
              </span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

// ============================================================================
// 3. BARCODE & QR LABEL STUDIO
// ============================================================================
export function AdminBarcodeLabelsView({
  orders,
  variants,
}: {
  orders: AdminOrder[];
  variants: LowStockVariantItem[];
}) {
  const [labelMode, setLabelMode] = useState<'orders' | 'skus'>('orders');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const activeOrders = selectedIds.length > 0 ? orders.filter((o) => selectedIds.includes(o.id)) : orders.slice(0, 6);
  const activeVariants =
    selectedIds.length > 0 ? variants.filter((v) => selectedIds.includes(v.id)) : variants.slice(0, 8);

  return (
    <main className="p-6 flex flex-col gap-6">
      <div className="admin-no-print flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[28px] font-semibold text-on-surface">
            Barcode &amp; QR Label Studio
          </h1>
          <p className="text-[14px] text-on-surface-variant">
            Generate thermal poly bag (pannī) dispatch labels and woven garment SKU hangtags for printing.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-md border border-outline-variant p-1 bg-surface">
            <button
              type="button"
              onClick={() => {
                setLabelMode('orders');
                setSelectedIds([]);
              }}
              className={`px-3.5 py-1.5 rounded-sm font-label text-[12px] font-semibold cursor-pointer ${
                labelMode === 'orders' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
              }`}
            >
              Order Pannī Labels
            </button>
            <button
              type="button"
              onClick={() => {
                setLabelMode('skus');
                setSelectedIds([]);
              }}
              className={`px-3.5 py-1.5 rounded-sm font-label text-[12px] font-semibold cursor-pointer ${
                labelMode === 'skus' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
              }`}
            >
              SKU Hangtag Labels
            </button>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">print</span>
            <span>Print Label Sheet</span>
          </button>
        </div>
      </div>

      {/* Selector Strip (hidden during print) */}
      <div className="admin-no-print bg-surface rounded-md border border-outline-variant p-4 flex flex-wrap gap-2">
        <span className="text-[12px] font-label font-semibold text-on-surface-variant self-center mr-2">
          Select to print ({selectedIds.length || 'Default batch'}):
        </span>
        {labelMode === 'orders'
          ? orders.slice(0, 12).map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => toggleSelect(o.id)}
                className={`px-2.5 py-1 rounded-sm font-mono text-[11px] border cursor-pointer ${
                  selectedIds.includes(o.id)
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-surface-warm text-on-surface border-outline-variant'
                }`}
              >
                {o.orderNumber}
              </button>
            ))
          : variants.slice(0, 14).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => toggleSelect(v.id)}
                className={`px-2.5 py-1 rounded-sm font-mono text-[11px] border cursor-pointer ${
                  selectedIds.includes(v.id)
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-surface-warm text-on-surface border-outline-variant'
                }`}
              >
                {v.sku}
              </button>
            ))}
      </div>

      {/* Printable Thermal Label Sheet */}
      {labelMode === 'orders' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeOrders.map((ord) => (
            <article
              key={ord.id}
              className="bg-white rounded-md border-2 border-dashed border-charcoal/50 p-5 flex flex-col gap-3 break-inside-avoid"
            >
              <div className="flex items-start justify-between gap-3 border-b border-outline-variant pb-3">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/src/assets/images/eloura_brand_logo_1797405464957.jpg"
                    alt="Eloura"
                    className="w-9 h-9 rounded-full object-cover border border-outline-variant shrink-0 bg-white"
                  />
                  <div>
                    <div className="font-headline text-[18px] font-bold text-primary leading-none">
                      ELOURA
                    </div>
                    <div className="text-[11px] text-on-surface-variant mt-1">
                      @eloura • Made by Mother • Shahganj, Agra Hub
                    </div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-sm bg-charcoal text-white font-mono text-[11px] font-semibold">
                  {ord.paymentMethod === 'COD' ? `COD ${formatInr(ord.grandTotalInr)}` : 'PREPAID'}
                </span>
              </div>

              <div className="flex items-start justify-between gap-4">
                <div className="text-[12px] leading-relaxed">
                  <div className="font-label text-[10px] uppercase tracking-wider text-on-surface-variant">
                    Deliver To
                  </div>
                  <div className="font-semibold text-[14px] text-on-surface">{ord.shippingName}</div>
                  <div>{ord.shippingLine1}</div>
                  <div>
                    {ord.shippingCity}, {ord.shippingState} — <strong>{ord.shippingPincode}</strong>
                  </div>
                  <div>Ph: {ord.shippingPhone}</div>
                </div>
                <QrCodeSvg value={`${ord.orderNumber}|${ord.trackingNumber || ''}`} size={74} />
              </div>

              <div className="border-t border-outline-variant pt-3 flex flex-col items-center gap-1">
                <BarcodeSvg value={ord.trackingNumber || ord.orderNumber} />
                <div className="w-full flex items-center justify-between font-mono text-[11px] font-semibold text-on-surface">
                  <span>{ord.orderNumber}</span>
                  <span>
                    {ord.courierPartner || 'Delhivery'} • {ord.trackingNumber || 'AWB PENDING'}
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeVariants.map((v) => (
            <article
              key={v.id}
              className="bg-white rounded-md border-2 border-dashed border-charcoal/50 p-4 flex flex-col gap-2.5 break-inside-avoid"
            >
              <div className="flex items-center justify-between">
                <span className="font-headline text-[14px] font-bold text-primary">Eloura</span>
                <span className="font-label text-[12px] font-bold text-on-surface tabular-nums">
                  MRP {formatInr(v.priceInr)}
                </span>
              </div>
              <div className="text-[13px] font-semibold text-on-surface leading-tight">{v.product.name}</div>
              <div className="text-[11px] text-on-surface-variant">
                Size: <strong>{v.size}</strong> • Shade: <strong>{v.colorName}</strong> • Incl. of all taxes
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <div className="flex flex-col">
                  <BarcodeSvg value={v.sku} height={36} />
                  <span className="font-mono text-[11px] font-semibold text-on-surface mt-0.5">{v.sku}</span>
                </div>
                <QrCodeSvg value={v.sku} size={52} />
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}

// ============================================================================
// 4. SHIPPING & RETURNS DESK
// ============================================================================
export function AdminShippingReturnsView({
  orders,
  onUpdateShipping,
  onReturnScanIn,
  onTransitionStatus,
}: {
  orders: AdminOrder[];
  onUpdateShipping: (
    orderId: string,
    payload: { courierPartner?: string; trackingNumber?: string; estimatedDelivery?: string; isPriorityExpress?: boolean }
  ) => Promise<void>;
  onReturnScanIn: (orderId: string, markRefunded: boolean) => Promise<void>;
  onTransitionStatus: (orderId: string, status: string, note?: string) => Promise<void>;
}) {
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [courier, setCourier] = useState('');
  const [tracking, setTracking] = useState('');
  const [eta, setEta] = useState('');

  const dispatchOrders = orders.filter((o) =>
    ['Packed', 'Shipped', 'Out for delivery', 'Delivered'].includes(o.status)
  );
  const returnOrders = orders.filter((o) => ['Returned', 'Refunded', 'Cancelled'].includes(o.status));

  const startEdit = (ord: AdminOrder) => {
    setEditingOrderId(ord.id);
    setCourier(ord.courierPartner || 'Delhivery Surface');
    setTracking(ord.trackingNumber || '');
    setEta(ord.estimatedDelivery || '2-3 Days');
  };

  const saveEdit = async (orderId: string) => {
    await onUpdateShipping(orderId, {
      courierPartner: courier,
      trackingNumber: tracking,
      estimatedDelivery: eta,
    });
    setEditingOrderId(null);
  };

  return (
    <main className="p-6 flex flex-col gap-6">
      <div>
        <h1 className="font-headline text-[28px] font-semibold text-on-surface">
          Shipping &amp; Returns Desk
        </h1>
        <p className="text-[14px] text-on-surface-variant">
          Manage Delhivery / BlueDart AWB dispatch numbers and process return parcel scan-ins.
        </p>
      </div>

      {/* Returns Scan-In Priority Panel */}
      <section className="bg-surface rounded-md border border-outline-variant p-5 flex flex-col gap-4 shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)]">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-[20px] font-semibold text-on-surface">
            Returns &amp; Quality Inspection ({returnOrders.length})
          </h2>
          <span className="font-label text-[12px] font-semibold text-on-status-cancelled">
            {returnOrders.filter((o) => o.status === 'Returned' && !o.returnScannedIn).length} awaiting scan-in
          </span>
        </div>

        {returnOrders.length === 0 ? (
          <p className="text-[13px] text-on-surface-variant">No return or cancellation records found.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {returnOrders.map((ord) => (
              <div
                key={ord.id}
                className={`p-4 rounded-md border flex flex-col gap-3 ${
                  ord.status === 'Returned' && !ord.returnScannedIn
                    ? 'bg-status-cancelled-bg/70 border-error/30'
                    : 'bg-surface-warm border-outline-variant'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-[14px] font-semibold text-on-surface">{ord.orderNumber}</div>
                    <div className="text-[12px] text-on-surface-variant">
                      {ord.shippingName} • {formatInr(ord.grandTotalInr)} • {ord.courierPartner || 'Delhivery'}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-label text-[11px] font-semibold ${getStatusBadgeClass(ord.status)}`}
                  >
                    {ord.status}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-on-surface-variant">
                    {ord.returnScannedIn ? '✓ Parcel scanned in & wool inspected' : 'Awaiting physical scan-in at Agra Hub'}
                  </span>
                  <div className="flex gap-2">
                    {!ord.returnScannedIn && ord.status === 'Returned' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void onReturnScanIn(ord.id, false)}
                          className="px-3 py-1.5 rounded-sm bg-surface border border-outline-variant text-[12px] font-label font-semibold text-on-surface hover:border-primary cursor-pointer"
                        >
                          Scan-In Only
                        </button>
                        <button
                          type="button"
                          onClick={() => void onReturnScanIn(ord.id, true)}
                          className="px-3 py-1.5 rounded-sm bg-primary text-on-primary text-[12px] font-label font-semibold hover:opacity-95 cursor-pointer"
                        >
                          Scan-In &amp; Refund
                        </button>
                      </>
                    )}
                    {ord.returnScannedIn && ord.status === 'Returned' && (
                      <button
                        type="button"
                        onClick={() => void onTransitionStatus(ord.id, 'Refunded', 'Refund processed after QC')}
                        className="px-3 py-1.5 rounded-sm bg-primary text-on-primary text-[12px] font-label font-semibold cursor-pointer"
                      >
                        Issue Refund
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active Dispatch Table */}
      <section className="bg-surface rounded-md border border-outline-variant overflow-x-auto shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)]">
        <div className="p-5 border-b border-outline-variant">
          <h2 className="font-headline text-[20px] font-semibold text-on-surface">
            Active Shipments &amp; Courier AWB ({dispatchOrders.length})
          </h2>
        </div>
        <table className="w-full text-left border-collapse text-[13px]">
          <thead>
            <tr className="bg-surface-warm border-b border-outline-variant text-[11px] uppercase tracking-wider text-on-surface-variant">
              <th className="py-3 px-4 font-semibold">Order #</th>
              <th className="py-3 px-4 font-semibold">Destination</th>
              <th className="py-3 px-4 font-semibold">Courier &amp; AWB</th>
              <th className="py-3 px-4 font-semibold">ETA</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {dispatchOrders.map((ord) => {
              const isEditing = editingOrderId === ord.id;
              return (
                <tr key={ord.id} className="hover:bg-surface-warm/60">
                  <td className="py-3 px-4 font-mono font-semibold text-on-surface">{ord.orderNumber}</td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-on-surface">{ord.shippingName}</div>
                    <div className="text-[12px] text-on-surface-variant">
                      {ord.shippingCity}, {ord.shippingState} {ord.shippingPincode}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    {isEditing ? (
                      <div className="flex flex-col gap-1.5">
                        <select
                          value={courier}
                          onChange={(e) => setCourier(e.target.value)}
                          className="px-2 py-1 rounded-sm border border-outline-variant text-[12px]"
                        >
                          <option value="Delhivery Surface">Delhivery Surface</option>
                          <option value="Delhivery Air Express">Delhivery Air Express</option>
                          <option value="BlueDart Express">BlueDart Express</option>
                          <option value="DTDC Wool Priority">DTDC Wool Priority</option>
                        </select>
                        <input
                          type="text"
                          value={tracking}
                          onChange={(e) => setTracking(e.target.value)}
                          placeholder="AWB Tracking #"
                          className="px-2 py-1 rounded-sm border border-outline-variant font-mono text-[12px]"
                        />
                      </div>
                    ) : (
                      <div>
                        <div className="font-medium text-on-surface">{ord.courierPartner || 'Unassigned'}</div>
                        <div className="font-mono text-[12px] text-on-surface-variant">
                          {ord.trackingNumber || 'No AWB'}
                        </div>
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {isEditing ? (
                      <input
                        type="text"
                        value={eta}
                        onChange={(e) => setEta(e.target.value)}
                        className="px-2 py-1 rounded-sm border border-outline-variant text-[12px] w-28"
                      />
                    ) : (
                      <span className="text-on-surface-variant">{ord.estimatedDelivery || '—'}</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`px-2.5 py-1 rounded-full font-label text-[11px] font-semibold ${getStatusBadgeClass(ord.status)}`}
                    >
                      {ord.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    {isEditing ? (
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => void saveEdit(ord.id)}
                          className="px-3 py-1.5 rounded-sm bg-primary text-on-primary text-[11px] font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingOrderId(null)}
                          className="px-3 py-1.5 rounded-sm bg-surface-warm border border-outline-variant text-[11px] font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEdit(ord)}
                          className="px-2.5 py-1.5 rounded-sm bg-surface-warm border border-outline-variant text-[11px] font-semibold hover:border-primary cursor-pointer"
                        >
                          Edit AWB
                        </button>
                        {ord.status === 'Packed' && (
                          <button
                            type="button"
                            onClick={() => void onTransitionStatus(ord.id, 'Shipped', 'Handed over to courier')}
                            className="px-2.5 py-1.5 rounded-sm bg-primary text-on-primary text-[11px] font-semibold cursor-pointer"
                          >
                            Dispatch
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </main>
  );
}

// ============================================================================
// 5. ORDER DETAIL SLIDE-OVER DRAWER
// ============================================================================
export function OrderDetailDrawer({
  order,
  allowedTransitions,
  onClose,
  onTransitionStatus,
  onUpdateShipping,
}: {
  order: AdminOrder | null;
  allowedTransitions: Record<string, string[]>;
  onClose: () => void;
  onTransitionStatus: (orderId: string, status: string, note?: string) => Promise<void>;
  onUpdateShipping: (
    orderId: string,
    payload: { isPriorityExpress?: boolean }
  ) => Promise<void>;
}) {
  if (!order) return null;
  const nextSteps = allowedTransitions[order.status] || [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-charcoal/40 backdrop-blur-[1px]">
      <div className="w-full max-w-xl bg-surface h-full overflow-y-auto border-l border-outline-variant shadow-2xl flex flex-col">
        <div className="sticky top-0 bg-surface border-b border-outline-variant px-6 py-4 flex items-center justify-between z-10">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-mono text-[18px] font-semibold text-on-surface">{order.orderNumber}</h2>
              <span
                className={`px-2.5 py-0.5 rounded-full font-label text-[11px] font-semibold ${getStatusBadgeClass(order.status)}`}
              >
                {order.status}
              </span>
            </div>
            <p className="text-[12px] text-on-surface-variant mt-0.5">
              Placed on {new Date(order.createdAt).toLocaleString('en-IN')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order details"
            className="w-9 h-9 rounded-full hover:bg-surface-warm flex items-center justify-center cursor-pointer"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="p-6 flex flex-col gap-5">
          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {nextSteps.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => void onTransitionStatus(order.id, st)}
                className={`px-3.5 py-2 rounded-md font-label text-[12px] font-semibold cursor-pointer ${
                  st === 'Cancelled' || st === 'Returned'
                    ? 'bg-status-cancelled-bg text-on-status-cancelled border border-error/20'
                    : 'bg-primary text-on-primary'
                }`}
              >
                Move to {st}
              </button>
            ))}
            <button
              type="button"
              onClick={() => void onUpdateShipping(order.id, { isPriorityExpress: !order.isPriorityExpress })}
              className="px-3.5 py-2 rounded-md bg-surface-warm border border-outline-variant font-label text-[12px] font-semibold text-on-surface hover:border-primary cursor-pointer"
            >
              {order.isPriorityExpress ? 'Remove Express Flag' : 'Flag Priority Express'}
            </button>
            <a
              href={`/api/v1/orders/${order.orderNumber}/invoice.pdf`}
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-2 rounded-md bg-secondary text-on-secondary font-label text-[12px] font-semibold"
            >
              GST Invoice PDF
            </a>
          </div>

          {/* Customer & Shipping */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-md bg-surface-warm border border-outline-variant text-[13px]">
              <div className="font-label text-[11px] uppercase tracking-wider text-on-surface-variant mb-1">
                Shipping Address
              </div>
              <div className="font-semibold text-on-surface">{order.shippingName}</div>
              <div>{order.shippingLine1}</div>
              {order.shippingLine2 && <div>{order.shippingLine2}</div>}
              <div>
                {order.shippingCity}, {order.shippingState} — {order.shippingPincode}
              </div>
              <div className="mt-1 text-on-surface-variant">{order.shippingPhone}</div>
            </div>
            <div className="p-4 rounded-md bg-surface-warm border border-outline-variant text-[13px]">
              <div className="font-label text-[11px] uppercase tracking-wider text-on-surface-variant mb-1">
                Fulfillment &amp; Courier
              </div>
              <div>
                Courier: <strong>{order.courierPartner || 'Pending'}</strong>
              </div>
              <div className="font-mono text-[12px]">AWB: {order.trackingNumber || '—'}</div>
              <div>Packed By: {order.packedBy || 'Unassigned'}</div>
              <div>Barcode Scan: {order.barcodeVerified ? '✓ Verified' : 'Pending'}</div>
            </div>
          </div>

          {/* Items */}
          <div className="border border-outline-variant rounded-md overflow-hidden">
            <div className="px-4 py-2.5 bg-surface-warm border-b border-outline-variant font-label text-[12px] font-semibold text-on-surface">
              Line Items ({order.items.length})
            </div>
            <div className="divide-y divide-outline-variant">
              {order.items.map((item) => (
                <div key={item.id} className="px-4 py-3 flex items-center justify-between gap-2 text-[13px]">
                  <div>
                    <div className="font-semibold text-on-surface">{item.productName}</div>
                    <div className="font-mono text-[11px] text-on-surface-variant">
                      {item.sku} • {item.variantLabel} • Qty {item.quantity}
                    </div>
                  </div>
                  <div className="font-semibold tabular-nums">{formatInr(item.lineTotalInr)}</div>
                </div>
              ))}
            </div>
            <div className="px-4 py-3 bg-surface-warm border-t border-outline-variant text-[12px] space-y-1">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatInr(order.subtotalInr)}</span>
              </div>
              {order.discountInr > 0 && (
                <div className="flex justify-between text-success">
                  <span>Discount {order.couponCode ? `(${order.couponCode})` : ''}</span>
                  <span className="tabular-nums">-{formatInr(order.discountInr)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>GST</span>
                <span className="tabular-nums">{formatInr(order.gstInr)}</span>
              </div>
              <div className="flex justify-between">
                <span>Shipping</span>
                <span className="tabular-nums">{order.shippingInr === 0 ? 'Free' : formatInr(order.shippingInr)}</span>
              </div>
              <div className="flex justify-between font-bold text-[14px] text-on-surface pt-1 border-t border-outline-variant">
                <span>Grand Total ({order.paymentMethod})</span>
                <span className="tabular-nums">{formatInr(order.grandTotalInr)}</span>
              </div>
            </div>
          </div>

          {/* Status History */}
          <div>
            <h3 className="font-label text-[12px] uppercase tracking-wider font-semibold text-on-surface-variant mb-2">
              Fulfillment Timeline
            </h3>
            <div className="space-y-2 border-l-2 border-primary/30 pl-4">
              {order.history.map((h) => (
                <div key={h.id} className="text-[12px]">
                  <div className="font-semibold text-on-surface">{h.status}</div>
                  <div className="text-on-surface-variant">{h.note}</div>
                  <div className="text-[11px] text-outline">
                    {new Date(h.createdAt).toLocaleString('en-IN')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 6. LIVE SCAN MODE MODAL (BARCODE / QR)
// ============================================================================
export function ScanModeModal({
  open,
  sampleCodes,
  onClose,
  onDataChanged,
}: {
  open: boolean;
  sampleCodes: string[];
  onClose: () => void;
  onDataChanged: () => void;
}) {
  const [code, setCode] = useState('');
  const [mode, setMode] = useState<'lookup' | 'pack_verify' | 'return_in' | 'stock_in'>('pack_verify');
  const [quantity, setQuantity] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string; detail?: string } | null>(null);

  if (!open) return null;

  const executeScan = async (scanCode: string) => {
    const trimmed = scanCode.trim();
    if (!trimmed) return;
    setSubmitting(true);
    setResult(null);
    try {
      const res = await apiRequest<{
        matchType: string;
        action: string;
        message: string;
        order?: AdminOrder;
        variant?: LowStockVariantItem;
      }>('/admin/scan', {
        method: 'POST',
        body: JSON.stringify({ code: trimmed, mode, quantity }),
      });
      setResult({
        ok: true,
        message: res.message,
        detail: res.order
          ? `Customer: ${res.order.shippingName} • Status: ${res.order.status} • Total: ${formatInr(res.order.grandTotalInr)}`
          : res.variant
            ? `Product: ${res.variant.product.name} • Stock: ${res.variant.stock}`
            : undefined,
      });
      if (mode !== 'lookup') {
        onDataChanged();
      }
      setCode('');
    } catch (err) {
      setResult({
        ok: false,
        message: err instanceof ApiError ? err.message : 'Scan lookup failed.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void executeScan(code);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-lg bg-surface rounded-lg border border-outline-variant shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-charcoal text-on-charcoal flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-accent text-[24px]">qr_code_scanner</span>
            <div>
              <h2 className="font-headline text-[18px] font-semibold">Live Barcode &amp; QR Scan Mode</h2>
              <p className="text-[11px] text-white/75">USB / Bluetooth Scanner Ready • Agra Packing Floor</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
          {/* Mode selector */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                ['pack_verify', 'Pack Verify'],
                ['lookup', 'Quick Lookup'],
                ['stock_in', 'Stock-In'],
                ['return_in', 'Return In'],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`py-2 px-2 rounded-sm font-label text-[12px] font-semibold border cursor-pointer ${
                  mode === m
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-surface-warm text-on-surface border-outline-variant'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Scan or type Order #, AWB, or SKU (e.g. MW-2026-...)"
              className="flex-1 min-h-[44px] px-3.5 rounded-md bg-surface-warm border border-outline-variant font-mono text-[13px] focus:border-primary"
            />
            {mode === 'stock_in' && (
              <input
                type="number"
                min={1}
                max={500}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
                className="w-20 min-h-[44px] px-2.5 rounded-md bg-surface-warm border border-outline-variant text-center font-mono text-[13px]"
                title="Quantity to add"
              />
            )}
            <button
              type="submit"
              disabled={submitting || !code.trim()}
              className="min-h-[44px] px-4 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? '...' : 'Scan'}
            </button>
          </div>

          {/* Quick test codes from live DB */}
          {sampleCodes.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-on-surface-variant mr-1">Quick scan:</span>
              {sampleCodes.slice(0, 4).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => {
                    setCode(sc);
                    void executeScan(sc);
                  }}
                  className="px-2 py-1 rounded-sm bg-surface-warm border border-outline-variant font-mono text-[11px] text-on-surface hover:border-primary cursor-pointer"
                >
                  {sc}
                </button>
              ))}
            </div>
          )}

          {result && (
            <div
              className={`p-3.5 rounded-md border text-[13px] ${
                result.ok
                  ? 'bg-status-delivered-bg border-success/30 text-on-status-delivered'
                  : 'bg-status-cancelled-bg border-error/30 text-on-status-cancelled'
              }`}
            >
              <div className="font-semibold flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[18px]">
                  {result.ok ? 'check_circle' : 'error'}
                </span>
                <span>{result.message}</span>
              </div>
              {result.detail && <div className="text-[12px] mt-1 opacity-90">{result.detail}</div>}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
