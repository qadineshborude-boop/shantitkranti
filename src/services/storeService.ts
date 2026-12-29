import { getSupabase, generateOrderNumber, getErrorMessage, slugify } from '../lib/supabase';
import { isSupabaseConfigured } from '../lib/supabaseConfig';
import { DEFAULT_SETTINGS, SEED_CATEGORIES, SEED_COUPONS, SEED_PRODUCTS } from '../data/seedCatalog';
import type {
  BulkQuote,
  Category,
  Coupon,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  Profile,
  StoreSettings,
} from '../types/store';

const LOCAL_KEYS = {
  products: 'sk_local_products_v1',
  categories: 'sk_local_categories_v1',
  orders: 'sk_local_orders_v1',
  coupons: 'sk_local_coupons_v1',
  quotes: 'sk_local_quotes_v1',
  settings: 'sk_local_settings_v1',
  users: 'sk_local_users_v1',
  session: 'sk_local_session_v1',
};

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in preview
  }
}

interface LocalUserRecord {
  profile: Profile;
  password: string;
}

function getLocalProducts(): Product[] {
  const existing = readLocal<Product[] | null>(LOCAL_KEYS.products, null);
  if (!existing || existing.length === 0) {
    writeLocal(LOCAL_KEYS.products, SEED_PRODUCTS);
    return SEED_PRODUCTS;
  }
  return existing;
}

function getLocalCategories(): Category[] {
  const existing = readLocal<Category[] | null>(LOCAL_KEYS.categories, null);
  if (!existing || existing.length === 0) {
    writeLocal(LOCAL_KEYS.categories, SEED_CATEGORIES);
    return SEED_CATEGORIES;
  }
  return existing;
}

function getLocalCoupons(): Coupon[] {
  const existing = readLocal<Coupon[] | null>(LOCAL_KEYS.coupons, null);
  if (!existing || existing.length === 0) {
    writeLocal(LOCAL_KEYS.coupons, SEED_COUPONS);
    return SEED_COUPONS;
  }
  return existing;
}

function getLocalSettings(): StoreSettings {
  return readLocal<StoreSettings>(LOCAL_KEYS.settings, DEFAULT_SETTINGS);
}

// =============================================================================
// AUTH & PROFILES
// =============================================================================

export async function getCurrentSessionProfile(): Promise<Profile | null> {
  const supabase = getSupabase();
  if (supabase) {
    const { data: sessionData } = await supabase.auth.getSession();
    const user = sessionData.session?.user;
    if (!user) return null;
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();
    if (profile) return profile as Profile;
    return {
      id: user.id,
      email: user.email || '',
      full_name: (user.user_metadata?.full_name as string) || '',
      phone: (user.user_metadata?.phone as string) || '',
      role: 'customer',
      default_address: '',
      city: '',
      state: '',
      pincode: '',
      created_at: user.created_at,
    };
  }
  return readLocal<Profile | null>(LOCAL_KEYS.session, null);
}

export async function signUpWithEmail(params: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}): Promise<Profile> {
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase.auth.signUp({
      email: params.email.trim().toLowerCase(),
      password: params.password,
      options: {
        data: {
          full_name: params.fullName.trim(),
          phone: params.phone.trim(),
        },
      },
    });
    if (error) throw new Error(error.message);
    if (!data.user) throw new Error('Account created, but no user session returned. Confirm email is turned OFF in Supabase Auth.');
    // Slight wait for DB trigger to insert profile row
    await new Promise((r) => setTimeout(r, 250));
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .maybeSingle();
    if (profile) return profile as Profile;
    return {
      id: data.user.id,
      email: data.user.email || params.email,
      full_name: params.fullName.trim(),
      phone: params.phone.trim(),
      role: 'customer',
      default_address: '',
      city: '',
      state: '',
      pincode: '',
      created_at: new Date().toISOString(),
    };
  }

  // Preview mode (before Supabase keys are pasted)
  const users = readLocal<LocalUserRecord[]>(LOCAL_KEYS.users, []);
  const emailLower = params.email.trim().toLowerCase();
  if (users.some((u) => u.profile.email === emailLower)) {
    throw new Error('An account with this email already exists. Please sign in.');
  }
  const profile: Profile = {
    id: `local-${Date.now()}`,
    email: emailLower,
    full_name: params.fullName.trim(),
    phone: params.phone.trim(),
    role: 'customer',
    default_address: '',
    city: '',
    state: '',
    pincode: '',
    created_at: new Date().toISOString(),
  };
  users.push({ profile, password: params.password });
  writeLocal(LOCAL_KEYS.users, users);
  writeLocal(LOCAL_KEYS.session, profile);
  return profile;
}

export async function signInWithEmail(email: string, password: string): Promise<Profile> {
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw new Error(error.message);
    if (!data.user) throw new Error('Unable to sign in. Please verify your credentials.');
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .maybeSingle();
    if (profile) return profile as Profile;
    return {
      id: data.user.id,
      email: data.user.email || email,
      full_name: '',
      phone: '',
      role: 'customer',
      default_address: '',
      city: '',
      state: '',
      pincode: '',
      created_at: data.user.created_at,
    };
  }

  const users = readLocal<LocalUserRecord[]>(LOCAL_KEYS.users, []);
  const found = users.find((u) => u.profile.email === email.trim().toLowerCase());
  if (!found || found.password !== password) {
    throw new Error('Invalid email or password. If this is your first visit, create an account first.');
  }
  writeLocal(LOCAL_KEYS.session, found.profile);
  return found.profile;
}

export async function signOutUser(): Promise<void> {
  const supabase = getSupabase();
  if (supabase) {
    await supabase.auth.signOut();
    return;
  }
  localStorage.removeItem(LOCAL_KEYS.session);
}

export async function updateProfile(profileId: string, patch: Partial<Profile>): Promise<Profile> {
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from('profiles')
      .update({
        full_name: patch.full_name,
        phone: patch.phone,
        default_address: patch.default_address,
        city: patch.city,
        state: patch.state,
        pincode: patch.pincode,
      })
      .eq('id', profileId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as Profile;
  }
  const users = readLocal<LocalUserRecord[]>(LOCAL_KEYS.users, []);
  const idx = users.findIndex((u) => u.profile.id === profileId);
  if (idx >= 0) {
    users[idx].profile = { ...users[idx].profile, ...patch };
    writeLocal(LOCAL_KEYS.users, users);
    writeLocal(LOCAL_KEYS.session, users[idx].profile);
    return users[idx].profile;
  }
  throw new Error('Profile not found.');
}

// =============================================================================
// CATALOG: CATEGORIES & PRODUCTS
// =============================================================================

export async function fetchCategories(): Promise<Category[]> {
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true });
    if (error) throw new Error(`Failed to load categories: ${error.message}`);
    return (data as Category[]) || [];
  }
  return getLocalCategories();
}

export async function createCategory(input: { name: string; description?: string; image_url?: string }): Promise<Category> {
  const name = input.name.trim();
  if (!name) throw new Error('Category name is required.');
  const slug = slugify(name);
  if (!slug) throw new Error('Please enter a valid category name with letters or numbers.');

  const supabase = getSupabase();
  if (supabase) {
    const { data: existing } = await supabase
      .from('categories')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();
    if (existing) return existing as Category;

    const { data: allCats } = await supabase.from('categories').select('sort_order');
    const maxSort = ((allCats as { sort_order: number }[]) || []).reduce(
      (max, c) => Math.max(max, Number(c.sort_order || 0)),
      0
    );

    const { data, error } = await supabase
      .from('categories')
      .insert({
        name,
        slug,
        description: (input.description || '').trim(),
        image_url: (input.image_url || '').trim(),
        sort_order: maxSort + 1,
        is_active: true,
      })
      .select()
      .single();
    if (error) throw new Error(`Could not create category: ${error.message}`);
    return data as Category;
  }

  const list = getLocalCategories();
  const existing = list.find((c) => c.slug === slug);
  if (existing) return existing;
  const created: Category = {
    id: `local-cat-${Date.now()}`,
    name,
    slug,
    description: (input.description || '').trim(),
    image_url: (input.image_url || '').trim(),
    sort_order: list.reduce((max, c) => Math.max(max, c.sort_order || 0), 0) + 1,
    is_active: true,
  };
  writeLocal(LOCAL_KEYS.categories, [...list, created]);
  return created;
}

export async function fetchProducts(includeInactive = false): Promise<Product[]> {
  const supabase = getSupabase();
  if (supabase) {
    let query = supabase.from('products').select('*').order('created_at', { ascending: false });
    if (!includeInactive) {
      query = query.eq('is_active', true);
    }
    const { data, error } = await query;
    if (error) throw new Error(`Failed to load products: ${error.message}`);
    // Map seeded image paths gracefully when SQL rows have empty image_url
    const bySlug = new Map(SEED_PRODUCTS.map((p) => [p.slug, p.image_url]));
    return ((data as Product[]) || []).map((row) => ({
      ...row,
      price_inr: Number(row.price_inr),
      mrp_inr: Number(row.mrp_inr),
      gst_percent: Number(row.gst_percent),
      stock: Number(row.stock),
      moq: Number(row.moq),
      rating: Number(row.rating || 4.8),
      review_count: Number(row.review_count || 0),
      image_url: row.image_url || bySlug.get(row.slug) || '',
      gallery_urls: Array.isArray(row.gallery_urls) ? row.gallery_urls : [],
      variants: Array.isArray(row.variants) ? row.variants : [],
      tier_pricing: Array.isArray(row.tier_pricing) ? row.tier_pricing : [],
    }));
  }
  const list = getLocalProducts();
  return includeInactive ? list : list.filter((p) => p.is_active);
}

export async function saveProduct(input: Partial<Product> & { title: string; category_slug: string; price_inr: number }): Promise<Product> {
  const slug = input.slug?.trim() ? slugify(input.slug) : slugify(input.title);
  const sku = input.sku?.trim() || `SK-${Math.floor(1000 + Math.random() * 9000)}`;
  const payload = {
    title: input.title.trim(),
    slug,
    sku: sku.toUpperCase(),
    category_slug: input.category_slug,
    source_ref: input.source_ref || 'Shantit Kranti',
    description: input.description || '',
    material_specs: input.material_specs || '',
    price_inr: Number(input.price_inr),
    mrp_inr: Number(input.mrp_inr || input.price_inr),
    gst_percent: Number(input.gst_percent ?? 12),
    stock: Number(input.stock ?? 50),
    moq: Number(input.moq ?? 1),
    image_url: input.image_url || '',
    gallery_urls: input.gallery_urls || (input.image_url ? [input.image_url] : []),
    variants: input.variants && input.variants.length > 0 ? input.variants : [{ name: 'Standard', hex: '#18181B', sizes: ['Standard'] }],
    tier_pricing: input.tier_pricing || [{ minQty: Number(input.moq ?? 1), price: Number(input.price_inr) }],
    customizable: input.customizable ?? true,
    customization_options: input.customization_options || {
      allowImage: true,
      allowText: true,
      maxChars: 28,
      allowProofRequest: true,
      label: 'Upload Logo / Photo or Add Custom Name',
    },
    mockup_preset: input.mockup_preset || 'mug',
    is_featured: input.is_featured ?? false,
    is_active: input.is_active ?? true,
    rating: Number(input.rating ?? 4.8),
    review_count: Number(input.review_count ?? 1),
  };

  const supabase = getSupabase();
  if (supabase) {
    if (input.id && !input.id.startsWith('prod-')) {
      const { data, error } = await supabase
        .from('products')
        .update(payload)
        .eq('id', input.id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data as Product;
    }
    const { data, error } = await supabase
      .from('products')
      .upsert(payload, { onConflict: 'slug' })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as Product;
  }

  const list = getLocalProducts();
  if (input.id) {
    const idx = list.findIndex((p) => p.id === input.id);
    if (idx >= 0) {
      const updated: Product = { ...list[idx], ...payload, updated_at: new Date().toISOString() };
      list[idx] = updated;
      writeLocal(LOCAL_KEYS.products, list);
      return updated;
    }
  }
  const created: Product = {
    id: `local-prod-${Date.now()}`,
    ...payload,
    created_at: new Date().toISOString(),
  };
  writeLocal(LOCAL_KEYS.products, [created, ...list]);
  return created;
}

export async function deleteProduct(productId: string): Promise<void> {
  const supabase = getSupabase();
  if (supabase) {
    const { error } = await supabase.from('products').delete().eq('id', productId);
    if (error) throw new Error(error.message);
    return;
  }
  const list = getLocalProducts().filter((p) => p.id !== productId);
  writeLocal(LOCAL_KEYS.products, list);
}

export async function importSeedCatalogToSupabase(): Promise<number> {
  const supabase = getSupabase();
  if (!supabase) return SEED_PRODUCTS.length;
  let inserted = 0;
  for (const cat of SEED_CATEGORIES) {
    await supabase.from('categories').upsert(
      { name: cat.name, slug: cat.slug, description: cat.description, image_url: cat.image_url, sort_order: cat.sort_order, is_active: true },
      { onConflict: 'slug' }
    );
  }
  for (const prod of SEED_PRODUCTS) {
    const { error } = await supabase.from('products').upsert(
      {
        title: prod.title,
        slug: prod.slug,
        sku: prod.sku,
        category_slug: prod.category_slug,
        source_ref: prod.source_ref,
        description: prod.description,
        material_specs: prod.material_specs,
        price_inr: prod.price_inr,
        mrp_inr: prod.mrp_inr,
        gst_percent: prod.gst_percent,
        stock: prod.stock,
        moq: prod.moq,
        image_url: prod.image_url,
        gallery_urls: prod.gallery_urls,
        variants: prod.variants,
        tier_pricing: prod.tier_pricing,
        customizable: prod.customizable,
        customization_options: prod.customization_options,
        mockup_preset: prod.mockup_preset,
        is_featured: prod.is_featured,
        is_active: prod.is_active,
        rating: prod.rating,
        review_count: prod.review_count,
      },
      { onConflict: 'slug' }
    );
    if (!error) inserted += 1;
  }
  return inserted;
}

// =============================================================================
// FILE UPLOADS (Supabase Storage)
// =============================================================================

export async function uploadImageFile(file: File, bucket: 'product-images' | 'custom-artwork'): Promise<string> {
  if (file.size > 6 * 1024 * 1024) {
    throw new Error('Image must be smaller than 6 MB.');
  }
  const supabase = getSupabase();
  if (supabase) {
    const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '');
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage.from(bucket).upload(safeName, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || 'image/png',
    });
    if (error) throw new Error(`Upload failed: ${error.message}`);
    const { data } = supabase.storage.from(bucket).getPublicUrl(safeName);
    return data.publicUrl;
  }

  // Fallback for local preview mode before Supabase keys are pasted
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsDataURL(file);
  });
}

// =============================================================================
// ORDERS & TRACKING
// =============================================================================

export async function placeOrder(input: Omit<Order, 'id' | 'order_number' | 'created_at' | 'tracking_courier' | 'tracking_number'>): Promise<Order> {
  const order_number = generateOrderNumber();
  const payload = {
    ...input,
    order_number,
    tracking_courier: '',
    tracking_number: '',
  };

  const supabase = getSupabase();
  if (supabase) {
    // Do NOT chain .select().single() here: guest inserts have user_id = null,
    // which would fail the SELECT RLS policy (auth.uid() = user_id) on RETURNING.
    const { error } = await supabase.from('orders').insert(payload);
    if (error) throw new Error(`Order failed: ${error.message}`);
    return {
      id: order_number,
      ...payload,
      created_at: new Date().toISOString(),
    } as Order;
  }

  const orders = readLocal<Order[]>(LOCAL_KEYS.orders, []);
  const created: Order = {
    id: `local-ord-${Date.now()}`,
    ...payload,
    created_at: new Date().toISOString(),
  };
  writeLocal(LOCAL_KEYS.orders, [created, ...orders]);
  return created;
}

export async function fetchMyOrders(userId: string): Promise<Order[]> {
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data as Order[]) || [];
  }
  return readLocal<Order[]>(LOCAL_KEYS.orders, []).filter((o) => o.user_id === userId);
}

export async function fetchAllOrders(): Promise<Order[]> {
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data as Order[]) || [];
  }
  return readLocal<Order[]>(LOCAL_KEYS.orders, []);
}

export async function updateOrderStatus(
  orderId: string,
  patch: {
    order_status?: OrderStatus;
    payment_status?: PaymentStatus;
    tracking_courier?: string;
    tracking_number?: string;
  }
): Promise<Order> {
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from('orders')
      .update(patch)
      .eq('id', orderId)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as Order;
  }
  const orders = readLocal<Order[]>(LOCAL_KEYS.orders, []);
  const idx = orders.findIndex((o) => o.id === orderId);
  if (idx < 0) throw new Error('Order not found.');
  orders[idx] = { ...orders[idx], ...patch, updated_at: new Date().toISOString() };
  writeLocal(LOCAL_KEYS.orders, orders);
  return orders[idx];
}

export async function trackOrderPublic(orderNumber: string, phone: string): Promise<Partial<Order> | null> {
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase.rpc('track_order', {
      p_order_number: orderNumber.trim(),
      p_phone: phone.trim(),
    });
    if (error) throw new Error(error.message);
    const rows = (data as Partial<Order>[]) || [];
    return rows[0] || null;
  }
  const cleanPhone = phone.replace(/\D/g, '').slice(-10);
  const found = readLocal<Order[]>(LOCAL_KEYS.orders, []).find(
    (o) =>
      o.order_number.toUpperCase() === orderNumber.trim().toUpperCase() &&
      o.customer_phone.replace(/\D/g, '').slice(-10) === cleanPhone
  );
  return found || null;
}

// =============================================================================
// COUPONS, BULK QUOTES & SETTINGS
// =============================================================================

export async function fetchCoupons(): Promise<Coupon[]> {
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase.from('coupons').select('*').order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data as Coupon[]) || [];
  }
  return getLocalCoupons();
}

export async function saveCoupon(coupon: Omit<Coupon, 'id'>): Promise<Coupon> {
  const payload = { ...coupon, code: coupon.code.trim().toUpperCase() };
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase.from('coupons').upsert(payload, { onConflict: 'code' }).select().single();
    if (error) throw new Error(error.message);
    return data as Coupon;
  }
  const list = getLocalCoupons().filter((c) => c.code !== payload.code);
  const created: Coupon = { id: `local-cpn-${Date.now()}`, ...payload };
  writeLocal(LOCAL_KEYS.coupons, [created, ...list]);
  return created;
}

export async function deleteCoupon(couponId: string): Promise<void> {
  const supabase = getSupabase();
  if (supabase) {
    const { error } = await supabase.from('coupons').delete().eq('id', couponId);
    if (error) throw new Error(error.message);
    return;
  }
  writeLocal(
    LOCAL_KEYS.coupons,
    getLocalCoupons().filter((c) => c.id !== couponId)
  );
}

export async function submitBulkQuote(input: Omit<BulkQuote, 'id' | 'status' | 'created_at'>): Promise<BulkQuote> {
  const supabase = getSupabase();
  if (supabase) {
    // Do NOT chain .select().single() here: only admins can SELECT bulk_quotes.
    const { error } = await supabase.from('bulk_quotes').insert({ ...input, status: 'New' });
    if (error) throw new Error(error.message);
    return {
      id: `qt-${Date.now()}`,
      ...input,
      status: 'New',
      created_at: new Date().toISOString(),
    } as BulkQuote;
  }
  const list = readLocal<BulkQuote[]>(LOCAL_KEYS.quotes, []);
  const created: BulkQuote = {
    id: `local-qt-${Date.now()}`,
    ...input,
    status: 'New',
    created_at: new Date().toISOString(),
  };
  writeLocal(LOCAL_KEYS.quotes, [created, ...list]);
  return created;
}

export async function fetchBulkQuotes(): Promise<BulkQuote[]> {
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase.from('bulk_quotes').select('*').order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data as BulkQuote[]) || [];
  }
  return readLocal<BulkQuote[]>(LOCAL_KEYS.quotes, []);
}

export async function updateBulkQuoteStatus(id: string, status: BulkQuote['status']): Promise<void> {
  const supabase = getSupabase();
  if (supabase) {
    const { error } = await supabase.from('bulk_quotes').update({ status }).eq('id', id);
    if (error) throw new Error(error.message);
    return;
  }
  const list = readLocal<BulkQuote[]>(LOCAL_KEYS.quotes, []);
  writeLocal(
    LOCAL_KEYS.quotes,
    list.map((q) => (q.id === id ? { ...q, status } : q))
  );
}

export async function fetchStoreSettings(): Promise<StoreSettings> {
  const supabase = getSupabase();
  if (supabase) {
    const { data } = await supabase.from('store_settings').select('*').eq('id', 1).maybeSingle();
    if (data) return data as StoreSettings;
  }
  return getLocalSettings();
}

export async function saveStoreSettings(settings: StoreSettings): Promise<StoreSettings> {
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from('store_settings')
      .upsert({ ...settings, id: 1, updated_at: new Date().toISOString() })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data as StoreSettings;
  }
  writeLocal(LOCAL_KEYS.settings, settings);
  return settings;
}

// =============================================================================
// RAZORPAY PAYMENTS (via Supabase Edge Functions)
// =============================================================================

export interface RazorpayInitResult {
  key_id: string;
  razorpay_order_id: string;
  amount: number;
  currency: string;
}

export async function createRazorpayOrder(orderNumber: string): Promise<RazorpayInitResult> {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error('Supabase is not configured for online payments.');
  }
  const { data, error } = await supabase.functions.invoke('create-razorpay-order', {
    body: { order_number: orderNumber },
  });
  if (error) {
    throw new Error(error.message || 'Could not initialize Razorpay checkout.');
  }
  const payload = data as Partial<RazorpayInitResult> & { error?: string };
  if (payload?.error) {
    throw new Error(payload.error);
  }
  if (!payload?.key_id || !payload?.razorpay_order_id || !payload?.amount) {
    throw new Error('Incomplete Razorpay order response.');
  }
  return {
    key_id: payload.key_id,
    razorpay_order_id: payload.razorpay_order_id,
    amount: payload.amount,
    currency: payload.currency || 'INR',
  };
}

export async function verifyRazorpayPayment(input: {
  order_number: string;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  payment_method: PaymentMethod;
}): Promise<{ verified: boolean; payment_status: PaymentStatus; razorpay_payment_id: string }> {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }
  const { data, error } = await supabase.functions.invoke('verify-razorpay-payment', {
    body: input,
  });
  if (error) {
    throw new Error(error.message || 'Payment verification failed.');
  }
  const payload = data as {
    verified?: boolean;
    payment_status?: PaymentStatus;
    razorpay_payment_id?: string;
    error?: string;
  };
  if (payload?.error || !payload?.verified) {
    throw new Error(payload?.error || 'Could not verify Razorpay payment.');
  }
  return {
    verified: true,
    payment_status: 'Paid',
    razorpay_payment_id: payload.razorpay_payment_id || input.razorpay_payment_id,
  };
}

export { isSupabaseConfigured, getErrorMessage };

