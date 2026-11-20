'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';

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
  'Semua Jenis Kulit'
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

export default function CatalogFilter({ brands, categories, ingredients, benefits, currentParams }: CatalogFilterProps) {
  const router = useRouter();
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  // Local state for immediate form UI
  const [minPriceStr, setMinPriceStr] = useState(currentParams.minPrice?.toString() || '');
  const [maxPriceStr, setMaxPriceStr] = useState(currentParams.maxPrice?.toString() || '');

  const createQueryString = useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams();
      // Keep existing
      if (currentParams.q) params.set('q', currentParams.q);
      if (currentParams.brandId) params.set('brand', currentParams.brandId);
      if (currentParams.categoryId) params.set('category', currentParams.categoryId);
      if (currentParams.ingredientId) params.set('ingredient', currentParams.ingredientId);
      if (currentParams.benefitId) params.set('benefit', currentParams.benefitId);
      if (currentParams.skinType) params.set('skinType', currentParams.skinType);
      if (currentParams.minPrice) params.set('minPrice', currentParams.minPrice.toString());
      if (currentParams.maxPrice) params.set('maxPrice', currentParams.maxPrice.toString());
      if (currentParams.bpom) params.set('bpom', currentParams.bpom);
      if (currentParams.sort) params.set('sort', currentParams.sort);

      // Apply updates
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
    router.push(`/products?${createQueryString({ minPrice: minPriceStr, maxPrice: maxPriceStr, page: '1' })}`);
  };

  const clearAll = () => {
    router.push('/products');
  };

  const hasActiveFilters = Object.keys(currentParams).some(
    k => k !== 'q' && k !== 'sort' && currentParams[k as keyof typeof currentParams] !== undefined
  );

  const renderFilterContent = () => (
    <div className="flex flex-col gap-8">
      {/* Sorting */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">Urutkan</h3>
          {hasActiveFilters && (
            <button onClick={clearAll} className="text-xs font-bold text-red-500 hover:text-red-700">
              Hapus Filter
            </button>
          )}
        </div>
        <select
          value={currentParams.sort || 'relevance'}
          onChange={(e) => handleFilterChange('sort', e.target.value)}
          className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 cursor-pointer"
        >
          <option value="relevance">Relevansi</option>
          <option value="price_asc">Harga: Rendah ke Tinggi</option>
          <option value="price_desc">Harga: Tinggi ke Rendah</option>
          <option value="name_asc">Nama: A - Z</option>
        </select>
      </div>

      {/* BPOM Verification Filter */}
      <div>
        <label className="flex items-center gap-3 cursor-pointer group">
          <div className="relative flex items-center justify-center w-5 h-5 border-2 border-gray-200 rounded group-hover:border-emerald-500 transition-colors">
            <input 
              type="checkbox" 
              className="peer sr-only"
              checked={currentParams.bpom === 'verified'}
              onChange={(e) => handleFilterChange('bpom', e.target.checked ? 'verified' : '')}
            />
            {currentParams.bpom === 'verified' && (
               <svg className="w-3.5 h-3.5 text-emerald-600 pointer-events-none absolute" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
            )}
          </div>
          <span className="text-sm font-medium text-gray-700 select-none">BPOM Verified Only</span>
        </label>
      </div>

      <div className="w-full h-px bg-gray-100"></div>

      {/* Tipe Kulit (Skin Type) Filter */}
      <div>
        <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-4">Tipe Kulit</h3>
        <select
          value={currentParams.skinType || ''}
          onChange={(e) => handleFilterChange('skinType', e.target.value)}
          className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
        >
          <option value="">Semua Tipe Kulit</option>
          {SKIN_TYPES.map((type) => (
            <option key={type} value={type}>{type}</option>
          ))}
        </select>
      </div>

      {/* Category */}
      <div>
        <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-4">Kategori</h3>
        <select
          value={currentParams.categoryId || ''}
          onChange={(e) => handleFilterChange('category', e.target.value)}
          className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
        >
          <option value="">Semua Kategori</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      {/* Brand */}
      <div>
        <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-4">Brand</h3>
        <select
          value={currentParams.brandId || ''}
          onChange={(e) => handleFilterChange('brand', e.target.value)}
          className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
        >
          <option value="">Semua Brand</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
      </div>

      {/* Ingredient */}
      <div>
        <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-4">Kandungan (Ingredient)</h3>
        <select
          value={currentParams.ingredientId || ''}
          onChange={(e) => handleFilterChange('ingredient', e.target.value)}
          className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
        >
          <option value="">Semua Kandungan</option>
          {ingredients.map((i) => (
            <option key={i.id} value={i.id}>{i.name}</option>
          ))}
        </select>
      </div>

      {/* Benefit */}
      <div>
        <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-4">Manfaat (Benefit)</h3>
        <select
          value={currentParams.benefitId || ''}
          onChange={(e) => handleFilterChange('benefit', e.target.value)}
          className="w-full px-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
        >
          <option value="">Semua Manfaat</option>
          {benefits.map((b) => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>
      </div>

      {/* Price Range */}
      <div>
        <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-4">Rentang Harga</h3>
        <div className="flex items-center gap-2 mb-3">
          <input
            type="number"
            placeholder="Min"
            value={minPriceStr}
            onChange={(e) => setMinPriceStr(e.target.value)}
            className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <span className="text-gray-400">-</span>
          <input
            type="number"
            placeholder="Max"
            value={maxPriceStr}
            onChange={(e) => setMaxPriceStr(e.target.value)}
            className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <button
          onClick={handlePriceApply}
          className="w-full py-2 bg-gray-50 text-gray-900 text-sm font-semibold rounded-lg hover:bg-gray-100 transition-colors border border-gray-200"
        >
          Terapkan
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Filter Button */}
      <button 
        onClick={() => setIsMobileOpen(true)}
        className="lg:hidden w-full mb-6 flex items-center justify-center gap-2 py-3.5 bg-white border border-gray-200 rounded-xl shadow-sm text-sm font-semibold text-gray-900"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12v.01M12 4v4m0 8v4m4-12v.01M16 4v4m0 8v4M8 12v.01M8 4v4m0 8v4" /></svg>
        Filters & Sort {hasActiveFilters && <span className="w-2 h-2 rounded-full bg-emerald-500"></span>}
      </button>

      {/* Desktop Sidebar */}
      <div className="hidden lg:block bg-white p-6 rounded-3xl border border-gray-100 shadow-sm sticky top-28">
        {renderFilterContent()}
      </div>

      {/* Mobile Modal (Bottom Sheet style) */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-gray-900/40 backdrop-blur-sm lg:hidden animate-in fade-in">
          <div className="w-full max-w-sm bg-white h-full overflow-y-auto animate-in slide-in-from-right-full duration-300">
            <div className="sticky top-0 bg-white z-10 px-6 py-5 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">Filters & Sort</h2>
              <button 
                onClick={() => setIsMobileOpen(false)}
                className="p-2 bg-gray-50 text-gray-500 rounded-full hover:text-gray-900 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="p-6">
              {renderFilterContent()}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
