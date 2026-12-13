'use client';

import { useState } from 'react';
import { BottlePlaceholderIcon } from './ui/Icons';

export default function ProductImage({
  imageUrl,
  alt,
  className = 'max-h-full max-w-full w-auto h-auto object-contain mix-blend-multiply',
}: {
  imageUrl?: string | null;
  alt: string;
  className?: string;
}) {
  const [imgError, setImgError] = useState(false);

  if (!imageUrl || imgError) {
    return (
      <div className="flex flex-col items-center justify-center text-[#BEB6A7] gap-2">
        <BottlePlaceholderIcon className="w-16 h-16 sm:w-20 sm:h-20" strokeWidth={1.2} />
        <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#8E887B]">
          No Image
        </span>
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt={alt}
      onError={() => setImgError(true)}
      className={className}
    />
  );
}
