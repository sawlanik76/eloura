import type { Order } from '../../types/api';

export type AdminSection =
  | 'dashboard'
  | 'orders'
  | 'packing'
  | 'barcodes'
  | 'inventory'
  | 'products'
  | 'hrms'
  | 'customers'
  | 'accounts'
  | 'shipping'
  | 'reports'
  | 'settings';

export interface AdminAccountItem {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: 'customer' | 'staff' | 'owner';
  isActive: boolean;
  mfaEnabled: boolean;
  lastLoginAt: string | null;
  loyaltyPoints: number;
  segment: string;
  orderCount: number;
  lifetimeValueInr: number;
  activeSessionsCount: number;
  createdAt: string;
}

export interface AdminOrder extends Order {
  packedBy?: string | null;
  barcodeVerified?: boolean;
  isPriorityExpress?: boolean;
  returnScannedIn?: boolean;
}

export interface RawMaterialItem {
  id: string;
  sku: string;
  name: string;
  category: 'wool_yarn' | 'packaging' | 'accessories' | string;
  unit: string;
  stockQty: number;
  reorderLevel: number;
  supplier: string;
  hubLocation: string;
  updatedAt: string;
}

export interface StaffMemberItem {
  id: string;
  employeeCode: string;
  name: string;
  roleTitle: string;
  hub: string;
  phone: string;
  shift: string;
  monthlySalaryInr: number;
  status: 'on_floor' | 'present' | 'off_duty' | 'leave';
  lastCheckInAt: string | null;
  joinedAt: string;
}

export interface LowStockVariantItem {
  id: string;
  sku: string;
  size: string;
  colorName: string;
  colorHex: string;
  priceInr: number;
  stock: number;
  lowStockThreshold: number;
  product: { id: string; name: string; slug: string; isActive?: boolean };
}

export interface DashboardNotification {
  id: string;
  severity: 'high' | 'medium' | 'info';
  title: string;
  detail: string;
  targetSection: AdminSection;
}

export interface DashboardResponse {
  range: '7d' | '30d';
  kpis: {
    salesTodayInr: number;
    salesYesterdayInr: number;
    salesDeltaPercent: number;
    ordersTodayCount: number;
    totalRevenueInr: number;
    totalOrdersCount: number;
    pendingToPackCount: number;
    priorityExpressCount: number;
    packedTodayCount: number;
    barcodeVerifiedPercent: number;
    shippedCount: number;
    returnsCount: number;
    returnsAwaitingScanIn: number;
    lowStockCount: number;
    activeStaffCount: number;
    totalStaffCount: number;
    packersOnFloorCount: number;
    totalCustomers: number;
  };
  salesSeries: Array<{
    label: string;
    date: string;
    revenueInr: number;
    ordersCount: number;
  }>;
  statusBreakdown: {
    Placed: number;
    Confirmed: number;
    Packed: number;
    Shipped: number;
    Delivered: number;
    Cancelled: number;
    Returned: number;
    totalOrders: number;
  };
  topProducts: Array<{
    productId: string;
    productName: string;
    unitsSold: number;
    revenueInr: number;
  }>;
  recentOrders: AdminOrder[];
  lowStockVariants: LowStockVariantItem[];
  lowStockMaterials: RawMaterialItem[];
  notifications: DashboardNotification[];
}

export interface GlobalSearchResult {
  orders: AdminOrder[];
  variants: LowStockVariantItem[];
  customers: Array<{
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    segment: string;
    loyaltyPoints: number;
  }>;
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function getStatusBadgeClass(status: string): string {
  switch (status) {
    case 'Placed':
      return 'bg-status-placed-bg text-on-status-placed';
    case 'Confirmed':
      return 'bg-status-confirmed-bg text-on-status-confirmed';
    case 'Packed':
      return 'bg-status-packed-bg text-on-status-packed';
    case 'Shipped':
    case 'Out for delivery':
      return 'bg-status-shipped-bg text-on-status-shipped';
    case 'Delivered':
      return 'bg-status-delivered-bg text-on-status-delivered';
    case 'Cancelled':
    case 'Returned':
    case 'Refunded':
      return 'bg-status-cancelled-bg text-on-status-cancelled';
    default:
      return 'bg-surface-container text-on-surface-variant';
  }
}

export function getStaffStatusBadge(status: StaffMemberItem['status']): { label: string; className: string } {
  switch (status) {
    case 'on_floor':
      return { label: 'On Floor', className: 'bg-status-delivered-bg text-on-status-delivered' };
    case 'present':
      return { label: 'Present', className: 'bg-status-placed-bg text-on-status-placed' };
    case 'off_duty':
      return { label: 'Off Duty', className: 'bg-surface-container text-on-surface-variant' };
    case 'leave':
      return { label: 'On Leave', className: 'bg-status-cancelled-bg text-on-status-cancelled' };
  }
}

/** Deterministic crisp linear barcode SVG for SKU & Poly Bag (Pannī) thermal labels */
export function BarcodeSvg({ value, height = 44 }: { value: string; height?: number }) {
  const bars: Array<{ x: number; w: number }> = [];
  let cursor = 6;
  bars.push({ x: cursor, w: 2 });
  cursor += 4;
  bars.push({ x: cursor, w: 1 });
  cursor += 3;
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    const pattern = [
      ((code >> 5) & 1) + 1,
      ((code >> 4) & 1) + 1,
      ((code >> 3) & 1) + 1,
      ((code >> 2) & 1) + 1,
      ((code >> 1) & 1) + 1,
      (code & 1) + 1,
    ];
    for (let j = 0; j < pattern.length; j += 2) {
      bars.push({ x: cursor, w: pattern[j] });
      cursor += pattern[j] + pattern[j + 1];
    }
  }
  bars.push({ x: cursor, w: 2 });
  cursor += 4;
  bars.push({ x: cursor, w: 1 });
  cursor += 8;

  return (
    <svg
      viewBox={`0 0 ${cursor} ${height}`}
      className="w-full max-w-[240px] h-11"
      role="img"
      aria-label={`Barcode ${value}`}
    >
      <rect width={cursor} height={height} fill="#FFFFFF" />
      {bars.map((bar, idx) => (
        <rect key={idx} x={bar.x} y={2} width={bar.w} height={height - 4} fill="#2B2B2B" />
      ))}
    </svg>
  );
}

/** Deterministic crisp QR matrix SVG for poly bag & tracking scan labels */
export function QrCodeSvg({ value, size = 72 }: { value: string; size?: number }) {
  const grid = 15;
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const cells: Array<{ r: number; c: number }> = [];
  const isFinder = (r: number, c: number) =>
    (r < 5 && c < 5) || (r < 5 && c >= grid - 5) || (r >= grid - 5 && c < 5);

  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      if (isFinder(r, c)) {
        const lr = r < 5 ? r : r - (grid - 5);
        const lc = c < 5 ? c : c - (grid - 5);
        const border = lr === 0 || lr === 4 || lc === 0 || lc === 4;
        const center = lr === 2 && lc === 2;
        if (border || center) cells.push({ r, c });
      } else {
        const bit = ((hash ^ (r * 31 + c * 17 + (value.charCodeAt((r + c) % value.length) || 7))) >>> 0) % 2;
        if (bit === 1) cells.push({ r, c });
      }
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${grid + 2} ${grid + 2}`}
      className="shrink-0 bg-white border border-outline-variant rounded-sm"
      role="img"
      aria-label={`QR code ${value}`}
    >
      <rect width={grid + 2} height={grid + 2} fill="#FFFFFF" />
      {cells.map((cell, idx) => (
        <rect key={idx} x={cell.c + 1} y={cell.r + 1} width={1} height={1} fill="#2B2B2B" />
      ))}
    </svg>
  );
}
