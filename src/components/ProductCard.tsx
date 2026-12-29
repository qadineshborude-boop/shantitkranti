import React from 'react';
import type { Product } from '../types/store';
import { formatINR, getSourceInitials } from '../lib/supabase';
import { ProductVisual } from './ProductVisual';

interface ProductCardProps {
  product: Product;
  onSelect: (slug: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, onSelect }) => {
  const discountPct =
    product.mrp_inr > product.price_inr
      ? Math.round(((product.mrp_inr - product.price_inr) / product.mrp_inr) * 100)
      : 0;

  return (
    <button
      type="button"
      onClick={() => onSelect(product.slug)}
      className="group text-left flex flex-col bg-white rounded-xl border border-zinc-200/80 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-600 focus-visible:ring-offset-2"
    >
      <div className="relative aspect-[4/3] w-full bg-[#F4F4F5] overflow-hidden">
        <ProductVisual
          src={product.image_url}
          alt={product.title}
          preset={product.mockup_preset}
          colorHex={product.variants[0]?.hex || '#18181B'}
        />
        {product.moq > 1 && (
          <span className="absolute top-2.5 left-2.5 rounded bg-zinc-900/90 px-2 py-0.5 text-[11px] font-medium text-white tabular-nums">
            Min {product.moq} pcs
          </span>
        )}
      </div>

      <div className="flex flex-col flex-1 p-4">
        <div className="flex items-center gap-1.5 text-xs text-zinc-500">
          <span className="font-mono font-medium truncate">{getSourceInitials(product.source_ref)}</span>
          {product.customizable && product.mockup_preset !== 'none' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-orange-700 font-medium whitespace-nowrap">Customizable</span>
            </>
          )}
        </div>

        <h3 className="mt-1.5 text-[15px] font-semibold text-zinc-900 leading-snug line-clamp-2 font-display">
          {product.title}
        </h3>

        {product.variants.length > 0 && (
          <div className="mt-2.5 flex items-center gap-1.5">
            {product.variants.slice(0, 4).map((v) => (
              <span
                key={v.name}
                title={v.name}
                className="w-3.5 h-3.5 rounded-full border border-zinc-300 shrink-0"
                style={{ backgroundColor: v.hex }}
              />
            ))}
            {product.variants.length > 4 && (
              <span className="text-[11px] text-zinc-500">+{product.variants.length - 4}</span>
            )}
          </div>
        )}

        <div className="mt-auto pt-3 flex items-baseline justify-between gap-2 border-t border-zinc-100">
          <div className="flex items-baseline gap-2">
            <span className="text-[15px] font-bold text-zinc-900 tabular-nums font-mono">
              {formatINR(product.price_inr)}
            </span>
            {discountPct > 0 && (
              <span className="text-xs text-zinc-400 line-through tabular-nums font-mono">
                {formatINR(product.mrp_inr)}
              </span>
            )}
          </div>
          {discountPct > 0 && (
            <span className="text-xs font-medium text-emerald-700 tabular-nums whitespace-nowrap">
              {discountPct}% off
            </span>
          )}
        </div>
      </div>
    </button>
  );
};
