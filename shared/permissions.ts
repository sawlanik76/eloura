export interface PermissionDefinition {
  key: string;
  label: string;
  description: string;
  sensitive?: boolean;
}

export interface PermissionModuleDefinition {
  id: string;
  label: string;
  icon: string;
  description: string;
  permissions: PermissionDefinition[];
}

export const PERMISSION_MODULES: PermissionModuleDefinition[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: 'dashboard',
    description: 'Executive overview, KPIs, alerts, and daily sales trends',
    permissions: [
      { key: 'dashboard.view', label: 'View Dashboard', description: 'Access main operations dashboard & KPI cards' },
      {
        key: 'dashboard.view_financials',
        label: 'View Revenue & Sales Figures',
        description: 'View today sales, total revenue, and revenue trend chart',
        sensitive: true,
      },
      { key: 'dashboard.view_alerts', label: 'View Operations Alerts', description: 'View low-stock and pending dispatch alerts' },
    ],
  },
  {
    id: 'orders',
    label: 'Orders',
    icon: 'receipt_long',
    description: 'Order lifecycle, confirmations, cancellations, refunds, and GST invoices',
    permissions: [
      { key: 'orders.view', label: 'View Orders', description: 'Browse and search all customer orders' },
      {
        key: 'orders.view_customer_pii',
        label: 'View Customer Phone & Address',
        description: 'See full shipping phone numbers and street addresses on orders',
        sensitive: true,
      },
      { key: 'orders.confirm', label: 'Confirm Orders', description: 'Move Placed orders to Confirmed' },
      { key: 'orders.cancel', label: 'Cancel Orders', description: 'Cancel Placed, Confirmed, or Packed orders' },
      {
        key: 'orders.refund',
        label: 'Process Refunds',
        description: 'Issue refunds for Cancelled or Returned orders',
        sensitive: true,
      },
      { key: 'orders.edit_notes', label: 'Edit Order Notes', description: 'Update internal packing & delivery notes' },
      { key: 'orders.toggle_priority', label: 'Toggle Priority Express', description: 'Mark/unmark orders as Priority Express' },
      { key: 'orders.download_invoice', label: 'Download GST Invoice', description: 'Generate and download PDF GST tax invoices' },
    ],
  },
  {
    id: 'packing',
    label: 'Packing Queue',
    icon: 'inventory_2',
    description: 'Poly-bag packing queue, packer assignment, and packaging material deduction',
    permissions: [
      { key: 'packing.view', label: 'View Packing Queue', description: 'Access orders waiting to be packed' },
      { key: 'packing.assign_packer', label: 'Assign Packer', description: 'Assign staff packers to orders' },
      { key: 'packing.mark_packed', label: 'Pack & Verify Orders', description: 'Mark orders as Packed and deduct packaging bags' },
    ],
  },
  {
    id: 'barcodes',
    label: 'Barcode & QR / Scan Mode',
    icon: 'qr_code_2',
    description: 'Barcode label printing and live scan verification',
    permissions: [
      { key: 'barcodes.view', label: 'View Barcode & QR Hub', description: 'Access barcode & QR label generator' },
      { key: 'barcodes.print_labels', label: 'Print Labels', description: 'Generate and print garment & parcel barcode labels' },
      { key: 'barcodes.scan_verify', label: 'Use Scan Mode', description: 'Scan and verify order/SKU barcodes during dispatch' },
    ],
  },
  {
    id: 'inventory',
    label: 'Inventory & Wool',
    icon: 'warehouse',
    description: 'Garment variant stock, pricing adjustments, bulk CSV, and raw wool materials',
    permissions: [
      { key: 'inventory.view', label: 'View Inventory & Wool', description: 'View variant stock levels and raw wool materials' },
      { key: 'inventory.adjust_stock', label: 'Adjust Variant Stock', description: 'Modify stock quantities for garment variants' },
      {
        key: 'inventory.edit_prices',
        label: 'Modify Variant Prices',
        description: 'Change selling prices on inventory variants',
        sensitive: true,
      },
      { key: 'inventory.bulk_csv_import', label: 'Bulk CSV Stock Import', description: 'Upload CSV to batch-update variant stock' },
      { key: 'inventory.manage_materials', label: 'Manage Raw Materials', description: 'Add or adjust raw wool yarn, bags, and accessories' },
    ],
  },
  {
    id: 'products',
    label: 'Products & Categories',
    icon: 'checkroom',
    description: 'Storefront catalog, color variants, photos, and categories',
    permissions: [
      { key: 'products.view', label: 'View Products & Categories', description: 'View product catalog and categories' },
      { key: 'products.create', label: 'Create Products', description: 'Publish new woollen products to storefront' },
      { key: 'products.edit', label: 'Edit & Feature Products', description: 'Toggle Best Seller status and update product details' },
      { key: 'products.manage_variants_photos', label: 'Customize Colors & Photos', description: 'Add/edit color variants and upload per-color photos' },
      { key: 'products.archive_restore', label: 'Archive & Restore Products', description: 'Archive or restore products from storefront' },
      { key: 'products.manage_categories', label: 'Manage Categories', description: 'Create, edit, or delete storefront categories' },
    ],
  },
  {
    id: 'hrms',
    label: 'HRMS & Staff',
    icon: 'badge',
    description: 'Employee directory, attendance, shifts, and monthly payroll',
    permissions: [
      { key: 'hrms.view', label: 'View Staff Directory', description: 'View staff members, roles, hubs, and shifts' },
      {
        key: 'hrms.view_salaries',
        label: 'View Salaries & Payroll',
        description: 'View individual monthly salaries and total payroll figures',
        sensitive: true,
      },
      { key: 'hrms.create_staff', label: 'Add Staff Records', description: 'Create new employee records in HRMS' },
      {
        key: 'hrms.edit_staff',
        label: 'Edit Staff & Salaries',
        description: 'Modify staff details, roles, shifts, and monthly salary',
        sensitive: true,
      },
      { key: 'hrms.manage_attendance', label: 'Mark Attendance / Status', description: 'Update on-floor, present, off-duty, or leave status' },
      {
        key: 'hrms.delete_staff',
        label: 'Remove Staff Records',
        description: 'Delete employee records from HRMS',
        sensitive: true,
      },
    ],
  },
  {
    id: 'customers',
    label: 'Customers CRM',
    icon: 'group',
    description: 'Customer profiles, segments, loyalty points, and lifetime value',
    permissions: [
      { key: 'customers.view', label: 'View Customers CRM', description: 'View customer list, order counts, and segments' },
      {
        key: 'customers.view_contact',
        label: 'View Customer Contact Info',
        description: 'See customer email addresses and phone numbers',
        sensitive: true,
      },
      { key: 'customers.edit_loyalty', label: 'Adjust Loyalty Points', description: 'Credit or debit customer loyalty points' },
      { key: 'customers.manage_segments', label: 'Manage Customer Segments', description: 'Update customer CRM segments (new/repeat/VIP/inactive)' },
    ],
  },
  {
    id: 'shipping',
    label: 'Shipping & Returns',
    icon: 'local_shipping',
    description: 'Courier dispatch, delivery updates, and return QC check-in',
    permissions: [
      { key: 'shipping.view', label: 'View Shipping & Returns', description: 'Access dispatch and return queues' },
      { key: 'shipping.dispatch', label: 'Dispatch Shipments', description: 'Mark Packed orders as Shipped / Out for delivery' },
      { key: 'shipping.mark_delivered', label: 'Mark Delivered', description: 'Complete delivery and award customer loyalty points' },
      { key: 'shipping.process_return', label: 'Process Returns', description: 'Mark Delivered orders as Returned' },
      { key: 'shipping.scan_return_in', label: 'Scan Returned Parcels In', description: 'Verify returned parcel QC and restock items' },
    ],
  },
  {
    id: 'reports',
    label: 'Reports & Audit Logs',
    icon: 'bar_chart',
    description: 'Sales, GST summaries, CSV exports, and system audit logs',
    permissions: [
      { key: 'reports.view', label: 'View Reports', description: 'Access reports & analytics section' },
      {
        key: 'reports.view_financials',
        label: 'View Financial & GST Figures',
        description: 'View gross sales, GST collected, and discount totals',
        sensitive: true,
      },
      {
        key: 'reports.export_csv',
        label: 'Export Sales & GST CSV',
        description: 'Download full sales & GST CSV report',
        sensitive: true,
      },
      { key: 'reports.view_audit_logs', label: 'View Operations Audit Logs', description: 'Read admin operations audit history' },
    ],
  },
  {
    id: 'settings',
    label: 'Storefront Settings',
    icon: 'settings',
    description: 'Promo coupons, seasonal banners, and review moderation',
    permissions: [
      { key: 'settings.view', label: 'View Settings', description: 'Access Storefront Settings section' },
      {
        key: 'settings.manage_coupons',
        label: 'Manage Coupons & Discounts',
        description: 'Create, toggle, and delete promo coupon codes',
        sensitive: true,
      },
      { key: 'settings.manage_banners', label: 'Manage Banners & Popups', description: 'Toggle seasonal storefront banners and popups' },
      { key: 'settings.moderate_reviews', label: 'Moderate Reviews', description: 'Approve or reject customer product reviews' },
    ],
  },
  {
    id: 'access',
    label: 'People & Access (RBAC)',
    icon: 'admin_panel_settings',
    description: 'Manage staff access profiles, custom roles, overrides, and access logs',
    permissions: [
      { key: 'access.view_users', label: 'View Users & Access Profiles', description: 'View People & Access directory and effective privileges' },
      {
        key: 'access.manage_users',
        label: 'Manage User Access & Status',
        description: 'Create/link access profiles, assign roles, suspend/activate, and revoke sessions',
        sensitive: true,
      },
      {
        key: 'access.manage_roles',
        label: 'Manage Roles & Permissions',
        description: 'Create, duplicate, edit, and delete custom RBAC roles',
        sensitive: true,
      },
      {
        key: 'access.assign_overrides',
        label: 'Assign Individual Overrides',
        description: 'Grant or explicitly deny individual permissions per staff user',
        sensitive: true,
      },
      { key: 'access.view_access_logs', label: 'View Access Activity Logs', description: 'Inspect role, permission, and user access audit trail' },
    ],
  },
];

export const ALL_PERMISSION_KEYS: string[] = PERMISSION_MODULES.flatMap((m) => m.permissions.map((p) => p.key));

export const SENSITIVE_PERMISSION_KEYS = new Set<string>(
  PERMISSION_MODULES.flatMap((m) => m.permissions.filter((p) => p.sensitive).map((p) => p.key))
);

export interface StarterRoleDefinition {
  slug: string;
  name: string;
  description: string;
  isSystem: boolean;
  isSuperAdmin: boolean;
  permissions: string[];
}

export const STARTER_ROLES: StarterRoleDefinition[] = [
  {
    slug: 'owner',
    name: 'Owner (Super Admin)',
    description: 'Protected Super Admin with unrestricted access to all modules, financials, and People & Access.',
    isSystem: true,
    isSuperAdmin: true,
    permissions: ALL_PERMISSION_KEYS,
  },
  {
    slug: 'store-manager',
    name: 'Store Manager',
    description: 'End-to-end store operations across orders, catalog, inventory, packing, shipping, and CRM.',
    isSystem: true,
    isSuperAdmin: false,
    permissions: ALL_PERMISSION_KEYS.filter(
      (k) => !['access.manage_roles', 'access.manage_users', 'access.assign_overrides', 'hrms.delete_staff'].includes(k)
    ),
  },
  {
    slug: 'packing-staff',
    name: 'Packing Staff',
    description: 'Focused on Packing Queue, Barcode & QR printing, Scan Mode, and order packing verification.',
    isSystem: true,
    isSuperAdmin: false,
    permissions: [
      'dashboard.view',
      'dashboard.view_alerts',
      'orders.view',
      'packing.view',
      'packing.assign_packer',
      'packing.mark_packed',
      'barcodes.view',
      'barcodes.print_labels',
      'barcodes.scan_verify',
    ],
  },
  {
    slug: 'inventory-manager',
    name: 'Inventory Manager',
    description: 'Manages garment stock, raw wool materials, bulk CSV imports, and product catalog variants.',
    isSystem: true,
    isSuperAdmin: false,
    permissions: [
      'dashboard.view',
      'dashboard.view_alerts',
      'inventory.view',
      'inventory.adjust_stock',
      'inventory.bulk_csv_import',
      'inventory.manage_materials',
      'products.view',
      'products.create',
      'products.edit',
      'products.manage_variants_photos',
      'products.manage_categories',
      'barcodes.view',
      'barcodes.print_labels',
    ],
  },
  {
    slug: 'shipping-staff',
    name: 'Shipping Staff',
    description: 'Handles courier dispatch, delivery updates, barcode scan verification, and return check-ins.',
    isSystem: true,
    isSuperAdmin: false,
    permissions: [
      'dashboard.view',
      'dashboard.view_alerts',
      'orders.view',
      'orders.view_customer_pii',
      'orders.download_invoice',
      'barcodes.view',
      'barcodes.scan_verify',
      'shipping.view',
      'shipping.dispatch',
      'shipping.mark_delivered',
      'shipping.process_return',
      'shipping.scan_return_in',
    ],
  },
  {
    slug: 'hr-manager',
    name: 'HR Manager',
    description: 'Manages employee directory, shifts, attendance, salaries, and access profile visibility.',
    isSystem: true,
    isSuperAdmin: false,
    permissions: [
      'dashboard.view',
      'hrms.view',
      'hrms.view_salaries',
      'hrms.create_staff',
      'hrms.edit_staff',
      'hrms.manage_attendance',
      'access.view_users',
      'access.view_access_logs',
    ],
  },
  {
    slug: 'customer-support',
    name: 'Customer Support',
    description: 'Assists patrons with order status, cancellations, returns, CRM loyalty, and review moderation.',
    isSystem: true,
    isSuperAdmin: false,
    permissions: [
      'dashboard.view',
      'orders.view',
      'orders.view_customer_pii',
      'orders.confirm',
      'orders.cancel',
      'orders.edit_notes',
      'orders.toggle_priority',
      'orders.download_invoice',
      'customers.view',
      'customers.view_contact',
      'customers.edit_loyalty',
      'customers.manage_segments',
      'shipping.view',
      'shipping.process_return',
      'settings.view',
      'settings.moderate_reviews',
    ],
  },
  {
    slug: 'accountant',
    name: 'Accountant',
    description: 'Read-only financial & GST oversight, invoices, refunds, CSV exports, and coupon auditing.',
    isSystem: true,
    isSuperAdmin: false,
    permissions: [
      'dashboard.view',
      'dashboard.view_financials',
      'orders.view',
      'orders.refund',
      'orders.download_invoice',
      'reports.view',
      'reports.view_financials',
      'reports.export_csv',
      'reports.view_audit_logs',
      'hrms.view',
      'hrms.view_salaries',
      'settings.view',
    ],
  },
];

export function resolveEffectivePermissions(input: {
  isSuperAdmin?: boolean;
  roleSlug?: string | null;
  rolePermissions?: string[];
  allowPermissions?: string[];
  denyPermissions?: string[];
}): string[] {
  if (input.isSuperAdmin || input.roleSlug === 'owner') {
    return [...ALL_PERMISSION_KEYS];
  }
  const deny = new Set(input.denyPermissions || []);
  const granted = new Set([...(input.rolePermissions || []), ...(input.allowPermissions || [])]);
  return ALL_PERMISSION_KEYS.filter((key) => granted.has(key) && !deny.has(key));
}

export function hasPermission(effectivePermissions: string[] | undefined, required: string): boolean {
  if (!effectivePermissions) return false;
  return effectivePermissions.includes(required);
}

export function hasAnyPermission(effectivePermissions: string[] | undefined, required: string[]): boolean {
  if (!effectivePermissions) return false;
  return required.some((key) => effectivePermissions.includes(key));
}
