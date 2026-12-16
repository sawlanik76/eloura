import { useState } from 'react';
import {
  formatInr,
  getStatusBadgeClass,
  type AdminOrder,
  type AdminSection,
  type DashboardResponse,
} from './adminTypes';

interface AdminDashboardViewProps {
  data: DashboardResponse | null;
  loading: boolean;
  range: '7d' | '30d';
  onChangeRange: (range: '7d' | '30d') => void;
  onNavigate: (section: AdminSection, opts?: { openCreateProduct?: boolean }) => void;
  onOpenScanner: () => void;
  onSelectOrder: (order: AdminOrder) => void;
}

export function AdminDashboardView({
  data,
  loading,
  range,
  onChangeRange,
  onNavigate,
  onOpenScanner,
  onSelectOrder,
}: AdminDashboardViewProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (loading || !data) {
    return (
      <div className="p-6 flex flex-col gap-6 animate-pulse" aria-label="Loading operations dashboard">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-9 w-64 bg-surface-container rounded-md" />
            <div className="h-4 w-96 max-w-full bg-surface-container rounded-md" />
          </div>
          <div className="flex gap-3">
            <div className="h-11 w-32 bg-surface-container rounded-md" />
            <div className="h-11 w-32 bg-surface-container rounded-md" />
            <div className="h-11 w-36 bg-surface-container rounded-md" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-28 bg-surface-container rounded-md border border-outline-variant/60" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-64 bg-surface-container rounded-md" />
          <div className="h-64 bg-surface-container rounded-md" />
        </div>
      </div>
    );
  }

  const { kpis, salesSeries, statusBreakdown, topProducts, recentOrders, lowStockVariants } = data;

  // Build SVG line chart coordinates from real salesSeries
  const maxRevenue = Math.max(...salesSeries.map((s) => s.revenueInr), 5000);
  const xStart = 24;
  const xEnd = 616;
  const yBottom = 154;
  const yTop = 26;
  const count = Math.max(salesSeries.length, 2);

  const chartPoints = salesSeries.map((pt, idx) => {
    const x = xStart + (idx * (xEnd - xStart)) / (count - 1);
    const ratio = pt.revenueInr / maxRevenue;
    const y = yBottom - ratio * (yBottom - yTop);
    return { ...pt, x: Math.round(x), y: Math.round(y) };
  });
  const polylineString = chartPoints.map((p) => `${p.x},${p.y}`).join(' ');
  const areaString = `${xStart},${yBottom} ${polylineString} ${xEnd},${yBottom}`;

  // Build dynamic SVG donut chart segments
  const radius = 44;
  const circumference = 2 * Math.PI * radius; // ~276.46
  const donutSegments = [
    { key: 'Placed', label: 'Placed', count: statusBreakdown.Placed, stroke: '#1D4ED8', textClass: 'text-on-status-placed' },
    { key: 'Confirmed', label: 'Confirmed', count: statusBreakdown.Confirmed, stroke: '#B45309', textClass: 'text-on-status-confirmed' },
    { key: 'Packed', label: 'Packed', count: statusBreakdown.Packed, stroke: '#6D28D9', textClass: 'text-on-status-packed' },
    { key: 'Shipped', label: 'Shipped', count: statusBreakdown.Shipped, stroke: '#0F766E', textClass: 'text-on-status-shipped' },
    { key: 'Delivered', label: 'Delivered', count: statusBreakdown.Delivered, stroke: '#15803D', textClass: 'text-on-status-delivered' },
  ];
  const donutTotal = donutSegments.reduce((s, d) => s + d.count, 0);
  let cumulativeOffset = 0;

  const maxTopUnits = Math.max(...topProducts.map((p) => p.unitsSold), 1);

  return (
    <main className="p-6 flex flex-col gap-6">
      {/* Page Header & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[28px] leading-[36px] font-semibold tracking-[-0.15px] text-on-surface">
            Operations Dashboard
          </h1>
          <p className="font-body text-[14px] leading-[20px] text-on-surface-variant">
            Real-time website orders, poly bag (pannī) packing status, and wool inventory.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('barcodes')}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-md bg-surface border border-outline-variant text-on-surface font-label text-[14px] font-semibold hover:border-primary transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">print</span>
            <span>Print Labels</span>
          </button>
          <button
            type="button"
            onClick={onOpenScanner}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-md bg-secondary text-on-secondary font-label text-[14px] font-semibold hover:bg-surface-container-high transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">qr_code_scanner</span>
            <span>Scan Mode</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('products', { openCreateProduct: true })}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 transition-opacity cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* 8 KPI Cards */}
      <section aria-label="Key Performance Metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <article
          onClick={() => onNavigate('reports')}
          className="bg-surface rounded-md p-5 border border-outline-variant shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)] flex flex-col gap-2 hover:border-primary/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-[12px] font-semibold text-on-surface-variant">Today&apos;s Sales</span>
            <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">payments</span>
          </div>
          <span className="font-headline text-[28px] leading-[36px] font-semibold text-on-surface tabular-nums">
            {formatInr(kpis.salesTodayInr)}
          </span>
          <span
            className={`font-body text-[12px] ${
              kpis.salesDeltaPercent >= 0 ? 'text-success' : 'text-error'
            }`}
          >
            {kpis.salesDeltaPercent >= 0 ? '+' : ''}
            {kpis.salesDeltaPercent}% vs yesterday
          </span>
        </article>

        <article
          onClick={() => onNavigate('orders')}
          className="bg-surface rounded-md p-5 border border-outline-variant shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)] flex flex-col gap-2 hover:border-primary/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-[12px] font-semibold text-on-surface-variant">Orders Today</span>
            <span className="material-symbols-outlined text-[20px] text-on-status-placed" aria-hidden="true">shopping_bag</span>
          </div>
          <span className="font-headline text-[28px] leading-[36px] font-semibold text-on-surface tabular-nums">
            {kpis.ordersTodayCount}
          </span>
          <span className="font-body text-[12px] text-on-surface-variant">Auto-synced from web</span>
        </article>

        <article
          onClick={() => onNavigate('packing')}
          className="bg-surface rounded-md p-5 border border-outline-variant shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)] flex flex-col gap-2 hover:border-primary/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-[12px] font-semibold text-on-surface-variant">Pending to Pack</span>
            <span className="material-symbols-outlined text-[20px] text-on-status-confirmed" aria-hidden="true">hourglass_top</span>
          </div>
          <span className="font-headline text-[28px] leading-[36px] font-semibold text-on-status-confirmed tabular-nums">
            {kpis.pendingToPackCount}
          </span>
          <span className="font-body text-[12px] text-on-surface-variant">
            {kpis.priorityExpressCount} priority express
          </span>
        </article>

        <article
          onClick={() => onNavigate('packing')}
          className="bg-surface rounded-md p-5 border border-outline-variant shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)] flex flex-col gap-2 hover:border-primary/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-[12px] font-semibold text-on-surface-variant">Packed Today</span>
            <span className="material-symbols-outlined text-[20px] text-on-status-packed" aria-hidden="true">inventory_2</span>
          </div>
          <span className="font-headline text-[28px] leading-[36px] font-semibold text-on-status-packed tabular-nums">
            {kpis.packedTodayCount}
          </span>
          <span className="font-body text-[12px] text-on-surface-variant">
            {kpis.barcodeVerifiedPercent}% barcode verified
          </span>
        </article>

        <article
          onClick={() => onNavigate('shipping')}
          className="bg-surface rounded-md p-5 border border-outline-variant shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)] flex flex-col gap-2 hover:border-primary/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-[12px] font-semibold text-on-surface-variant">Shipped</span>
            <span className="material-symbols-outlined text-[20px] text-on-status-shipped" aria-hidden="true">local_shipping</span>
          </div>
          <span className="font-headline text-[28px] leading-[36px] font-semibold text-on-status-shipped tabular-nums">
            {kpis.shippedCount}
          </span>
          <span className="font-body text-[12px] text-on-surface-variant">Delhivery &amp; BlueDart</span>
        </article>

        <article
          onClick={() => onNavigate('shipping')}
          className="bg-surface rounded-md p-5 border border-outline-variant shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)] flex flex-col gap-2 hover:border-primary/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-[12px] font-semibold text-on-surface-variant">Returns</span>
            <span className="material-symbols-outlined text-[20px] text-on-status-cancelled" aria-hidden="true">assignment_return</span>
          </div>
          <span className="font-headline text-[28px] leading-[36px] font-semibold text-on-status-cancelled tabular-nums">
            {kpis.returnsCount}
          </span>
          <span className="font-body text-[12px] text-on-surface-variant">
            {kpis.returnsAwaitingScanIn} awaiting scan-in
          </span>
        </article>

        <article
          onClick={() => onNavigate('inventory')}
          className="bg-surface rounded-md p-5 border border-outline-variant shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)] flex flex-col gap-2 hover:border-primary/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-[12px] font-semibold text-on-surface-variant">Low-Stock Items</span>
            <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">warning</span>
          </div>
          <span className="font-headline text-[28px] leading-[36px] font-semibold text-primary tabular-nums">
            {kpis.lowStockCount}
          </span>
          <span className="font-body text-[12px] text-on-surface-variant">Below reorder level</span>
        </article>

        <article
          onClick={() => onNavigate('hrms')}
          className="bg-surface rounded-md p-5 border border-outline-variant shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)] flex flex-col gap-2 hover:border-primary/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="font-label text-[12px] font-semibold text-on-surface-variant">Active Staff</span>
            <span className="material-symbols-outlined text-[20px] text-on-status-delivered" aria-hidden="true">group</span>
          </div>
          <span className="font-headline text-[28px] leading-[36px] font-semibold text-on-surface tabular-nums">
            {kpis.activeStaffCount} / {kpis.totalStaffCount}
          </span>
          <span className="font-body text-[12px] text-on-surface-variant">
            {kpis.packersOnFloorCount} packers on floor
          </span>
        </article>
      </section>

      {/* Charts Row: Sales Line Chart + Orders by Status Donut */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Revenue Trend */}
        <article className="lg:col-span-2 bg-surface rounded-md p-6 border border-outline-variant shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)] flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-[22px] leading-[28px] font-semibold text-on-surface">
                Sales Revenue Trend
              </h2>
              <p className="font-body text-[12px] text-on-surface-variant">
                Daily gross orders in INR
                {hoveredIdx !== null && chartPoints[hoveredIdx] && (
                  <span className="ml-2 font-label font-semibold text-primary">
                    • {chartPoints[hoveredIdx].label}: {formatInr(chartPoints[hoveredIdx].revenueInr)} (
                    {chartPoints[hoveredIdx].ordersCount} order{chartPoints[hoveredIdx].ordersCount === 1 ? '' : 's'})
                  </span>
                )}
              </p>
            </div>
            <div className="inline-flex rounded-md border border-outline-variant p-1 bg-surface-warm">
              <button
                type="button"
                onClick={() => onChangeRange('7d')}
                className={`px-3 py-1.5 rounded-sm font-label text-[11px] font-semibold transition-colors cursor-pointer ${
                  range === '7d' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                7 Days
              </button>
              <button
                type="button"
                onClick={() => onChangeRange('30d')}
                className={`px-3 py-1.5 rounded-sm font-label text-[11px] font-semibold transition-colors cursor-pointer ${
                  range === '30d' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                30 Days
              </button>
            </div>
          </div>

          <svg
            viewBox="0 0 640 200"
            className="w-full h-48 overflow-visible"
            role="img"
            aria-label={`${range === '30d' ? '30-day' : '7-day'} sales revenue line chart`}
          >
            <defs>
              <linearGradient id="mw-sales-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7B1E2B" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#7B1E2B" stopOpacity="0" />
              </linearGradient>
            </defs>
            <line x1="0" y1="154" x2="640" y2="154" stroke="#E2D7C5" strokeWidth="1" />
            <line x1="0" y1="106" x2="640" y2="106" stroke="#E2D7C5" strokeDasharray="4 4" strokeWidth="1" />
            <line x1="0" y1="58" x2="640" y2="58" stroke="#E2D7C5" strokeDasharray="4 4" strokeWidth="1" />
            <polygon points={areaString} fill="url(#mw-sales-grad)" />
            <polyline
              fill="none"
              stroke="#7B1E2B"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polylineString}
            />
            {chartPoints.map((pt, idx) => {
              const isLast = idx === chartPoints.length - 1;
              const isHovered = hoveredIdx === idx;
              return (
                <g
                  key={pt.date + idx}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                >
                  <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isLast || isHovered ? 5.5 : 4}
                    fill={isLast || isHovered ? '#C9A24D' : '#7B1E2B'}
                    stroke="#7B1E2B"
                    strokeWidth={isLast || isHovered ? 2 : 0}
                  />
                  <text
                    x={pt.x}
                    y="182"
                    textAnchor="middle"
                    fontFamily="Inter, sans-serif"
                    fontSize="11"
                    fill="#564242"
                  >
                    {pt.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </article>

        {/* Orders by Status Donut */}
        <article className="bg-surface rounded-md p-6 border border-outline-variant shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)] flex flex-col gap-4">
          <h2 className="font-headline text-[22px] leading-[28px] font-semibold text-on-surface">
            Orders by Status
          </h2>
          <div className="flex items-center gap-6">
            <svg viewBox="0 0 120 120" className="w-32 h-32 shrink-0" role="img" aria-label="Orders by status donut chart">
              <circle cx="60" cy="60" r={radius} fill="none" stroke="#F5EFE6" strokeWidth="16" />
              {donutTotal > 0 &&
                donutSegments.map((seg) => {
                  const len = (seg.count / donutTotal) * circumference;
                  const dashOffset = -cumulativeOffset;
                  cumulativeOffset += len;
                  if (len <= 0) return null;
                  return (
                    <circle
                      key={seg.key}
                      cx="60"
                      cy="60"
                      r={radius}
                      fill="none"
                      stroke={seg.stroke}
                      strokeWidth="16"
                      strokeDasharray={`${len} ${circumference}`}
                      strokeDashoffset={dashOffset}
                      transform="rotate(-90 60 60)"
                    />
                  );
                })}
              <text
                x="60"
                y="65"
                textAnchor="middle"
                fontFamily="Playfair Display, Georgia, serif"
                fontSize="18"
                fontWeight="600"
                fill="#2B2B2B"
              >
                {statusBreakdown.totalOrders}
              </text>
            </svg>
            <div className="flex flex-col gap-2 text-[12px] w-full">
              {donutSegments.map((seg) => (
                <div key={seg.key} className="flex items-center justify-between">
                  <span className={`${seg.textClass} font-label font-semibold text-[11px]`}>{seg.label}</span>
                  <span className="tabular-nums font-label font-semibold text-on-surface">{seg.count}</span>
                </div>
              ))}
            </div>
          </div>
        </article>
      </section>

      {/* Bottom Grid: Top-Selling Woollens + Recent Orders + Low-Stock Alerts */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top-Selling Woollens */}
        <article className="bg-surface rounded-md p-6 border border-outline-variant shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)] flex flex-col gap-4">
          <h2 className="font-headline text-[22px] leading-[28px] font-semibold text-on-surface">
            Top-Selling Woollens
          </h2>
          <div className="flex flex-col gap-3.5">
            {topProducts.length === 0 ? (
              <p className="text-[13px] text-on-surface-variant">No sales recorded yet.</p>
            ) : (
              topProducts.slice(0, 4).map((prod, idx) => {
                const pct = Math.max(12, Math.round((prod.unitsSold / maxTopUnits) * 92));
                return (
                  <div key={prod.productId} className="flex flex-col gap-1">
                    <div className="flex justify-between gap-2 text-[12px]">
                      <span className="font-title font-medium text-on-surface truncate">{prod.productName}</span>
                      <span className="tabular-nums text-primary font-label font-semibold shrink-0">
                        {prod.unitsSold} units
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-surface-warm overflow-hidden">
                      <div
                        className={`h-full rounded-full ${idx < 2 ? 'bg-primary' : 'bg-accent'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </article>

        {/* Recent Orders */}
        <article className="bg-surface rounded-md p-6 border border-outline-variant shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)] flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-[22px] leading-[28px] font-semibold text-on-surface">
              Recent Orders
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="font-label text-[12px] font-semibold text-primary hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>
          <div className="flex flex-col gap-2.5">
            {recentOrders.slice(0, 4).map((ord) => (
              <button
                key={ord.id}
                type="button"
                onClick={() => onSelectOrder(ord)}
                className="w-full text-left p-3 rounded-md bg-surface-warm border border-outline-variant flex items-center justify-between gap-2 hover:border-primary transition-colors cursor-pointer"
              >
                <div className="flex flex-col min-w-0">
                  <span className="font-mono text-[12px] font-semibold text-on-surface">{ord.orderNumber}</span>
                  <span className="font-body text-[12px] text-on-surface-variant truncate">
                    {ord.shippingName} • {formatInr(ord.grandTotalInr)}
                  </span>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full font-label text-[11px] font-semibold shrink-0 ${getStatusBadgeClass(ord.status)}`}
                >
                  {ord.status}
                </span>
              </button>
            ))}
          </div>
        </article>

        {/* Low-Stock Alerts */}
        <article className="bg-surface rounded-md p-6 border border-outline-variant shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)] flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-[22px] leading-[28px] font-semibold text-on-surface">
              Low-Stock Alerts
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="font-label text-[12px] font-semibold text-primary hover:underline cursor-pointer"
            >
              Restock
            </button>
          </div>
          <div className="flex flex-col gap-2.5">
            {lowStockVariants.length === 0 ? (
              <p className="text-[13px] text-on-surface-variant">All SKU stock levels are healthy.</p>
            ) : (
              lowStockVariants.slice(0, 4).map((v) => {
                const critical = v.stock <= 3;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onNavigate('inventory')}
                    className={`w-full text-left p-3 rounded-md border border-outline-variant flex items-center justify-between gap-2 hover:border-primary transition-colors cursor-pointer ${
                      critical ? 'bg-status-cancelled-bg' : 'bg-status-confirmed-bg'
                    }`}
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-[14px] text-on-surface font-semibold truncate">
                        {v.product.name} ({v.size} / {v.colorName})
                      </span>
                      <span className="font-mono text-[12px] text-on-surface-variant">SKU: {v.sku}</span>
                    </div>
                    <span
                      className={`font-label text-[12px] font-semibold tabular-nums shrink-0 ${
                        critical ? 'text-on-status-cancelled' : 'text-on-status-confirmed'
                      }`}
                    >
                      {v.stock} left
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </article>
      </section>
    </main>
  );
}
