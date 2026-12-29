-- =============================================================================
-- SHANTIT KRANTI — COMPLETE SUPABASE SETUP SCRIPT
-- =============================================================================
-- Safe to run multiple times (uses IF NOT EXISTS, DROP POLICY IF EXISTS,
-- CREATE OR REPLACE, and ON CONFLICT DO NOTHING).
--
-- HOW TO USE:
-- 1. Open your Supabase Dashboard -> SQL Editor -> New Query.
-- 2. Paste this ENTIRE file and click "Run".
-- 3. In Authentication -> Providers -> Email, turn OFF "Confirm email"
--    so sign-ups log in instantly.
-- 4. Paste your Project URL and Anon/Publishable Key into:
--    src/lib/supabaseConfig.ts
-- 5. Create your Admin user in Authentication -> Users, then run:
--    update public.profiles set role = 'admin' where email = 'you@domain.com';
-- =============================================================================

-- Enable UUID extension
create extension if not exists "pgcrypto";

-- =============================================================================
-- 1. TABLES
-- =============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  phone text not null default '',
  role text not null default 'customer' check (role in ('customer', 'admin')),
  default_address text not null default '',
  city text not null default '',
  state text not null default '',
  pincode text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  image_url text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  sku text not null unique,
  category_slug text not null references public.categories(slug) on update cascade on delete restrict,
  source_ref text not null default 'Shantit Kranti' check (source_ref in ('Shantit Kranti', 'Deeher Gifts', 'PrintMine Style')),
  description text not null default '',
  material_specs text not null default '',
  price_inr numeric(10, 2) not null check (price_inr >= 0),
  mrp_inr numeric(10, 2) not null check (mrp_inr >= 0),
  gst_percent numeric(5, 2) not null default 12 check (gst_percent >= 0 and gst_percent <= 28),
  stock integer not null default 100 check (stock >= 0),
  moq integer not null default 1 check (moq >= 1),
  image_url text not null default '',
  gallery_urls jsonb not null default '[]'::jsonb,
  variants jsonb not null default '[]'::jsonb,
  tier_pricing jsonb not null default '[]'::jsonb,
  customizable boolean not null default true,
  customization_options jsonb not null default '{"allowImage": true, "allowText": true, "maxChars": 28, "allowProofRequest": true, "label": "Upload Logo / Photo or Add Name"}'::jsonb,
  mockup_preset text not null default 'hoodie',
  is_featured boolean not null default false,
  is_active boolean not null default true,
  rating numeric(3, 2) not null default 4.8,
  review_count integer not null default 24,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  customer_email text not null default '',
  customer_phone text not null,
  shipping_address text not null,
  city text not null,
  state text not null,
  pincode text not null,
  gst_required boolean not null default false,
  company_name text not null default '',
  gstin text not null default '',
  payment_method text not null default 'UPI' check (payment_method in ('UPI', 'RAZORPAY', 'COD')),
  payment_status text not null default 'Pending' check (payment_status in ('Pending', 'Paid', 'Failed')),
  order_status text not null default 'Pending Proof' check (order_status in ('Pending Proof', 'Proof Sent', 'In Production', 'Packed', 'Shipped', 'Delivered', 'Cancelled')),
  subtotal_inr numeric(10, 2) not null default 0,
  discount_inr numeric(10, 2) not null default 0,
  shipping_inr numeric(10, 2) not null default 0,
  gst_inr numeric(10, 2) not null default 0,
  total_inr numeric(10, 2) not null default 0,
  coupon_code text not null default '',
  tracking_courier text not null default '',
  tracking_number text not null default '',
  items jsonb not null default '[]'::jsonb,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  discount_type text not null default 'percent' check (discount_type in ('percent', 'flat')),
  discount_value numeric(10, 2) not null check (discount_value > 0),
  min_order_inr numeric(10, 2) not null default 0,
  is_active boolean not null default true,
  expires_at date,
  created_at timestamptz not null default now()
);

create table if not exists public.bulk_quotes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  company text not null default '',
  email text not null default '',
  phone text not null,
  product_interest text not null,
  quantity integer not null default 25 check (quantity >= 1),
  budget_inr numeric(10, 2),
  notes text not null default '',
  status text not null default 'New' check (status in ('New', 'Contacted', 'Quoted', 'Closed')),
  created_at timestamptz not null default now()
);

create table if not exists public.store_settings (
  id integer primary key default 1 check (id = 1),
  brand_name text not null default 'Shantit Kranti',
  announcement_text text not null default 'Free shipping on orders above ₹999 · Digital proof before printing on custom orders',
  whatsapp_number text not null default '+91 90219 48783',
  support_email text not null default 'orders@shantitkranti.com',
  free_shipping_threshold_inr numeric(10, 2) not null default 999,
  standard_shipping_inr numeric(10, 2) not null default 79,
  cod_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

-- Indexes for fast catalog & order queries
create index if not exists idx_products_category on public.products(category_slug);
create index if not exists idx_products_active on public.products(is_active, is_featured);
create index if not exists idx_orders_user_id on public.orders(user_id);
create index if not exists idx_orders_number on public.orders(order_number);
create index if not exists idx_orders_created_at on public.orders(created_at desc);

-- =============================================================================
-- 2. HELPER FUNCTIONS & TRIGGERS
-- =============================================================================

-- Safely check if the current logged-in user is an admin (avoids RLS recursion)
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Automatically keep updated_at fresh
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- Automatically create a profile row on auth.users signup.
-- All self-registered users ALWAYS receive the 'customer' role.
-- To grant Admin access, create the user in Supabase Auth -> Users, then run:
--   update public.profiles set role = 'admin' where email = 'you@domain.com';
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, phone, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    'customer'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Public safe order tracking RPC (matches exact order number + last 10 digits of phone)
create or replace function public.track_order(p_order_number text, p_phone text)
returns table (
  order_number text,
  order_status text,
  payment_status text,
  payment_method text,
  total_inr numeric,
  tracking_courier text,
  tracking_number text,
  created_at timestamptz,
  updated_at timestamptz,
  city text,
  state text,
  items jsonb
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean_phone text;
begin
  v_clean_phone := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  if length(v_clean_phone) < 10 then
    return;
  end if;

  return query
  select
    o.order_number,
    o.order_status,
    o.payment_status,
    o.payment_method,
    o.total_inr,
    o.tracking_courier,
    o.tracking_number,
    o.created_at,
    o.updated_at,
    o.city,
    o.state,
    o.items
  from public.orders o
  where upper(o.order_number) = upper(trim(p_order_number))
    and right(regexp_replace(o.customer_phone, '\D', '', 'g'), 10) = v_clean_phone
  limit 1;
end;
$$;

-- =============================================================================
-- 3. ROW LEVEL SECURITY (RLS)
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.coupons enable row level security;
alter table public.bulk_quotes enable row level security;
alter table public.store_settings enable row level security;

-- Profiles policies
drop policy if exists "Users read own profile or admin reads all" on public.profiles;
create policy "Users read own profile or admin reads all"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

drop policy if exists "Users update own profile (no role escalation)" on public.profiles;
create policy "Users update own profile (no role escalation)"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id and role = (select p.role from public.profiles p where p.id = auth.uid()));

drop policy if exists "Admins manage all profiles" on public.profiles;
create policy "Admins manage all profiles"
  on public.profiles for all
  using (public.is_admin())
  with check (public.is_admin());

-- Categories policies
drop policy if exists "Public reads active categories" on public.categories;
create policy "Public reads active categories"
  on public.categories for select
  using (is_active = true or public.is_admin());

drop policy if exists "Admins manage categories" on public.categories;
create policy "Admins manage categories"
  on public.categories for all
  using (public.is_admin())
  with check (public.is_admin());

-- Products policies
drop policy if exists "Public reads active products" on public.products;
create policy "Public reads active products"
  on public.products for select
  using (is_active = true or public.is_admin());

drop policy if exists "Admins manage products" on public.products;
create policy "Admins manage products"
  on public.products for all
  using (public.is_admin())
  with check (public.is_admin());

-- Orders policies
drop policy if exists "Customers place orders" on public.orders;
create policy "Customers place orders"
  on public.orders for insert
  with check (user_id is null or user_id = auth.uid());

drop policy if exists "Users read own orders or admin reads all" on public.orders;
create policy "Users read own orders or admin reads all"
  on public.orders for select
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Admins update or delete orders" on public.orders;
create policy "Admins update or delete orders"
  on public.orders for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins delete orders" on public.orders;
create policy "Admins delete orders"
  on public.orders for delete
  using (public.is_admin());

-- Coupons policies
drop policy if exists "Public reads active coupons" on public.coupons;
create policy "Public reads active coupons"
  on public.coupons for select
  using (is_active = true or public.is_admin());

drop policy if exists "Admins manage coupons" on public.coupons;
create policy "Admins manage coupons"
  on public.coupons for all
  using (public.is_admin())
  with check (public.is_admin());

-- Bulk Quotes policies
drop policy if exists "Anyone submits bulk quote" on public.bulk_quotes;
create policy "Anyone submits bulk quote"
  on public.bulk_quotes for insert
  with check (true);

drop policy if exists "Admins manage bulk quotes" on public.bulk_quotes;
create policy "Admins manage bulk quotes"
  on public.bulk_quotes for all
  using (public.is_admin())
  with check (public.is_admin());

-- Store settings policies
drop policy if exists "Public reads store settings" on public.store_settings;
create policy "Public reads store settings"
  on public.store_settings for select
  using (true);

drop policy if exists "Admins update store settings" on public.store_settings;
create policy "Admins update store settings"
  on public.store_settings for all
  using (public.is_admin())
  with check (public.is_admin());

-- =============================================================================
-- 4. STORAGE BUCKETS & POLICIES
-- =============================================================================

insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('custom-artwork', 'custom-artwork', true)
on conflict (id) do nothing;

-- Product images: anyone can view, only admins can upload/modify/delete
drop policy if exists "Public read product images" on storage.objects;
create policy "Public read product images"
  on storage.objects for select
  using (bucket_id = 'product-images');

drop policy if exists "Admin upload product images" on storage.objects;
create policy "Admin upload product images"
  on storage.objects for insert
  with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admin update product images" on storage.objects;
create policy "Admin update product images"
  on storage.objects for update
  using (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admin delete product images" on storage.objects;
create policy "Admin delete product images"
  on storage.objects for delete
  using (bucket_id = 'product-images' and public.is_admin());

-- Custom artwork: customers can upload artwork for orders, view for print proof
drop policy if exists "Anyone upload custom artwork" on storage.objects;
create policy "Anyone upload custom artwork"
  on storage.objects for insert
  with check (bucket_id = 'custom-artwork');

drop policy if exists "Public read custom artwork" on storage.objects;
create policy "Public read custom artwork"
  on storage.objects for select
  using (bucket_id = 'custom-artwork');

drop policy if exists "Admin delete custom artwork" on storage.objects;
create policy "Admin delete custom artwork"
  on storage.objects for delete
  using (bucket_id = 'custom-artwork' and public.is_admin());

-- =============================================================================
-- 5. SEED DEFAULT SETTINGS, COUPONS, CATEGORIES & PRODUCTS
-- =============================================================================

insert into public.store_settings (id)
values (1)
on conflict (id) do nothing;

insert into public.coupons (code, discount_type, discount_value, min_order_inr, is_active, expires_at)
values
  ('WELCOME10', 'percent', 10, 499, true, '2028-12-31'),
  ('BULK15', 'percent', 15, 2999, true, '2028-12-31'),
  ('GIFT150', 'flat', 150, 1499, true, '2028-12-31')
on conflict (code) do nothing;

insert into public.categories (name, slug, description, sort_order)
values
  ('Hoodies & Apparel', 'apparel', 'Oversized fleece hoodies, graphic tees, polo shirts, jerseys & caps', 1),
  ('Mugs & Sippers', 'drinkware', 'Sublimation ceramic mugs, magic color-changing mugs & steel sippers', 2),
  ('Leather & Executive', 'leather', 'Personalized tan leather wallets, passport holders & engraved pens', 3),
  ('Corporate Kits', 'corporate', 'Employee welcome joining kits, diaries, metal stands & magnetic badges', 4),
  ('Photo & Decor', 'decor', 'Acrylic Polaroid frames, LED photo night lamps & custom cushions', 5),
  ('Desk & Keychains', 'accessories', 'XL mouse pads, metal/MDF keychains, badges & everyday custom merch', 6)
on conflict (slug) do nothing;

insert into public.products (
  title, slug, sku, category_slug, source_ref, description, material_specs,
  price_inr, mrp_inr, gst_percent, stock, moq, mockup_preset,
  variants, tier_pricing, customizable, is_featured, rating, review_count
)
values
  (
    'TriLayer Heavyweight Oversized Hoodie',
    'trilayer-oversized-hoodie',
    'SK-HD-001',
    'apparel',
    'Shantit Kranti',
    'Signature drop-shoulder oversized pullover hoodie built for crisp custom DTF prints, anime/Marathi graphic art, or minimalist brand logos.',
    '420 GSM 3-Thread Fleece · 100% Combed Cotton · Pre-shrunk · Kangaroo Pocket',
    1299, 1899, 12, 120, 1, 'hoodie',
    '[{"name":"Matte Black","hex":"#18181B","sizes":["S","M","L","XL","XXL"]},{"name":"Charcoal Grey","hex":"#3F3F46","sizes":["S","M","L","XL","XXL"]},{"name":"Forest Green","hex":"#1E3A2F","sizes":["M","L","XL"]}]'::jsonb,
    '[{"minQty":1,"price":1299},{"minQty":5,"price":1149},{"minQty":15,"price":999},{"minQty":50,"price":879}]'::jsonb,
    true, true, 4.9, 148
  ),
  (
    'Baba Statement Graphic Hoodie',
    'baba-graphic-hoodie',
    'SK-HD-002',
    'apparel',
    'Shantit Kranti',
    'Relatable everyday-humor graphic hoodie from the Shantit Kranti collection. Optionally add your name or sleeve print before dispatch.',
    '380 GSM Brushed Fleece · Bio-Washed · Fade-Proof DTF Print',
    1399, 1999, 12, 85, 1, 'hoodie',
    '[{"name":"Jet Black","hex":"#111827","sizes":["S","M","L","XL","XXL"]},{"name":"Navy Blue","hex":"#1E293B","sizes":["M","L","XL","XXL"]}]'::jsonb,
    '[{"minQty":1,"price":1399},{"minQty":5,"price":1229},{"minQty":20,"price":1099}]'::jsonb,
    true, false, 4.8, 76
  ),
  (
    'Heavyweight Oversized Round-Neck Tee',
    'oversized-round-neck-tee',
    'SK-TS-001',
    'apparel',
    'Shantit Kranti',
    'Clean drop-shoulder blank tee ideal for custom artwork, startup events, college fests, or bold personal quotes.',
    '240 GSM French Terry Cotton · Lycra Ribbed Neck · Unisex Relaxed Fit',
    499, 799, 5, 250, 1, 'tee',
    '[{"name":"Off White","hex":"#F5F5F0","sizes":["S","M","L","XL","XXL"]},{"name":"Jet Black","hex":"#18181B","sizes":["S","M","L","XL","XXL"]},{"name":"Slate Blue","hex":"#475569","sizes":["M","L","XL"]}]'::jsonb,
    '[{"minQty":1,"price":499},{"minQty":5,"price":429},{"minQty":20,"price":369},{"minQty":50,"price":319}]'::jsonb,
    true, true, 4.9, 212
  ),
  (
    'Custom Logo Corporate Polo T-Shirt',
    'corporate-logo-polo-tshirt',
    'PM-PL-001',
    'apparel',
    'PrintMine Style',
    'Breathable honeycomb matty polo customized with left-chest company logo embroidery or crisp heat-transfer branding. Digital proof shared prior to dispatch.',
    '220 GSM Poly-Cotton Matty · Color-Fast Collar · Machine Washable',
    549, 899, 5, 300, 2, 'tee',
    '[{"name":"Chalk White","hex":"#F8FAFC","sizes":["S","M","L","XL","XXL"]},{"name":"Corporate Navy","hex":"#0F172A","sizes":["S","M","L","XL","XXL"]},{"name":"Heather Grey","hex":"#64748B","sizes":["M","L","XL","XXL"]}]'::jsonb,
    '[{"minQty":2,"price":549},{"minQty":10,"price":469},{"minQty":25,"price":399},{"minQty":50,"price":349}]'::jsonb,
    true, true, 4.8, 164
  ),
  (
    'Unisex Oversized Team Jersey',
    'unisex-oversized-jersey',
    'SK-JR-001',
    'apparel',
    'Shantit Kranti',
    'Streetwear-cut dry-fit oversized jersey with full sublimation customization for player name, number, and squad emblem.',
    '190 GSM Micro Dot-Knit Dry-Fit · Zero-Fade Sublimation Print',
    649, 999, 5, 110, 1, 'tee',
    '[{"name":"Off White / Black","hex":"#E4E4E7","sizes":["S","M","L","XL","XXL"]},{"name":"Stealth Black","hex":"#18181B","sizes":["S","M","L","XL","XXL"]}]'::jsonb,
    '[{"minQty":1,"price":649},{"minQty":5,"price":559},{"minQty":15,"price":489}]'::jsonb,
    true, false, 4.7, 53
  ),
  (
    'Custom Ottoman Baseball Cap',
    'custom-baseball-cap',
    'DG-CP-001',
    'apparel',
    'Deeher Gifts',
    'Structured 6-panel cotton twill cap with adjustable brass buckle strap, ready for custom embroidered logo or crisp DTF crest.',
    '100% Brushed Cotton Twill · Pre-Curved Brim · Free Size Adjustable',
    299, 499, 12, 180, 2, 'cap',
    '[{"name":"Classic Black","hex":"#18181B","sizes":["Free Size"]},{"name":"Stone Beige","hex":"#D6CFC2","sizes":["Free Size"]},{"name":"Navy","hex":"#1E293B","sizes":["Free Size"]}]'::jsonb,
    '[{"minQty":2,"price":299},{"minQty":10,"price":249},{"minQty":25,"price":199},{"minQty":50,"price":169}]'::jsonb,
    true, false, 4.8, 91
  ),
  (
    'White Sublimation Ceramic Mug (11 oz)',
    'white-sublimation-mug',
    'DG-MG-001',
    'drinkware',
    'Deeher Gifts',
    'AAA-grade glossy white ceramic mug engineered for vibrant edge-to-edge photo, quote, or brand logo sublimation printing. Comes in protective thermocol gift box.',
    '325 ml (11 oz) · Microwave & Dishwasher Safe · Grade-A Polymer Coating',
    249, 399, 12, 400, 1, 'mug',
    '[{"name":"Glossy White","hex":"#FFFFFF","sizes":["11 oz"]},{"name":"Black Inside Handle","hex":"#18181B","sizes":["11 oz"]},{"name":"Red Inside Handle","hex":"#DC2626","sizes":["11 oz"]}]'::jsonb,
    '[{"minQty":1,"price":249},{"minQty":5,"price":209},{"minQty":20,"price":169},{"minQty":50,"price":139}]'::jsonb,
    true, true, 4.9, 318
  ),
  (
    'Matte Black Magic Color-Changing Mug',
    'matte-magic-mug',
    'DG-MG-002',
    'drinkware',
    'Deeher Gifts',
    'Heat-sensitive matte black ceramic mug that smoothly reveals your hidden photo, anniversary message, or custom design when hot coffee or tea is poured.',
    '325 ml (11 oz) · Thermochromic Matte Coating · Safe Packaging Box',
    399, 599, 12, 220, 1, 'mug',
    '[{"name":"Matte Black Reveal","hex":"#18181B","sizes":["11 oz"]}]'::jsonb,
    '[{"minQty":1,"price":399},{"minQty":5,"price":339},{"minQty":20,"price":279},{"minQty":50,"price":239}]'::jsonb,
    true, true, 4.9, 204
  ),
  (
    'Insulated Steel Sipper Bottle (750 ml)',
    'insulated-steel-sipper-bottle',
    'DG-BT-001',
    'drinkware',
    'Deeher Gifts',
    'Double-wall vacuum-insulated stainless steel bottle with leak-proof loop cap. Laser-engraved with custom name or corporate emblem.',
    '750 ml · Food-Grade 304 Stainless Steel · Keeps Cold 24h / Hot 12h',
    599, 899, 18, 160, 1, 'bottle',
    '[{"name":"Matte Black","hex":"#18181B","sizes":["750 ml"]},{"name":"Brushed Silver","hex":"#CBD5E1","sizes":["750 ml"]},{"name":"Slate Navy","hex":"#1E293B","sizes":["750 ml"]}]'::jsonb,
    '[{"minQty":1,"price":599},{"minQty":5,"price":519},{"minQty":20,"price":449},{"minQty":50,"price":389}]'::jsonb,
    true, true, 4.8, 132
  ),
  (
    'Personalized Tan Leather Wallet Gift Set',
    'leather-wallet-keychain-pen-set',
    'DG-LR-001',
    'leather',
    'Deeher Gifts',
    'Signature 3-piece executive gift box containing a saddle tan leather bifold wallet, matching brass-ring keychain, and matte black metal pen—custom engraved with recipient name.',
    'Premium Vegan/Full-Grain Texture · Hard Magnetic Gift Box · Precision Laser Engraving',
    899, 1499, 18, 140, 1, 'wallet',
    '[{"name":"Saddle Tan","hex":"#B46A34","sizes":["Box Set"]},{"name":"Espresso Brown","hex":"#4A3222","sizes":["Box Set"]},{"name":"Charcoal Black","hex":"#1F2937","sizes":["Box Set"]}]'::jsonb,
    '[{"minQty":1,"price":899},{"minQty":5,"price":779},{"minQty":15,"price":689},{"minQty":50,"price":599}]'::jsonb,
    true, true, 4.9, 276
  ),
  (
    'Custom Engraved Leather Passport Holder',
    'leather-passport-holder',
    'DG-LR-002',
    'leather',
    'Deeher Gifts',
    'Travel-ready passport cover with boarding pass sleeve and 4 card slots. Debossed or laser-engraved with custom name and optional travel charm.',
    'Stitched Faux-Leather Finish · Slim Pocket Fit · Gift Sleeve Included',
    599, 999, 18, 175, 1, 'wallet',
    '[{"name":"Tan Brown","hex":"#B46A34","sizes":["Standard"]},{"name":"Jet Black","hex":"#18181B","sizes":["Standard"]},{"name":"Olive Green","hex":"#3F4F3C","sizes":["Standard"]}]'::jsonb,
    '[{"minQty":1,"price":599},{"minQty":5,"price":499},{"minQty":20,"price":419}]'::jsonb,
    true, false, 4.8, 89
  ),
  (
    'Executive Matte Metal Engraved Pen',
    'executive-metal-engraved-pen',
    'PM-PN-001',
    'leather',
    'PrintMine Style',
    'Weighted brushed-metal ballpoint pen with smooth German-ink refill and permanent silver laser engraving of your name or company logo.',
    'Solid Aluminum Body · Blue Ink Refill · Individual Box Included',
    249, 449, 18, 500, 1, 'pen',
    '[{"name":"Matte Black","hex":"#18181B","sizes":["Single","Pack of 5"]},{"name":"Graphite Grey","hex":"#4B5563","sizes":["Single","Pack of 5"]}]'::jsonb,
    '[{"minQty":1,"price":249},{"minQty":10,"price":179},{"minQty":25,"price":139},{"minQty":100,"price":99}]'::jsonb,
    true, false, 4.9, 188
  ),
  (
    '5-in-1 Employee Welcome Joining Kit',
    'employee-welcome-joining-kit',
    'PM-KT-001',
    'corporate',
    'PrintMine Style',
    'Complete onboarding kit trusted by Indian startups and teams: matte insulated sipper bottle, textured A5 hardcover diary, metal desk mobile stand, magnetic name badge, and engraved executive pen.',
    '5 Branded Items · Rigid Foam-Insert Gift Box · Free Digital Design Proof',
    1499, 2299, 18, 90, 5, 'kit',
    '[{"name":"Charcoal Edition","hex":"#18181B","sizes":["5-Piece Kit"]},{"name":"Slate Grey Edition","hex":"#475569","sizes":["5-Piece Kit"]}]'::jsonb,
    '[{"minQty":5,"price":1499},{"minQty":15,"price":1349},{"minQty":30,"price":1199},{"minQty":100,"price":1049}]'::jsonb,
    true, true, 5.0, 94
  ),
  (
    'Custom Magnetic Name Badge',
    'custom-magnetic-name-badge',
    'PM-BG-001',
    'corporate',
    'PrintMine Style',
    'Crisp brushed-metal magnetic employee badge with no-pin dual neodymium backing that protects shirts and blazers. Ideal for hospitality, retail, and office teams.',
    '75 × 25 mm Brushed Aluminum · UV Raised Logo Print · Dual Magnet Back',
    149, 249, 18, 600, 5, 'badge',
    '[{"name":"Brushed Silver","hex":"#D4D4D8","sizes":["75x25 mm"]},{"name":"Brushed Gold","hex":"#C49B4E","sizes":["75x25 mm"]},{"name":"Matte Black","hex":"#18181B","sizes":["75x25 mm"]}]'::jsonb,
    '[{"minQty":5,"price":149},{"minQty":20,"price":119},{"minQty":50,"price":89},{"minQty":100,"price":69}]'::jsonb,
    true, false, 4.9, 241
  ),
  (
    'Polaroid Acrylic Magnetic Photo Frame',
    'polaroid-acrylic-magnetic-frame',
    'DG-FR-001',
    'decor',
    'Deeher Gifts',
    'Crystal-clear dual-block cast acrylic desktop frame with embedded corner magnets. Swap Polaroid prints or showcase your favorite couple/family photo and caption.',
    '10 + 10 mm Optical Clear Acrylic · 4 Neodymium Magnets · Scratch Resistant',
    449, 699, 18, 190, 1, 'frame',
    '[{"name":"Clear Block 4×6 in","hex":"#E5E7EB","sizes":["4×6 in","5×7 in"]}]'::jsonb,
    '[{"minQty":1,"price":449},{"minQty":5,"price":379},{"minQty":20,"price":319}]'::jsonb,
    true, true, 4.9, 156
  ),
  (
    'Personalized LED Acrylic Photo Lamp',
    'led-acrylic-photo-lamp',
    'DG-LD-001',
    'decor',
    'Deeher Gifts',
    'Warm-white wooden base LED night lamp paired with a precision laser-engraved acrylic plaque displaying your photo, Spotify code, or custom dedication.',
    'Warm LED Wood Base · USB Powered · 4 mm Cast Optical Acrylic',
    799, 1299, 18, 95, 1, 'lamp',
    '[{"name":"Warm White LED","hex":"#FDE68A","sizes":["6×8 in"]},{"name":"Multi-Color RGB","hex":"#93C5FD","sizes":["6×8 in"]}]'::jsonb,
    '[{"minQty":1,"price":799},{"minQty":5,"price":689},{"minQty":15,"price":599}]'::jsonb,
    true, false, 4.9, 122
  ),
  (
    'Sublimation Photo Cushion Pillow (16×16")',
    'sublimation-photo-cushion',
    'DG-CS-001',
    'decor',
    'Deeher Gifts',
    'Ultra-soft satin-finish custom cushion cover with vacuum-packed hollow-fiber filler included. Vibrant washable edge-to-edge photo or quote print.',
    '16 × 16 in · Zippered Satin Cover + Soft Filler · Fade-Resistant Print',
    499, 799, 12, 160, 1, 'cushion',
    '[{"name":"Pure White Satin","hex":"#FFFFFF","sizes":["16×16 in"]},{"name":"Black Sequins / Magic","hex":"#18181B","sizes":["16×16 in"]}]'::jsonb,
    '[{"minQty":1,"price":499},{"minQty":5,"price":419},{"minQty":20,"price":349}]'::jsonb,
    true, false, 4.7, 108
  ),
  (
    'Extended XL Gaming & Desk Mouse Pad',
    'xl-desk-mouse-pad',
    'SK-MP-001',
    'accessories',
    'Shantit Kranti',
    'Large desk-mat surface with anti-fray stitched edges and high-grip natural rubber base—customize with your team logo, anime art, or minimalist setup graphic.',
    '800 × 300 × 3 mm · Smooth Speed Weave · Non-Slip Rubber Base',
    499, 799, 18, 150, 1, 'mousepad',
    '[{"name":"Matte Black Edge","hex":"#18181B","sizes":["XL 80×30 cm","Standard 23×19 cm"]}]'::jsonb,
    '[{"minQty":1,"price":499},{"minQty":5,"price":419},{"minQty":20,"price":349}]'::jsonb,
    true, false, 4.8, 145
  )
on conflict (slug) do nothing;

-- Notify PostgREST to reload schema cache
notify pgrst, 'reload schema';
