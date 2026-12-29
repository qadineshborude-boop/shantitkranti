export type UserRole = 'customer' | 'admin';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: UserRole;
  default_address: string;
  city: string;
  state: string;
  pincode: string;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image_url: string;
  sort_order: number;
  is_active: boolean;
}

export interface ProductVariant {
  name: string;
  hex: string;
  sizes: string[];
}

export interface TierPrice {
  minQty: number;
  price: number;
}

export interface CustomizationOptions {
  allowImage: boolean;
  allowText: boolean;
  maxChars: number;
  allowProofRequest: boolean;
  label: string;
}

export type MockupPreset =
  | 'none'
  | 'hoodie'
  | 'tee'
  | 'cap'
  | 'mug'
  | 'bottle'
  | 'wallet'
  | 'pen'
  | 'kit'
  | 'badge'
  | 'frame'
  | 'lamp'
  | 'cushion'
  | 'mousepad';

export type SourceRef = 'Shantit Kranti' | 'Deeher Gifts' | 'PrintMine Style';

export interface Product {
  id: string;
  title: string;
  slug: string;
  sku: string;
  category_slug: string;
  source_ref: SourceRef;
  description: string;
  material_specs: string;
  price_inr: number;
  mrp_inr: number;
  gst_percent: number;
  stock: number;
  moq: number;
  image_url: string;
  gallery_urls: string[];
  variants: ProductVariant[];
  tier_pricing: TierPrice[];
  customizable: boolean;
  customization_options: CustomizationOptions;
  mockup_preset: MockupPreset;
  is_featured: boolean;
  is_active: boolean;
  rating: number;
  review_count: number;
  created_at: string;
  updated_at?: string;
}

export interface CustomizationData {
  mode: 'ready' | 'custom';
  customText: string;
  textColor: string;
  textFont: 'sans' | 'serif' | 'mono';
  uploadedImageUrl: string;
  uploadedFileName: string;
  requestProof: boolean;
  notes: string;
}

export interface CartItem {
  id: string;
  productId: string;
  slug: string;
  sku: string;
  title: string;
  image_url: string;
  variantName: string;
  variantHex: string;
  size: string;
  quantity: number;
  basePrice: number;
  tierPricing: TierPrice[];
  gstPercent: number;
  moq: number;
  customizable: boolean;
  customization: CustomizationData;
}

export interface OrderItem {
  productId: string;
  sku: string;
  title: string;
  image_url: string;
  variantName: string;
  size: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  gstPercent: number;
  customText?: string;
  uploadedImageUrl?: string;
  uploadedFileName?: string;
  requestProof?: boolean;
  notes?: string;
}

export type OrderStatus =
  | 'Pending Proof'
  | 'Proof Sent'
  | 'In Production'
  | 'Packed'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'UPI' | 'RAZORPAY' | 'COD';
export type PaymentStatus = 'Pending' | 'Paid' | 'Failed';

export interface Order {
  id: string;
  order_number: string;
  user_id: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address: string;
  city: string;
  state: string;
  pincode: string;
  gst_required: boolean;
  company_name: string;
  gstin: string;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  subtotal_inr: number;
  discount_inr: number;
  shipping_inr: number;
  gst_inr: number;
  total_inr: number;
  coupon_code: string;
  tracking_courier: string;
  tracking_number: string;
  items: OrderItem[];
  notes: string;
  created_at: string;
  updated_at?: string;
}

export interface Coupon {
  id: string;
  code: string;
  discount_type: 'percent' | 'flat';
  discount_value: number;
  min_order_inr: number;
  is_active: boolean;
  expires_at: string | null;
}

export interface BulkQuote {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  product_interest: string;
  quantity: number;
  budget_inr: number | null;
  notes: string;
  status: 'New' | 'Contacted' | 'Quoted' | 'Closed';
  created_at: string;
}

export interface StoreSettings {
  id: number;
  brand_name: string;
  announcement_text: string;
  whatsapp_number: string;
  support_email: string;
  free_shipping_threshold_inr: number;
  standard_shipping_inr: number;
  cod_enabled: boolean;
}

export type AppRoute =
  | { view: 'home' }
  | { view: 'shop'; category?: string; query?: string }
  | { view: 'product'; slug: string }
  | { view: 'checkout' }
  | { view: 'order-success'; orderNumber: string }
  | { view: 'track' }
  | { view: 'corporate' }
  | { view: 'auth' }
  | { view: 'account' }
  | { view: 'admin' };
