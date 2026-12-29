import React from 'react';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatINR, getUnitPriceForQty } from '../lib/supabase';
import type { CartItem } from '../types/store';
import { ProductVisual } from './ProductVisual';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  freeShippingThreshold: number;
  onClose: () => void;
  onUpdateQty: (id: string, qty: number) => void;
  onRemove: (id: string) => void;
  onCheckout: () => void;
  onBrowse: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  items,
  freeShippingThreshold,
  onClose,
  onUpdateQty,
  onRemove,
  onCheckout,
  onBrowse,
}) => {
  if (!open) return null;

  const subtotal = items.reduce(
    (sum, item) => sum + getUnitPriceForQty(item.basePrice, item.tierPricing, item.quantity) * item.quantity,
    0
  );
  const remaining = Math.max(0, freeShippingThreshold - subtotal);
  const progress = freeShippingThreshold > 0 ? Math.min(100, (subtotal / freeShippingThreshold) * 100) : 100;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[1px]" onClick={onClose} />
      <aside className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-zinc-900" />
            <h2 className="text-base font-bold text-zinc-900 font-display">
              Your Cart ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 min-h-[40px] min-w-[40px] flex items-center justify-center"
            aria-label="Close cart"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {items.length > 0 && (
          <div className="px-5 py-3 bg-[#FAFAFA] border-b border-zinc-200">
            <p className="text-xs text-zinc-700 font-medium">
              {remaining === 0
                ? 'Free pan-India shipping unlocked.'
                : `Add ${formatINR(remaining)} more for free pan-India shipping.`}
            </p>
            <div className="mt-2 h-1.5 w-full rounded-full bg-zinc-200 overflow-hidden">
              <div
                className="h-full bg-[#D9480F] transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-10 h-10 text-zinc-300 mb-3" />
              <p className="text-base font-semibold text-zinc-900 font-display">Your cart is empty</p>
              <p className="mt-1 text-sm text-zinc-500 max-w-xs">
                Customize a hoodie, magic mug, leather wallet set, or corporate kit to get started.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onBrowse();
                }}
                className="mt-5 rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 transition-colors"
              >
                Browse Products
              </button>
            </div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {items.map((item) => {
                const unitPrice = getUnitPriceForQty(item.basePrice, item.tierPricing, item.quantity);
                const lineTotal = unitPrice * item.quantity;
                return (
                  <div key={item.id} className="py-4 flex gap-3.5">
                    <div className="w-20 h-20 rounded-lg overflow-hidden border border-zinc-200 shrink-0 bg-[#F4F4F5]">
                      <ProductVisual
                        src={item.customization.uploadedImageUrl || item.image_url}
                        alt={item.title}
                        colorHex={item.variantHex}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-zinc-900 leading-snug line-clamp-2 font-display">
                          {item.title}
                        </h3>
                        <button
                          type="button"
                          onClick={() => onRemove(item.id)}
                          className="text-zinc-400 hover:text-red-600 p-1 shrink-0"
                          aria-label={`Remove ${item.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {item.variantName} · {item.size}
                      </p>
                      {item.customization.mode === 'custom' &&
                        (item.customization.customText || item.customization.uploadedFileName) && (
                          <p className="mt-1 text-[11px] text-orange-700 font-medium truncate">
                            Custom: {item.customization.customText || item.customization.uploadedFileName}
                          </p>
                        )}
                      <div className="mt-2.5 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-lg border border-zinc-200">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.id, Math.max(item.moq || 1, item.quantity - 1))}
                            className="p-1.5 text-zinc-600 hover:bg-zinc-100 rounded-l-lg min-h-[32px] min-w-[32px] flex items-center justify-center"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-semibold font-mono tabular-nums text-zinc-900">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.id, item.quantity + 1)}
                            className="p-1.5 text-zinc-600 hover:bg-zinc-100 rounded-r-lg min-h-[32px] min-w-[32px] flex items-center justify-center"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold font-mono tabular-nums text-zinc-900">
                            {formatINR(lineTotal)}
                          </p>
                          <p className="text-[11px] text-zinc-400 font-mono tabular-nums">
                            {formatINR(unitPrice)} each
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-zinc-200 p-5 space-y-3 bg-white pb-safe">
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-600">Subtotal (before GST)</span>
              <span className="text-lg font-bold font-mono tabular-nums text-zinc-900">
                {formatINR(subtotal)}
              </span>
            </div>
            <p className="text-[11px] text-zinc-500">
              Coupons, GST invoice & payment options are available on the next step.
            </p>
            <button
              type="button"
              onClick={onCheckout}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#D9480F] px-5 py-3 text-sm font-semibold text-white hover:bg-[#C2410C] transition-colors min-h-[48px]"
            >
              Proceed to Checkout
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
