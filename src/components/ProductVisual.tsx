import React, { useState } from 'react';
import type { MockupPreset } from '../types/store';
import { isSafeUrl } from '../lib/supabase';

interface ProductVisualProps {
  src?: string;
  alt: string;
  preset?: MockupPreset;
  colorHex?: string;
  className?: string;
}

export const ProductSilhouette: React.FC<{ preset: MockupPreset; colorHex?: string }> = ({
  preset,
  colorHex = '#18181B',
}) => {
  const isLight = ['#FFFFFF', '#F8FAFC', '#F5F5F0', '#E5E7EB', '#E4E4E7', '#D6CFC2', '#D4D4D8', '#CBD5E1', '#FDE68A'].includes(
    colorHex.toUpperCase()
  );
  const stroke = isLight ? '#52525B' : '#27272A';

  switch (preset) {
    case 'cap':
      return (
        <svg viewBox="0 0 240 180" className="w-3/4 h-3/4" fill="none">
          <ellipse cx="120" cy="144" rx="72" ry="10" fill="#00000014" />
          <path d="M58 106C58 66 86 42 122 42C158 42 182 66 182 106H58Z" fill={colorHex} stroke={stroke} strokeWidth="2.5" />
          <path d="M122 42C112 68 112 90 112 106M122 42C132 68 132 90 132 106" stroke={isLight ? '#A1A1AA' : '#FFFFFF22'} strokeWidth="1.5" />
          <path d="M56 106C92 104 168 104 198 116C205 119 202 128 190 128C156 128 104 122 56 116V106Z" fill={colorHex} stroke={stroke} strokeWidth="2.5" />
          <rect x="92" y="68" width="56" height="26" rx="4" stroke={isLight ? '#9CA3AF' : '#FFFFFF38'} strokeDasharray="3 3" strokeWidth="1.5" />
        </svg>
      );
    case 'pen':
      return (
        <svg viewBox="0 0 240 180" className="w-3/4 h-3/4" fill="none">
          <ellipse cx="120" cy="142" rx="78" ry="8" fill="#00000012" />
          <g transform="rotate(-24 120 90)">
            <rect x="44" y="80" width="136" height="18" rx="4" fill={colorHex} stroke={stroke} strokeWidth="2" />
            <path d="M180 80L202 89L180 98Z" fill="#CBD5E1" stroke="#475569" strokeWidth="1.5" />
            <rect x="52" y="75" width="44" height="5" rx="2" fill="#D4D4D8" />
            <rect x="108" y="80" width="5" height="18" fill="#D4D4D8" />
            <line x1="120" y1="89" x2="170" y2="89" stroke={isLight ? '#64748B' : '#FFFFFF44'} strokeDasharray="3 2" strokeWidth="1.5" />
          </g>
        </svg>
      );
    case 'badge':
      return (
        <svg viewBox="0 0 240 180" className="w-3/4 h-3/4" fill="none">
          <ellipse cx="120" cy="138" rx="68" ry="9" fill="#00000012" />
          <rect x="42" y="60" width="156" height="62" rx="10" fill={colorHex} stroke={stroke} strokeWidth="2.5" />
          <rect x="54" y="72" width="132" height="38" rx="5" stroke={isLight ? '#71717A55' : '#FFFFFF38'} strokeWidth="1.5" strokeDasharray="3 3" />
          <rect x="64" y="82" width="20" height="18" rx="3" fill="#D9480F" opacity="0.9" />
          <rect x="94" y="84" width="76" height="5" rx="2.5" fill={isLight ? '#3F3F46' : '#FFFFFFAA'} />
          <rect x="94" y="94" width="48" height="4" rx="2" fill={isLight ? '#71717A' : '#FFFFFF55'} />
        </svg>
      );
    case 'frame':
      return (
        <svg viewBox="0 0 240 180" className="w-3/4 h-3/4" fill="none">
          <ellipse cx="120" cy="148" rx="58" ry="9" fill="#00000014" />
          <rect x="68" y="28" width="104" height="122" rx="8" fill="#E4E4E7" stroke="#A1A1AA" strokeWidth="2.5" />
          <rect x="78" y="38" width="84" height="102" rx="4" fill="#FFFFFF" stroke="#D4D4D8" strokeWidth="1.5" />
          <rect x="86" y="46" width="68" height="66" rx="2" fill="#F4F4F5" stroke="#CBD5E1" strokeDasharray="3 3" />
          <circle cx="80" cy="40" r="3" fill="#94A3B8" />
          <circle cx="160" cy="40" r="3" fill="#94A3B8" />
          <circle cx="80" cy="138" r="3" fill="#94A3B8" />
          <circle cx="160" cy="138" r="3" fill="#94A3B8" />
          <rect x="96" y="122" width="48" height="4" rx="2" fill="#94A3B8" />
        </svg>
      );
    case 'lamp':
      return (
        <svg viewBox="0 0 240 180" className="w-3/4 h-3/4" fill="none">
          <ellipse cx="120" cy="150" rx="56" ry="9" fill="#00000014" />
          <rect x="76" y="28" width="88" height="98" rx="8" fill="#FEF3C7" fillOpacity="0.45" stroke="#D4A373" strokeWidth="2" />
          <circle cx="120" cy="76" r="24" stroke="#B45309" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="3 3" />
          <rect x="68" y="124" width="104" height="22" rx="6" fill="#92623A" stroke="#6B4423" strokeWidth="2" />
          <rect x="82" y="124" width="76" height="4" fill="#FCD34D" opacity="0.85" />
        </svg>
      );
    case 'cushion':
      return (
        <svg viewBox="0 0 240 180" className="w-3/4 h-3/4" fill="none">
          <ellipse cx="120" cy="148" rx="60" ry="10" fill="#00000014" />
          <path d="M62 40Q120 32 178 40Q188 90 178 140Q120 148 62 140Q52 90 62 40Z" fill={colorHex} stroke={stroke} strokeWidth="2.5" />
          <rect x="86" y="64" width="68" height="52" rx="6" stroke={isLight ? '#A1A1AA' : '#FFFFFF35'} strokeDasharray="4 3" strokeWidth="1.5" />
        </svg>
      );
    case 'mousepad':
      return (
        <svg viewBox="0 0 240 180" className="w-3/4 h-3/4" fill="none">
          <ellipse cx="120" cy="134" rx="88" ry="8" fill="#00000012" />
          <rect x="26" y="54" width="188" height="72" rx="10" fill={colorHex} stroke={stroke} strokeWidth="3" />
          <rect x="34" y="62" width="172" height="56" rx="6" stroke={isLight ? '#94A3B8' : '#FFFFFF2A'} strokeDasharray="4 3" strokeWidth="1.5" />
          <rect x="164" y="96" width="28" height="10" rx="2" fill="#D9480F" opacity="0.85" />
        </svg>
      );
    case 'bottle':
      return (
        <svg viewBox="0 0 240 180" className="w-3/4 h-3/4" fill="none">
          <ellipse cx="120" cy="154" rx="34" ry="7" fill="#00000014" />
          <rect x="104" y="24" width="32" height="18" rx="4" fill="#27272A" />
          <rect x="92" y="42" width="56" height="110" rx="14" fill={colorHex} stroke={stroke} strokeWidth="2.5" />
          <rect x="100" y="68" width="40" height="58" rx="4" stroke={isLight ? '#71717A55' : '#FFFFFF30'} strokeDasharray="3 3" strokeWidth="1.5" />
        </svg>
      );
    case 'none':
      return (
        <svg viewBox="0 0 240 180" className="w-3/4 h-3/4" fill="none">
          <ellipse cx="120" cy="142" rx="52" ry="8" fill="#00000012" />
          <rect x="74" y="54" width="92" height="82" rx="10" fill={colorHex} stroke={stroke} strokeWidth="2.5" />
          <path d="M98 54V46C98 34 108 26 120 26C132 26 142 34 142 46V54" stroke={stroke} strokeWidth="2.5" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 240 180" className="w-3/4 h-3/4" fill="none">
          <rect x="70" y="44" width="100" height="92" rx="10" fill={colorHex} stroke={stroke} strokeWidth="2.5" />
          <rect x="86" y="62" width="68" height="56" rx="4" stroke={isLight ? '#71717A66' : '#FFFFFF38'} strokeDasharray="4 3" strokeWidth="1.5" />
        </svg>
      );
  }
};

export const ProductVisual: React.FC<ProductVisualProps> = ({
  src,
  alt,
  preset = 'mug',
  colorHex = '#18181B',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);
  const canRenderImg = Boolean(src && isSafeUrl(src) && !failed);

  return (
    <div
      className={`relative w-full h-full bg-[#F4F4F5] flex items-center justify-center overflow-hidden ${className}`}
    >
      {canRenderImg ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-gradient-to-br from-zinc-100 to-zinc-200/70">
          <ProductSilhouette preset={preset} colorHex={colorHex} />
        </div>
      )}
    </div>
  );
};
