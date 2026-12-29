import React, { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Loader2, MessageCircle, ShieldCheck, Tag } from 'lucide-react';
import {
  buildWhatsAppUrl,
  formatDateIN,
  formatINR,
  getUnitPriceForQty,
  isValidIndianPhone,
  normalizeIndianPhone,
} from '../lib/supabase';
import { loadRazorpayScript } from '../lib/razorpay';
import {
  createRazorpayOrder,
  placeOrder,
  verifyRazorpayPayment,
} from '../services/storeService';
import type {
  CartItem,
  Coupon,
  Order,
  PaymentMethod,
  Profile,
  StoreSettings,
} from '../types/store';

const INDIAN_STATES = [
  'Maharashtra', 'Karnataka', 'Delhi', 'Gujarat', 'Tamil Nadu', 'Telangana',
  'Rajasthan', 'Uttar Pradesh', 'West Bengal', 'Madhya Pradesh', 'Punjab',
  'Haryana', 'Kerala', 'Chhattisgarh', 'Bihar', 'Odisha', 'Assam', 'Goa',
];

interface CheckoutViewProps {
  items: CartItem[];
  coupons: Coupon[];
  settings: StoreSettings;
  profile: Profile | null;
  onBack: () => void;
  onOrderPlaced: (order: Order) => void;
  onToast: (type: 'success' | 'error' | 'info', msg: string) => void;
}

export const CheckoutView: React.FC<CheckoutViewProps> = ({
  items,
  coupons,
  settings,
  profile,
  onBack,
  onOrderPlaced,
  onToast,
}) => {
  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [email, setEmail] = useState(profile?.email || '');
  const [phone, setPhone] = useState(profile?.phone || '+91 ');
  const [address, setAddress] = useState(profile?.default_address || '');
  const [city, setCity] = useState(profile?.city || '');
  const [stateName, setStateName] = useState(profile?.state || 'Maharashtra');
  const [pincode, setPincode] = useState(profile?.pincode || '');
  const [gstRequired, setGstRequired] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [gstin, setGstin] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [notes, setNotes] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const hasCustomItems = items.some((i) => i.customization.mode === 'custom');

  const summary = useMemo(() => {
    const subtotal = items.reduce(
      (s, i) => s + getUnitPriceForQty(i.basePrice, i.tierPricing, i.quantity) * i.quantity,
      0
    );
    let discount = 0;
    if (appliedCoupon && subtotal >= appliedCoupon.min_order_inr) {
      discount =
        appliedCoupon.discount_type === 'percent'
          ? Math.round((subtotal * appliedCoupon.discount_value) / 100)
          : Math.round(appliedCoupon.discount_value);
    }
    const taxable = Math.max(0, subtotal - discount);
    const gst = items.reduce((s, i) => {
      const lineSub = getUnitPriceForQty(i.basePrice, i.tierPricing, i.quantity) * i.quantity;
      const ratio = subtotal > 0 ? taxable / subtotal : 1;
      return s + Math.round((lineSub * ratio * i.gstPercent) / 100);
    }, 0);
    const shipping =
      subtotal >= settings.free_shipping_threshold_inr ? 0 : settings.standard_shipping_inr;
    const total = taxable + gst + shipping;
    return { subtotal, discount, gst, shipping, total };
  }, [items, appliedCoupon, settings]);

  const applyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    const match = coupons.find((c) => c.code.toUpperCase() === code && c.is_active);
    if (!match) {
      onToast('error', `Coupon "${code}" is invalid or expired.`);
      return;
    }
    if (summary.subtotal < match.min_order_inr) {
      onToast('error', `Add at least ${formatINR(match.min_order_inr)} to use ${match.code}.`);
      return;
    }
    setAppliedCoupon(match);
    onToast('success', `Coupon ${match.code} applied.`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      onToast('error', 'Your cart is empty.');
      return;
    }
    if (!fullName.trim() || !address.trim() || !city.trim()) {
      onToast('error', 'Please fill in your name, delivery address, and city.');
      return;
    }
    if (!isValidIndianPhone(phone)) {
      onToast('error', 'Enter a valid 10-digit Indian mobile number (+91).');
      return;
    }
    if (pincode.replace(/\D/g, '').length !== 6) {
      onToast('error', 'Enter a valid 6-digit Indian pincode.');
      return;
    }
    if (gstRequired && (!companyName.trim() || gstin.trim().length < 15)) {
      onToast('error', 'Enter your Company Name and 15-character GSTIN.');
      return;
    }

    setSubmitting(true);
    try {
      const orderItems = items.map((i) => {
        const unitPrice = getUnitPriceForQty(i.basePrice, i.tierPricing, i.quantity);
        return {
          productId: i.productId,
          sku: i.sku,
          title: i.title,
          image_url: i.image_url,
          variantName: i.variantName,
          size: i.size,
          quantity: i.quantity,
          unitPrice,
          lineTotal: unitPrice * i.quantity,
          gstPercent: i.gstPercent,
          customText: i.customization.customText || '',
          uploadedImageUrl: i.customization.uploadedImageUrl || '',
          uploadedFileName: i.customization.uploadedFileName || '',
          requestProof: i.customization.requestProof,
          notes: i.customization.notes || '',
        };
      });

      const created = await placeOrder({
        user_id: profile?.id || null,
        customer_name: fullName.trim(),
        customer_email: email.trim(),
        customer_phone: normalizeIndianPhone(phone),
        shipping_address: address.trim(),
        city: city.trim(),
        state: stateName,
        pincode: pincode.replace(/\D/g, ''),
        gst_required: gstRequired,
        company_name: companyName.trim(),
        gstin: gstin.trim().toUpperCase(),
        payment_method: paymentMethod,
        payment_status: 'Pending',
        order_status: hasCustomItems ? 'Pending Proof' : 'In Production',
        subtotal_inr: summary.subtotal,
        discount_inr: summary.discount,
        shipping_inr: summary.shipping,
        gst_inr: summary.gst,
        total_inr: summary.total,
        coupon_code: appliedCoupon?.code || '',
        items: orderItems,
        notes: notes.trim(),
      });

      // Cash on Delivery finishes immediately
      if (paymentMethod === 'COD') {
        onToast('success', `Order ${created.order_number} placed (Cash on Delivery).`);
        onOrderPlaced(created);
        return;
      }

      // Online payment via Razorpay Checkout (UPI / GPay / PhonePe / Cards / NetBanking)
      const sdkReady = await loadRazorpayScript();
      if (!sdkReady || !window.Razorpay) {
        onToast(
          'info',
          `Order ${created.order_number} saved as Pending. Could not load Razorpay — you can confirm payment on WhatsApp.`
        );
        onOrderPlaced(created);
        return;
      }

      let rzpInit;
      try {
        rzpInit = await createRazorpayOrder(created.order_number);
      } catch (initErr) {
        onToast(
          'error',
          initErr instanceof Error
            ? `Order ${created.order_number} saved as Pending. ${initErr.message}`
            : `Order ${created.order_number} saved as Pending. Online payment could not start.`
        );
        onOrderPlaced(created);
        return;
      }

      const contactDigits = created.customer_phone.replace(/\D/g, '');
      const contact10 = contactDigits.length >= 10 ? contactDigits.slice(-10) : contactDigits;

      await new Promise<void>((resolve) => {
        const options = {
          key: rzpInit.key_id,
          order_id: rzpInit.razorpay_order_id,
          amount: rzpInit.amount,
          currency: rzpInit.currency,
          name: settings.brand_name || 'Shantit Kranti',
          description: `Order ${created.order_number}`,
          image: `${window.location.origin}/assets/shantit-kranti-mark.png`,
          prefill: {
            name: created.customer_name,
            email: created.customer_email || undefined,
            contact: contact10 ? `+91${contact10}` : undefined,
          },
          theme: { color: '#D9480F' },
          config:
            paymentMethod === 'UPI'
              ? {
                  display: {
                    blocks: {
                      upi_first: {
                        name: 'Pay via UPI / QR (Fastest)',
                        instruments: [{ method: 'upi' }],
                      },
                    },
                    sequence: ['block.upi_first'],
                    preferences: { show_default_blocks: true },
                  },
                }
              : undefined,
          handler: async (res: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              const verified = await verifyRazorpayPayment({
                order_number: created.order_number,
                razorpay_order_id: res.razorpay_order_id,
                razorpay_payment_id: res.razorpay_payment_id,
                razorpay_signature: res.razorpay_signature,
                payment_method: paymentMethod,
              });
              onToast('success', `Payment confirmed! Order ${created.order_number} is Paid.`);
              onOrderPlaced({
                ...created,
                payment_status: verified.payment_status,
                notes: [created.notes, `Razorpay ID: ${verified.razorpay_payment_id}`]
                  .filter(Boolean)
                  .join(' · '),
              });
            } catch (verErr) {
              onToast(
                'error',
                verErr instanceof Error
                  ? `Payment received, verification pending: ${verErr.message}`
                  : 'Payment received, verification pending. Share your order ID on WhatsApp.'
              );
              onOrderPlaced(created);
            } finally {
              resolve();
            }
          },
          modal: {
            ondismiss: () => {
              onToast(
                'info',
                `Payment cancelled — order ${created.order_number} is saved as Pending. You can complete payment via WhatsApp.`
              );
              onOrderPlaced(created);
              resolve();
            },
          },
        };

        const rzp = new window.Razorpay!(options);
        rzp.on('payment.failed', () => {
          onToast('error', 'Payment failed in Razorpay. Please try UPI / another method or pay via WhatsApp.');
        });
        rzp.open();
      });
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Could not place order.');
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <p className="text-lg font-bold text-zinc-900 font-display">No items to check out</p>
        <p className="mt-2 text-sm text-zinc-500">Add a custom product to your cart first.</p>
        <button
          type="button"
          onClick={onBack}
          className="mt-5 rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Back to Catalog
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm text-zinc-600 hover:text-zinc-900 mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Continue Shopping
      </button>

      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 font-display mb-8">
        Express Checkout
      </h1>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Contact & Address */}
          <div className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-bold text-zinc-900 font-display">
              1. Delivery Details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-zinc-700 mb-1">Full Name *</label>
                <input
                  required
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Rohan Verma"
                  className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Indian Mobile (+91) *
                </label>
                <input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98220 12345"
                  className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="rohan@company.in"
                  className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Full Street Address / Landmark *
                </label>
                <textarea
                  required
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Flat 402, Shivaji Nagar, Near FC Road"
                  className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">City *</label>
                <input
                  required
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Pune"
                  className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">State *</label>
                <select
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Pincode *</label>
                <input
                  required
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                  placeholder="411004"
                  className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">Order Note (Optional)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Gift wrap / print instruction"
                  className="w-full rounded-lg border border-zinc-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[44px]"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-100">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={gstRequired}
                  onChange={(e) => setGstRequired(e.target.checked)}
                  className="rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
                />
                I need a GST Tax Invoice for business / corporate purchase
              </label>
              {gstRequired && (
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Registered Company Name"
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[42px]"
                  />
                  <input
                    type="text"
                    maxLength={15}
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    placeholder="15-digit GSTIN (e.g. 27ABCDE1234F1Z5)"
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[42px]"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Payment Options */}
          <div className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 space-y-3">
            <h2 className="text-base font-bold text-zinc-900 font-display">
              2. Payment Method
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  id: 'UPI' as PaymentMethod,
                  title: 'UPI / QR (Razorpay)',
                  desc: 'Pay instantly via GPay, PhonePe, Paytm or QR',
                  disabled: false,
                },
                {
                  id: 'RAZORPAY' as PaymentMethod,
                  title: 'Card / NetBanking',
                  desc: 'Secure Razorpay — Cards, NetBanking & Wallets',
                  disabled: false,
                },
                {
                  id: 'COD' as PaymentMethod,
                  title: 'Cash on Delivery',
                  desc: hasCustomItems ? 'Disabled for custom prints' : 'Pay when delivered',
                  disabled: !settings.cod_enabled || hasCustomItems,
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={opt.disabled}
                  onClick={() => setPaymentMethod(opt.id)}
                  className={`rounded-xl border p-3.5 text-left transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                    paymentMethod === opt.id
                      ? 'border-[#D9480F] bg-orange-50/60'
                      : 'border-zinc-200 bg-white hover:border-zinc-400'
                  }`}
                >
                  <p className="text-sm font-semibold text-zinc-900">{opt.title}</p>
                  <p className="mt-1 text-[11px] text-zinc-500">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Summary Column */}
        <div className="lg:col-span-5 rounded-xl border border-zinc-200 bg-[#FAFAFA] p-5 sm:p-6 space-y-5 lg:sticky lg:top-24">
          <h2 className="text-base font-bold text-zinc-900 font-display">Order Summary</h2>

          <div className="divide-y divide-zinc-200 max-h-64 overflow-y-auto pr-1">
            {items.map((item) => {
              const unit = getUnitPriceForQty(item.basePrice, item.tierPricing, item.quantity);
              return (
                <div key={item.id} className="py-3 flex justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-zinc-900 truncate">{item.title}</p>
                    <p className="text-xs text-zinc-500">
                      {item.variantName} · {item.size} · Qty {item.quantity}
                    </p>
                    {item.customization.customText && (
                      <p className="text-[11px] text-orange-700 truncate">
                        Print: &ldquo;{item.customization.customText}&rdquo;
                      </p>
                    )}
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-zinc-900 shrink-0">
                    {formatINR(unit * item.quantity)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Coupon Input */}
          <div className="pt-2 border-t border-zinc-200">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Coupon (WELCOME10, BULK15)"
                  className="w-full rounded-lg border border-zinc-300 bg-white pl-8 pr-3 py-2 text-xs font-mono uppercase focus:outline-none focus:ring-2 focus:ring-zinc-900 min-h-[40px]"
                />
              </div>
              <button
                type="button"
                onClick={applyCoupon}
                className="rounded-lg border border-zinc-900 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 whitespace-nowrap min-h-[40px]"
              >
                Apply
              </button>
            </div>
            {appliedCoupon && (
              <p className="mt-1.5 text-xs text-emerald-700 font-medium flex items-center justify-between">
                <span>Applied {appliedCoupon.code}</span>
                <button
                  type="button"
                  onClick={() => {
                    setAppliedCoupon(null);
                    setCouponInput('');
                  }}
                  className="underline text-zinc-500"
                >
                  Remove
                </button>
              </p>
            )}
          </div>

          {/* Totals */}
          <div className="space-y-2 pt-3 border-t border-zinc-200 text-sm">
            <div className="flex justify-between text-zinc-600">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatINR(summary.subtotal)}</span>
            </div>
            {summary.discount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Coupon Discount</span>
                <span className="font-mono tabular-nums">- {formatINR(summary.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-zinc-600">
              <span>Estimated GST</span>
              <span className="font-mono tabular-nums">{formatINR(summary.gst)}</span>
            </div>
            <div className="flex justify-between text-zinc-600">
              <span>Shipping</span>
              <span className="font-mono tabular-nums">
                {summary.shipping === 0 ? 'Free' : formatINR(summary.shipping)}
              </span>
            </div>
            <div className="flex justify-between text-base font-bold text-zinc-900 pt-3 border-t border-zinc-200">
              <span>Grand Total</span>
              <span className="font-mono tabular-nums">{formatINR(summary.total)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#D9480F] px-5 py-3.5 text-sm font-semibold text-white hover:bg-[#C2410C] disabled:opacity-60 transition-colors min-h-[48px]"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {paymentMethod === 'COD' ? 'Placing Order...' : 'Opening Razorpay...'}
              </>
            ) : paymentMethod === 'COD' ? (
              `Place Order · ${formatINR(summary.total)}`
            ) : (
              `Pay Securely · ${formatINR(summary.total)}`
            )}
          </button>

          <p className="flex items-center gap-1.5 text-[11px] text-zinc-500">
            <ShieldCheck className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            Secured by Razorpay · Digital proof shared on your +91 WhatsApp number before printing.
          </p>
        </div>
      </form>
    </div>
  );
};

export const OrderSuccessView: React.FC<{
  order: Order;
  whatsappNumber?: string;
  onContinue: () => void;
  onTrack: () => void;
}> = ({ order, whatsappNumber, onContinue, onTrack }) => {
  const itemsSummary = order.items
    .map((it) => {
      const custom = it.customText ? ` [Text: "${it.customText}"]` : '';
      return `• ${it.title} (${it.variantName}, ${it.size}) × ${it.quantity} — ${formatINR(it.lineTotal)}${custom}`;
    })
    .join('\n');

  const waMessage = [
    `New Order: ${order.order_number}`,
    `Customer: ${order.customer_name}`,
    `Phone: ${order.customer_phone}`,
    `City: ${order.city}, ${order.state} ${order.pincode}`,
    `Payment: ${order.payment_method} (${order.payment_status})`,
    '',
    'Items:',
    itemsSummary,
    '',
    `Total: ${formatINR(order.total_inr)}`,
  ].join('\n');

  const waUrl = buildWhatsAppUrl(whatsappNumber, waMessage);

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 text-center">
        <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-zinc-900 font-display">
          Order Confirmed
        </h1>
        <p className="mt-1.5 text-sm text-zinc-600">
          Thank you, {order.customer_name}. We have received your order and queued it for proof review.
        </p>

        <div className="mt-6 rounded-xl bg-[#FAFAFA] border border-zinc-200 p-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-left">
          <div>
            <p className="text-[11px] text-zinc-500">Order Number</p>
            <p className="mt-0.5 text-xs font-bold font-mono text-zinc-900">{order.order_number}</p>
          </div>
          <div>
            <p className="text-[11px] text-zinc-500">Date</p>
            <p className="mt-0.5 text-xs font-semibold font-mono text-zinc-900">
              {formatDateIN(order.created_at)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-zinc-500">Payment</p>
            <p
              className={`mt-0.5 text-xs font-semibold ${
                order.payment_status === 'Paid' ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {order.payment_status} · {order.payment_method}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-zinc-500">Total</p>
            <p className="mt-0.5 text-xs font-bold font-mono text-zinc-900">
              {formatINR(order.total_inr)}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors min-h-[44px]"
            >
              <MessageCircle className="w-4 h-4" />
              Send Order on WhatsApp
            </a>
          )}
          <button
            type="button"
            onClick={onTrack}
            className="rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 min-h-[44px]"
          >
            Track Order Status
          </button>
          <button
            type="button"
            onClick={onContinue}
            className="rounded-lg border border-zinc-300 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-900 hover:bg-zinc-50 min-h-[44px]"
          >
            Continue Shopping
          </button>
        </div>
        {waUrl && (
          <p className="mt-3 text-[11px] text-zinc-500">
            Tap WhatsApp above to notify our team immediately for faster proof approval.
          </p>
        )}
      </div>
    </div>
  );
};
