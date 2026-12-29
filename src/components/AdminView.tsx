import React, { useEffect, useState } from 'react';
import {
  Check,
  Database,
  ExternalLink,
  ImagePlus,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { buildWhatsAppUrl, formatDateIN, formatINR, getSourceInitials } from '../lib/supabase';
import { isSupabaseConfigured } from '../lib/supabaseConfig';
import {
  createCategory,
  deleteCoupon,
  deleteProduct,
  fetchAllOrders,
  fetchBulkQuotes,
  getCurrentSessionProfile,
  importSeedCatalogToSupabase,
  saveCoupon,
  saveProduct,
  saveStoreSettings,
  signInWithEmail,
  signOutUser,
  updateBulkQuoteStatus,
  updateOrderStatus,
  uploadImageFile,
} from '../services/storeService';
import type {
  BulkQuote,
  Category,
  Coupon,
  MockupPreset,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  Profile,
  SourceRef,
  StoreSettings,
  TierPrice,
} from '../types/store';
import { ProductVisual } from './ProductVisual';

type AdminTab = 'overview' | 'products' | 'orders' | 'quotes' | 'settings';

const ORDER_STATUSES: OrderStatus[] = [
  'Pending Proof',
  'Proof Sent',
  'In Production',
  'Packed',
  'Shipped',
  'Delivered',
  'Cancelled',
];

const MOCKUP_PRESETS: MockupPreset[] = [
  'none', 'hoodie', 'tee', 'cap', 'mug', 'bottle', 'wallet', 'pen', 'kit', 'badge', 'frame', 'lamp', 'cushion', 'mousepad',
];

const NEW_CATEGORY_VALUE = '__new__';

interface AdminViewProps {
  profile: Profile | null;
  products: Product[];
  categories: Category[];
  coupons: Coupon[];
  settings: StoreSettings;
  onRefreshCatalog: () => Promise<void>;
  onRefreshCoupons: () => Promise<void>;
  onSettingsUpdated: (s: StoreSettings) => void;
  onAdminSignedIn: (p: Profile) => void;
  onSignedOut?: () => void;
  onToast: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export const AdminView: React.FC<AdminViewProps> = ({
  profile,
  products,
  categories,
  coupons,
  settings,
  onRefreshCatalog,
  onRefreshCoupons,
  onSettingsUpdated,
  onAdminSignedIn,
  onSignedOut,
  onToast,
}) => {
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminSigningIn, setAdminSigningIn] = useState(false);
  const [adminAuthError, setAdminAuthError] = useState('');
  const [tab, setTab] = useState<AdminTab>('overview');
  const [orders, setOrders] = useState<Order[]>([]);
  const [quotes, setQuotes] = useState<BulkQuote[]>([]);
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [syncingSeed, setSyncingSeed] = useState(false);

  // Product Editor Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [pTitle, setPTitle] = useState('');
  const [pSku, setPSku] = useState('');
  const [pCat, setPCat] = useState(categories[0]?.slug || 'apparel');
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [pSource, setPSource] = useState<SourceRef>('Shantit Kranti');
  const [pPreset, setPPreset] = useState<MockupPreset>('hoodie');
  const [pPrice, setPPrice] = useState('499');
  const [pMrp, setPMrp] = useState('799');
  const [pGst, setPGst] = useState('12');
  const [pStock, setPStock] = useState('100');
  const [pMoq, setPMoq] = useState('1');
  const [pImgUrl, setPImgUrl] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pSpecs, setPSpecs] = useState('');
  const [pTiers, setPTiers] = useState('1:499, 5:429, 20:369');
  const [pCustom, setPCustom] = useState(true);
  const [pFeatured, setPFeatured] = useState(false);
  const [pActive, setPActive] = useState(true);

  // Order tracking edits
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, { courier: string; number: string }>>({});

  // Coupons & settings forms
  const [cCode, setCCode] = useState('');
  const [cType, setCType] = useState<'percent' | 'flat'>('percent');
  const [cValue, setCValue] = useState('10');
  const [cMin, setCMin] = useState('499');
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  const isAdmin = profile?.role === 'admin';

  const loadAdminData = async () => {
    if (!isAdmin) return;
    setLoadingAdmin(true);
    try {
      const [ords, qts] = await Promise.all([fetchAllOrders(), fetchBulkQuotes()]);
      setOrders(ords);
      setQuotes(qts);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to load admin records.');
    } finally {
      setLoadingAdmin(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      void loadAdminData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  const handleAdminSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminAuthError('');
    setAdminSigningIn(true);
    try {
      const signedIn = await signInWithEmail(adminEmail, adminPassword);
      if (signedIn.role !== 'admin') {
        setAdminAuthError(
          `This account (${signedIn.email}) does not have admin privileges. Set role = 'admin' in Supabase profiles table.`
        );
        onAdminSignedIn(signedIn);
        return;
      }
      onAdminSignedIn(signedIn);
      onToast('success', `Welcome back, ${signedIn.full_name || 'Admin'}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid admin credentials.';
      setAdminAuthError(msg);
      onToast('error', msg);
    } finally {
      setAdminSigningIn(false);
    }
  };

  if (!profile) {
    return (
      <div className="max-w-md mx-auto px-4 py-12 lg:py-16">
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-xs">
          <div className="mb-5">
            <img
              src="/assets/shantit-kranti-logo.png"
              alt="Shantit Kranti — Peacefully Unhinged"
              className="h-12 w-auto object-contain"
            />
          </div>
          <h1 className="text-2xl font-bold text-zinc-900 font-display">Admin Sign In</h1>
          <p className="mt-1.5 text-sm text-zinc-600">
            Sign in with the admin account created in Supabase. New accounts cannot self-register for admin access.
          </p>

          <form onSubmit={handleAdminSignIn} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium text-zinc-700 mb-1">
                Admin Email
              </label>
              <input
                id="admin-email"
                required
                type="email"
                autoComplete="email"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="admin@shantitkranti.com"
                className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-medium text-zinc-700 mb-1">
                Password
              </label>
              <input
                id="admin-password"
                required
                type="password"
                autoComplete="current-password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
              />
            </div>

            {adminAuthError && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {adminAuthError}
              </p>
            )}

            <button
              type="submit"
              disabled={adminSigningIn}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-900 px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 min-h-[48px]"
            >
              {adminSigningIn && <Loader2 className="w-4 h-4 animate-spin" />}
              Sign In
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 font-display">Admin Access Restricted</h1>
          <p className="mt-2 text-sm text-zinc-600">
            Your account ({profile.email}) is currently set to <strong>customer</strong> role.
            Only accounts with the <strong>admin</strong> role in Supabase <code className="font-mono">profiles</code> can access this panel.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={async () => {
              const refreshed = await getCurrentSessionProfile();
              if (refreshed) {
                onAdminSignedIn(refreshed);
                if (refreshed.role === 'admin') {
                  onToast('success', 'Admin access verified.');
                } else {
                  onToast('info', 'Role is still set to customer. Run the SQL update in Supabase first.');
                }
              }
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 min-h-[44px]"
          >
            <RefreshCw className="w-4 h-4" />
            Check Access Again
          </button>
          <button
            type="button"
            onClick={async () => {
              await signOutUser();
              onSignedOut?.();
              onToast('info', 'Signed out.');
            }}
            className="rounded-lg border border-zinc-300 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 min-h-[44px]"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const openNewProduct = () => {
    setEditingId(undefined);
    setPTitle('');
    setPSku(`SK-${Math.floor(1000 + Math.random() * 9000)}`);
    setPCat(categories[0]?.slug || 'apparel');
    setNewCatName('');
    setNewCatDesc('');
    setPSource('Shantit Kranti');
    setPPreset('mug');
    setPPrice('499');
    setPMrp('799');
    setPGst('12');
    setPStock('100');
    setPMoq('1');
    setPImgUrl('');
    setPDesc('');
    setPSpecs('');
    setPTiers('1:499, 5:429, 20:369');
    setPCustom(true);
    setPFeatured(false);
    setPActive(true);
    setEditorOpen(true);
  };

  const openEditProduct = (prod: Product) => {
    setEditingId(prod.id);
    setPTitle(prod.title);
    setPSku(prod.sku);
    setPCat(prod.category_slug);
    setNewCatName('');
    setNewCatDesc('');
    setPSource(prod.source_ref);
    setPPreset(prod.mockup_preset);
    setPPrice(String(prod.price_inr));
    setPMrp(String(prod.mrp_inr));
    setPGst(String(prod.gst_percent));
    setPStock(String(prod.stock));
    setPMoq(String(prod.moq));
    setPImgUrl(prod.image_url);
    setPDesc(prod.description);
    setPSpecs(prod.material_specs);
    setPTiers(prod.tier_pricing.map((t) => `${t.minQty}:${t.price}`).join(', '));
    setPCustom(prod.customizable);
    setPFeatured(prod.is_featured);
    setPActive(prod.is_active);
    setEditorOpen(true);
  };

  const handleProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast('error', 'Select an image file (PNG, JPG, WebP).');
      return;
    }
    setUploadingImg(true);
    try {
      const url = await uploadImageFile(file, 'product-images');
      setPImgUrl(url);
      onToast('success', 'Product image uploaded.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImg(false);
    }
  };

  const parseTiers = (str: string, fallbackPrice: number, moq: number): TierPrice[] => {
    const parts = str
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const parsed: TierPrice[] = [];
    for (const part of parts) {
      const [qStr, pStr] = part.split(':').map((s) => s.trim());
      const q = parseInt(qStr, 10);
      const p = parseFloat(pStr);
      if (!Number.isNaN(q) && !Number.isNaN(p) && q > 0 && p >= 0) {
        parsed.push({ minQty: q, price: p });
      }
    }
    return parsed.length > 0 ? parsed : [{ minQty: moq, price: fallbackPrice }];
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pTitle.trim()) {
      onToast('error', 'Product title is required.');
      return;
    }
    if (pCat === NEW_CATEGORY_VALUE && !newCatName.trim()) {
      onToast('error', 'Enter a name for the new category.');
      return;
    }
    const priceNum = Number(pPrice);
    const moqNum = Math.max(1, parseInt(pMoq, 10) || 1);
    setSavingProduct(true);
    try {
      let targetCategorySlug = pCat;
      if (pCat === NEW_CATEGORY_VALUE) {
        const createdCat = await createCategory({
          name: newCatName.trim(),
          description: newCatDesc.trim(),
        });
        targetCategorySlug = createdCat.slug;
      }

      await saveProduct({
        id: editingId,
        title: pTitle.trim(),
        sku: pSku.trim(),
        category_slug: targetCategorySlug,
        source_ref: pSource,
        mockup_preset: pPreset,
        price_inr: priceNum,
        mrp_inr: Number(pMrp) || priceNum,
        gst_percent: Number(pGst) || 12,
        stock: Math.max(0, parseInt(pStock, 10) || 0),
        moq: moqNum,
        image_url: pImgUrl.trim(),
        description: pDesc.trim(),
        material_specs: pSpecs.trim(),
        tier_pricing: parseTiers(pTiers, priceNum, moqNum),
        customizable: pPreset === 'none' ? false : pCustom,
        is_featured: pFeatured,
        is_active: pActive,
      });
      await onRefreshCatalog();
      setEditorOpen(false);
      onToast(
        'success',
        pCat === NEW_CATEGORY_VALUE
          ? `Created category "${newCatName.trim()}" and saved product.`
          : editingId
          ? 'Product updated.'
          : 'New product published.'
      );
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (prod: Product) => {
    if (!window.confirm(`Delete "${prod.title}" from the catalog?`)) return;
    try {
      await deleteProduct(prod.id);
      await onRefreshCatalog();
      onToast('success', 'Product deleted.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to delete product.');
    }
  };

  const handleSyncReferenceCatalog = async () => {
    setSyncingSeed(true);
    try {
      const count = await importSeedCatalogToSupabase();
      await onRefreshCatalog();
      onToast('success', `Synced ${count} reference products (Shantit Kranti, Deeher Gifts & PrintMine styles).`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Catalog sync failed.');
    } finally {
      setSyncingSeed(false);
    }
  };

  const handleOrderPatch = async (
    orderId: string,
    patch: { order_status?: OrderStatus; payment_status?: PaymentStatus; tracking_courier?: string; tracking_number?: string }
  ) => {
    try {
      const updated = await updateOrderStatus(orderId, patch);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      onToast('success', `Order ${updated.order_number} updated.`);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Order update failed.');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cCode.trim()) return;
    try {
      await saveCoupon({
        code: cCode.trim().toUpperCase(),
        discount_type: cType,
        discount_value: Number(cValue) || 10,
        min_order_inr: Number(cMin) || 0,
        is_active: true,
        expires_at: '2028-12-31',
      });
      setCCode('');
      await onRefreshCoupons();
      onToast('success', 'Coupon saved.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to create coupon.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const saved = await saveStoreSettings(settingsDraft);
      onSettingsUpdated(saved);
      onToast('success', 'Store settings saved.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const totalRevenue = orders
    .filter((o) => o.order_status !== 'Cancelled')
    .reduce((s, o) => s + Number(o.total_inr || 0), 0);
  const pendingProofCount = orders.filter((o) => o.order_status === 'Pending Proof').length;
  const openQuotesCount = quotes.filter((q) => q.status === 'New').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-zinc-200">
        <div className="flex items-center gap-3.5">
          <img
            src="/assets/shantit-kranti-mark.png"
            alt="Shantit Kranti"
            className="w-11 h-11 rounded-xl border border-zinc-200 object-cover shrink-0"
          />
          <div>
            <p className="text-xs text-zinc-500">
              Store Admin · {isSupabaseConfigured() ? 'Connected to Supabase' : 'Local Preview Mode'}
            </p>
            <h1 className="mt-0.5 text-2xl sm:text-3xl font-bold text-zinc-900 font-display">
              Admin Panel
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadAdminData()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 min-h-[40px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingAdmin ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={openNewProduct}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#D9480F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] min-h-[40px]"
          >
            <Plus className="w-4 h-4" />
            Upload Product
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-5 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            ['overview', 'Overview'],
            ['products', `Products (${products.length})`],
            ['orders', `Orders (${orders.length})`],
            ['quotes', `Bulk Quotes (${quotes.length})`],
            ['settings', 'Coupons & Settings'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors min-h-[40px] ${
              tab === id ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB: OVERVIEW */}
      {tab === 'overview' && (
        <div className="mt-6 space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Revenue', value: formatINR(totalRevenue), sub: `${orders.length} total orders` },
              { label: 'Pending Proofs', value: String(pendingProofCount), sub: 'Awaiting design approval' },
              { label: 'Catalog Products', value: String(products.length), sub: 'Shantit Kranti & Deeher refs' },
              { label: 'New Bulk Quotes', value: String(openQuotesCount), sub: `${quotes.length} total leads` },
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-zinc-200 bg-white p-5">
                <p className="text-xs text-zinc-500">{k.label}</p>
                <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-zinc-900">
                  {k.value}
                </p>
                <p className="mt-1 text-[11px] text-zinc-400">{k.sub}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-zinc-200 bg-[#FAFAFA] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-zinc-900 font-display flex items-center gap-2">
                <Database className="w-4 h-4 text-zinc-600" />
                Reference Catalog Sync (18 Products)
              </h2>
              <p className="mt-1 text-xs text-zinc-600">
                Upserts the complete Shantit Kranti apparel, Deeher customizable gift blanks, and PrintMine corporate kit catalog directly into Supabase.
              </p>
            </div>
            <button
              type="button"
              disabled={syncingSeed}
              onClick={handleSyncReferenceCatalog}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              {syncingSeed && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Sync Reference Catalog
            </button>
          </div>

          {!isSupabaseConfigured() && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-xs text-amber-900 space-y-1.5">
              <p className="font-bold">Connect your live Supabase database in 3 steps:</p>
              <p>1. Open Supabase SQL Editor and run <code className="font-mono font-semibold">supabase-setup.sql</code>.</p>
              <p>2. In Supabase Auth → Providers → Email, disable &ldquo;Confirm email&rdquo;.</p>
              <p>3. Paste your Project URL and Anon Key into <code className="font-mono font-semibold">src/lib/supabaseConfig.ts</code>.</p>
            </div>
          )}
        </div>
      )}

      {/* TAB: PRODUCTS */}
      {tab === 'products' && (
        <div className="mt-6">
          <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-zinc-200 bg-[#FAFAFA] text-xs font-semibold text-zinc-600">
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Collection</th>
                  <th className="py-3 px-4">Price / MRP</th>
                  <th className="py-3 px-4">Stock / MOQ</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-sm">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-zinc-50/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-10 rounded-lg overflow-hidden border border-zinc-200 shrink-0 bg-[#F4F4F5]">
                          <ProductVisual src={p.image_url} alt={p.title} preset={p.mockup_preset} />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-zinc-900 truncate max-w-[260px]">{p.title}</p>
                          <p className="text-[11px] font-mono text-zinc-500">{p.sku} · {p.category_slug}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-zinc-600">{p.source_ref}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs">
                      <span className="font-bold text-zinc-900">{formatINR(p.price_inr)}</span>
                      <span className="text-zinc-400 line-through ml-1.5">{formatINR(p.mrp_inr)}</span>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-zinc-700">
                      {p.stock} · MOQ {p.moq}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium">
                      <span className={p.is_active ? 'text-emerald-700' : 'text-zinc-400'}>
                        {p.is_active ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditProduct(p)}
                        className="p-2 rounded-lg text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                        aria-label={`Edit ${p.title}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteProduct(p)}
                        className="p-2 rounded-lg text-zinc-500 hover:bg-red-50 hover:text-red-600"
                        aria-label={`Delete ${p.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: ORDERS */}
      {tab === 'orders' && (
        <div className="mt-6 space-y-4">
          {orders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 bg-[#FAFAFA] p-12 text-center text-sm text-zinc-500">
              No orders yet. Orders placed through checkout appear here with customer artwork links.
            </div>
          ) : (
            orders.map((ord) => {
              const draft = trackingDrafts[ord.id] || {
                courier: ord.tracking_courier || '',
                number: ord.tracking_number || '',
              };
              return (
                <div key={ord.id} className="rounded-xl border border-zinc-200 bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-100 pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold text-zinc-900">
                          {ord.order_number}
                        </span>
                        <span className="text-zinc-300">·</span>
                        <span className="font-mono text-xs text-zinc-500">
                          {formatDateIN(ord.created_at)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-zinc-700">
                        {ord.customer_name} · {ord.customer_phone} · {ord.city}, {ord.state} {ord.pincode}
                      </p>
                      {ord.gst_required && (
                        <p className="text-[11px] text-zinc-500 font-mono">
                          GST: {ord.company_name} ({ord.gstin})
                        </p>
                      )}
                      {ord.notes && (
                        <p className="mt-0.5 text-[11px] text-zinc-600 font-mono">
                          Note: {ord.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={ord.order_status}
                        onChange={(e) =>
                          void handleOrderPatch(ord.id, { order_status: e.target.value as OrderStatus })
                        }
                        className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-900"
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                      <select
                        value={ord.payment_status}
                        onChange={(e) =>
                          void handleOrderPatch(ord.id, { payment_status: e.target.value as PaymentStatus })
                        }
                        className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700"
                      >
                        <option value="Pending">Payment: Pending</option>
                        <option value="Paid">Payment: Paid</option>
                        <option value="Failed">Payment: Failed</option>
                      </select>
                      <span className="font-mono font-bold text-sm text-zinc-900 tabular-nums ml-1">
                        {formatINR(ord.total_inr)}
                      </span>
                    </div>
                  </div>

                  {/* Line Items + Custom Artwork */}
                  <div className="space-y-2">
                    {ord.items.map((it, idx) => (
                      <div key={idx} className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#FAFAFA] rounded-lg px-3 py-2 border border-zinc-100">
                        <div>
                          <span className="font-semibold text-zinc-900">{it.title}</span>
                          <span className="text-zinc-500"> · {it.variantName} · {it.size} × {it.quantity}</span>
                          {it.customText && (
                            <span className="block text-orange-700 mt-0.5">
                              Custom Text: &ldquo;{it.customText}&rdquo;
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          {it.uploadedImageUrl && (
                            <a
                              href={it.uploadedImageUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#D9480F] hover:underline"
                            >
                              View Artwork
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          <span className="font-mono font-semibold text-zinc-800 tabular-nums">
                            {formatINR(it.lineTotal)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Tracking Entry */}
                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <input
                      placeholder="Courier (e.g. Delhivery / Bluedart)"
                      value={draft.courier}
                      onChange={(e) =>
                        setTrackingDrafts((p) => ({
                          ...p,
                          [ord.id]: { ...draft, courier: e.target.value },
                        }))
                      }
                      className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs flex-1 min-w-[160px]"
                    />
                    <input
                      placeholder="AWB Tracking Number"
                      value={draft.number}
                      onChange={(e) =>
                        setTrackingDrafts((p) => ({
                          ...p,
                          [ord.id]: { ...draft, number: e.target.value },
                        }))
                      }
                      className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-mono flex-1 min-w-[160px]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        void handleOrderPatch(ord.id, {
                          tracking_courier: draft.courier,
                          tracking_number: draft.number,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Save Tracking
                    </button>
                    {(() => {
                      const courier = draft.courier || ord.tracking_courier || '';
                      const awb = draft.number || ord.tracking_number || '';
                      const msgLines = [
                        `Hello ${ord.customer_name},`,
                        `Update for your Shantit Kranti order ${ord.order_number}:`,
                        `Status: ${ord.order_status}`,
                        `Total: ${formatINR(ord.total_inr)} (${ord.payment_status})`,
                      ];
                      if (courier || awb) {
                        msgLines.push(`Tracking: ${[courier, awb].filter(Boolean).join(' · ')}`);
                      }
                      const waUrl = buildWhatsAppUrl(ord.customer_phone, msgLines.join('\n'));
                      if (!waUrl) return null;
                      return (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          WhatsApp Customer
                        </a>
                      );
                    })()}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB: BULK QUOTES */}
      {tab === 'quotes' && (
        <div className="mt-6 space-y-3">
          {quotes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-300 bg-[#FAFAFA] p-12 text-center text-sm text-zinc-500">
              No bulk corporate inquiries yet.
            </div>
          ) : (
            quotes.map((q) => (
              <div key={q.id} className="rounded-xl border border-zinc-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-zinc-900">
                    {q.name} {q.company ? `· ${q.company}` : ''}
                  </p>
                  <p className="text-xs text-zinc-600">
                    {q.product_interest} · <span className="font-mono font-semibold">{q.quantity} pcs</span>
                    {q.budget_inr ? ` · Target ₹${q.budget_inr}/unit` : ''}
                  </p>
                  <p className="text-xs font-mono text-zinc-500">
                    {q.phone} {q.email ? `· ${q.email}` : ''} · {formatDateIN(q.created_at)}
                  </p>
                  {q.notes && <p className="text-xs text-zinc-600 pt-1">{q.notes}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                  {(() => {
                    const waUrl = buildWhatsAppUrl(
                      q.phone,
                      `Hello ${q.name}, thanks for your bulk inquiry on Shantit Kranti for ${q.quantity} pcs of ${q.product_interest}. Sharing your custom quote details:`
                    );
                    if (!waUrl) return null;
                    return (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Reply on WhatsApp
                      </a>
                    );
                  })()}
                  <select
                    value={q.status}
                    onChange={async (e) => {
                      const status = e.target.value as BulkQuote['status'];
                      try {
                        await updateBulkQuoteStatus(q.id, status);
                        setQuotes((prev) => prev.map((x) => (x.id === q.id ? { ...x, status } : x)));
                        onToast('success', 'Quote status updated.');
                      } catch (err) {
                        onToast('error', err instanceof Error ? err.message : 'Update failed.');
                      }
                    }}
                    className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-900"
                  >
                    <option value="New">New</option>
                    <option value="Contacted">Contacted</option>
                    <option value="Quoted">Quoted</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: COUPONS & SETTINGS */}
      {tab === 'settings' && (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form onSubmit={handleSaveSettings} className="lg:col-span-6 rounded-xl border border-zinc-200 bg-white p-6 space-y-4">
            <h2 className="text-base font-bold text-zinc-900 font-display">Store Settings</h2>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Announcement Bar Text</label>
              <input
                value={settingsDraft.announcement_text}
                onChange={(e) => setSettingsDraft((s) => ({ ...s, announcement_text: e.target.value }))}
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm min-h-[42px]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">WhatsApp (+91)</label>
                <input
                  value={settingsDraft.whatsapp_number}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, whatsapp_number: e.target.value }))}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono min-h-[42px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Support Email</label>
                <input
                  value={settingsDraft.support_email}
                  onChange={(e) => setSettingsDraft((s) => ({ ...s, support_email: e.target.value }))}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm min-h-[42px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Free Shipping Threshold (₹)</label>
                <input
                  type="number"
                  value={settingsDraft.free_shipping_threshold_inr}
                  onChange={(e) =>
                    setSettingsDraft((s) => ({ ...s, free_shipping_threshold_inr: Number(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono min-h-[42px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Standard Shipping Fee (₹)</label>
                <input
                  type="number"
                  value={settingsDraft.standard_shipping_inr}
                  onChange={(e) =>
                    setSettingsDraft((s) => ({ ...s, standard_shipping_inr: Number(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono min-h-[42px]"
                />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-800 cursor-pointer">
              <input
                type="checkbox"
                checked={settingsDraft.cod_enabled}
                onChange={(e) => setSettingsDraft((s) => ({ ...s, cod_enabled: e.target.checked }))}
                className="rounded border-zinc-300"
              />
              Enable Cash on Delivery (non-customized orders only)
            </label>
            <button
              type="submit"
              disabled={savingSettings}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 min-h-[44px]"
            >
              {savingSettings && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Settings
            </button>
          </form>

          <div className="lg:col-span-6 rounded-xl border border-zinc-200 bg-white p-6 space-y-5">
            <h2 className="text-base font-bold text-zinc-900 font-display">Discount Coupons</h2>
            <form onSubmit={handleCreateCoupon} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <input
                required
                placeholder="CODE"
                value={cCode}
                onChange={(e) => setCCode(e.target.value.toUpperCase())}
                className="rounded-lg border border-zinc-300 px-3 py-2 text-xs font-mono uppercase min-h-[40px]"
              />
              <select
                value={cType}
                onChange={(e) => setCType(e.target.value as 'percent' | 'flat')}
                className="rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs min-h-[40px]"
              >
                <option value="percent">% Off</option>
                <option value="flat">Flat ₹</option>
              </select>
              <input
                required
                type="number"
                value={cValue}
                onChange={(e) => setCValue(e.target.value)}
                placeholder="Value"
                className="rounded-lg border border-zinc-300 px-3 py-2 text-xs font-mono min-h-[40px]"
              />
              <input
                required
                type="number"
                value={cMin}
                onChange={(e) => setCMin(e.target.value)}
                placeholder="Min ₹"
                className="rounded-lg border border-zinc-300 px-3 py-2 text-xs font-mono min-h-[40px]"
              />
              <button
                type="submit"
                className="col-span-2 sm:col-span-4 rounded-lg bg-[#D9480F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#C2410C] min-h-[40px]"
              >
                Add Coupon
              </button>
            </form>

            <div className="divide-y divide-zinc-100">
              {coupons.map((cp) => (
                <div key={cp.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <span className="font-mono font-bold text-zinc-900">{cp.code}</span>
                    <span className="text-xs text-zinc-500 ml-2">
                      {cp.discount_type === 'percent' ? `${cp.discount_value}% off` : `${formatINR(cp.discount_value)} off`} · Min {formatINR(cp.min_order_inr)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteCoupon(cp.id);
                      await onRefreshCoupons();
                      onToast('success', 'Coupon deleted.');
                    }}
                    className="p-1.5 text-zinc-400 hover:text-red-600"
                    aria-label={`Delete ${cp.code}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PRODUCT UPLOAD / EDIT MODAL */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-zinc-200 shadow-2xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-200">
              <h2 className="text-lg font-bold text-zinc-900 font-display">
                {editingId ? 'Edit Product' : 'Upload New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100"
                aria-label="Close product editor"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-5 space-y-4">
              {/* Direct Image Upload */}
              <div className="flex flex-col sm:flex-row gap-4 items-start">
                <div className="w-32 aspect-[4/3] rounded-xl border border-zinc-200 overflow-hidden bg-[#F4F4F5] shrink-0">
                  <ProductVisual src={pImgUrl} alt={pTitle || 'Preview'} preset={pPreset} />
                </div>
                <div className="flex-1 w-full space-y-2">
                  <label className="cursor-pointer inline-flex items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-300 bg-[#FAFAFA] px-4 py-2.5 text-xs font-semibold text-zinc-800 hover:border-zinc-900 w-full min-h-[42px]">
                    {uploadingImg ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImagePlus className="w-4 h-4" />}
                    {uploadingImg ? 'Uploading to Supabase Storage...' : 'Upload Photo directly from Phone / PC'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProductImageUpload}
                      className="sr-only"
                      disabled={uploadingImg}
                    />
                  </label>
                  <input
                    type="text"
                    value={pImgUrl}
                    onChange={(e) => setPImgUrl(e.target.value)}
                    placeholder="Or paste image URL (https://...)"
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs min-h-[38px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Product Title *</label>
                  <input
                    required
                    value={pTitle}
                    onChange={(e) => setPTitle(e.target.value)}
                    placeholder="e.g. Custom Sublimation Magic Mug"
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm min-h-[42px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">SKU</label>
                  <input
                    value={pSku}
                    onChange={(e) => setPSku(e.target.value.toUpperCase())}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono uppercase min-h-[42px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Category</label>
                  <select
                    value={pCat}
                    onChange={(e) => setPCat(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm min-h-[42px]"
                  >
                    {categories.map((c) => (
                      <option key={c.slug} value={c.slug}>{c.name}</option>
                    ))}
                    <option value={NEW_CATEGORY_VALUE}>+ New Category</option>
                  </select>
                </div>
                {pCat === NEW_CATEGORY_VALUE && (
                  <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-zinc-200 bg-[#FAFAFA] p-3.5">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">New Category Name *</label>
                      <input
                        required
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        placeholder="e.g. Festive Hampers"
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm min-h-[40px]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700 mb-1">Description (Optional)</label>
                      <input
                        value={newCatDesc}
                        onChange={(e) => setNewCatDesc(e.target.value)}
                        placeholder="e.g. Diwali & holiday gift boxes"
                        className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm min-h-[40px]"
                      />
                    </div>
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Collection Reference (admin only; customers see initials)</label>
                  <select
                    value={pSource}
                    onChange={(e) => setPSource(e.target.value as SourceRef)}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm min-h-[42px]"
                  >
                    <option value="Shantit Kranti">Shantit Kranti ({getSourceInitials('Shantit Kranti')})</option>
                    <option value="Deeher Gifts">Deeher Gifts ({getSourceInitials('Deeher Gifts')})</option>
                    <option value="PrintMine Style">PrintMine Style ({getSourceInitials('PrintMine Style')})</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Live Customizer Mockup</label>
                  <select
                    value={pPreset}
                    onChange={(e) => {
                      const next = e.target.value as MockupPreset;
                      setPPreset(next);
                      if (next === 'none') {
                        setPCustom(false);
                      }
                    }}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm min-h-[42px]"
                  >
                    {MOCKUP_PRESETS.map((m) => (
                      <option key={m} value={m}>
                        {m === 'none' ? 'None (Disable design overlay)' : m.charAt(0).toUpperCase() + m.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Selling Price (₹) *</label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={pPrice}
                    onChange={(e) => setPPrice(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono min-h-[42px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">MRP (₹)</label>
                  <input
                    type="number"
                    value={pMrp}
                    onChange={(e) => setPMrp(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono min-h-[42px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Stock Qty</label>
                  <input
                    type="number"
                    min={0}
                    value={pStock}
                    onChange={(e) => setPStock(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono min-h-[42px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">MOQ & GST %</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min={1}
                      value={pMoq}
                      onChange={(e) => setPMoq(e.target.value)}
                      placeholder="MOQ"
                      className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono min-h-[42px]"
                    />
                    <input
                      type="number"
                      value={pGst}
                      onChange={(e) => setPGst(e.target.value)}
                      placeholder="GST %"
                      className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono min-h-[42px]"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-700 mb-1">
                    Bulk Tier Pricing (qty:price comma-separated)
                  </label>
                  <input
                    value={pTiers}
                    onChange={(e) => setPTiers(e.target.value)}
                    placeholder="1:499, 5:429, 20:369"
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs font-mono min-h-[40px]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Material & Print Specs</label>
                  <input
                    value={pSpecs}
                    onChange={(e) => setPSpecs(e.target.value)}
                    placeholder="420 GSM Cotton · DTF Fade-Proof Print"
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm min-h-[42px]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={pDesc}
                    onChange={(e) => setPDesc(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-5 pt-1 text-xs font-medium text-zinc-800">
                <label className={`inline-flex items-center gap-2 ${pPreset === 'none' ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
                  <input
                    type="checkbox"
                    checked={pPreset === 'none' ? false : pCustom}
                    disabled={pPreset === 'none'}
                    onChange={(e) => setPCustom(e.target.checked)}
                    className="rounded"
                  />
                  Customizable
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={pFeatured} onChange={(e) => setPFeatured(e.target.checked)} className="rounded" />
                  Featured on Home
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={pActive} onChange={(e) => setPActive(e.target.checked)} className="rounded" />
                  Published
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-200">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#D9480F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#C2410C] disabled:opacity-60"
                >
                  {savingProduct && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingId ? 'Save Changes' : 'Publish Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
