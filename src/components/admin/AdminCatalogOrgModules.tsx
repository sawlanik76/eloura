import { useState, type FormEvent } from 'react';
import { apiRequest, ApiError } from '../../lib/api';
import { MfaSecurityCard } from '../MfaSecurityCard';
import { AdminPeopleAccessModule } from './AdminPeopleAccessModule';
import { useStore } from '../../context/StoreContext';
import { hasAnyPermission } from '../../../shared/permissions';
import {
  formatInr,
  getStaffStatusBadge,
  type LowStockVariantItem,
  type RawMaterialItem,
  type StaffMemberItem,
} from './adminTypes';

// ============================================================================
// 1. INVENTORY & RAW WOOL / POLY BAG (PANNĪ) VIEW
// ============================================================================
export function AdminInventoryWoolView({
  variants,
  materials,
  onUpdateVariantStock,
  onBulkCsv,
  onUpdateMaterial,
  onCreateMaterial,
}: {
  variants: LowStockVariantItem[];
  materials: RawMaterialItem[];
  onUpdateVariantStock: (variantId: string, stock: number, priceInr?: number) => Promise<void>;
  onBulkCsv: (csv: string) => Promise<{ updatedCount: number; errors: string[] }>;
  onUpdateMaterial: (id: string, payload: { stockQty?: number; reorderLevel?: number }) => Promise<void>;
  onCreateMaterial: (payload: {
    sku: string;
    name: string;
    category: 'wool_yarn' | 'packaging' | 'accessories';
    unit: 'kg' | 'pcs' | 'rolls';
    stockQty: number;
    reorderLevel: number;
    supplier: string;
    hubLocation: string;
  }) => Promise<void>;
}) {
  const [subTab, setSubTab] = useState<'skus' | 'wool'>('skus');
  const [stockDrafts, setStockDrafts] = useState<Record<string, number>>({});
  const [csvText, setCsvText] = useState('sku,stock\n');
  const [csvResult, setCsvResult] = useState<string | null>(null);
  const [showAddMat, setShowAddMat] = useState(false);
  const [matForm, setMatForm] = useState({
    sku: '',
    name: '',
    category: 'wool_yarn' as 'wool_yarn' | 'packaging' | 'accessories',
    unit: 'kg' as 'kg' | 'pcs' | 'rolls',
    stockQty: 25,
    reorderLevel: 10,
    supplier: 'Agra Yarn Guild',
    hubLocation: 'Agra Hub',
  });

  const handleBulkSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await onBulkCsv(csvText);
    setCsvResult(`Updated ${res.updatedCount} SKU(s). ${res.errors.length ? `Errors: ${res.errors.join('; ')}` : ''}`);
  };

  const handleCreateMat = async (e: FormEvent) => {
    e.preventDefault();
    await onCreateMaterial(matForm);
    setShowAddMat(false);
    setMatForm({
      sku: '',
      name: '',
      category: 'wool_yarn',
      unit: 'kg',
      stockQty: 25,
      reorderLevel: 10,
      supplier: 'Agra Yarn Guild',
      hubLocation: 'Agra Hub',
    });
  };

  return (
    <main className="p-6 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[28px] font-semibold text-on-surface">
            Inventory &amp; Raw Wool Stock
          </h1>
          <p className="text-[14px] text-on-surface-variant">
            Track finished woollen SKUs, Merino &amp; Pashmina yarn spools, and branded poly bags (pannī).
          </p>
        </div>
        <div className="inline-flex rounded-md border border-outline-variant p-1 bg-surface">
          <button
            type="button"
            onClick={() => setSubTab('skus')}
            className={`px-4 py-2 rounded-sm font-label text-[13px] font-semibold cursor-pointer ${
              subTab === 'skus' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
            }`}
          >
            Finished SKUs ({variants.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('wool')}
            className={`px-4 py-2 rounded-sm font-label text-[13px] font-semibold cursor-pointer ${
              subTab === 'wool' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
            }`}
          >
            Wool Yarn &amp; Pannī ({materials.length})
          </button>
        </div>
      </div>

      {subTab === 'skus' ? (
        <>
          <div className="bg-surface rounded-md border border-outline-variant overflow-x-auto shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)]">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-surface-warm border-b border-outline-variant text-[11px] uppercase tracking-wider text-on-surface-variant">
                  <th className="py-3 px-4 font-semibold">SKU</th>
                  <th className="py-3 px-4 font-semibold">Product &amp; Variant</th>
                  <th className="py-3 px-4 font-semibold">Price (INR)</th>
                  <th className="py-3 px-4 font-semibold">Stock Level</th>
                  <th className="py-3 px-4 font-semibold text-right">Quick Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {variants.map((v) => {
                  const draftVal = stockDrafts[v.id] ?? v.stock;
                  const isLow = v.stock <= v.lowStockThreshold;
                  return (
                    <tr key={v.id} className={isLow ? 'bg-status-cancelled-bg/35' : 'hover:bg-surface-warm/60'}>
                      <td className="py-3 px-4 font-mono text-[12px] font-semibold text-on-surface">{v.sku}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-on-surface">{v.product.name}</div>
                        <div className="text-[12px] text-on-surface-variant flex items-center gap-1.5">
                          <span
                            className="inline-block w-2.5 h-2.5 rounded-full border border-outline-variant"
                            style={{ backgroundColor: v.colorHex }}
                          />
                          <span>
                            {v.colorName} • Size {v.size}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 tabular-nums font-semibold">{formatInr(v.priceInr)}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-label text-[11px] font-semibold tabular-nums ${
                            v.stock <= 3
                              ? 'bg-status-cancelled-bg text-on-status-cancelled'
                              : v.stock <= 5
                                ? 'bg-status-confirmed-bg text-on-status-confirmed'
                                : 'bg-status-delivered-bg text-on-status-delivered'
                          }`}
                        >
                          {v.stock} in stock
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            max={9999}
                            value={draftVal}
                            onChange={(e) =>
                              setStockDrafts((prev) => ({
                                ...prev,
                                [v.id]: Math.max(0, Number(e.target.value) || 0),
                              }))
                            }
                            className="w-20 px-2 py-1 rounded-sm border border-outline-variant text-center font-mono text-[12px]"
                          />
                          <button
                            type="button"
                            onClick={() => void onUpdateVariantStock(v.id, draftVal)}
                            className="px-3 py-1.5 rounded-sm bg-primary text-on-primary text-[11px] font-label font-semibold cursor-pointer"
                          >
                            Save
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Bulk CSV Update */}
          <form
            onSubmit={handleBulkSubmit}
            className="bg-surface rounded-md border border-outline-variant p-5 flex flex-col gap-3"
          >
            <h2 className="font-headline text-[18px] font-semibold text-on-surface">Bulk CSV Stock Import</h2>
            <p className="text-[12px] text-on-surface-variant">
              Paste rows formatted as <code className="font-mono">SKU,NEW_STOCK</code> (one per line).
            </p>
            <textarea
              rows={3}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full p-3 rounded-md bg-surface-warm border border-outline-variant font-mono text-[12px]"
            />
            <div className="flex items-center justify-between gap-3">
              {csvResult ? <span className="text-[12px] text-success font-medium">{csvResult}</span> : <span />}
              <button
                type="submit"
                className="px-4 py-2 rounded-md bg-charcoal text-on-charcoal font-label text-[13px] font-semibold cursor-pointer"
              >
                Import CSV Stock
              </button>
            </div>
          </form>
        </>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowAddMat((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              <span>{showAddMat ? 'Close Form' : 'Add Wool / Packaging Stock'}</span>
            </button>
          </div>

          {showAddMat && (
            <form
              onSubmit={handleCreateMat}
              className="bg-surface rounded-md border border-outline-variant p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
            >
              <input
                required
                placeholder="Material SKU (e.g. WOOL-MER-RED)"
                value={matForm.sku}
                onChange={(e) => setMatForm({ ...matForm, sku: e.target.value })}
                className="px-3 py-2 rounded-sm border border-outline-variant font-mono text-[13px]"
              />
              <input
                required
                placeholder="Material Name"
                value={matForm.name}
                onChange={(e) => setMatForm({ ...matForm, name: e.target.value })}
                className="px-3 py-2 rounded-sm border border-outline-variant text-[13px]"
              />
              <select
                value={matForm.category}
                onChange={(e) =>
                  setMatForm({ ...matForm, category: e.target.value as 'wool_yarn' | 'packaging' | 'accessories' })
                }
                className="px-3 py-2 rounded-sm border border-outline-variant text-[13px]"
              >
                <option value="wool_yarn">Wool Yarn</option>
                <option value="packaging">Packaging / Pannī</option>
                <option value="accessories">Accessories</option>
              </select>
              <select
                value={matForm.unit}
                onChange={(e) => setMatForm({ ...matForm, unit: e.target.value as 'kg' | 'pcs' | 'rolls' })}
                className="px-3 py-2 rounded-sm border border-outline-variant text-[13px]"
              >
                <option value="kg">kg</option>
                <option value="pcs">pcs</option>
                <option value="rolls">rolls</option>
              </select>
              <input
                type="number"
                min={0}
                step="0.5"
                placeholder="Stock Qty"
                value={matForm.stockQty}
                onChange={(e) => setMatForm({ ...matForm, stockQty: Number(e.target.value) })}
                className="px-3 py-2 rounded-sm border border-outline-variant text-[13px]"
              />
              <input
                type="number"
                min={0}
                step="0.5"
                placeholder="Reorder Level"
                value={matForm.reorderLevel}
                onChange={(e) => setMatForm({ ...matForm, reorderLevel: Number(e.target.value) })}
                className="px-3 py-2 rounded-sm border border-outline-variant text-[13px]"
              />
              <input
                required
                placeholder="Supplier"
                value={matForm.supplier}
                onChange={(e) => setMatForm({ ...matForm, supplier: e.target.value })}
                className="px-3 py-2 rounded-sm border border-outline-variant text-[13px]"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-sm bg-primary text-on-primary font-label text-[13px] font-semibold cursor-pointer"
              >
                Save Material
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {materials.map((m) => {
              const low = m.stockQty <= m.reorderLevel;
              const step = m.unit === 'pcs' ? 50 : m.unit === 'rolls' ? 5 : 10;
              return (
                <article
                  key={m.id}
                  className={`rounded-md border p-5 flex flex-col gap-3 shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)] ${
                    low ? 'bg-status-cancelled-bg/50 border-error/30' : 'bg-surface border-outline-variant'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] text-on-surface-variant">{m.sku}</span>
                      <h3 className="font-title text-[15px] font-semibold text-on-surface">{m.name}</h3>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-surface-warm border border-outline-variant text-[10px] font-label font-semibold uppercase">
                      {m.category.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="font-headline text-[24px] font-semibold tabular-nums text-on-surface">
                      {m.stockQty}{' '}
                      <span className="text-[13px] font-body font-normal text-on-surface-variant">{m.unit}</span>
                    </span>
                    <span className={`text-[12px] font-semibold ${low ? 'text-on-status-cancelled' : 'text-success'}`}>
                      {low ? `Reorder ≤ ${m.reorderLevel} ${m.unit}` : `Min ${m.reorderLevel} ${m.unit}`}
                    </span>
                  </div>
                  <div className="text-[12px] text-on-surface-variant">
                    {m.supplier} • {m.hubLocation}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void onUpdateMaterial(m.id, { stockQty: Math.max(0, m.stockQty - 1) })}
                      className="px-3 py-1.5 rounded-sm bg-surface border border-outline-variant text-[12px] font-semibold hover:border-primary cursor-pointer"
                    >
                      -1 {m.unit}
                    </button>
                    <button
                      type="button"
                      onClick={() => void onUpdateMaterial(m.id, { stockQty: m.stockQty + step })}
                      className="flex-1 px-3 py-1.5 rounded-sm bg-primary text-on-primary text-[12px] font-label font-semibold hover:opacity-95 cursor-pointer"
                    >
                      +{step} {m.unit} Restock
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </main>
  );
}

// ============================================================================
// 2. PRODUCTS CATALOG MANAGER
// ============================================================================
export function AdminProductsView({
  products,
  categories,
  initialShowCreate,
  onRefreshProducts,
  onCreateProduct,
  onToggleProduct,
  onArchiveProduct,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
}: {
  products: Array<{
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
    variants: Array<{
      id: string;
      sku: string;
      stock: number;
      size: string;
      colorName: string;
      colorHex?: string;
      priceInr?: number;
      images?: string[];
    }>;
  }>;
  categories: Array<{
    id: string;
    name: string;
    slug: string;
    description: string;
    imageUrl: string;
    sortOrder: number;
    productCount: number;
  }>;
  initialShowCreate: boolean;
  onRefreshProducts?: () => Promise<void>;
  onCreateProduct: (payload: Record<string, unknown>) => Promise<void>;
  onToggleProduct: (id: string, payload: { isBestSeller?: boolean; isActive?: boolean }) => Promise<void>;
  onArchiveProduct: (id: string) => Promise<void>;
  onCreateCategory: (payload: {
    name: string;
    description: string;
    imageUrl: string;
    sortOrder: number;
  }) => Promise<void>;
  onUpdateCategory: (
    id: string,
    payload: { name?: string; description?: string; imageUrl?: string; sortOrder?: number }
  ) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
}) {
  const { user: prodUser, notify: prodNotify } = useStore();
  const canManagePhotos = Boolean(
    prodUser?.isSuperAdmin || hasAnyPermission(prodUser?.effectivePermissions, ['products.manage_variants_photos'])
  );
  const [subTab, setSubTab] = useState<'products' | 'categories'>('products');
  const [showForm, setShowForm] = useState(initialShowCreate);
  const [uploading, setUploading] = useState(false);
  const [catUploading, setCatUploading] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [customizingProductId, setCustomizingProductId] = useState<string | null>(null);
  const [productImagesDraft, setProductImagesDraft] = useState<string[]>([]);
  const [variantBusyId, setVariantBusyId] = useState<string | null>(null);
  const [variantEdits, setVariantEdits] = useState<
    Record<string, { colorName: string; colorHex: string; size: string; priceInr: number; stock: number; images: string[] }>
  >({});
  const [newVariantForm, setNewVariantForm] = useState({
    colorName: '',
    colorHex: '#7B1E2B',
    size: '4 Years',
    priceInr: 700,
    stock: 10,
    images: [] as string[],
  });
  const customizingProduct = products.find((p) => p.id === customizingProductId) || null;

  const moveImage = (arr: string[], from: number, to: number): string[] => {
    if (to < 0 || to >= arr.length) return arr;
    const next = [...arr];
    const [picked] = next.splice(from, 1);
    next.splice(to, 0, picked);
    return next;
  };

  const makeFirstImage = (arr: string[], idx: number): string[] => {
    if (idx <= 0 || idx >= arr.length) return arr;
    const next = [...arr];
    const [picked] = next.splice(idx, 1);
    return [picked, ...next];
  };

  const openCustomizer = (p: (typeof products)[number]) => {
    const initial: typeof variantEdits = {};
    for (const v of p.variants) {
      initial[v.id] = {
        colorName: v.colorName,
        colorHex: v.colorHex || '#7B1E2B',
        size: v.size,
        priceInr: v.priceInr ?? p.basePriceInr,
        stock: v.stock,
        images: v.images && v.images.length > 0 ? v.images : p.images,
      };
    }
    setProductImagesDraft(p.images || []);
    setVariantEdits(initial);
    setNewVariantForm({
      colorName: '',
      colorHex: '#7B1E2B',
      size: '4 Years',
      priceInr: p.basePriceInr,
      stock: 10,
      images: [],
    });
    setCustomizingProductId(p.id);
  };

  const uploadVariantImage = async (file: File | undefined, targetVariantId: string | 'new' | 'product') => {
    if (!file) return;
    setVariantBusyId(targetVariantId);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiRequest<{ url: string }>('/admin/upload', { method: 'POST', body: fd });
      if (targetVariantId === 'new') {
        setNewVariantForm((prev) => ({ ...prev, images: [...prev.images, res.url] }));
      } else if (targetVariantId === 'product') {
        setProductImagesDraft((prev) => [...prev, res.url]);
      } else {
        setVariantEdits((prev) => ({
          ...prev,
          [targetVariantId]: {
            ...prev[targetVariantId],
            images: [...(prev[targetVariantId]?.images || []), res.url],
          },
        }));
      }
    } catch (err) {
      prodNotify('error', err instanceof ApiError ? err.message : 'Upload failed.');
    } finally {
      setVariantBusyId(null);
    }
  };

  const saveProductImagesOrder = async () => {
    if (!customizingProduct) return;
    setVariantBusyId('product');
    try {
      await apiRequest(`/admin/products/${customizingProduct.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ images: productImagesDraft }),
      });
      prodNotify('success', 'Main cover & gallery order saved.');
      if (onRefreshProducts) await onRefreshProducts();
    } catch (err) {
      prodNotify('error', err instanceof ApiError ? err.message : 'Could not save gallery order.');
    } finally {
      setVariantBusyId(null);
    }
  };

  const saveVariantEdit = async (variantId: string) => {
    const draft = variantEdits[variantId];
    if (!draft) return;
    setVariantBusyId(variantId);
    try {
      await apiRequest(`/admin/variants/${variantId}`, {
        method: 'PATCH',
        body: JSON.stringify(draft),
      });
      prodNotify('success', `${draft.colorName} photos & details saved.`);
      if (onRefreshProducts) await onRefreshProducts();
    } catch (err) {
      prodNotify('error', err instanceof ApiError ? err.message : 'Could not save variant.');
    } finally {
      setVariantBusyId(null);
    }
  };

  const addNewColorVariant = async (e: FormEvent) => {
    e.preventDefault();
    if (!customizingProduct) return;
    setVariantBusyId('new');
    try {
      await apiRequest(`/admin/products/${customizingProduct.id}/variants`, {
        method: 'POST',
        body: JSON.stringify(newVariantForm),
      });
      if (onRefreshProducts) await onRefreshProducts();
      setCustomizingProductId(null);
    } finally {
      setVariantBusyId(null);
    }
  };
  const [catForm, setCatForm] = useState({
    name: '',
    description: '',
    imageUrl: '/src/assets/images/prod_cable_sweater_1797413044767.jpg',
    sortOrder: (categories.length + 1) * 10,
  });
  const [form, setForm] = useState({
    name: '',
    subtitle: '',
    description: '',
    woolType: '100% Pure Himalayan Merino Wool',
    artisanRegion: 'Agra Studio & Kullu',
    categoryId: categories[0]?.id || '',
    basePriceInr: 3499,
    gstRatePercent: 12,
    isBestSeller: false,
    imageUrl: '/src/assets/images/prod_merino_cardigan_1797413048083.jpg',
    size: 'M',
    colorName: 'Heritage Maroon',
    colorHex: '#7B1E2B',
    stock: 12,
  });

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiRequest<{ url: string }>('/admin/upload', { method: 'POST', body: fd });
      setForm((prev) => ({ ...prev, imageUrl: res.url }));
    } catch (err) {
      console.error(err instanceof ApiError ? err.message : err);
    } finally {
      setUploading(false);
    }
  };

  const handleCatUpload = async (file: File | undefined) => {
    if (!file) return;
    setCatUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiRequest<{ url: string }>('/admin/upload', { method: 'POST', body: fd });
      setCatForm((prev) => ({ ...prev, imageUrl: res.url }));
    } catch (err) {
      console.error(err instanceof ApiError ? err.message : err);
    } finally {
      setCatUploading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onCreateProduct({
      ...form,
      categoryId: form.categoryId || categories[0]?.id || '',
    });
    setShowForm(false);
    setForm((prev) => ({ ...prev, name: '', subtitle: '', description: '' }));
  };

  const handleCategorySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (editingCatId) {
      await onUpdateCategory(editingCatId, catForm);
      setEditingCatId(null);
    } else {
      await onCreateCategory(catForm);
    }
    setCatForm({
      name: '',
      description: '',
      imageUrl: '/src/assets/images/prod_cable_sweater_1797413044767.jpg',
      sortOrder: (categories.length + 2) * 10,
    });
  };

  return (
    <main className="p-6 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[28px] font-semibold text-on-surface">
            Products &amp; Storefront Categories
          </h1>
          <p className="text-[14px] text-on-surface-variant">
            Publish hand-knitted woollens and manage storefront categories synced live to the Eloura shop.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-md border border-outline-variant p-1 bg-surface">
            <button
              type="button"
              onClick={() => setSubTab('products')}
              className={`px-4 py-2 rounded-sm font-label text-[13px] font-semibold cursor-pointer ${
                subTab === 'products' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
              }`}
            >
              Products ({products.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('categories')}
              className={`px-4 py-2 rounded-sm font-label text-[13px] font-semibold cursor-pointer ${
                subTab === 'categories' ? 'bg-primary text-on-primary' : 'text-on-surface-variant'
              }`}
            >
              Categories ({categories.length})
            </button>
          </div>
          {subTab === 'products' && (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">{showForm ? 'close' : 'add'}</span>
              <span>{showForm ? 'Close Form' : 'Add Product'}</span>
            </button>
          )}
        </div>
      </div>

      {subTab === 'categories' ? (
        <div className="flex flex-col gap-6">
          <form
            onSubmit={handleCategorySubmit}
            className="bg-surface rounded-md border border-outline-variant p-6 shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)] grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            <div className="md:col-span-2 lg:col-span-4 flex items-center justify-between">
              <h2 className="font-headline text-[20px] font-semibold text-on-surface">
                {editingCatId ? 'Edit Storefront Category' : 'Add New Storefront Category'}
              </h2>
              {editingCatId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCatId(null);
                    setCatForm({
                      name: '',
                      description: '',
                      imageUrl: '/src/assets/images/prod_cable_sweater_1797413044767.jpg',
                      sortOrder: (categories.length + 1) * 10,
                    });
                  }}
                  className="text-[12px] font-semibold text-primary underline cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            <input
              required
              placeholder="Category Name (e.g. Ponchos & Capes)"
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              className="px-3.5 py-2.5 rounded-sm border border-outline-variant text-[13px]"
            />
            <input
              required
              placeholder="Short Storefront Description"
              value={catForm.description}
              onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
              className="md:col-span-2 px-3.5 py-2.5 rounded-sm border border-outline-variant text-[13px]"
            />
            <input
              type="number"
              min={0}
              max={999}
              placeholder="Sort Order"
              value={catForm.sortOrder}
              onChange={(e) => setCatForm({ ...catForm, sortOrder: Number(e.target.value) })}
              className="px-3.5 py-2.5 rounded-sm border border-outline-variant text-[13px]"
            />
            <div className="md:col-span-2 lg:col-span-3 flex flex-wrap items-center gap-3">
              <input
                required
                placeholder="Category Tile Image URL"
                value={catForm.imageUrl}
                onChange={(e) => setCatForm({ ...catForm, imageUrl: e.target.value })}
                className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-sm border border-outline-variant text-[13px]"
              />
              <label className="px-3.5 py-2.5 rounded-sm bg-surface-warm border border-outline-variant text-[12px] font-label font-semibold cursor-pointer hover:border-primary">
                {catUploading ? 'Uploading...' : 'Upload Tile Image'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handleCatUpload(e.target.files?.[0])}
                />
              </label>
            </div>
            <button
              type="submit"
              className="min-h-[42px] px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold cursor-pointer"
            >
              {editingCatId ? 'Update Category' : 'Create Category'}
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {categories.map((cat) => (
              <article
                key={cat.id}
                className="bg-surface rounded-md border border-outline-variant overflow-hidden flex flex-col shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)]"
              >
                <div className="flex items-center gap-3 p-4">
                  <img
                    src={cat.imageUrl}
                    alt={cat.name}
                    className="w-16 h-16 rounded-sm object-cover border border-outline-variant shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-title text-[16px] font-semibold text-on-surface truncate">{cat.name}</h3>
                      <span className="font-mono text-[11px] text-on-surface-variant">#{cat.sortOrder}</span>
                    </div>
                    <div className="font-mono text-[11px] text-primary">/shop?category={cat.slug}</div>
                    <p className="text-[12px] text-on-surface-variant line-clamp-2 mt-1">{cat.description}</p>
                  </div>
                </div>
                <div className="px-4 py-3 bg-surface-warm border-t border-outline-variant flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-on-surface-variant">
                    {cat.productCount} product{cat.productCount === 1 ? '' : 's'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCatId(cat.id);
                        setCatForm({
                          name: cat.name,
                          description: cat.description,
                          imageUrl: cat.imageUrl,
                          sortOrder: cat.sortOrder,
                        });
                      }}
                      className="px-3 py-1.5 rounded-sm bg-surface border border-outline-variant text-[12px] font-semibold hover:border-primary cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={cat.productCount > 0}
                      title={
                        cat.productCount > 0
                          ? 'Move or archive assigned products before deleting'
                          : 'Delete category'
                      }
                      onClick={() => void onDeleteCategory(cat.id)}
                      className="px-3 py-1.5 rounded-sm bg-status-cancelled-bg text-on-status-cancelled text-[12px] font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      ) : (
        <>
          {showForm && (
            <form
              onSubmit={handleSubmit}
              className="bg-surface rounded-md border border-outline-variant p-6 shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)] grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
            >
          <div className="md:col-span-2 lg:col-span-3">
            <h2 className="font-headline text-[20px] font-semibold text-on-surface">Create New Woollen Garment</h2>
          </div>
          <input
            required
            placeholder="Product Name (e.g. Kullu Cable Knit Pullover)"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="px-3.5 py-2.5 rounded-sm border border-outline-variant text-[13px]"
          />
          <input
            required
            placeholder="Short Subtitle"
            value={form.subtitle}
            onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
            className="px-3.5 py-2.5 rounded-sm border border-outline-variant text-[13px]"
          />
          <select
            required
            value={form.categoryId || categories[0]?.id || ''}
            onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
            className="px-3.5 py-2.5 rounded-sm border border-outline-variant text-[13px]"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            required
            placeholder="Wool Type"
            value={form.woolType}
            onChange={(e) => setForm({ ...form, woolType: e.target.value })}
            className="px-3.5 py-2.5 rounded-sm border border-outline-variant text-[13px]"
          />
          <input
            required
            placeholder="Artisan Region"
            value={form.artisanRegion}
            onChange={(e) => setForm({ ...form, artisanRegion: e.target.value })}
            className="px-3.5 py-2.5 rounded-sm border border-outline-variant text-[13px]"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              required
              min={100}
              placeholder="Price INR"
              value={form.basePriceInr}
              onChange={(e) => setForm({ ...form, basePriceInr: Number(e.target.value) })}
              className="px-3 py-2.5 rounded-sm border border-outline-variant text-[13px]"
            />
            <input
              type="number"
              required
              min={0}
              placeholder="Opening Stock"
              value={form.stock}
              onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })}
              className="px-3 py-2.5 rounded-sm border border-outline-variant text-[13px]"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              placeholder="Size (S/M/L/Free)"
              value={form.size}
              onChange={(e) => setForm({ ...form, size: e.target.value })}
              className="px-3 py-2.5 rounded-sm border border-outline-variant text-[13px]"
            />
            <input
              placeholder="Color Name"
              value={form.colorName}
              onChange={(e) => setForm({ ...form, colorName: e.target.value })}
              className="px-3 py-2.5 rounded-sm border border-outline-variant text-[13px]"
            />
            <label className="flex items-center gap-2 px-2.5 py-1.5 rounded-sm border border-outline-variant text-[12px] cursor-pointer">
              <input
                type="color"
                value={form.colorHex}
                onChange={(e) => setForm({ ...form, colorHex: e.target.value })}
                className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer shrink-0"
              />
              <span className="font-mono text-[11px] truncate">{form.colorHex}</span>
            </label>
          </div>
          <div className="md:col-span-2 flex flex-wrap items-center gap-3">
            <input
              required
              placeholder="Image URL"
              value={form.imageUrl}
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              className="flex-1 min-w-[200px] px-3.5 py-2.5 rounded-sm border border-outline-variant text-[13px]"
            />
            <label className="px-3.5 py-2.5 rounded-sm bg-surface-warm border border-outline-variant text-[12px] font-label font-semibold cursor-pointer hover:border-primary">
              {uploading ? 'Uploading...' : 'Upload Image'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void handleUpload(e.target.files?.[0])}
              />
            </label>
          </div>
          <textarea
            required
            rows={2}
            placeholder="Full heritage weave description (min 10 chars)..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="md:col-span-2 lg:col-span-3 px-3.5 py-2.5 rounded-sm border border-outline-variant text-[13px]"
          />
          <div className="md:col-span-2 lg:col-span-3 flex items-center justify-between">
            <label className="flex items-center gap-2 text-[13px] cursor-pointer">
              <input
                type="checkbox"
                checked={form.isBestSeller}
                onChange={(e) => setForm({ ...form, isBestSeller: e.target.checked })}
                className="accent-primary"
              />
              <span>Feature as Best Seller on Storefront</span>
            </label>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-md bg-primary text-on-primary font-label text-[13px] font-semibold cursor-pointer"
            >
              Publish Product
            </button>
          </div>
        </form>
      )}

      <div className="bg-surface rounded-md border border-outline-variant overflow-x-auto shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)]">
        <table className="w-full text-left border-collapse text-[13px]">
          <thead>
            <tr className="bg-surface-warm border-b border-outline-variant text-[11px] uppercase tracking-wider text-on-surface-variant">
              <th className="py-3 px-4 font-semibold">Product</th>
              <th className="py-3 px-4 font-semibold">Category &amp; Wool</th>
              <th className="py-3 px-4 font-semibold">Base Price</th>
              <th className="py-3 px-4 font-semibold">Total Stock</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {products.map((p) => {
              const totalStock = p.variants.reduce((s, v) => s + v.stock, 0);
              return (
                <tr key={p.id} className="hover:bg-surface-warm/60">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={p.images[0]}
                        alt={p.name}
                        className="w-11 h-11 rounded-sm object-cover border border-outline-variant shrink-0"
                      />
                      <div>
                        <div className="font-semibold text-on-surface">{p.name}</div>
                        <div className="text-[11px] text-on-surface-variant">
                          {p.variants.length} variant(s) • {p.artisanRegion}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-on-surface">{p.category?.name}</div>
                    <div className="text-[11px] text-on-surface-variant">{p.woolType}</div>
                  </td>
                  <td className="py-3 px-4 tabular-nums font-semibold">{formatInr(p.basePriceInr)}</td>
                  <td className="py-3 px-4 tabular-nums font-semibold">{totalStock} pcs</td>
                  <td className="py-3 px-4">
                    <div className="flex flex-wrap gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          p.isActive
                            ? 'bg-status-delivered-bg text-on-status-delivered'
                            : 'bg-surface-container text-on-surface-variant'
                        }`}
                      >
                        {p.isActive ? 'Live' : 'Archived'}
                      </span>
                      {p.isBestSeller && (
                        <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
                          Best Seller
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      {canManagePhotos && (
                        <button
                          type="button"
                          onClick={() => openCustomizer(p)}
                          className="px-2.5 py-1.5 rounded-sm bg-primary/10 text-primary border border-primary/25 text-[11px] font-semibold hover:bg-primary hover:text-on-primary cursor-pointer"
                        >
                          Colors &amp; Photos
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void onToggleProduct(p.id, { isBestSeller: !p.isBestSeller })}
                        className="px-2.5 py-1.5 rounded-sm bg-surface-warm border border-outline-variant text-[11px] font-semibold hover:border-primary cursor-pointer"
                      >
                        {p.isBestSeller ? 'Unstar' : 'Best Seller'}
                      </button>
                      {p.isActive ? (
                        <button
                          type="button"
                          onClick={() => void onArchiveProduct(p.id)}
                          className="px-2.5 py-1.5 rounded-sm bg-status-cancelled-bg text-on-status-cancelled text-[11px] font-semibold cursor-pointer"
                        >
                          Archive
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void onToggleProduct(p.id, { isActive: true })}
                          className="px-2.5 py-1.5 rounded-sm bg-status-delivered-bg text-on-status-delivered text-[11px] font-semibold cursor-pointer"
                        >
                          Restore
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Colors & Photos Customization Modal */}
      {customizingProduct && (
        <div className="fixed inset-0 z-50 bg-charcoal/55 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-surface rounded-lg border border-outline-variant w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-outline-variant pb-3">
              <div>
                <h2 className="font-headline text-[20px] font-semibold text-on-surface">
                  Customize Colors &amp; Photos: {customizingProduct.name}
                </h2>
                <p className="text-[12px] text-on-surface-variant">
                  Assign dedicated photos to each color variant. Clicking a color on the storefront automatically opens its photos.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomizingProductId(null)}
                className="px-3 py-1.5 rounded border border-outline-variant text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>

            {/* Main Product Cover & Gallery Order */}
            <div className="bg-surface-warm rounded-md border border-primary/25 p-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-primary uppercase tracking-wider">
                    Main Storefront Cover &amp; Gallery Order
                  </div>
                  <p className="text-[11px] text-on-surface-variant">
                    Photo #1 is shown first on Shop cards and as default cover. Use arrows or &ldquo;1st&rdquo; to reorder.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={variantBusyId === 'product'}
                  onClick={() => void saveProductImagesOrder()}
                  className="px-3.5 py-2 rounded bg-primary text-on-primary text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {variantBusyId === 'product' ? 'Saving...' : 'Save Cover Order'}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {productImagesDraft.map((img, idx) => (
                  <div key={`${img}-main-${idx}`} className="flex flex-col items-center gap-1 bg-surface p-1.5 rounded border border-outline-variant">
                    <div className="relative w-16 h-20 rounded overflow-hidden">
                      <img src={img} alt={`Gallery ${idx + 1}`} className="w-full h-full object-cover" />
                      {idx === 0 && (
                        <span className="absolute top-0.5 left-0.5 px-1.5 py-0.5 rounded bg-primary text-white text-[9px] font-bold">
                          1st
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setProductImagesDraft((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-charcoal/80 text-white text-[10px] flex items-center justify-center cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => setProductImagesDraft((prev) => moveImage(prev, idx, idx - 1))}
                        className="px-1.5 py-0.5 rounded border border-outline-variant text-[10px] disabled:opacity-30 cursor-pointer"
                        title="Move Left"
                      >
                        ←
                      </button>
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={() => setProductImagesDraft((prev) => makeFirstImage(prev, idx))}
                          className="px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-semibold cursor-pointer"
                          title="Make First Photo"
                        >
                          1st
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={idx === productImagesDraft.length - 1}
                        onClick={() => setProductImagesDraft((prev) => moveImage(prev, idx, idx + 1))}
                        className="px-1.5 py-0.5 rounded border border-outline-variant text-[10px] disabled:opacity-30 cursor-pointer"
                        title="Move Right"
                      >
                        →
                      </button>
                    </div>
                  </div>
                ))}
                <label className="w-16 h-24 rounded border border-dashed border-primary/50 bg-surface flex flex-col items-center justify-center text-[10px] font-semibold text-primary cursor-pointer hover:bg-primary/5">
                  <span>{variantBusyId === 'product' ? '...' : '+ Photo'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => void uploadVariantImage(e.target.files?.[0], 'product')}
                  />
                </label>
              </div>
            </div>

            {/* Existing Variants */}
            <div className="flex flex-col gap-3">
              {customizingProduct.variants.map((v) => {
                const draft = variantEdits[v.id];
                if (!draft) return null;
                return (
                  <div key={v.id} className="bg-surface-warm rounded-md border border-outline-variant p-4 flex flex-col gap-3">
                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
                      <div className="col-span-2 sm:col-span-2">
                        <label className="text-[11px] font-semibold text-on-surface-variant">Color Name</label>
                        <input
                          value={draft.colorName}
                          onChange={(e) =>
                            setVariantEdits((prev) => ({
                              ...prev,
                              [v.id]: { ...draft, colorName: e.target.value },
                            }))
                          }
                          className="mt-0.5 w-full px-2.5 py-1.5 rounded border border-outline-variant bg-surface text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-on-surface-variant">Swatch</label>
                        <input
                          type="color"
                          value={draft.colorHex}
                          onChange={(e) =>
                            setVariantEdits((prev) => ({
                              ...prev,
                              [v.id]: { ...draft, colorHex: e.target.value },
                            }))
                          }
                          className="mt-0.5 w-full h-[32px] rounded border border-outline-variant bg-surface cursor-pointer"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-on-surface-variant">Size</label>
                        <input
                          value={draft.size}
                          onChange={(e) =>
                            setVariantEdits((prev) => ({
                              ...prev,
                              [v.id]: { ...draft, size: e.target.value },
                            }))
                          }
                          className="mt-0.5 w-full px-2.5 py-1.5 rounded border border-outline-variant bg-surface text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-on-surface-variant">Price (₹)</label>
                        <input
                          type="number"
                          value={draft.priceInr}
                          onChange={(e) =>
                            setVariantEdits((prev) => ({
                              ...prev,
                              [v.id]: { ...draft, priceInr: Number(e.target.value) || 0 },
                            }))
                          }
                          className="mt-0.5 w-full px-2.5 py-1.5 rounded border border-outline-variant bg-surface text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-on-surface-variant">Stock</label>
                        <input
                          type="number"
                          value={draft.stock}
                          onChange={(e) =>
                            setVariantEdits((prev) => ({
                              ...prev,
                              [v.id]: { ...draft, stock: Number(e.target.value) || 0 },
                            }))
                          }
                          className="mt-0.5 w-full px-2.5 py-1.5 rounded border border-outline-variant bg-surface text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {draft.images.map((img, idx) => (
                        <div key={`${img}-${idx}`} className="flex flex-col items-center gap-1 bg-surface p-1.5 rounded border border-outline-variant">
                          <div className="relative w-14 h-16 rounded overflow-hidden">
                            <img src={img} alt={draft.colorName} className="w-full h-full object-cover" />
                            {idx === 0 && (
                              <span className="absolute top-0.5 left-0.5 px-1 rounded bg-primary text-white text-[9px] font-bold">
                                1st
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setVariantEdits((prev) => ({
                                  ...prev,
                                  [v.id]: {
                                    ...draft,
                                    images: draft.images.filter((_, i) => i !== idx),
                                  },
                                }))
                              }
                              className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-charcoal/80 text-white text-[10px] flex items-center justify-center cursor-pointer"
                            >
                              ×
                            </button>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() =>
                                setVariantEdits((prev) => ({
                                  ...prev,
                                  [v.id]: { ...draft, images: moveImage(draft.images, idx, idx - 1) },
                                }))
                              }
                              className="px-1 py-0.5 rounded border border-outline-variant text-[10px] disabled:opacity-30 cursor-pointer"
                            >
                              ←
                            </button>
                            {idx > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setVariantEdits((prev) => ({
                                    ...prev,
                                    [v.id]: { ...draft, images: makeFirstImage(draft.images, idx) },
                                  }))
                                }
                                className="px-1 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-semibold cursor-pointer"
                              >
                                1st
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={idx === draft.images.length - 1}
                              onClick={() =>
                                setVariantEdits((prev) => ({
                                  ...prev,
                                  [v.id]: { ...draft, images: moveImage(draft.images, idx, idx + 1) },
                                }))
                              }
                              className="px-1 py-0.5 rounded border border-outline-variant text-[10px] disabled:opacity-30 cursor-pointer"
                            >
                              →
                            </button>
                          </div>
                        </div>
                      ))}
                      <label className="w-14 h-16 rounded border border-dashed border-primary/50 bg-surface flex flex-col items-center justify-center text-[10px] font-semibold text-primary cursor-pointer hover:bg-primary/5">
                        <span>{variantBusyId === v.id ? '...' : '+ Photo'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => void uploadVariantImage(e.target.files?.[0], v.id)}
                        />
                      </label>
                      <button
                        type="button"
                        disabled={variantBusyId === v.id}
                        onClick={() => void saveVariantEdit(v.id)}
                        className="ml-auto px-3.5 py-2 rounded bg-primary text-on-primary text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {variantBusyId === v.id ? 'Saving...' : 'Save Variant'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Add New Color Variant */}
            <form onSubmit={addNewColorVariant} className="bg-surface border border-outline-variant rounded-md p-4 flex flex-col gap-3">
              <div className="text-xs font-semibold text-primary uppercase tracking-wider">
                + Add New Color Variant
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <input
                  required
                  placeholder="Color Name (e.g. Maroon)"
                  value={newVariantForm.colorName}
                  onChange={(e) => setNewVariantForm({ ...newVariantForm, colorName: e.target.value })}
                  className="col-span-2 sm:col-span-1 px-2.5 py-1.5 rounded border border-outline-variant text-xs"
                />
                <input
                  type="color"
                  value={newVariantForm.colorHex}
                  onChange={(e) => setNewVariantForm({ ...newVariantForm, colorHex: e.target.value })}
                  className="w-full h-[34px] rounded border border-outline-variant cursor-pointer"
                />
                <input
                  required
                  placeholder="Size (e.g. 4 Years)"
                  value={newVariantForm.size}
                  onChange={(e) => setNewVariantForm({ ...newVariantForm, size: e.target.value })}
                  className="px-2.5 py-1.5 rounded border border-outline-variant text-xs"
                />
                <input
                  type="number"
                  required
                  placeholder="Price ₹"
                  value={newVariantForm.priceInr}
                  onChange={(e) => setNewVariantForm({ ...newVariantForm, priceInr: Number(e.target.value) || 0 })}
                  className="px-2.5 py-1.5 rounded border border-outline-variant text-xs"
                />
                <input
                  type="number"
                  required
                  placeholder="Stock"
                  value={newVariantForm.stock}
                  onChange={(e) => setNewVariantForm({ ...newVariantForm, stock: Number(e.target.value) || 0 })}
                  className="px-2.5 py-1.5 rounded border border-outline-variant text-xs"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {newVariantForm.images.map((img, idx) => (
                  <img key={idx} src={img} alt="New variant" className="w-12 h-14 rounded object-cover border border-outline-variant" />
                ))}
                <label className="px-3 py-1.5 rounded border border-dashed border-primary text-xs font-semibold text-primary cursor-pointer">
                  {variantBusyId === 'new' ? 'Uploading...' : '+ Upload Color Photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => void uploadVariantImage(e.target.files?.[0], 'new')}
                  />
                </label>
                <button
                  type="submit"
                  disabled={variantBusyId === 'new'}
                  className="ml-auto px-4 py-2 rounded bg-primary text-on-primary text-xs font-semibold cursor-pointer"
                >
                  Add Color Variant
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
        </>
      )}
    </main>
  );
}

// ============================================================================
// 3. HRMS & STAFF ATTENDANCE / PAYROLL VIEW
// ============================================================================
export function AdminHrmsStaffView({
  staff,
  summary,
  onUpdateStaffStatus,
  onCreateStaff,
  onDeleteStaff,
}: {
  staff: StaffMemberItem[];
  summary: {
    total: number;
    onFloor: number;
    present: number;
    offDuty: number;
    onLeave: number;
    monthlyPayrollInr: number;
  };
  onUpdateStaffStatus: (id: string, status: StaffMemberItem['status']) => Promise<void>;
  onCreateStaff: (payload: {
    employeeCode: string;
    name: string;
    roleTitle: string;
    hub: string;
    phone: string;
    shift: string;
    monthlySalaryInr: number;
    status: StaffMemberItem['status'];
  }) => Promise<void>;
  onDeleteStaff: (id: string) => Promise<void>;
}) {
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    employeeCode: `MW-STF-0${staff.length + 1}`,
    name: '',
    roleTitle: 'Packer',
    hub: 'Agra Hub',
    phone: '+91 98140 ',
    shift: 'Day (9 AM - 6 PM)',
    monthlySalaryInr: 18500,
    status: 'on_floor' as StaffMemberItem['status'],
  });

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    await onCreateStaff(form);
    setShowAdd(false);
    setForm({
      employeeCode: `MW-STF-0${staff.length + 2}`,
      name: '',
      roleTitle: 'Packer',
      hub: 'Agra Hub',
      phone: '+91 98140 ',
      shift: 'Day (9 AM - 6 PM)',
      monthlySalaryInr: 18500,
      status: 'on_floor',
    });
  };

  return (
    <main className="p-6 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[28px] font-semibold text-on-surface">
            HRMS &amp; Floor Staff Directory
          </h1>
          <p className="text-[14px] text-on-surface-variant">
            Manage Agra Hub &amp; Knitting Academy knitting, packing, QC, and dispatch shifts with live attendance.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">person_add</span>
          <span>{showAdd ? 'Close' : 'Add Staff Member'}</span>
        </button>
      </div>

      {/* HRMS KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface rounded-md p-4 border border-outline-variant">
          <div className="text-[12px] font-label font-semibold text-on-surface-variant">Active Today</div>
          <div className="font-headline text-[26px] font-semibold text-on-status-delivered tabular-nums mt-1">
            {summary.onFloor + summary.present} / {summary.total}
          </div>
          <div className="text-[12px] text-on-surface-variant">{summary.onFloor} on packing/knitting floor</div>
        </div>
        <div className="bg-surface rounded-md p-4 border border-outline-variant">
          <div className="text-[12px] font-label font-semibold text-on-surface-variant">Off Duty</div>
          <div className="font-headline text-[26px] font-semibold text-on-surface tabular-nums mt-1">
            {summary.offDuty}
          </div>
          <div className="text-[12px] text-on-surface-variant">Evening / rotational shift</div>
        </div>
        <div className="bg-surface rounded-md p-4 border border-outline-variant">
          <div className="text-[12px] font-label font-semibold text-on-surface-variant">On Leave</div>
          <div className="font-headline text-[26px] font-semibold text-on-status-cancelled tabular-nums mt-1">
            {summary.onLeave}
          </div>
          <div className="text-[12px] text-on-surface-variant">Approved absence</div>
        </div>
        <div className="bg-surface rounded-md p-4 border border-outline-variant">
          <div className="text-[12px] font-label font-semibold text-on-surface-variant">Monthly Payroll</div>
          <div className="font-headline text-[26px] font-semibold text-primary tabular-nums mt-1">
            {formatInr(summary.monthlyPayrollInr)}
          </div>
          <div className="text-[12px] text-on-surface-variant">Across {summary.total} staff</div>
        </div>
      </div>

      {showAdd && (
        <form
          onSubmit={handleCreate}
          className="bg-surface rounded-md border border-outline-variant p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          <input
            required
            placeholder="Employee Code"
            value={form.employeeCode}
            onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
            className="px-3 py-2 rounded-sm border border-outline-variant font-mono text-[13px]"
          />
          <input
            required
            placeholder="Full Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="px-3 py-2 rounded-sm border border-outline-variant text-[13px]"
          />
          <select
            value={form.roleTitle}
            onChange={(e) => setForm({ ...form, roleTitle: e.target.value })}
            className="px-3 py-2 rounded-sm border border-outline-variant text-[13px]"
          >
            <option value="Packer">Packer</option>
            <option value="Master Knitter">Master Knitter</option>
            <option value="Dispatch Lead">Dispatch Lead</option>
            <option value="QC Inspector">QC Inspector</option>
            <option value="Store Manager">Store Manager</option>
          </select>
          <input
            required
            placeholder="Hub (e.g. Agra Hub)"
            value={form.hub}
            onChange={(e) => setForm({ ...form, hub: e.target.value })}
            className="px-3 py-2 rounded-sm border border-outline-variant text-[13px]"
          />
          <input
            required
            placeholder="Phone"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="px-3 py-2 rounded-sm border border-outline-variant text-[13px]"
          />
          <input
            required
            placeholder="Shift"
            value={form.shift}
            onChange={(e) => setForm({ ...form, shift: e.target.value })}
            className="px-3 py-2 rounded-sm border border-outline-variant text-[13px]"
          />
          <input
            type="number"
            required
            min={5000}
            placeholder="Monthly Salary INR"
            value={form.monthlySalaryInr}
            onChange={(e) => setForm({ ...form, monthlySalaryInr: Number(e.target.value) })}
            className="px-3 py-2 rounded-sm border border-outline-variant text-[13px]"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-sm bg-primary text-on-primary font-label text-[13px] font-semibold cursor-pointer"
          >
            Save Staff
          </button>
        </form>
      )}

      {/* Staff Directory Table */}
      <div className="bg-surface rounded-md border border-outline-variant overflow-x-auto shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)]">
        <table className="w-full text-left border-collapse text-[13px]">
          <thead>
            <tr className="bg-surface-warm border-b border-outline-variant text-[11px] uppercase tracking-wider text-on-surface-variant">
              <th className="py-3 px-4 font-semibold">Code &amp; Name</th>
              <th className="py-3 px-4 font-semibold">Role &amp; Hub</th>
              <th className="py-3 px-4 font-semibold">Shift &amp; Phone</th>
              <th className="py-3 px-4 font-semibold">Salary</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Attendance Toggle</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {staff.map((m) => {
              const badge = getStaffStatusBadge(m.status);
              return (
                <tr key={m.id} className="hover:bg-surface-warm/60">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-on-surface">{m.name}</div>
                    <div className="font-mono text-[11px] text-on-surface-variant">{m.employeeCode}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-on-surface">{m.roleTitle}</div>
                    <div className="text-[12px] text-on-surface-variant">{m.hub}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="text-on-surface">{m.shift}</div>
                    <div className="text-[12px] text-on-surface-variant">{m.phone}</div>
                  </td>
                  <td className="py-3 px-4 tabular-nums font-semibold">{formatInr(m.monthlySalaryInr)}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-label font-semibold ${badge.className}`}>
                      {badge.label}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <select
                        value={m.status}
                        onChange={(e) => void onUpdateStaffStatus(m.id, e.target.value as StaffMemberItem['status'])}
                        className="px-2.5 py-1.5 rounded-sm bg-surface-warm border border-outline-variant text-[12px] font-medium"
                      >
                        <option value="on_floor">On Floor</option>
                        <option value="present">Present</option>
                        <option value="off_duty">Off Duty</option>
                        <option value="leave">On Leave</option>
                      </select>
                      {m.roleTitle !== 'Owner' && (
                        <button
                          type="button"
                          onClick={() => void onDeleteStaff(m.id)}
                          aria-label={`Remove ${m.name}`}
                          className="p-1.5 rounded-sm text-on-surface-variant hover:text-error hover:bg-status-cancelled-bg cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </main>
  );
}

// ============================================================================
// 4. CUSTOMERS CRM VIEW
// ============================================================================
export function AdminCustomersCrmView({
  customers,
}: {
  customers: Array<{
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    loyaltyPoints: number;
    segment: string;
    orderCount: number;
    lifetimeValueInr: number;
    createdAt: string;
  }>;
}) {
  const [q, setQ] = useState('');
  const filtered = customers.filter((c) => {
    const query = q.trim().toLowerCase();
    return (
      !query ||
      c.name.toLowerCase().includes(query) ||
      (c.email || '').toLowerCase().includes(query) ||
      (c.phone || '').toLowerCase().includes(query)
    );
  });

  return (
    <main className="p-6 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[28px] font-semibold text-on-surface">Customers CRM</h1>
          <p className="text-[14px] text-on-surface-variant">
            Patron loyalty balances, VIP segments, and lifetime woollen spend.
          </p>
        </div>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search customer name, email, phone..."
          className="w-full sm:w-72 min-h-[42px] px-3.5 rounded-md bg-surface border border-outline-variant text-[14px]"
        />
      </div>

      <div className="bg-surface rounded-md border border-outline-variant overflow-x-auto shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)]">
        <table className="w-full text-left border-collapse text-[13px]">
          <thead>
            <tr className="bg-surface-warm border-b border-outline-variant text-[11px] uppercase tracking-wider text-on-surface-variant">
              <th className="py-3 px-4 font-semibold">Patron</th>
              <th className="py-3 px-4 font-semibold">Contact</th>
              <th className="py-3 px-4 font-semibold">Segment</th>
              <th className="py-3 px-4 font-semibold">Orders</th>
              <th className="py-3 px-4 font-semibold">Loyalty Points</th>
              <th className="py-3 px-4 font-semibold text-right">Lifetime Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {filtered.map((c) => (
              <tr key={c.id} className="hover:bg-surface-warm/60">
                <td className="py-3 px-4 font-semibold text-on-surface">{c.name}</td>
                <td className="py-3 px-4 text-on-surface-variant">
                  <div>{c.email || '—'}</div>
                  <div className="text-[12px]">{c.phone || '—'}</div>
                </td>
                <td className="py-3 px-4">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-label font-semibold uppercase ${
                      c.segment === 'vip'
                        ? 'bg-secondary-container text-on-secondary-container'
                        : c.segment === 'repeat'
                          ? 'bg-status-delivered-bg text-on-status-delivered'
                          : 'bg-status-placed-bg text-on-status-placed'
                    }`}
                  >
                    {c.segment}
                  </span>
                </td>
                <td className="py-3 px-4 tabular-nums font-medium">{c.orderCount}</td>
                <td className="py-3 px-4 tabular-nums text-primary font-semibold">{c.loyaltyPoints} pts</td>
                <td className="py-3 px-4 text-right tabular-nums font-semibold text-on-surface">
                  {formatInr(c.lifetimeValueInr)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}

// ============================================================================
// 5. REPORTS & AUDIT TRAIL VIEW
// ============================================================================
export function AdminReportsView({
  summary,
  auditLogs,
}: {
  summary: {
    grossSalesInr: number;
    totalGstCollectedInr: number;
    totalDiscountsInr: number;
    shippingCollectedInr: number;
    completedOrderCount: number;
    returnsAndCancelledCount: number;
    returnsValueInr: number;
  } | null;
  auditLogs: Array<{
    id: string;
    actorEmail: string;
    action: string;
    entityType: string;
    entityId: string;
    detailsJson: string;
    createdAt: string;
  }>;
}) {
  return (
    <main className="p-6 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[28px] font-semibold text-on-surface">
            Sales, GST &amp; Audit Reports
          </h1>
          <p className="text-[14px] text-on-surface-variant">
            Accounting ledger, GST filings export, and tamper-evident operations audit trail.
          </p>
        </div>
        <a
          href="/api/v1/admin/reports/export.csv"
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-md bg-primary text-on-primary font-label text-[14px] font-semibold hover:opacity-95"
        >
          <span className="material-symbols-outlined text-[18px]">download</span>
          <span>Export Sales &amp; GST CSV</span>
        </a>
      </div>

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-surface rounded-md p-5 border border-outline-variant">
            <div className="text-[12px] font-label font-semibold text-on-surface-variant">Gross Revenue</div>
            <div className="font-headline text-[26px] font-semibold text-on-surface tabular-nums mt-1">
              {formatInr(summary.grossSalesInr)}
            </div>
            <div className="text-[12px] text-on-surface-variant">{summary.completedOrderCount} active orders</div>
          </div>
          <div className="bg-surface rounded-md p-5 border border-outline-variant">
            <div className="text-[12px] font-label font-semibold text-on-surface-variant">GST Collected</div>
            <div className="font-headline text-[26px] font-semibold text-primary tabular-nums mt-1">
              {formatInr(summary.totalGstCollectedInr)}
            </div>
            <div className="text-[12px] text-on-surface-variant">Ready for GSTR-1 CSV</div>
          </div>
          <div className="bg-surface rounded-md p-5 border border-outline-variant">
            <div className="text-[12px] font-label font-semibold text-on-surface-variant">Discounts &amp; Loyalty</div>
            <div className="font-headline text-[26px] font-semibold text-on-surface tabular-nums mt-1">
              {formatInr(summary.totalDiscountsInr)}
            </div>
            <div className="text-[12px] text-on-surface-variant">Coupons &amp; patron points</div>
          </div>
          <div className="bg-surface rounded-md p-5 border border-outline-variant">
            <div className="text-[12px] font-label font-semibold text-on-surface-variant">Returns / Cancelled</div>
            <div className="font-headline text-[26px] font-semibold text-on-status-cancelled tabular-nums mt-1">
              {formatInr(summary.returnsValueInr)}
            </div>
            <div className="text-[12px] text-on-surface-variant">{summary.returnsAndCancelledCount} orders</div>
          </div>
        </div>
      )}

      <div className="bg-surface rounded-md border border-outline-variant overflow-x-auto shadow-[0_8px_24px_-4px_rgba(43,43,43,0.05)]">
        <div className="p-5 border-b border-outline-variant">
          <h2 className="font-headline text-[20px] font-semibold text-on-surface">Operations Audit Trail</h2>
        </div>
        <table className="w-full text-left border-collapse text-[12px]">
          <thead>
            <tr className="bg-surface-warm border-b border-outline-variant text-[11px] uppercase tracking-wider text-on-surface-variant">
              <th className="py-2.5 px-4 font-semibold">Timestamp</th>
              <th className="py-2.5 px-4 font-semibold">Actor</th>
              <th className="py-2.5 px-4 font-semibold">Action</th>
              <th className="py-2.5 px-4 font-semibold">Entity</th>
              <th className="py-2.5 px-4 font-semibold">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant">
            {auditLogs.map((log) => (
              <tr key={log.id} className="hover:bg-surface-warm/60">
                <td className="py-2.5 px-4 text-on-surface-variant whitespace-nowrap">
                  {new Date(log.createdAt).toLocaleString('en-IN')}
                </td>
                <td className="py-2.5 px-4 font-medium text-on-surface">{log.actorEmail}</td>
                <td className="py-2.5 px-4 font-mono text-primary font-semibold">{log.action}</td>
                <td className="py-2.5 px-4 text-on-surface-variant">{log.entityType}</td>
                <td className="py-2.5 px-4 font-mono text-[11px] text-on-surface-variant max-w-md truncate">
                  {log.detailsJson}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}

// ============================================================================
// 6. SETTINGS VIEW (COUPONS, BANNERS, REVIEWS, BRAND CONFIG)
// ============================================================================
export function AdminSettingsView({
  coupons,
  banners,
  reviews,
  onCreateCoupon,
  onToggleCoupon,
  onDeleteCoupon,
  onToggleBanner,
  onModerateReview,
}: {
  coupons: Array<{
    id: string;
    code: string;
    description: string;
    discountType: string;
    discountValue: number;
    minOrderInr: number;
    isActive: boolean;
    usedCount: number;
  }>;
  banners: Array<{
    id: string;
    key: string;
    title: string;
    subtitle: string;
    couponCode: string | null;
    isActive: boolean;
  }>;
  reviews: Array<{
    id: string;
    authorName: string;
    rating: number;
    title: string;
    body: string;
    status: string;
    product: { name: string };
  }>;
  onCreateCoupon: (payload: {
    code: string;
    description: string;
    discountType: 'percent' | 'flat';
    discountValue: number;
    minOrderInr: number;
  }) => Promise<void>;
  onToggleCoupon: (id: string, isActive: boolean) => Promise<void>;
  onDeleteCoupon: (id: string) => Promise<void>;
  onToggleBanner: (id: string, isActive: boolean) => Promise<void>;
  onModerateReview: (id: string, status: 'approved' | 'rejected') => Promise<void>;
}) {
  const { user: currentUser } = useStore();
  const canViewPeopleAccess = Boolean(
    currentUser?.isSuperAdmin ||
      hasAnyPermission(currentUser?.effectivePermissions, ['access.view_users', 'access.manage_roles', 'access.view_access_logs'])
  );
  const canViewStorefrontSettings = Boolean(
    currentUser?.isSuperAdmin || hasAnyPermission(currentUser?.effectivePermissions, ['settings.view'])
  );
  const [settingsTab, setSettingsTab] = useState<'storefront' | 'people_access'>(
    canViewStorefrontSettings ? 'storefront' : 'people_access'
  );
  const [couponForm, setCouponForm] = useState({
    code: '',
    description: '',
    discountType: 'percent' as 'percent' | 'flat',
    discountValue: 10,
    minOrderInr: 1999,
  });

  const submitCoupon = async (e: FormEvent) => {
    e.preventDefault();
    await onCreateCoupon(couponForm);
    setCouponForm({ code: '', description: '', discountType: 'percent', discountValue: 10, minOrderInr: 1999 });
  };

  return (
    <main className="p-6 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[28px] font-semibold text-on-surface">
            {settingsTab === 'people_access' ? 'Settings · People & Access' : 'Storefront Settings & Merchandising'}
          </h1>
          <p className="text-[14px] text-on-surface-variant">
            {settingsTab === 'people_access'
              ? 'Manage staff access profiles, customizable roles, granular permissions, and access audit logs.'
              : 'Configure promo coupons, seasonal storefront banners, review moderation, and official @eloura brand hubs.'}
          </p>
        </div>
        <div className="flex gap-2 bg-surface p-1 rounded-md border border-outline-variant">
          {canViewStorefrontSettings && (
            <button
              type="button"
              onClick={() => setSettingsTab('storefront')}
              className={`px-4 py-2 rounded text-[13px] font-semibold cursor-pointer ${
                settingsTab === 'storefront' ? 'bg-primary text-on-primary' : 'text-on-surface hover:bg-surface-warm'
              }`}
            >
              Storefront Settings
            </button>
          )}
          {canViewPeopleAccess && (
            <button
              type="button"
              onClick={() => setSettingsTab('people_access')}
              className={`px-4 py-2 rounded text-[13px] font-semibold cursor-pointer ${
                settingsTab === 'people_access' ? 'bg-primary text-on-primary' : 'text-on-surface hover:bg-surface-warm'
              }`}
            >
              People &amp; Access
            </button>
          )}
        </div>
      </div>

      {settingsTab === 'people_access' && canViewPeopleAccess ? (
        <AdminPeopleAccessModule />
      ) : (
        <>

      {/* Brand Identity Summary */}
      <section className="bg-surface rounded-md border border-outline-variant p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="flex items-start gap-3">
          <img
            src="/src/assets/images/eloura_brand_logo_1797405464957.jpg"
            alt="Eloura"
            className="w-12 h-12 rounded-full object-cover border border-outline-variant shrink-0 bg-white"
          />
          <div>
            <div className="text-[11px] uppercase tracking-wider font-label font-semibold text-on-surface-variant">
              Brand &amp; Slogan
            </div>
            <div className="font-headline text-[18px] font-semibold text-primary mt-1">Eloura</div>
            <div className="text-[13px] text-on-surface">
              Made by Mother • Handmade Sweaters &amp; Learning Academy
            </div>
          </div>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wider font-label font-semibold text-on-surface-variant">
            Primary Studio &amp; Dispatch Hub
          </div>
          <div className="font-semibold text-[14px] text-on-surface mt-1">
            15/25 Soron Katra Road, Kothi Meena Bazaar, Shahganj, Agra, UP 282010
          </div>
          <div className="text-[12px] text-on-surface-variant">Agra Hub • Delhivery &amp; BlueDart Pickup</div>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-wider font-label font-semibold text-on-surface-variant">
            Social &amp; WhatsApp Channels
          </div>
          <div className="text-[13px] text-on-surface mt-1">Instagram / Facebook / WhatsApp: @eloura</div>
          <div className="text-[12px] text-success font-medium">care@eloura.in • Storefront Sync: Live</div>
        </div>
      </section>

      {/* Staff / Owner MFA & Cloudflare Security */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <MfaSecurityCard />
        <div className="bg-surface rounded-md border border-outline-variant p-5 flex flex-col justify-between gap-3">
          <div>
            <h2 className="font-headline text-lg font-semibold text-on-surface">
              Cloudflare Turnstile Login Shield
            </h2>
            <p className="text-xs text-on-surface-variant mt-1">
              Login &amp; staff portal endpoints automatically enforce Cloudflare Turnstile bot protection whenever{' '}
              <code className="font-mono text-primary">TURNSTILE_SITE_KEY</code> and{' '}
              <code className="font-mono text-primary">TURNSTILE_SECRET_KEY</code> are set in Docker / environment variables.
            </p>
          </div>
          <div className="p-3 rounded-sm bg-surface-warm border border-outline-variant text-[12px] text-on-surface-variant">
            Zero manual database paths needed — Docker persists SQLite &amp; product uploads automatically in named volumes.
          </div>
        </div>
      </section>

      {/* Coupons Manager */}
      <section className="bg-surface rounded-md border border-outline-variant p-5 flex flex-col gap-4">
        <h2 className="font-headline text-[20px] font-semibold text-on-surface">Promo Coupons</h2>
        <form onSubmit={submitCoupon} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <input
            required
            placeholder="Code (e.g. WINTER15)"
            value={couponForm.code}
            onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
            className="px-3 py-2 rounded-sm border border-outline-variant font-mono text-[13px]"
          />
          <input
            required
            placeholder="Description"
            value={couponForm.description}
            onChange={(e) => setCouponForm({ ...couponForm, description: e.target.value })}
            className="px-3 py-2 rounded-sm border border-outline-variant text-[13px]"
          />
          <select
            value={couponForm.discountType}
            onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value as 'percent' | 'flat' })}
            className="px-3 py-2 rounded-sm border border-outline-variant text-[13px]"
          >
            <option value="percent">% Off</option>
            <option value="flat">Flat INR Off</option>
          </select>
          <input
            type="number"
            required
            min={1}
            placeholder="Value"
            value={couponForm.discountValue}
            onChange={(e) => setCouponForm({ ...couponForm, discountValue: Number(e.target.value) })}
            className="px-3 py-2 rounded-sm border border-outline-variant text-[13px]"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-sm bg-primary text-on-primary font-label text-[13px] font-semibold cursor-pointer"
          >
            Add Coupon
          </button>
        </form>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {coupons.map((c) => (
            <div
              key={c.id}
              className="p-3.5 rounded-md bg-surface-warm border border-outline-variant flex items-center justify-between gap-2"
            >
              <div>
                <div className="font-mono font-semibold text-[14px] text-primary">
                  {c.code}{' '}
                  <span className="font-sans text-[12px] text-on-surface">
                    ({c.discountType === 'percent' ? `${c.discountValue}%` : formatInr(c.discountValue)})
                  </span>
                </div>
                <div className="text-[12px] text-on-surface-variant">
                  {c.description} • Used {c.usedCount}×
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void onToggleCoupon(c.id, !c.isActive)}
                  className={`px-2.5 py-1 rounded-sm text-[11px] font-semibold cursor-pointer ${
                    c.isActive
                      ? 'bg-status-delivered-bg text-on-status-delivered'
                      : 'bg-surface-container text-on-surface-variant'
                  }`}
                >
                  {c.isActive ? 'Active' : 'Paused'}
                </button>
                <button
                  type="button"
                  onClick={() => void onDeleteCoupon(c.id)}
                  className="p-1 text-on-surface-variant hover:text-error cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Banners & Reviews Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-surface rounded-md border border-outline-variant p-5 flex flex-col gap-3">
          <h2 className="font-headline text-[20px] font-semibold text-on-surface">Banners &amp; Popups</h2>
          {banners.map((b) => (
            <div
              key={b.id}
              className="p-3.5 rounded-md bg-surface-warm border border-outline-variant flex items-center justify-between gap-3"
            >
              <div>
                <div className="font-semibold text-[13px] text-on-surface">{b.title}</div>
                <div className="text-[12px] text-on-surface-variant">{b.subtitle}</div>
              </div>
              <button
                type="button"
                onClick={() => void onToggleBanner(b.id, !b.isActive)}
                className={`px-3 py-1.5 rounded-sm text-[11px] font-semibold shrink-0 cursor-pointer ${
                  b.isActive
                    ? 'bg-status-delivered-bg text-on-status-delivered'
                    : 'bg-surface-container text-on-surface-variant'
                }`}
              >
                {b.isActive ? 'Live' : 'Off'}
              </button>
            </div>
          ))}
        </section>

        <section className="bg-surface rounded-md border border-outline-variant p-5 flex flex-col gap-3">
          <h2 className="font-headline text-[20px] font-semibold text-on-surface">Reviews Moderation</h2>
          <div className="space-y-2.5 max-h-80 overflow-y-auto">
            {reviews.map((r) => (
              <div
                key={r.id}
                className="p-3 rounded-md bg-surface-warm border border-outline-variant flex items-start justify-between gap-3"
              >
                <div className="text-[12px]">
                  <div className="font-semibold text-on-surface">
                    {r.authorName} • {'★'.repeat(r.rating)} • {r.product?.name}
                  </div>
                  <div className="text-on-surface-variant mt-0.5">{r.title}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => void onModerateReview(r.id, 'approved')}
                    className={`px-2 py-1 rounded-sm text-[11px] font-semibold cursor-pointer ${
                      r.status === 'approved'
                        ? 'bg-status-delivered-bg text-on-status-delivered'
                        : 'bg-surface border border-outline-variant'
                    }`}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => void onModerateReview(r.id, 'rejected')}
                    className={`px-2 py-1 rounded-sm text-[11px] font-semibold cursor-pointer ${
                      r.status === 'rejected'
                        ? 'bg-status-cancelled-bg text-on-status-cancelled'
                        : 'bg-surface border border-outline-variant'
                    }`}
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
        </>
      )}
    </main>
  );
}
