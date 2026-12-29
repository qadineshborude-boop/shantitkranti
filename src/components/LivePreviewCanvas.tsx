import React from 'react';
import { Eye, Sparkles } from 'lucide-react';
import type { CustomizationData, Product } from '../types/store';
import { ProductVisual } from './ProductVisual';

interface LivePreviewCanvasProps {
  product: Product;
  variantHex: string;
  customization: CustomizationData;
  showOverlay: boolean;
}

const PRINT_ZONE_STYLES: Record<Exclude<Product['mockup_preset'], 'none'>, string> = {
  hoodie: 'top-[33%] left-[33%] w-[34%] h-[28%]',
  tee: 'top-[28%] left-[31%] w-[38%] h-[34%]',
  cap: 'top-[38%] left-[36%] w-[28%] h-[20%]',
  mug: 'top-[36%] left-[21%] w-[22%] h-[32%]',
  bottle: 'top-[32%] left-[22%] w-[22%] h-[30%]',
  wallet: 'top-[48%] left-[25%] w-[24%] h-[20%]',
  pen: 'top-[42%] left-[32%] w-[36%] h-[14%]',
  kit: 'top-[24%] left-[18%] w-[28%] h-[28%]',
  badge: 'top-[40%] left-[32%] w-[36%] h-[20%]',
  frame: 'top-[25%] left-[32%] w-[36%] h-[44%]',
  lamp: 'top-[26%] left-[34%] w-[32%] h-[36%]',
  cushion: 'top-[28%] left-[30%] w-[40%] h-[40%]',
  mousepad: 'top-[34%] left-[22%] w-[56%] h-[32%]',
};

export const LivePreviewCanvas: React.FC<LivePreviewCanvasProps> = ({
  product,
  variantHex,
  customization,
  showOverlay,
}) => {
  const canShowOverlay = showOverlay && product.mockup_preset !== 'none';
  const hasCustomContent =
    customization.mode === 'custom' &&
    (Boolean(customization.uploadedImageUrl) || Boolean(customization.customText.trim()));

  const fontClass =
    customization.textFont === 'serif'
      ? 'font-serif tracking-wide'
      : customization.textFont === 'mono'
      ? 'font-mono tracking-tight'
      : 'font-display font-bold tracking-tight';

  const zoneClass =
    product.mockup_preset === 'none'
      ? ''
      : PRINT_ZONE_STYLES[product.mockup_preset] || PRINT_ZONE_STYLES.mug;

  return (
    <div className="relative aspect-[4/3] w-full rounded-2xl bg-[#F4F4F5] overflow-hidden border border-zinc-200/80">
      <ProductVisual
        src={product.image_url}
        alt={product.title}
        preset={product.mockup_preset}
        colorHex={variantHex}
      />

      {canShowOverlay && (
        <div
          className={`pointer-events-none absolute ${zoneClass} flex flex-col items-center justify-center rounded-lg transition-all duration-200 ${
            hasCustomContent
              ? 'bg-black/10 backdrop-blur-[1px]'
              : 'border border-dashed border-orange-500/70 bg-orange-500/5'
          }`}
        >
          {hasCustomContent ? (
            <div className="flex flex-col items-center justify-center gap-1 p-1.5 w-full h-full overflow-hidden text-center">
              {customization.uploadedImageUrl && (
                <img
                  src={customization.uploadedImageUrl}
                  alt="Custom artwork preview"
                  className="max-h-[65%] max-w-[88%] object-contain drop-shadow-sm rounded-sm"
                />
              )}
              {customization.customText.trim() && (
                <span
                  className={`${fontClass} text-[11px] sm:text-xs md:text-sm leading-tight px-1.5 py-0.5 rounded max-w-full truncate drop-shadow-sm`}
                  style={{ color: customization.textColor }}
                >
                  {customization.customText}
                </span>
              )}
            </div>
          ) : (
            <span className="flex items-center gap-1 text-[10px] font-medium text-orange-700 bg-white/85 px-2 py-0.5 rounded">
              <Sparkles className="w-2.5 h-2.5" />
              Print Zone
            </span>
          )}
        </div>
      )}

      {canShowOverlay && (
        <div className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-lg bg-white/90 px-2.5 py-1 text-[11px] font-medium text-zinc-700 border border-zinc-200/80 backdrop-blur-sm">
          <Eye className="w-3.5 h-3.5 text-zinc-500" />
          <span>{hasCustomContent ? 'Live preview · Final proof sent before print' : 'Upload logo or type text to preview live'}</span>
        </div>
      )}
    </div>
  );
};
