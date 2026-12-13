'use client';

import { useEffect, useState } from 'react';
import {
  PROGRESS_TIME_PERIODS,
  TIME_PERIOD_LABELS,
  type ProgressTimePeriod,
} from '@/lib/skinProgress';
import { ChevronDownIcon, ChevronUpIcon, SearchIcon, TrashIcon } from '@/components/ui/Icons';

export type EditableProduct = {
  productId: string | null;
  name: string;
  brand?: string | null;
  category?: string | null;
  timeOfDay: ProgressTimePeriod;
  position: number;
  isCustom?: boolean;
};

export type EditableRoutine = Record<ProgressTimePeriod, EditableProduct[]>;

export const emptyRoutine = (): EditableRoutine => ({ morning: [], daytime: [], evening: [] });

const inputClass =
  'w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#1C1D1B] placeholder-[#868881] outline-none focus:border-[#556B57] focus:ring-2 focus:ring-[#556B57]/20 focus:bg-white transition-all';

export function normalizePositions(products: EditableProduct[]) {
  return products.map((product, position) => ({
    ...product,
    position,
    timeOfDay: product.timeOfDay,
  }));
}

export default function RoutineEditor({
  value,
  onChange,
  disabled = false,
  title = 'Produk yang benar-benar digunakan',
  description = 'Rutinitas terakhir dimuat otomatis. Perubahan di sini disimpan sebagai snapshot untuk pemeriksaan ini saja.',
}: {
  value: EditableRoutine;
  onChange: (next: EditableRoutine) => void;
  disabled?: boolean;
  title?: string;
  description?: string;
}) {
  const [period, setPeriod] = useState<ProgressTimePeriod>('morning');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<
    Array<{ id: string; name: string; brand: string; category: string }>
  >([]);
  const [customName, setCustomName] = useState('');
  const [customBrand, setCustomBrand] = useState('');
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSearching(true);
      fetch(`/api/skin-analysis/products?q=${encodeURIComponent(term)}`, {
        signal: controller.signal,
      })
        .then((response) => response.json())
        .then((data) => setResults(Array.isArray(data.products) ? data.products : []))
        .catch(() => {})
        .finally(() => setSearching(false));
    }, 280);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
      setSearching(false);
    };
  }, [query]);

  const updatePeriod = (target: ProgressTimePeriod, items: EditableProduct[]) => {
    onChange({ ...value, [target]: normalizePositions(items) });
  };

  const addCatalogProduct = (product: {
    id: string;
    name: string;
    brand: string;
    category: string;
  }) => {
    if (value[period].some((item) => item.productId === product.id)) {
      setQuery('');
      setResults([]);
      return;
    }
    updatePeriod(period, [
      ...value[period],
      {
        productId: product.id,
        name: product.name,
        brand: product.brand,
        category: product.category,
        timeOfDay: period,
        position: value[period].length,
        isCustom: false,
      },
    ]);
    setQuery('');
    setResults([]);
  };

  const addCustomProduct = () => {
    const name = customName.trim();
    if (!name) return;
    updatePeriod(period, [
      ...value[period],
      {
        productId: null,
        name: name.slice(0, 140),
        brand: customBrand.trim().slice(0, 100) || 'Produk pribadi',
        category: 'Custom',
        timeOfDay: period,
        position: value[period].length,
        isCustom: true,
      },
    ]);
    setCustomName('');
    setCustomBrand('');
  };

  const removeProduct = (target: ProgressTimePeriod, index: number) =>
    updatePeriod(
      target,
      value[target].filter((_, i) => i !== index)
    );

  const moveProduct = (target: ProgressTimePeriod, index: number, direction: -1 | 1) => {
    const items = [...value[target]];
    const next = index + direction;
    if (next < 0 || next >= items.length) return;
    [items[index], items[next]] = [items[next], items[index]];
    updatePeriod(target, items);
  };

  const changePeriod = (from: ProgressTimePeriod, index: number, to: ProgressTimePeriod) => {
    if (from === to) return;
    const product = value[from][index];
    const remaining = value[from].filter((_, i) => i !== index);
    const targetItems =
      product.productId && value[to].some((item) => item.productId === product.productId)
        ? value[to]
        : [...value[to], { ...product, timeOfDay: to }];
    onChange({
      ...value,
      [from]: normalizePositions(remaining),
      [to]: normalizePositions(targetItems),
    });
  };

  const totalProducts = PROGRESS_TIME_PERIODS.reduce((total, key) => total + value[key].length, 0);

  return (
    <section className="rounded-[24px] border border-[#E8E3D9] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display font-bold text-base text-[#1C1D1B]">{title}</h3>
          <p className="mt-1 max-w-2xl text-xs text-[#5C5E58]">{description}</p>
        </div>
        <span className="rounded-full bg-[#EAF0E9] border border-[#CFDCD0] px-3 py-1 font-mono text-xs font-semibold text-[#3E5040]">
          {totalProducts} produk
        </span>
      </div>

      {/* Period Selector Tabs */}
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        {PROGRESS_TIME_PERIODS.map((key) => (
          <button
            key={key}
            type="button"
            disabled={disabled}
            onClick={() => setPeriod(key)}
            className={`rounded-2xl border px-4 py-2.5 text-left text-xs sm:text-sm font-semibold transition cursor-pointer ${
              period === key
                ? 'border-[#556B57] bg-[#EAF0E9] text-[#3E5040]'
                : 'border-[#E8E3D9] bg-[#FAF8F5] text-[#5C5E58] hover:border-[#CFC7B8]'
            }`}
          >
            <span>{TIME_PERIOD_LABELS[key]}</span>
            <span className="ml-1.5 font-mono text-xs opacity-75">({value[key].length})</span>
          </button>
        ))}
      </div>

      {/* Catalog Search */}
      <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto]">
        <div className="relative">
          <SearchIcon className="w-4 h-4 text-[#868881] absolute left-3.5 top-3" />
          <input
            className={`${inputClass} pl-10`}
            value={query}
            disabled={disabled}
            onChange={(event) => {
              setQuery(event.target.value);
              if (event.target.value.trim().length < 2) setResults([]);
            }}
            placeholder={`Cari produk katalog untuk ${TIME_PERIOD_LABELS[period].toLowerCase()}…`}
          />
          {searching && (
            <span className="absolute right-3.5 top-3 text-xs text-[#868881]">Mencari…</span>
          )}
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={() => document.getElementById('custom-product-name')?.focus()}
          className="rounded-xl border border-[#E8E3D9] bg-[#FAF8F5] px-4 py-2.5 text-xs font-semibold text-[#1C1D1B] hover:bg-[#F3EFE8] cursor-pointer"
        >
          + Produk Pribadi
        </button>
      </div>

      {results.length > 0 && (
        <ul className="mt-2 max-h-52 overflow-y-auto rounded-2xl border border-[#E8E3D9] bg-white shadow-sm divide-y divide-[#EFECE4]">
          {results.map((product) => (
            <li key={product.id}>
              <button
                type="button"
                disabled={disabled}
                onClick={() => addCatalogProduct(product)}
                className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm hover:bg-[#EAF0E9]/50 transition-colors cursor-pointer"
              >
                <span>
                  <b className="text-[#1C1D1B]">{product.name}</b>
                  <span className="block text-xs text-[#5C5E58]">
                    {product.brand} · {product.category}
                  </span>
                </span>
                <span className="text-xs font-semibold text-[#3E5040]">Tambah</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Custom Product Inputs */}
      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <input
          id="custom-product-name"
          className={inputClass}
          value={customName}
          disabled={disabled}
          onChange={(event) => setCustomName(event.target.value)}
          placeholder="Nama produk pribadi / di luar katalog"
        />
        <input
          className={inputClass}
          value={customBrand}
          disabled={disabled}
          onChange={(event) => setCustomBrand(event.target.value)}
          placeholder="Brand (opsional)"
        />
        <button
          type="button"
          disabled={disabled || !customName.trim()}
          onClick={addCustomProduct}
          className="rounded-xl bg-[#1C1D1B] px-4 py-2.5 text-xs font-semibold text-[#FAF8F5] hover:bg-[#3E5040] disabled:opacity-40 transition-colors cursor-pointer"
        >
          Tambah ke {TIME_PERIOD_LABELS[period]}
        </button>
      </div>

      {/* Period Columns */}
      <div className="mt-5 grid gap-3 lg:grid-cols-3">
        {PROGRESS_TIME_PERIODS.map((key) => (
          <div key={key} className="rounded-2xl bg-[#FAF8F5] border border-[#E8E3D9] p-3.5">
            <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#5C5E58]">
              {TIME_PERIOD_LABELS[key]}
            </h4>
            {value[key].length ? (
              <ol className="mt-2.5 space-y-2">
                {value[key].map((product, index) => (
                  <li
                    key={`${product.productId || 'custom'}-${index}`}
                    className="rounded-xl border border-[#E8E3D9] bg-white p-2.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="min-w-0">
                        <b className="block truncate text-[#1C1D1B]">
                          {index + 1}. {product.name}
                        </b>
                        <span className="block truncate text-[#5C5E58] mt-0.5">
                          {product.brand || 'Tanpa brand'}
                          {product.category ? ` · ${product.category}` : ''}
                          {product.isCustom ? ' · Custom' : ''}
                        </span>
                      </span>
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => removeProduct(key, index)}
                        aria-label={`Hapus ${product.name}`}
                        className="shrink-0 p-1 text-[#868881] hover:text-[#A3483F] cursor-pointer"
                      >
                        <TrashIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={disabled || index === 0}
                        onClick={() => moveProduct(key, index, -1)}
                        className="rounded-lg border border-[#E8E3D9] bg-[#FAF8F5] p-1 disabled:opacity-30 hover:bg-[#F3EFE8] cursor-pointer"
                        aria-label="Naikkan urutan"
                      >
                        <ChevronUpIcon className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={disabled || index === value[key].length - 1}
                        onClick={() => moveProduct(key, index, 1)}
                        className="rounded-lg border border-[#E8E3D9] bg-[#FAF8F5] p-1 disabled:opacity-30 hover:bg-[#F3EFE8] cursor-pointer"
                        aria-label="Turunkan urutan"
                      >
                        <ChevronDownIcon className="w-3.5 h-3.5" />
                      </button>
                      <select
                        disabled={disabled}
                        value={key}
                        onChange={(event) =>
                          changePeriod(key, index, event.target.value as ProgressTimePeriod)
                        }
                        className="rounded-lg border border-[#E8E3D9] bg-[#FAF8F5] px-2 py-1 text-[11px] text-[#5C5E58]"
                      >
                        {PROGRESS_TIME_PERIODS.map((target) => (
                          <option key={target} value={target}>
                            Pindah ke {TIME_PERIOD_LABELS[target]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-3 text-xs text-[#868881]">Belum ada produk.</p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
