import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ImagePlus,
  Loader2,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Trash2,
  Truck,
} from 'lucide-react';
import { formatINR, getSourceInitials, getUnitPriceForQty } from '../lib/supabase';
import { uploadImageFile } from '../services/storeService';
import type { CartItem, CustomizationData, Product } from '../types/store';
import { LivePreviewCanvas } from './LivePreviewCanvas';
import { ProductCard } from './ProductCard';

interface ProductDetailViewProps {
  product: Product;
  relatedProducts: Product[];
  onBack: () => void;
  onSelectProduct: (slug: string) => void;
  onAddToCart: (item: CartItem, buyNow?: boolean) => void;
  onToast: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const TEXT_COLORS = [
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Black', hex: '#111827' },
  { name: 'Orange', hex: '#D9480F' },
  { name: 'Gold', hex: '#D4A017' },
];

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  relatedProducts,
  onBack,
  onSelectProduct,
  onAddToCart,
  onToast,
}) => {
  const variants = product.variants.length > 0
    ? product.variants
    : [{ name: 'Standard', hex: '#18181B', sizes: ['Standard'] }];

  const allowCustomizer = product.customizable && product.mockup_preset !== 'none';
  const [variantIdx, setVariantIdx] = useState(0);
  const activeVariant = variants[variantIdx] || variants[0];
  const [size, setSize] = useState(activeVariant.sizes[0] || 'Standard');
  const [quantity, setQuantity] = useState(Math.max(1, product.moq || 1));
  const [showOverlay, setShowOverlay] = useState(allowCustomizer);
  const [uploading, setUploading] = useState(false);
  const [pincode, setPincode] = useState('');
  const [pincodeMsg, setPincodeMsg] = useState<string | null>(null);

  const [customization, setCustomization] = useState<CustomizationData>({
    mode: allowCustomizer ? 'custom' : 'ready',
    customText: '',
    textColor: activeVariant.hex === '#FFFFFF' || activeVariant.hex === '#F5F5F0' || activeVariant.hex === '#F8FAFC'
      ? '#111827'
      : '#FFFFFF',
    textFont: 'sans',
    uploadedImageUrl: '',
    uploadedFileName: '',
    requestProof: true,
    notes: '',
  });

  const handleVariantChange = (idx: number) => {
    setVariantIdx(idx);
    const next = variants[idx];
    if (next && !next.sizes.includes(size)) {
      setSize(next.sizes[0] || 'Standard');
    }
  };

  const unitPrice = useMemo(
    () => getUnitPriceForQty(product.price_inr, product.tier_pricing, quantity),
    [product.price_inr, product.tier_pricing, quantity]
  );

  const discountPct =
    product.mrp_inr > unitPrice ? Math.round(((product.mrp_inr - unitPrice) / product.mrp_inr) * 100) : 0;

  const lineTotal = unitPrice * quantity;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onToast('error', 'Please upload a PNG, JPG, or SVG image file.');
      return;
    }
    setUploading(true);
    try {
      const url = await uploadImageFile(file, 'custom-artwork');
      setCustomization((prev) => ({
        ...prev,
        mode: 'custom',
        uploadedImageUrl: url,
        uploadedFileName: file.name,
      }));
      setShowOverlay(true);
      onToast('success', 'Artwork uploaded and shown in live preview.');
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Failed to upload image.');
    } finally {
      setUploading(false);
    }
  };

  const checkPincode = () => {
    const clean = pincode.replace(/\D/g, '');
    if (clean.length !== 6) {
      setPincodeMsg('Enter a valid 6-digit Indian pincode.');
      return;
    }
    const isMetro = ['1', '2', '3', '4', '5', '6'].includes(clean[0]);
    setPincodeMsg(
      isMetro
        ? `Delivery available to ${clean} · Estimated 3–5 business days after proof approval.`
        : `Delivery available to ${clean} · Estimated 5–7 business days after proof approval.`
    );
  };

  const buildCartItem = (): CartItem => ({
    id: `${product.id}-${activeVariant.name}-${size}-${Date.now()}`,
    productId: product.id,
    slug: product.slug,
    sku: product.sku,
    title: product.title,
    image_url: product.image_url,
    variantName: activeVariant.name,
    variantHex: activeVariant.hex,
    size,
    quantity,
    basePrice: product.price_inr,
    tierPricing: product.tier_pricing,
    gstPercent: product.gst_percent,
    moq: product.moq,
    customizable: product.customizable,
    customization,
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-10 pb-28 md:pb-16">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm text-zinc-600 hover:text-zinc-900 mb-6 min-h-[40px]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Catalog
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left Sticky Live Preview Gallery */}
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-3">
          <LivePreviewCanvas
            product={product}
            variantHex={activeVariant.hex}
            customization={customization}
            showOverlay={showOverlay}
          />

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowOverlay(false)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors min-h-[36px] ${
                  !showOverlay
                    ? 'bg-zinc-900 text-white'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                }`}
              >
                Studio Photo
              </button>
              {allowCustomizer && (
                <button
                  type="button"
                  onClick={() => setShowOverlay(true)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors min-h-[36px] ${
                    showOverlay
                      ? 'bg-zinc-900 text-white'
                      : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                  }`}
                >
                  Live Print Preview
                </button>
              )}
            </div>
            <span className="font-mono text-xs text-zinc-500">SKU: {product.sku}</span>
          </div>
        </div>

        {/* Right Contiguous Purchase Module */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <span className="font-mono font-medium">{getSourceInitials(product.source_ref)}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-zinc-700 font-medium tabular-nums">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                {product.rating.toFixed(1)} ({product.review_count})
              </span>
              <span aria-hidden="true">·</span>
              <span className={product.stock > 10 ? 'text-emerald-700' : 'text-amber-700'}>
                {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
              </span>
            </div>

            <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 font-display text-balance">
              {product.title}
            </h1>

            <div className="mt-3 flex items-baseline gap-3">
              <span className="text-3xl font-bold text-zinc-900 font-mono tabular-nums">
                {formatINR(unitPrice)}
              </span>
              <span className="text-xs text-zinc-500">per piece (+ {product.gst_percent}% GST)</span>
              {product.mrp_inr > unitPrice && (
                <span className="text-sm text-zinc-400 line-through font-mono tabular-nums">
                  {formatINR(product.mrp_inr)}
                </span>
              )}
              {discountPct > 0 && (
                <span className="text-xs font-semibold text-emerald-700 tabular-nums">
                  Save {discountPct}%
                </span>
              )}
            </div>

            <p className="mt-3 text-sm text-zinc-600 leading-relaxed">{product.description}</p>
            <p className="mt-2 text-xs text-zinc-500">{product.material_specs}</p>
          </div>

          {/* Tiered Bulk Pricing Table (PrintMine Style) */}
          {product.tier_pricing.length > 1 && (
            <div className="rounded-xl border border-zinc-200 bg-[#FAFAFA] p-4">
              <p className="text-xs font-semibold text-zinc-900 mb-2.5">Bulk Savings — Price Per Piece</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {product.tier_pricing.map((tier) => {
                  const isActive = unitPrice === tier.price && quantity >= tier.minQty;
                  return (
                    <button
                      key={tier.minQty}
                      type="button"
                      onClick={() => setQuantity(tier.minQty)}
                      className={`rounded-lg border p-2.5 text-left transition-colors ${
                        isActive
                          ? 'border-[#D9480F] bg-orange-50/70'
                          : 'border-zinc-200 bg-white hover:border-zinc-400'
                      }`}
                    >
                      <span className="block text-[11px] text-zinc-500 tabular-nums">
                        {tier.minQty}+ pcs
                      </span>
                      <span className="block mt-0.5 text-sm font-bold text-zinc-900 font-mono tabular-nums">
                        {formatINR(tier.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Color / Variant Selector */}
          <div className="space-y-4">
            <div>
              <p className="text-xs font-semibold text-zinc-900">
                Color / Finish: <span className="font-normal text-zinc-600">{activeVariant.name}</span>
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {variants.map((v, idx) => (
                  <button
                    key={v.name}
                    type="button"
                    onClick={() => handleVariantChange(idx)}
                    className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors min-h-[40px] ${
                      idx === variantIdx
                        ? 'border-zinc-900 bg-zinc-900 text-white'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-zinc-400 shrink-0"
                      style={{ backgroundColor: v.hex }}
                    />
                    {v.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Size Selector */}
            <div>
              <p className="text-xs font-semibold text-zinc-900">
                Size / Option: <span className="font-normal text-zinc-600">{size}</span>
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {activeVariant.sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSize(s)}
                    className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors min-h-[40px] min-w-[48px] ${
                      size === s
                        ? 'border-zinc-900 bg-zinc-900 text-white'
                        : 'border-zinc-200 bg-white text-zinc-800 hover:border-zinc-400'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Personalization / Customizer Box */}
          {allowCustomizer && (
            <div className="rounded-xl border border-zinc-200 p-4 sm:p-5 space-y-4 bg-white">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-zinc-900 font-display">Personalization</h2>
                <div className="flex items-center gap-1 rounded-lg bg-zinc-100 p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomization((prev) => ({ ...prev, mode: 'custom' }));
                      setShowOverlay(true);
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                      customization.mode === 'custom'
                        ? 'bg-white text-zinc-900 shadow-xs'
                        : 'text-zinc-600'
                    }`}
                  >
                    Customize
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomization((prev) => ({ ...prev, mode: 'ready' }));
                      setShowOverlay(false);
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                      customization.mode === 'ready'
                        ? 'bg-white text-zinc-900 shadow-xs'
                        : 'text-zinc-600'
                    }`}
                  >
                    Plain / Ready
                  </button>
                </div>
              </div>

              {customization.mode === 'custom' && (
                <div className="space-y-4">
                  {/* Image Upload */}
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                      Upload Logo or Photo (PNG, JPG, SVG · Max 6 MB)
                    </label>
                    <div className="flex items-center gap-3">
                      <label className="flex-1 cursor-pointer flex items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-300 bg-[#FAFAFA] px-4 py-3 text-xs font-medium text-zinc-700 hover:border-zinc-900 hover:bg-zinc-50 transition-colors min-h-[44px]">
                        {uploading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Uploading artwork...
                          </>
                        ) : (
                          <>
                            <ImagePlus className="w-4 h-4 text-zinc-500" />
                            {customization.uploadedFileName || 'Choose image file'}
                          </>
                        )}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleFileUpload}
                          className="sr-only"
                          disabled={uploading}
                        />
                      </label>
                      {customization.uploadedImageUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setCustomization((prev) => ({
                              ...prev,
                              uploadedImageUrl: '',
                              uploadedFileName: '',
                            }))
                          }
                          className="p-2.5 rounded-lg border border-zinc-200 text-zinc-500 hover:text-red-600 hover:border-red-200 min-h-[44px] min-w-[44px] flex items-center justify-center"
                          aria-label="Remove uploaded image"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Custom Text Input */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="custom-text" className="text-xs font-medium text-zinc-700">
                        Custom Name / Quote / Engraving Text
                      </label>
                      <span className="text-[11px] text-zinc-400 tabular-nums">
                        {customization.customText.length}/{product.customization_options.maxChars || 28}
                      </span>
                    </div>
                    <input
                      id="custom-text"
                      type="text"
                      maxLength={product.customization_options.maxChars || 28}
                      value={customization.customText}
                      onChange={(e) => {
                        setCustomization((prev) => ({ ...prev, customText: e.target.value }));
                        setShowOverlay(true);
                      }}
                      placeholder="e.g. Rohan Verma · Est. 2026"
                      className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
                    />
                  </div>

                  {/* Font & Color */}
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-1.5">
                      {(['sans', 'serif', 'mono'] as const).map((font) => (
                        <button
                          key={font}
                          type="button"
                          onClick={() => setCustomization((prev) => ({ ...prev, textFont: font }))}
                          className={`px-2.5 py-1.5 rounded-md border text-xs transition-colors ${
                            customization.textFont === font
                              ? 'border-zinc-900 bg-zinc-900 text-white'
                              : 'border-zinc-200 text-zinc-700 hover:border-zinc-400'
                          }`}
                        >
                          {font === 'sans' ? 'Modern' : font === 'serif' ? 'Classic' : 'Mono'}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      {TEXT_COLORS.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          title={c.name}
                          onClick={() => setCustomization((prev) => ({ ...prev, textColor: c.hex }))}
                          className={`w-6 h-6 rounded-full border flex items-center justify-center transition-transform ${
                            customization.textColor === c.hex
                              ? 'border-[#D9480F] scale-110 ring-2 ring-orange-200'
                              : 'border-zinc-300'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        >
                          {customization.textColor === c.hex && (
                            <Check
                              className={`w-3 h-3 ${c.hex === '#FFFFFF' ? 'text-zinc-900' : 'text-white'}`}
                            />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="flex items-center gap-2.5 text-xs text-zinc-700 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={customization.requestProof}
                      onChange={(e) =>
                        setCustomization((prev) => ({ ...prev, requestProof: e.target.checked }))
                      }
                      className="rounded border-zinc-300 text-[#D9480F] focus:ring-[#D9480F]"
                    />
                    <span>Send free digital design proof on WhatsApp/Email before printing</span>
                  </label>
                </div>
              )}
            </div>
          )}

          {/* Quantity & Action Buttons */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center rounded-lg border border-zinc-300 bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(product.moq || 1, q - 1))}
                  className="p-2.5 text-zinc-700 hover:bg-zinc-100 rounded-l-lg min-h-[44px] min-w-[44px] flex items-center justify-center"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min={product.moq || 1}
                  max={Math.max(500, product.stock)}
                  value={quantity}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    if (!Number.isNaN(val)) setQuantity(Math.max(product.moq || 1, val));
                  }}
                  aria-label="Quantity"
                  className="w-14 text-center text-sm font-semibold text-zinc-900 font-mono tabular-nums focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  className="p-2.5 text-zinc-700 hover:bg-zinc-100 rounded-r-lg min-h-[44px] min-w-[44px] flex items-center justify-center"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={() => onAddToCart(buildCartItem(), false)}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-900 px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:bg-zinc-300 transition-colors min-h-[48px]"
              >
                <ShoppingBag className="w-4 h-4" />
                Add to Cart · {formatINR(lineTotal)}
              </button>
            </div>

            <button
              type="button"
              disabled={product.stock <= 0}
              onClick={() => onAddToCart(buildCartItem(), true)}
              className="w-full rounded-lg bg-[#D9480F] px-5 py-3 text-sm font-semibold text-white hover:bg-[#C2410C] disabled:bg-zinc-300 transition-colors min-h-[48px]"
            >
              Buy Now — Express Checkout
            </button>
          </div>

          {/* Delivery Pincode Check */}
          <div className="rounded-xl border border-zinc-200 bg-[#FAFAFA] p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900">
              <Truck className="w-4 h-4 text-zinc-600" />
              Check Delivery ETA
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit pincode (e.g. 411001)"
                className="flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[42px]"
              />
              <button
                type="button"
                onClick={checkPincode}
                className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-100 transition-colors whitespace-nowrap min-h-[42px]"
              >
                Check
              </button>
            </div>
            {pincodeMsg && <p className="text-xs text-emerald-700 font-medium">{pincodeMsg}</p>}
            <p className="flex items-center gap-1.5 text-[11px] text-zinc-500 pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-zinc-400" />
              Safe bubble-wrap & rigid box dispatch across India · GST invoice available at checkout
            </p>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mt-16 pt-12 border-t border-zinc-200">
          <h2 className="text-xl font-bold text-zinc-900 font-display mb-6">
            Frequently Customized Together
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {relatedProducts.slice(0, 3).map((rel) => (
              <ProductCard key={rel.id} product={rel} onSelect={onSelectProduct} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
