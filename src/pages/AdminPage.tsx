import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, ApiError } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { hasAnyPermission } from '../../shared/permissions';
import { TurnstileWidget } from '../components/TurnstileWidget';
import { AdminDashboardView } from '../components/admin/AdminDashboardView';
import {
  AdminBarcodeLabelsView,
  AdminOrdersView,
  AdminPackingQueueView,
  AdminShippingReturnsView,
  OrderDetailDrawer,
  ScanModeModal,
} from '../components/admin/AdminOperationsModules';
import {
  AdminCustomersCrmView,
  AdminHrmsStaffView,
  AdminInventoryWoolView,
  AdminProductsView,
  AdminReportsView,
  AdminSettingsView,
} from '../components/admin/AdminCatalogOrgModules';
import {
  formatInr,
  getStatusBadgeClass,
  type AdminOrder,
  type AdminSection,
  type DashboardResponse,
  type GlobalSearchResult,
  type LowStockVariantItem,
  type RawMaterialItem,
  type StaffMemberItem,
} from '../components/admin/adminTypes';

const NAV_ITEMS: Array<{ id: AdminSection; label: string; icon: string; requiredPermissions: string[] }> = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', requiredPermissions: ['dashboard.view'] },
  { id: 'orders', label: 'Orders', icon: 'receipt_long', requiredPermissions: ['orders.view'] },
  { id: 'packing', label: 'Packing Queue', icon: 'inventory_2', requiredPermissions: ['packing.view'] },
  { id: 'barcodes', label: 'Barcode & QR', icon: 'qr_code_2', requiredPermissions: ['barcodes.view'] },
  { id: 'inventory', label: 'Inventory & Wool', icon: 'warehouse', requiredPermissions: ['inventory.view'] },
  { id: 'products', label: 'Products', icon: 'checkroom', requiredPermissions: ['products.view'] },
  { id: 'hrms', label: 'HRMS & Staff', icon: 'badge', requiredPermissions: ['hrms.view'] },
  { id: 'customers', label: 'Customers CRM', icon: 'group', requiredPermissions: ['customers.view'] },
  { id: 'shipping', label: 'Shipping & Returns', icon: 'local_shipping', requiredPermissions: ['shipping.view'] },
  { id: 'reports', label: 'Reports', icon: 'bar_chart', requiredPermissions: ['reports.view'] },
  {
    id: 'settings',
    label: 'Settings',
    icon: 'settings',
    requiredPermissions: ['settings.view', 'access.view_users', 'access.manage_roles', 'access.view_access_logs'],
  },
];

function StaffLoginGate() {
  const { refreshUser, notify } = useStore();
  const [loginMethod, setLoginMethod] = useState<'password' | 'otp'>('password');
  const [identifier, setIdentifier] = useState('owner@eloura.in');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [mfaStep, setMfaStep] = useState(false);
  const [mfaChallengeToken, setMfaChallengeToken] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileEnabled, setTurnstileEnabled] = useState(false);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [devHint, setDevHint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleTurnstileToken = useCallback((token: string) => setTurnstileToken(token), []);
  const handleTurnstileConfig = useCallback((enabled: boolean) => setTurnstileEnabled(enabled), []);

  const requestOtp = async (target?: string) => {
    const idVal = (target ?? identifier).trim();
    if (!idVal) return;
    if (turnstileEnabled && !turnstileToken) {
      notify('error', 'Please complete the Cloudflare security check first.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest<{ sent: boolean; devOtpHint?: string }>('/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({
          identifier: idVal,
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });
      setIdentifier(idVal);
      setOtpSent(true);
      setMfaStep(false);
      setDevHint(res.devOtpHint || null);
      if (res.devOtpHint) setOtp(res.devOtpHint);
      setTurnstileResetKey((k) => k + 1);
      notify('success', `OTP sent to ${idVal}`);
    } catch (err) {
      setTurnstileResetKey((k) => k + 1);
      notify('error', err instanceof ApiError ? err.message : 'Unable to send OTP.');
    } finally {
      setBusy(false);
    }
  };

  const verifyPasswordLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (turnstileEnabled && !turnstileToken) {
      notify('error', 'Please complete the Cloudflare security check first.');
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest<{ mfaRequired?: boolean; mfaChallengeToken?: string }>('/auth/login-password', {
        method: 'POST',
        body: JSON.stringify({
          email: identifier.trim(),
          password,
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });
      if (res.mfaRequired && res.mfaChallengeToken) {
        setMfaChallengeToken(res.mfaChallengeToken);
        setMfaCode('');
        setMfaStep(true);
        notify('info', 'Enter your Google Authenticator 6-digit code.');
        return;
      }
      await refreshUser();
      notify('success', 'Signed in to Eloura Operations Console.');
    } catch (err) {
      setTurnstileResetKey((k) => k + 1);
      notify('error', err instanceof ApiError ? err.message : 'Invalid email or password.');
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest<{ mfaRequired?: boolean; mfaChallengeToken?: string }>('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ identifier, code: otp }),
      });
      if (res.mfaRequired && res.mfaChallengeToken) {
        setMfaChallengeToken(res.mfaChallengeToken);
        setMfaCode('');
        setMfaStep(true);
        notify('info', 'Enter your Google Authenticator 6-digit code.');
        return;
      }
      await refreshUser();
      notify('success', 'Signed in to Eloura Operations Console.');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Invalid OTP.');
    } finally {
      setBusy(false);
    }
  };

  const verifyMfa = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest('/auth/verify-mfa', {
        method: 'POST',
        body: JSON.stringify({ mfaChallengeToken, code: mfaCode }),
      });
      await refreshUser();
      notify('success', 'Signed in to Eloura Operations Console.');
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Invalid Google Authenticator code.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-warm flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-surface rounded-lg border border-outline-variant shadow-[0_12px_36px_-8px_rgba(43,43,43,0.12)] overflow-hidden">
        <div className="px-6 py-5 bg-primary text-on-primary flex items-center gap-3.5">
          <img
            src="/src/assets/images/eloura_brand_logo_1797405464957.jpg"
            alt="Eloura"
            className="w-12 h-12 rounded-full object-cover bg-white shrink-0 border border-white/30"
          />
          <div>
            <div className="font-headline text-[24px] font-semibold leading-none">Eloura</div>
            <div className="text-[12px] text-white/85 mt-1.5">
              Made by Mother • Operations Console • Agra Hub
            </div>
          </div>
        </div>
        <div className="p-6 flex flex-col gap-5">
          <div className="text-[13px] text-on-surface-variant">
            Sign in with your authorized <strong>Owner</strong> or <strong>Staff</strong> email to access live orders,
            poly bag packing, wool inventory, and HRMS.
          </div>

          {!otpSent && !mfaStep && (
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-md bg-surface-warm border border-outline-variant">
              <button
                type="button"
                onClick={() => setLoginMethod('password')}
                className={`py-1.5 rounded text-[12px] font-semibold cursor-pointer ${
                  loginMethod === 'password' ? 'bg-primary text-on-primary' : 'text-on-surface'
                }`}
              >
                Email &amp; Password
              </button>
              <button
                type="button"
                onClick={() => setLoginMethod('otp')}
                className={`py-1.5 rounded text-[12px] font-semibold cursor-pointer ${
                  loginMethod === 'otp' ? 'bg-primary text-on-primary' : 'text-on-surface'
                }`}
              >
                Email OTP
              </button>
            </div>
          )}

          {!otpSent && !mfaStep && loginMethod === 'otp' && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy || (turnstileEnabled && !turnstileToken)}
                onClick={() => void requestOtp('owner@eloura.in')}
                className="flex-1 px-3 py-2 rounded-md bg-surface-warm border border-outline-variant text-[12px] font-label font-semibold text-on-surface hover:border-primary disabled:opacity-50 cursor-pointer"
              >
                Owner Demo OTP
              </button>
              <button
                type="button"
                disabled={busy || (turnstileEnabled && !turnstileToken)}
                onClick={() => void requestOtp('staff@eloura.in')}
                className="flex-1 px-3 py-2 rounded-md bg-surface-warm border border-outline-variant text-[12px] font-label font-semibold text-on-surface hover:border-primary disabled:opacity-50 cursor-pointer"
              >
                Staff Demo OTP
              </button>
            </div>
          )}

          {mfaStep ? (
            <form onSubmit={verifyMfa} className="flex flex-col gap-3">
              <div className="text-[12px] text-on-surface-variant flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-primary">phonelink_lock</span>
                <span>Enter 6-digit <strong>Google Authenticator</strong> code for {identifier}</span>
              </div>
              <input
                type="text"
                required
                autoFocus
                maxLength={6}
                inputMode="numeric"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                className="min-h-[48px] px-3.5 rounded-md bg-surface-warm border border-outline-variant font-mono text-[18px] tracking-[0.35em] text-center"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMfaStep(false);
                    setOtpSent(false);
                    setMfaChallengeToken('');
                  }}
                  className="px-4 min-h-[44px] rounded-md bg-surface-warm border border-outline-variant text-[13px] font-semibold cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={busy || mfaCode.length !== 6}
                  className="flex-1 min-h-[44px] rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer"
                >
                  {busy ? 'Verifying MFA...' : 'Verify Authenticator'}
                </button>
              </div>
            </form>
          ) : !otpSent && loginMethod === 'password' ? (
            <form onSubmit={verifyPasswordLogin} className="flex flex-col gap-3">
              <label className="text-[12px] font-label font-semibold text-on-surface">Staff / Owner Email</label>
              <input
                type="email"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="min-h-[44px] px-3.5 rounded-md bg-surface-warm border border-outline-variant text-[14px]"
              />
              <label className="text-[12px] font-label font-semibold text-on-surface">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="min-h-[44px] px-3.5 rounded-md bg-surface-warm border border-outline-variant text-[14px]"
              />
              <TurnstileWidget
                onTokenChange={handleTurnstileToken}
                onConfigLoaded={handleTurnstileConfig}
                resetTrigger={turnstileResetKey}
              />
              <button
                type="submit"
                disabled={busy || (turnstileEnabled && !turnstileToken)}
                className="min-h-[44px] rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Signing in...' : 'Sign In & Verify MFA'}
              </button>
            </form>
          ) : !otpSent ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void requestOtp();
              }}
              className="flex flex-col gap-3"
            >
              <label className="text-[12px] font-label font-semibold text-on-surface">Staff / Owner Email</label>
              <input
                type="email"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="min-h-[44px] px-3.5 rounded-md bg-surface-warm border border-outline-variant text-[14px]"
              />
              <TurnstileWidget
                onTokenChange={handleTurnstileToken}
                onConfigLoaded={handleTurnstileConfig}
                resetTrigger={turnstileResetKey}
              />
              <button
                type="submit"
                disabled={busy || (turnstileEnabled && !turnstileToken)}
                className="min-h-[44px] rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Sending OTP...' : 'Send Login OTP'}
              </button>
            </form>
          ) : (
            <form onSubmit={verifyOtp} className="flex flex-col gap-3">
              <div className="text-[12px] text-on-surface-variant">
                Enter the 6-digit OTP sent to <strong>{identifier}</strong>
                {devHint && (
                  <span className="ml-1.5 px-2 py-0.5 rounded bg-secondary-container text-on-secondary-container font-mono font-semibold">
                    OTP: {devHint}
                  </span>
                )}
              </div>
              <input
                type="text"
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="6-digit OTP"
                className="min-h-[44px] px-3.5 rounded-md bg-surface-warm border border-outline-variant font-mono text-[16px] tracking-widest text-center"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setOtpSent(false)}
                  className="px-4 min-h-[44px] rounded-md bg-surface-warm border border-outline-variant text-[13px] font-semibold cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 min-h-[44px] rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95 cursor-pointer"
                >
                  {busy ? 'Verifying...' : 'Verify & Enter Console'}
                </button>
              </div>
            </form>
          )}

          <div className="pt-3 border-t border-outline-variant flex items-center justify-between text-[12px]">
            <Link to="/" className="text-primary font-semibold hover:underline">
              ← Return to Eloura Storefront
            </Link>
            <span className="text-on-surface-variant">@eloura</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminPage() {
  const { user, authLoading, logout, notify } = useStore();

  const [section, setSection] = useState<AdminSection>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [range, setRange] = useState<'7d' | '30d'>('7d');
  const [dashLoading, setDashLoading] = useState(true);
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);

  // Module datasets
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [allowedTransitions, setAllowedTransitions] = useState<Record<string, string[]>>({});
  const [queueOrders, setQueueOrders] = useState<AdminOrder[]>([]);
  const [packers, setPackers] = useState<StaffMemberItem[]>([]);
  const [panniMaterial, setPanniMaterial] = useState<RawMaterialItem | null>(null);
  const [variants, setVariants] = useState<LowStockVariantItem[]>([]);
  const [materials, setMaterials] = useState<RawMaterialItem[]>([]);
  const [products, setProducts] = useState<
    Array<{
      id: string;
      name: string;
      subtitle: string;
      woolType: string;
      artisanRegion: string;
      basePriceInr: number;
      isBestSeller: boolean;
      isActive: boolean;
      images: string[];
      category: { name: string };
      variants: Array<{ id: string; sku: string; stock: number; size: string; colorName: string }>;
    }>
  >([]);
  const [categories, setCategories] = useState<
    Array<{
      id: string;
      name: string;
      slug: string;
      description: string;
      imageUrl: string;
      sortOrder: number;
      productCount: number;
    }>
  >([]);
  const [staff, setStaff] = useState<StaffMemberItem[]>([]);
  const [staffSummary, setStaffSummary] = useState({
    total: 0,
    onFloor: 0,
    present: 0,
    offDuty: 0,
    onLeave: 0,
    monthlyPayrollInr: 0,
  });
  const [customers, setCustomers] = useState<
    Array<{
      id: string;
      name: string;
      email: string | null;
      phone: string | null;
      loyaltyPoints: number;
      segment: string;
      orderCount: number;
      lifetimeValueInr: number;
      createdAt: string;
    }>
  >([]);
  const [reportSummary, setReportSummary] = useState<{
    grossSalesInr: number;
    totalGstCollectedInr: number;
    totalDiscountsInr: number;
    shippingCollectedInr: number;
    completedOrderCount: number;
    returnsAndCancelledCount: number;
    returnsValueInr: number;
  } | null>(null);
  const [auditLogs, setAuditLogs] = useState<
    Array<{
      id: string;
      actorEmail: string;
      action: string;
      entityType: string;
      entityId: string;
      detailsJson: string;
      createdAt: string;
    }>
  >([]);
  const [coupons, setCoupons] = useState<
    Array<{
      id: string;
      code: string;
      description: string;
      discountType: string;
      discountValue: number;
      minOrderInr: number;
      isActive: boolean;
      usedCount: number;
    }>
  >([]);
  const [banners, setBanners] = useState<
    Array<{
      id: string;
      key: string;
      title: string;
      subtitle: string;
      couponCode: string | null;
      isActive: boolean;
    }>
  >([]);
  const [reviews, setReviews] = useState<
    Array<{
      id: string;
      authorName: string;
      rating: number;
      title: string;
      body: string;
      status: string;
      product: { name: string };
    }>
  >([]);

  // Modals & Popovers
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [openCreateProductFlag, setOpenCreateProductFlag] = useState(false);

  // Global search
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GlobalSearchResult | null>(null);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isAuthorized = Boolean(user && (user.role === 'owner' || user.role === 'staff'));

  const loadDashboard = useCallback(
    async (selectedRange: '7d' | '30d' = range) => {
      if (!isAuthorized) return;
      setDashLoading(true);
      try {
        const res = await apiRequest<DashboardResponse>(`/admin/dashboard?range=${selectedRange}`);
        setDashboard(res);
      } catch (err) {
        notify('error', err instanceof ApiError ? err.message : 'Failed to load dashboard.');
      } finally {
        setDashLoading(false);
      }
    },
    [isAuthorized, range, notify]
  );

  const loadOrders = useCallback(async () => {
    if (!isAuthorized) return;
    const res = await apiRequest<{ orders: AdminOrder[]; allowedTransitions: Record<string, string[]> }>(
      '/admin/orders'
    );
    setOrders(res.orders);
    setAllowedTransitions(res.allowedTransitions);
  }, [isAuthorized]);

  const loadPackingQueue = useCallback(async () => {
    if (!isAuthorized) return;
    const res = await apiRequest<{
      queueOrders: AdminOrder[];
      packers: StaffMemberItem[];
      panniMaterial: RawMaterialItem | null;
    }>('/admin/packing-queue');
    setQueueOrders(res.queueOrders);
    setPackers(res.packers);
    setPanniMaterial(res.panniMaterial);
  }, [isAuthorized]);

  const loadInventoryAndWool = useCallback(async () => {
    if (!isAuthorized) return;
    const [invRes, matRes] = await Promise.all([
      apiRequest<{ variants: LowStockVariantItem[] }>('/admin/inventory'),
      apiRequest<{ materials: RawMaterialItem[] }>('/admin/materials'),
    ]);
    setVariants(invRes.variants);
    setMaterials(matRes.materials);
  }, [isAuthorized]);

  const loadProducts = useCallback(async () => {
    if (!isAuthorized) return;
    const [prodRes, catRes] = await Promise.all([
      apiRequest<{ products: typeof products }>('/admin/products'),
      apiRequest<{ categories: typeof categories }>('/admin/categories'),
    ]);
    setProducts(prodRes.products);
    setCategories(catRes.categories);
  }, [isAuthorized]);

  const loadStaff = useCallback(async () => {
    if (!isAuthorized) return;
    const res = await apiRequest<{ staff: StaffMemberItem[]; summary: typeof staffSummary }>('/admin/staff');
    setStaff(res.staff);
    setStaffSummary(res.summary);
  }, [isAuthorized]);

  const loadCustomers = useCallback(async () => {
    if (!isAuthorized) return;
    const res = await apiRequest<{ customers: typeof customers }>('/admin/customers');
    setCustomers(res.customers);
  }, [isAuthorized]);

  const loadReports = useCallback(async () => {
    if (!isAuthorized) return;
    const [repRes, logRes] = await Promise.all([
      apiRequest<{ summary: NonNullable<typeof reportSummary> }>('/admin/reports'),
      apiRequest<{ logs: typeof auditLogs }>('/admin/audit-logs'),
    ]);
    setReportSummary(repRes.summary);
    setAuditLogs(logRes.logs);
  }, [isAuthorized]);

  const loadSettings = useCallback(async () => {
    if (!isAuthorized) return;
    const [cpRes, bnRes, rvRes] = await Promise.all([
      apiRequest<{ coupons: typeof coupons }>('/admin/coupons'),
      apiRequest<{ banners: typeof banners }>('/admin/banners'),
      apiRequest<{ reviews: typeof reviews }>('/admin/reviews'),
    ]);
    setCoupons(cpRes.coupons);
    setBanners(bnRes.banners);
    setReviews(rvRes.reviews);
  }, [isAuthorized]);

  const refreshActiveSection = useCallback(async () => {
    if (!isAuthorized) return;
    await loadDashboard(range);
    if (section === 'orders' || section === 'shipping') await loadOrders();
    if (section === 'packing') await loadPackingQueue();
    if (section === 'barcodes') {
      await Promise.all([loadOrders(), loadInventoryAndWool()]);
    }
    if (section === 'inventory') await loadInventoryAndWool();
    if (section === 'products') await loadProducts();
    if (section === 'hrms') await loadStaff();
    if (section === 'customers') await loadCustomers();
    if (section === 'reports') await loadReports();
    if (section === 'settings') await loadSettings();
  }, [
    isAuthorized,
    section,
    range,
    loadDashboard,
    loadOrders,
    loadPackingQueue,
    loadInventoryAndWool,
    loadProducts,
    loadStaff,
    loadCustomers,
    loadReports,
    loadSettings,
  ]);

  useEffect(() => {
    if (!isAuthorized) return;
    void loadDashboard(range);
    void loadOrders();
  }, [isAuthorized, range, loadDashboard, loadOrders]);

  useEffect(() => {
    if (!isAuthorized) return;
    if (section === 'packing') void loadPackingQueue();
    if (section === 'barcodes') {
      void loadOrders();
      void loadInventoryAndWool();
    }
    if (section === 'inventory') void loadInventoryAndWool();
    if (section === 'products') void loadProducts();
    if (section === 'hrms') void loadStaff();
    if (section === 'customers') void loadCustomers();
    if (section === 'shipping') void loadOrders();
    if (section === 'reports') void loadReports();
    if (section === 'settings') void loadSettings();
  }, [
    isAuthorized,
    section,
    loadPackingQueue,
    loadOrders,
    loadInventoryAndWool,
    loadProducts,
    loadStaff,
    loadCustomers,
    loadReports,
    loadSettings,
  ]);

  // Debounced global search
  useEffect(() => {
    if (!isAuthorized) return;
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    const trimmed = globalQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults(null);
      return;
    }
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const res = await apiRequest<GlobalSearchResult>(`/admin/search?q=${encodeURIComponent(trimmed)}`);
        setSearchResults(res);
      } catch {
        setSearchResults(null);
      }
    }, 220);
    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    };
  }, [globalQuery, isAuthorized]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-surface-warm flex items-center justify-center">
        <div className="text-on-surface-variant font-label text-[14px]">Loading Operations Console...</div>
      </div>
    );
  }

  if (!isAuthorized) {
    return <StaffLoginGate />;
  }

  const navigateTo = (next: AdminSection, opts?: { openCreateProduct?: boolean }) => {
    setSection(next);
    setMobileMenuOpen(false);
    setOpenCreateProductFlag(Boolean(opts?.openCreateProduct));
  };

  // Mutation handlers
  const handleTransitionStatus = async (orderId: string, status: string, note?: string) => {
    try {
      const res = await apiRequest<{ order: AdminOrder }>(`/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, note }),
      });
      notify('success', `Order ${res.order.orderNumber} updated to ${res.order.status}.`);
      if (selectedOrder?.id === orderId) setSelectedOrder(res.order);
      await Promise.all([loadOrders(), loadDashboard(range)]);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Status update failed.');
    }
  };

  const handleUpdateShipping = async (
    orderId: string,
    payload: { courierPartner?: string; trackingNumber?: string; estimatedDelivery?: string; isPriorityExpress?: boolean }
  ) => {
    try {
      const res = await apiRequest<{ order: AdminOrder }>(`/admin/orders/${orderId}/shipping`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      notify('success', `Shipping updated for ${res.order.orderNumber}.`);
      if (selectedOrder?.id === orderId) setSelectedOrder(res.order);
      await Promise.all([loadOrders(), loadDashboard(range)]);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Shipping update failed.');
    }
  };

  const handleReturnScanIn = async (orderId: string, markRefunded: boolean) => {
    try {
      const res = await apiRequest<{ order: AdminOrder }>(`/admin/orders/${orderId}/return-scan-in`, {
        method: 'POST',
        body: JSON.stringify({ markRefunded }),
      });
      notify(
        'success',
        markRefunded
          ? `Return ${res.order.orderNumber} scanned in & refunded.`
          : `Return ${res.order.orderNumber} scanned in at Agra Hub.`
      );
      await Promise.all([loadOrders(), loadDashboard(range)]);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Return scan-in failed.');
    }
  };

  const handlePackComplete = async (
    orderId: string,
    packedBy: string,
    barcodeVerified: boolean,
    panniUsed: number
  ) => {
    try {
      const res = await apiRequest<{ order: AdminOrder }>(`/admin/packing-queue/${orderId}/pack`, {
        method: 'POST',
        body: JSON.stringify({ packedBy, barcodeVerified, panniUsed }),
      });
      notify('success', `${res.order.orderNumber} packed by ${packedBy} (barcode verified).`);
      await Promise.all([loadPackingQueue(), loadDashboard(range), loadOrders()]);
    } catch (err) {
      notify('error', err instanceof ApiError ? err.message : 'Unable to mark order packed.');
    }
  };

  const initials = (user?.name || 'Eloura Owner')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const pendingBadgeCount = dashboard?.kpis.pendingToPackCount ?? 0;
  const notifications = dashboard?.notifications ?? [];
  const sampleScanCodes = [
    ...(dashboard?.recentOrders.slice(0, 2).map((o) => o.orderNumber) || []),
    ...(dashboard?.lowStockVariants.slice(0, 2).map((v) => v.sku) || []),
  ];

  const SidebarContent = (
    <>
      <div className="flex flex-col">
        <div className="px-5 py-4 border-b border-outline-variant flex items-center justify-between gap-2">
          {!sidebarCollapsed && (
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/src/assets/images/eloura_brand_logo_1797405464957.jpg"
                alt="Eloura"
                className="w-9 h-9 rounded-full object-cover border border-outline-variant shrink-0 bg-white"
              />
              <div className="flex flex-col min-w-0">
                <span className="font-headline text-[18px] leading-none font-semibold text-primary truncate">
                  Eloura
                </span>
                <span className="font-label text-[11px] font-medium text-on-surface-variant mt-1 truncate">
                  Made by Mother · Admin
                </span>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-md text-on-surface-variant hover:bg-surface-warm cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">
              {sidebarCollapsed ? 'menu' : 'menu_open'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
            className="lg:hidden inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-md text-on-surface-variant hover:bg-surface-warm"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <nav aria-label="Admin Navigation" className="p-3 flex flex-col gap-1">
          {NAV_ITEMS.filter(
            (item) => Boolean(user?.isSuperAdmin) || hasAnyPermission(user?.effectivePermissions, item.requiredPermissions)
          ).map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={sidebarCollapsed ? item.label : undefined}
                onClick={() => navigateTo(item.id)}
                className={`flex items-center justify-between gap-3 min-h-[44px] px-3 py-2 rounded-md transition-colors cursor-pointer text-left ${
                  active
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface hover:bg-surface-warm'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
                    {item.icon}
                  </span>
                  {!sidebarCollapsed && (
                    <span className="font-label text-[14px] font-semibold truncate">{item.label}</span>
                  )}
                </span>
                {!sidebarCollapsed && item.id === 'orders' && pendingBadgeCount > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full font-label text-[11px] font-semibold tabular-nums ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-status-placed-bg text-on-status-placed'
                    }`}
                  >
                    {pendingBadgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {!sidebarCollapsed && (
        <div className="p-4 border-t border-outline-variant flex flex-col gap-2">
          <div className="p-3 rounded-md bg-surface-warm border border-outline-variant flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-success shrink-0" />
            <span className="font-body text-[12px] text-on-surface-variant">Storefront Sync: Live</span>
          </div>
          <Link
            to="/"
            className="px-3 py-2 rounded-md text-[12px] font-label font-semibold text-primary hover:bg-surface-warm flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-[16px]">storefront</span>
            <span>Open Storefront</span>
          </Link>
        </div>
      )}
    </>
  );

  return (
    <div className="min-h-screen flex bg-surface-warm text-on-surface font-body antialiased">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={`admin-no-print hidden lg:flex shrink-0 bg-surface border-r border-outline-variant flex-col justify-between transition-all duration-150 ${
          sidebarCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        {SidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="admin-no-print fixed inset-0 z-40 lg:hidden flex bg-charcoal/40">
          <aside className="w-64 bg-surface h-full border-r border-outline-variant flex flex-col justify-between overflow-y-auto">
            {SidebarContent}
          </aside>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Bar */}
        <header className="admin-no-print sticky top-0 z-20 bg-surface border-b border-outline-variant px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden inline-flex items-center justify-center min-w-[40px] min-h-[40px] rounded-md text-on-surface hover:bg-surface-warm"
            >
              <span className="material-symbols-outlined text-[22px]">menu</span>
            </button>

            <div className="relative flex-1 flex items-center">
              <span
                className="material-symbols-outlined absolute left-3.5 text-outline text-[20px] pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Search order MW-2026-..., SKU, or customer..."
                className="w-full min-h-[44px] pl-11 pr-4 py-2 rounded-md bg-surface-warm text-on-surface placeholder:text-outline border border-outline-variant focus:border-primary font-body text-[14px]"
              />

              {/* Live Global Search Dropdown */}
              {searchResults &&
                (searchResults.orders.length > 0 ||
                  searchResults.variants.length > 0 ||
                  searchResults.customers.length > 0) && (
                  <div className="absolute left-0 right-0 top-[50px] bg-surface border border-outline-variant rounded-md shadow-xl z-30 max-h-96 overflow-y-auto divide-y divide-outline-variant">
                    {searchResults.orders.length > 0 && (
                      <div className="p-2">
                        <div className="px-2 py-1 text-[10px] font-label font-semibold uppercase text-on-surface-variant">
                          Orders
                        </div>
                        {searchResults.orders.map((ord) => (
                          <button
                            key={ord.id}
                            type="button"
                            onClick={() => {
                              setSelectedOrder(ord);
                              setGlobalQuery('');
                              setSearchResults(null);
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-sm hover:bg-surface-warm flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div>
                              <div className="font-mono text-[12px] font-semibold text-on-surface">
                                {ord.orderNumber}
                              </div>
                              <div className="text-[11px] text-on-surface-variant">
                                {ord.shippingName} • {formatInr(ord.grandTotalInr)}
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${getStatusBadgeClass(ord.status)}`}
                            >
                              {ord.status}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {searchResults.variants.length > 0 && (
                      <div className="p-2">
                        <div className="px-2 py-1 text-[10px] font-label font-semibold uppercase text-on-surface-variant">
                          SKUs &amp; Woollens
                        </div>
                        {searchResults.variants.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => {
                              navigateTo('inventory');
                              setGlobalQuery('');
                              setSearchResults(null);
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-sm hover:bg-surface-warm flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div>
                              <div className="font-mono text-[12px] font-semibold text-on-surface">{v.sku}</div>
                              <div className="text-[11px] text-on-surface-variant">
                                {v.product.name} ({v.size} / {v.colorName})
                              </div>
                            </div>
                            <span className="text-[11px] font-semibold tabular-nums text-primary">
                              {v.stock} left
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {searchResults.customers.length > 0 && (
                      <div className="p-2">
                        <div className="px-2 py-1 text-[10px] font-label font-semibold uppercase text-on-surface-variant">
                          Customers
                        </div>
                        {searchResults.customers.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              navigateTo('customers');
                              setGlobalQuery('');
                              setSearchResults(null);
                            }}
                            className="w-full text-left px-2.5 py-2 rounded-sm hover:bg-surface-warm flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div>
                              <div className="text-[12px] font-semibold text-on-surface">{c.name}</div>
                              <div className="text-[11px] text-on-surface-variant">{c.email || c.phone}</div>
                            </div>
                            <span className="text-[11px] uppercase font-semibold text-on-surface-variant">
                              {c.segment}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => void refreshActiveSection()}
              title="Refresh live data"
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-md bg-surface-warm border border-outline-variant font-label text-[12px] font-semibold text-on-surface-variant hover:border-primary cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">refresh</span>
              <span>Sync</span>
            </button>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-full hover:bg-surface-warm text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-[22px]">notifications</span>
                {notifications.length > 0 && (
                  <span className="absolute top-2 right-2 w-2.5 h-2.5 rounded-full bg-primary" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-[50px] w-80 bg-surface border border-outline-variant rounded-md shadow-xl z-30 overflow-hidden">
                  <div className="px-4 py-3 bg-surface-warm border-b border-outline-variant flex items-center justify-between">
                    <span className="font-label text-[12px] font-semibold text-on-surface">
                      Operations Alerts ({notifications.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] text-primary font-semibold cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <div className="divide-y divide-outline-variant max-h-80 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="p-4 text-[12px] text-on-surface-variant">All operations normal.</div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            navigateTo(n.targetSection);
                            setNotifOpen(false);
                          }}
                          className="w-full text-left p-3.5 hover:bg-surface-warm flex items-start gap-2.5 cursor-pointer"
                        >
                          <span
                            className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                              n.severity === 'high' ? 'bg-error' : 'bg-accent'
                            }`}
                          />
                          <div>
                            <div className="text-[12px] font-semibold text-on-surface">{n.title}</div>
                            <div className="text-[11px] text-on-surface-variant mt-0.5">{n.detail}</div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Staff/Owner Profile */}
            <div className="flex items-center gap-2.5 pl-3 border-l border-outline-variant">
              <div className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center font-label text-[12px] font-semibold shrink-0">
                {initials}
              </div>
              <div className="hidden md:flex flex-col">
                <span className="font-label text-[12px] font-semibold text-on-surface leading-none">
                  {user?.name || 'Eloura Owner'}
                </span>
                <span className="font-body text-[12px] text-on-surface-variant capitalize">
                  {user?.rbacRoleName || user?.role || 'Owner'} • Agra Hub
                </span>
              </div>
              <button
                type="button"
                onClick={() => void logout()}
                title="Sign Out"
                aria-label="Sign out"
                className="p-2 rounded-md text-on-surface-variant hover:text-primary hover:bg-surface-warm cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">logout</span>
              </button>
            </div>
          </div>
        </header>

        {/* Active View Content (Enforced by Server-Resolved Permissions) */}
        {(() => {
          const navDef = NAV_ITEMS.find((n) => n.id === section);
          const allowed =
            !navDef ||
            Boolean(user?.isSuperAdmin) ||
            hasAnyPermission(user?.effectivePermissions, navDef.requiredPermissions);
          if (!allowed) {
            return (
              <main className="p-8">
                <div className="max-w-lg mx-auto bg-surface rounded-md border border-outline-variant p-6 text-center flex flex-col items-center gap-3">
                  <span className="material-symbols-outlined text-[40px] text-primary">lock</span>
                  <h2 className="font-headline text-[22px] font-semibold">Access Restricted</h2>
                  <p className="text-sm text-on-surface-variant">
                    Your current role ({user?.rbacRoleName || user?.role}) does not have permission to view{' '}
                    <strong>{navDef?.label}</strong>. Contact the Owner to request access.
                  </p>
                </div>
              </main>
            );
          }
          return null;
        })()}
        {section === 'dashboard' &&
          (Boolean(user?.isSuperAdmin) || hasAnyPermission(user?.effectivePermissions, ['dashboard.view'])) && (
          <AdminDashboardView
            data={dashboard}
            loading={dashLoading}
            range={range}
            onChangeRange={(r) => setRange(r)}
            onNavigate={navigateTo}
            onOpenScanner={() => setScannerOpen(true)}
            onSelectOrder={(ord) => setSelectedOrder(ord)}
          />
        )}

        {section === 'orders' && (
          <AdminOrdersView
            orders={orders}
            allowedTransitions={allowedTransitions}
            onSelectOrder={(ord) => setSelectedOrder(ord)}
            onTransitionStatus={handleTransitionStatus}
          />
        )}

        {section === 'packing' && (
          <AdminPackingQueueView
            queueOrders={queueOrders}
            packers={packers}
            panniMaterial={panniMaterial}
            onPackComplete={handlePackComplete}
            onOpenScanner={() => setScannerOpen(true)}
            onPrintLabels={() => navigateTo('barcodes')}
          />
        )}

        {section === 'barcodes' && <AdminBarcodeLabelsView orders={orders} variants={variants} />}

        {section === 'inventory' && (
          <AdminInventoryWoolView
            variants={variants}
            materials={materials}
            onUpdateVariantStock={async (variantId, stock, priceInr) => {
              await apiRequest(`/admin/inventory/${variantId}`, {
                method: 'PATCH',
                body: JSON.stringify({ stock, ...(priceInr ? { priceInr } : {}) }),
              });
              notify('success', 'SKU stock updated.');
              await Promise.all([loadInventoryAndWool(), loadDashboard(range)]);
            }}
            onBulkCsv={async (csv) => {
              const res = await apiRequest<{ updatedCount: number; errors: string[] }>('/admin/inventory/bulk-csv', {
                method: 'POST',
                body: JSON.stringify({ csv }),
              });
              notify('success', `Bulk updated ${res.updatedCount} SKU(s).`);
              await Promise.all([loadInventoryAndWool(), loadDashboard(range)]);
              return res;
            }}
            onUpdateMaterial={async (id, payload) => {
              await apiRequest(`/admin/materials/${id}`, {
                method: 'PATCH',
                body: JSON.stringify(payload),
              });
              notify('success', 'Raw material inventory updated.');
              await Promise.all([loadInventoryAndWool(), loadDashboard(range)]);
            }}
            onCreateMaterial={async (payload) => {
              await apiRequest('/admin/materials', {
                method: 'POST',
                body: JSON.stringify(payload),
              });
              notify('success', 'New wool/packaging material added.');
              await Promise.all([loadInventoryAndWool(), loadDashboard(range)]);
            }}
          />
        )}

        {section === 'products' && (
          <AdminProductsView
            products={products}
            categories={categories}
            initialShowCreate={openCreateProductFlag}
            onRefreshProducts={loadProducts}
            onCreateProduct={async (payload) => {
              await apiRequest('/admin/products', {
                method: 'POST',
                body: JSON.stringify(payload),
              });
              notify('success', 'New woollen product published to storefront.');
              await Promise.all([loadProducts(), loadDashboard(range)]);
            }}
            onToggleProduct={async (id, payload) => {
              await apiRequest(`/admin/products/${id}`, {
                method: 'PATCH',
                body: JSON.stringify(payload),
              });
              notify('success', 'Product updated.');
              await loadProducts();
            }}
            onArchiveProduct={async (id) => {
              await apiRequest(`/admin/products/${id}`, { method: 'DELETE' });
              notify('info', 'Product archived.');
              await loadProducts();
            }}
            onCreateCategory={async (payload) => {
              try {
                await apiRequest('/admin/categories', {
                  method: 'POST',
                  body: JSON.stringify(payload),
                });
                notify('success', `Category "${payload.name}" created and synced to storefront.`);
                await loadProducts();
              } catch (err) {
                notify('error', err instanceof ApiError ? err.message : 'Failed to create category.');
              }
            }}
            onUpdateCategory={async (id, payload) => {
              try {
                await apiRequest(`/admin/categories/${id}`, {
                  method: 'PATCH',
                  body: JSON.stringify(payload),
                });
                notify('success', 'Category updated on storefront.');
                await loadProducts();
              } catch (err) {
                notify('error', err instanceof ApiError ? err.message : 'Failed to update category.');
              }
            }}
            onDeleteCategory={async (id) => {
              try {
                await apiRequest(`/admin/categories/${id}`, { method: 'DELETE' });
                notify('info', 'Category deleted.');
                await loadProducts();
              } catch (err) {
                notify('error', err instanceof ApiError ? err.message : 'Could not delete category.');
              }
            }}
          />
        )}

        {section === 'hrms' && (
          <AdminHrmsStaffView
            staff={staff}
            summary={staffSummary}
            onUpdateStaffStatus={async (id, status) => {
              await apiRequest(`/admin/staff/${id}`, {
                method: 'PATCH',
                body: JSON.stringify({ status }),
              });
              notify('success', 'Staff attendance updated.');
              await Promise.all([loadStaff(), loadDashboard(range)]);
            }}
            onCreateStaff={async (payload) => {
              await apiRequest('/admin/staff', {
                method: 'POST',
                body: JSON.stringify(payload),
              });
              notify('success', 'Staff member added to directory.');
              await Promise.all([loadStaff(), loadDashboard(range)]);
            }}
            onDeleteStaff={async (id) => {
              await apiRequest(`/admin/staff/${id}`, { method: 'DELETE' });
              notify('info', 'Staff member removed.');
              await Promise.all([loadStaff(), loadDashboard(range)]);
            }}
          />
        )}

        {section === 'customers' && <AdminCustomersCrmView customers={customers} />}

        {section === 'shipping' && (
          <AdminShippingReturnsView
            orders={orders}
            onUpdateShipping={handleUpdateShipping}
            onReturnScanIn={handleReturnScanIn}
            onTransitionStatus={handleTransitionStatus}
          />
        )}

        {section === 'reports' && <AdminReportsView summary={reportSummary} auditLogs={auditLogs} />}

        {section === 'settings' && (
          <AdminSettingsView
            coupons={coupons}
            banners={banners}
            reviews={reviews}
            onCreateCoupon={async (payload) => {
              await apiRequest('/admin/coupons', {
                method: 'POST',
                body: JSON.stringify(payload),
              });
              notify('success', `Coupon ${payload.code} created.`);
              await loadSettings();
            }}
            onToggleCoupon={async (id, isActive) => {
              await apiRequest(`/admin/coupons/${id}`, {
                method: 'PATCH',
                body: JSON.stringify({ isActive }),
              });
              notify('success', 'Coupon status updated.');
              await loadSettings();
            }}
            onDeleteCoupon={async (id) => {
              await apiRequest(`/admin/coupons/${id}`, { method: 'DELETE' });
              notify('info', 'Coupon deleted.');
              await loadSettings();
            }}
            onToggleBanner={async (id, isActive) => {
              await apiRequest(`/admin/banners/${id}`, {
                method: 'PATCH',
                body: JSON.stringify({ isActive }),
              });
              notify('success', 'Banner visibility updated.');
              await loadSettings();
            }}
            onModerateReview={async (id, status) => {
              await apiRequest(`/admin/reviews/${id}`, {
                method: 'PATCH',
                body: JSON.stringify({ status }),
              });
              notify('success', `Review marked ${status}.`);
              await loadSettings();
            }}
          />
        )}
      </div>

      {/* Order Detail Slide-Over Drawer */}
      <OrderDetailDrawer
        order={selectedOrder}
        allowedTransitions={allowedTransitions}
        onClose={() => setSelectedOrder(null)}
        onTransitionStatus={handleTransitionStatus}
        onUpdateShipping={handleUpdateShipping}
      />

      {/* Live Scan Mode Modal */}
      <ScanModeModal
        open={scannerOpen}
        sampleCodes={sampleScanCodes}
        onClose={() => setScannerOpen(false)}
        onDataChanged={() => {
          void refreshActiveSection();
        }}
      />
    </div>
  );
}
