'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';
import { CloseIcon, FilterIcon, ShieldCheckIcon } from './ui/Icons';

interface FilterOption {
  id: string;
  name: string;
}

const SKIN_TYPES = [
  'Normal',
  'Kering',
  'Berminyak',
  'Kombinasi',
  'Sensitif',
  'Berjerawat',
  'Semua Jenis Kulit',
];

interface CatalogFilterProps {
  brands: FilterOption[];
  categories: FilterOption[];
  ingredients: FilterOption[];
  benefits: FilterOption[];
  currentParams: {
    q?: string;
    brandId?: string;
    categoryId?: string;
    ingredientId?: string;
    benefitId?: string;
    minPrice?: number;
    maxPrice?: number;
    bpom?: string;
    sort?: string;
    skinType?: string;
  };
}

export default function CatalogFilter({
  brands,
  categories,
  ingredients,
  benefits,
  currentParams,
}: CatalogFilterProps) {
  const router = useRouter();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [minPriceStr, setMinPriceStr] = useState(currentParams.minPrice?.toString() || '');
  const [maxPriceStr, setMaxPriceStr] = useState(currentParams.maxPrice?.toString() || '');

  const createQueryString = useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams();
      if (currentParams.q) params.set('q', currentParams.q);
      if (currentParams.brandId) params.set('brand', currentParams.brandId);
      if (currentParams.categoryId) params.set('category', currentParams.categoryId);
      if (currentParams.ingredientId) params.set('ingredient', currentParams.ingredientId);
      if (currentParams.benefitId) params.set('benefit', currentParams.benefitId);
      if (currentParams.skinType) params.set('skinType', currentParams.skinType);
      if (currentParams.minPrice !== undefined)
        params.set('minPrice', currentParams.minPrice.toString());
      if (currentParams.maxPrice !== undefined)
        params.set('maxPrice', currentParams.maxPrice.toString());
      if (currentParams.bpom) params.set('bpom', currentParams.bpom);
      if (currentParams.sort) params.set('sort', currentParams.sort);

      for (const [name, value] of Object.entries(updates)) {
        if (value === null || value === '') {
          params.delete(name);
        } else {
          params.set(name, value);
        }
      }
      return params.toString();
    },
    [currentParams]
  );

  const handleFilterChange = (key: string, value: string) => {
    router.push(`/products?${createQueryString({ [key]: value, page: '1' })}`);
  };

  const handlePriceApply = () => {
    router.push(
      `/products?${createQueryString({ minPrice: minPriceStr, maxPrice: maxPriceStr, page: '1' })}`
    );
  };

  const clearAll = () => {
    setMinPriceStr('');
    setMaxPriceStr('');
    router.push('/products');
  };

  const hasActiveFilters = Object.keys(currentParams).some(
    (k) => k !== 'q' && k !== 'sort' && currentParams[k as keyof typeof currentParams] !== undefined
  );

  const selectClass =
    'w-full px-3.5 py-2.5 bg-[#FAF8F4] border border-[#E7DFD2] rounded-xl text-sm text-[#1B1B19] focus:outline-none focus:ring-2 focus:ring-[#4A5D4B]/25 focus:border-[#4A5D4B] focus:bg-white cursor-pointer transition-colors';

  const renderFilterContent = () => (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between pb-3 border-b border-[#EFEAE0]">
        <div className="flex items-center gap-2">
          <FilterIcon className="w-4 h-4 text-[#4A5D4B]" />
          <h2 className="font-display text-sm font-bold text-[#1B1B19]">Filter & Urutkan</h2>
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearAll}
            className="text-xs font-semibold text-[#A3483F] hover:underline cursor-pointer"
          >
            Reset
          </button>
        )}
      </div>

      {/* Sort */}
      <div>
        <label className="block text-[10px] font-bold text-[#5E5C56] uppercase tracking-[0.16em] mb-2">
          Urutkan
        </label>
        <select
          value={currentParams.sort || 'relevance'}
          onChange={(e) => handleFilterChange('sort', e.target.value)}
          className={selectClass}
        >
          <option value="relevance">Relevansi & Terbaru</option>
          <option value="price_asc">Harga: Terendah</option>
          <option value="price_desc">Harga: Tertinggi</option>
          <option value="name_asc">Nama: A – Z</option>
        </select>
      </div>

      {/* BPOM Toggle */}
      <button
        type="button"
        onClick={() => handleFilterChange('bpom', currentParams.bpom === 'verified' ? '' : 'verified')}
        className={`w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
          currentParams.bpom === 'verified'
            ? 'bg-[#ECF1EC] border-[#CED9CF] text-[#364637]'
            : 'bg-[#FAF8F4] border-[#E7DFD2] text-[#1B1B19] hover:border-[#D0C6B4]'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <ShieldCheckIcon
            className={`w-4 h-4 shrink-0 ${
              currentParams.bpom === 'verified' ? 'text-[#364637]' : 'text-[#5E5C56]'
            }`}
          />
          <div>
            <span className="text-xs font-bold block">BPOM Verified</span>
            <span className="text-[11px] opacity-75">Hanya produk terdaftar</span>
          </div>
        </div>
        <div
          className={`w-9 h-5 rounded-full transition-colors p-0.5 shrink-0 ${
            currentParams.bpom === 'verified' ? 'bg-[#4A5D4B]' : 'bg-[#D6CBB8]'
          }`}
        >
          <div
            className={`w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
              currentParams.bpom === 'verified' ? 'translate-x-4' : 'translate-x-0'
            }`}
          />
        </div>
      </button>

      {/* Skin Type */}
      <div>
        <label className="block text-[10px] font-bold text-[#5E5C56] uppercase tracking-[0.16em] mb-2">
          Tipe Kulit
        </label>
        <div className="flex flex-wrap gap-1.5">
          {SKIN_TYPES.map((type) => {
            const active = currentParams.skinType === type;
            return (
              <button
                key={type}
                type="button"
                onClick={() => handleFilterChange('skinType', active ? '' : type)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1B1B19] text-[#FAF8F4] border-[#1B1B19]'
                    : 'bg-[#FAF8F4] text-[#5E5C56] border-[#E7DFD2] hover:border-[#C2B7A3] hover:text-[#1B1B19]'
                }`}
              >
                {type}
              </button>
            );
          })}
        </div>
      </div>

      {/* Category */}
      <div>
        <label className="block text-[10px] font-bold text-[#5E5C56] uppercase tracking-[0.16em] mb-2">
          Kategori
        </label>
        <select
          value={currentParams.categoryId || ''}
          onChange={(e) => handleFilterChange('category', e.target.value)}
          className={selectClass}
        >
          <option value="">Semua Kategori</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Brand */}
      <div>
        <label className="block text-[10px] font-bold text-[#5E5C56] uppercase tracking-[0.16em] mb-2">
          Brand
        </label>
        <select
          value={currentParams.brandId || ''}
          onChange={(e) => handleFilterChange('brand', e.target.value)}
          className={selectClass}
        >
          <option value="">Semua Brand</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      {/* Ingredient */}
      <div>
        <label className="block text-[10px] font-bold text-[#5E5C56] uppercase tracking-[0.16em] mb-2">
          Ingredients
        </label>
        <select
          value={currentParams.ingredientId || ''}
          onChange={(e) => handleFilterChange('ingredient', e.target.value)}
          className={selectClass}
        >
          <option value="">Semua Kandungan</option>
          {ingredients.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </select>
      </div>

      {/* Benefit / Skin Concern */}
      <div>
        <label className="block text-[10px] font-bold text-[#5E5C56] uppercase tracking-[0.16em] mb-2">
          Skin Concern / Manfaat
        </label>
        <select
          value={currentParams.benefitId || ''}
          onChange={(e) => handleFilterChange('benefit', e.target.value)}
          className={selectClass}
        >
          <option value="">Semua Manfaat</option>
          {benefits.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      {/* Price Range */}
      <div>
        <label className="block text-[10px] font-bold text-[#5E5C56] uppercase tracking-[0.16em] mb-2">
          Rentang Harga (IDR)
        </label>
        <div className="flex items-center gap-2 mb-2.5">
          <input
            type="number"
            placeholder="Min"
            value={minPriceStr}
            onChange={(e) => setMinPriceStr(e.target.value)}
            className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#E7DFD2] rounded-xl text-sm text-[#1B1B19] focus:outline-none focus:ring-2 focus:ring-[#4A5D4B]/25 focus:border-[#4A5D4B] focus:bg-white"
          />
          <span className="text-[#8A877F]">–</span>
          <input
            type="number"
            placeholder="Max"
            value={maxPriceStr}
            onChange={(e) => setMaxPriceStr(e.target.value)}
            className="w-full px-3 py-2 bg-[#FAF8F4] border border-[#E7DFD2] rounded-xl text-sm text-[#1B1B19] focus:outline-none focus:ring-2 focus:ring-[#4A5D4B]/25 focus:border-[#4A5D4B] focus:bg-white"
          />
        </div>
        <button
          type="button"
          onClick={handlePriceApply}
          className="w-full py-2.5 bg-[#1B1B19] text-[#FAF8F4] text-xs font-semibold rounded-xl hover:bg-[#4A5D4B] transition-colors cursor-pointer"
        >
          Terapkan Harga
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Filter Trigger */}
      <button
        type="button"
        onClick={() => setIsMobileOpen(true)}
        className="lg:hidden w-full mb-2 flex items-center justify-center gap-2 py-3.5 bg-white border border-[#E7DFD2] rounded-2xl shadow-xs text-sm font-semibold text-[#1B1B19]"
      >
        <FilterIcon className="w-4 h-4 text-[#4A5D4B]" />
        <span>Filter & Urutkan</span>
        {hasActiveFilters && <span className="w-2 h-2 rounded-full bg-[#4A5D4B]" />}
      </button>

      {/* Desktop Sidebar */}
      <div className="hidden lg:block bg-white p-5 rounded-[24px] border border-[#E7DFD2] shadow-xs sticky top-24">
        {renderFilterContent()}
      </div>

      {/* Glassmorphic Mobile Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#171816]/40 backdrop-blur-md lg:hidden">
          <div className="w-full max-w-[92vw] sm:max-w-sm glass-panel h-full overflow-y-auto shadow-2xl">
            <div className="sticky top-0 glass-nav z-10 px-5 py-4 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-[#171816]">Filter &amp; Urutkan</h2>
              <button
                type="button"
                onClick={() => setIsMobileOpen(false)}
                aria-label="Tutup filter"
                className="p-2 bg-white border border-[#E7DFD2] text-[#5E5C56] rounded-full hover:text-[#171816]"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 sm:p-6">{renderFilterContent()}</div>
          </div>
        </div>
      )}
    </>
  );
}
