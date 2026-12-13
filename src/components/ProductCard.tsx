'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRightIcon, BottlePlaceholderIcon, ShieldCheckIcon } from './ui/Icons';

interface ProductCardProps {
  id: string;
  name: string;
  brand: string;
  category: string;
  price: number | string | null;
  imageUrl?: string | null;
  bpomStatus?: string | null;
  size?: string | null;
  skinTypes?: string[];
  keyIngredients?: string[];
}

export default function ProductCard({
  id,
  name,
  brand,
  category,
  price,
  imageUrl,
  bpomStatus,
  size,
  skinTypes,
  keyIngredients,
}: ProductCardProps) {
  const [imgError, setImgError] = useState(false);

  const numericPrice = price !== null && price !== undefined ? Number(price) : null;
  const formattedPrice =
    numericPrice !== null && !Number.isNaN(numericPrice) && numericPrice > 0
      ? new Intl.NumberFormat('id-ID', {
          style: 'currency',
          currency: 'IDR',
          minimumFractionDigits: 0,
        }).format(numericPrice)
      : 'Harga belum tersedia';

  const isBpomVerified = bpomStatus === 'verified';
  const primaryHighlight = keyIngredients?.[0] || skinTypes?.[0] || null;

  return (
    <Link
      href={`/products/${id}`}
      className="group flex flex-col luxury-card rounded-2xl overflow-hidden editorial-card-hover h-full min-w-0"
    >
      {/* Dominant Studio Image Stage */}
      <div className="relative aspect-[4/4.2] w-full bg-[#F7F4EE] overflow-hidden p-3.5 sm:p-5 flex items-center justify-center">
        {imageUrl && !imgError ? (
          <img
            src={imageUrl}
            alt={name}
            onError={() => setImgError(true)}
            className="object-contain max-w-full max-h-full w-full h-full mix-blend-multiply group-hover:scale-105 transition-transform duration-500 ease-out"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-[#C2B8A6] gap-1.5">
            <BottlePlaceholderIcon className="w-12 h-12 sm:w-14 sm:h-14" strokeWidth={1.2} />
            <span className="text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.14em] text-[#8A877F]">
              Skincare
            </span>
          </div>
        )}

        {/* Top Row Badges — Collision-free on 375px mobile */}
        <div className="absolute top-2.5 left-2.5 right-2.5 sm:top-3 sm:left-3 sm:right-3 flex items-center justify-between gap-1.5">
          <span className="bg-white/95 text-[#171816] border border-[#E7DFD2] text-[9px] sm:text-[10px] font-semibold uppercase tracking-[0.08em] px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full truncate max-w-[92px] sm:max-w-[125px]">
            {category}
          </span>
          {isBpomVerified && (
            <span
              title="BPOM Verified"
              className="bg-[#ECF1EC] text-[#354536] border border-[#CED9CF] text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.08em] px-1.5 sm:px-2 py-0.5 sm:py-1 rounded-full flex items-center gap-1 shrink-0"
            >
              <ShieldCheckIcon className="w-3 h-3" strokeWidth={2} />
              <span className="hidden sm:inline">BPOM</span>
            </span>
          )}
        </div>

        {/* Selective Glassmorphic Hover Micro-Action */}
        <div className="hidden sm:flex absolute bottom-3 inset-x-3 justify-center opacity-0 translate-y-1.5 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 pointer-events-none">
          <span className="glass-overlay px-3.5 py-1.5 rounded-full text-[11px] font-semibold text-[#171816] inline-flex items-center gap-1.5">
            <span>Lihat Detail</span>
            <ArrowRightIcon className="w-3 h-3" />
          </span>
        </div>
      </div>

      {/* Crisp E-Commerce Product Info */}
      <div className="p-3 sm:p-4.5 flex flex-col flex-grow border-t border-[#F2ECE2] min-w-0">
        <div className="flex items-center justify-between gap-1.5 mb-1 min-w-0">
          <span className="text-[10px] font-bold tracking-[0.12em] text-[#4A5D4B] uppercase truncate">
            {brand}
          </span>
          {size && (
            <span className="text-[9px] sm:text-[10px] font-mono text-[#8A877F] shrink-0">
              {size}
            </span>
          )}
        </div>

        <h3 className="font-display font-semibold text-[13px] sm:text-[15px] text-[#171816] leading-snug mb-1.5 group-hover:text-[#354536] transition-colors line-clamp-2">
          {name}
        </h3>

        {primaryHighlight && (
          <p className="text-[11px] text-[#5E5C56] truncate mb-2.5">{primaryHighlight}</p>
        )}

        <div className="mt-auto pt-2 border-t border-[#F4EFE7] flex items-center justify-between gap-2">
          <span className="font-display font-bold text-[13px] sm:text-[15px] text-[#171816] tabular-nums truncate">
            {formattedPrice}
          </span>
          <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#F7F4EE] text-[#5E5C56] flex items-center justify-center group-hover:bg-[#171816] group-hover:text-[#FAF8F4] transition-colors shrink-0">
            <ArrowRightIcon className="w-3 h-3" />
          </span>
        </div>
      </div>
    </Link>
  );
}
