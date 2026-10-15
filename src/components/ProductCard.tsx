'use client';

import Link from 'next/link';
import { useState } from 'react';

interface ProductCardProps {
  id: string;
  name: string;
  brand: string;
  category: string;
  price: number | string;
  imageUrl?: string | null;
  bpomStatus?: string | null;
}

export default function ProductCard({ id, name, brand, category, price, imageUrl, bpomStatus }: ProductCardProps) {
  const [imgError, setImgError] = useState(false);
  
  const formattedPrice = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(Number(price));

  const isBpomVerified = bpomStatus === 'verified';

  return (
    <Link href={`/products/${id}`} className="group flex flex-col bg-white border border-gray-100 rounded-3xl overflow-hidden hover:border-gray-200 hover:shadow-xl transition-all duration-300 h-full">
      {/* Image Container */}
      <div className="relative aspect-[4/5] w-full bg-gray-50/50 overflow-hidden p-6 flex items-center justify-center">
        {imageUrl && !imgError ? (
          <img 
            src={imageUrl} 
            alt={name}
            onError={() => setImgError(true)}
            className="object-contain w-full h-full mix-blend-multiply group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <svg className="w-16 h-16 text-gray-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
        )}
        
        {/* Badges Overlay */}
        <div className="absolute top-4 left-4 right-4 flex items-start justify-between">
          <span className="bg-white/90 backdrop-blur-sm text-gray-600 text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-md shadow-sm">
            {category}
          </span>
          {isBpomVerified && (
            <span className="bg-emerald-50 text-emerald-600 border border-emerald-100 text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-md shadow-sm flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
              BPOM
            </span>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="p-5 flex flex-col flex-grow border-t border-gray-50">
        <span className="text-xs font-bold tracking-wider text-gray-400 uppercase mb-1.5">{brand}</span>
        <h3 className="font-bold text-gray-900 leading-snug mb-3 group-hover:text-gray-600 transition-colors line-clamp-2">
          {name}
        </h3>
        <div className="mt-auto pt-4 flex items-center justify-between">
          <span className="font-bold text-lg text-gray-900">{formattedPrice}</span>
          <div className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center text-gray-400 group-hover:bg-gray-900 group-hover:border-gray-900 group-hover:text-white transition-all">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
          </div>
        </div>
      </div>
    </Link>
  );
}
