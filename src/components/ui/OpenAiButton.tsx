'use client';

import React from 'react';
import { SparklesIcon } from './Icons';

interface OpenAiButtonProps {
  prompt?: string;
  label?: string;
  className?: string;
}

export default function OpenAiButton({
  prompt,
  label = 'Tanya AI tentang produk ini',
  className = '',
}: OpenAiButtonProps) {
  const handleClick = () => {
    window.dispatchEvent(
      new CustomEvent('skincheck:open-ai', {
        detail: { prompt },
      })
    );
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`inline-flex items-center justify-center gap-2 rounded-2xl border border-[#CFDCD0] bg-[#EAF0E9] px-5 py-3.5 text-sm font-semibold text-[#3E5040] transition-all hover:bg-[#DFEBDE] hover:border-[#B9CEBB] active:scale-[0.99] cursor-pointer ${className}`}
    >
      <SparklesIcon className="w-4 h-4" />
      <span>{label}</span>
    </button>
  );
}
