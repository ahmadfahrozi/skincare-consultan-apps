'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';

interface Product {
  id: string;
  name: string;
  barcode: string;
  bpomStatus: string;
  brand: { name: string };
  category: { name: string };
}

function ProductsContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [products, setProducts] = useState<Product[]>([]);
  const [brands, setBrands] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  
  const [isLoading, setIsLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  
  // Filters
  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState(searchParams.get('brand') || '');
  const [categoryFilter, setCategoryFilter] = useState(searchParams.get('category') || '');
  const [ingredientFilter, setIngredientFilter] = useState(searchParams.get('ingredient') || '');
  const [benefitFilter, setBenefitFilter] = useState(searchParams.get('benefit') || '');
  const [sortFilter, setSortFilter] = useState('desc');

  // Pagination
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // Load filter options on mount
  useEffect(() => {
    Promise.all([
      fetch('/api/admin/brands').then(r => r.json()),
      fetch('/api/admin/categories').then(r => r.json())
    ]).then(([b, c]) => {
      // API returns paginated obj: { data, total, page... }
      if (b && b.data) setBrands(b.data);
      else if (Array.isArray(b)) setBrands(b);
      
      if (c && c.data) setCategories(c.data);
      else if (Array.isArray(c)) setCategories(c);
    }).catch(console.error);
  }, []);

  const fetchProducts = async (currentPage = 1) => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (brandFilter) params.append('brand', brandFilter);
      if (categoryFilter) params.append('category', categoryFilter);
      if (ingredientFilter) params.append('ingredient', ingredientFilter);
      if (benefitFilter) params.append('benefit', benefitFilter);
      if (sortFilter) params.append('sort', sortFilter);
      params.append('page', currentPage.toString());

      const res = await fetch(`/api/admin/products?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setProducts(json.data || []);
        setTotalPages(json.totalPages || 1);
        setTotal(json.total || 0);
        setPage(json.page || 1);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  // Re-fetch on filter change or page change
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProducts(page);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, brandFilter, categoryFilter, ingredientFilter, benefitFilter, sortFilter, page]);

  // When filters change, reset to page 1 (but skip initial mount)
  useEffect(() => {
    setPage(1);
  }, [search, brandFilter, categoryFilter, ingredientFilter, benefitFilter, sortFilter]);

  const handleDelete = async (id: string) => {
    if (!confirm('Yakin ingin menghapus produk ini?')) return;
    try {
      const res = await fetch(`/api/admin/products/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Gagal menghapus produk');
      setSelectedIds(prev => {
        const newSet = new Set(prev);
        newSet.delete(id);
        return newSet;
      });
      fetchProducts(page);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(new Set(products.map(p => p.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectRow = (id: string, checked: boolean) => {
    const newSet = new Set(selectedIds);
    if (checked) newSet.add(id);
    else newSet.delete(id);
    setSelectedIds(newSet);
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Yakin ingin menghapus ${selectedIds.size} produk terpilih?`)) return;
    
    try {
      const res = await fetch('/api/admin/products', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: Array.from(selectedIds) })
      });
      if (!res.ok) throw new Error('Gagal menghapus produk terpilih');
      
      setSelectedIds(new Set());
      fetchProducts(page);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const clearFilters = () => {
    setBrandFilter('');
    setCategoryFilter('');
    setIngredientFilter('');
    setBenefitFilter('');
    setSearch('');
    setPage(1);
    router.replace('/admin/products');
  };

  const getBpomBadge = (status: string) => {
    switch(status) {
      case 'verified': return <span className="px-2 py-1 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-md text-xs font-bold uppercase tracking-wider">Terverifikasi</span>;
      case 'unverified': return <span className="px-2 py-1 bg-gray-100 text-gray-600 border border-gray-200 rounded-md text-xs font-bold uppercase tracking-wider">Belum Diverifikasi</span>;
      case 'not_found': return <span className="px-2 py-1 bg-red-50 text-red-700 border border-red-100 rounded-md text-xs font-bold uppercase tracking-wider">Tidak Ditemukan</span>;
      default: return null;
    }
  };

  const isFiltered = ingredientFilter || benefitFilter;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Manajemen Produk</h2>
          <p className="text-gray-500 mt-1">Kelola katalog produk skincare utama.</p>
        </div>
        <div className="flex gap-2">
          {selectedIds.size > 0 && (
            <button onClick={handleBulkDelete} className="bg-red-50 text-red-600 hover:bg-red-100 border border-red-100 px-5 py-2.5 rounded-full font-medium transition-colors flex items-center gap-2 shadow-sm mr-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
              Hapus Terpilih ({selectedIds.size})
            </button>
          )}
          <Link href="/admin/products/import" className="bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 px-5 py-2.5 rounded-full font-medium transition-colors flex items-center gap-2 shadow-sm">
            <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
            Import Excel
          </Link>
          <Link href="/admin/products/new" className="bg-gray-900 hover:bg-gray-800 text-white px-5 py-2.5 rounded-full font-medium transition-colors flex items-center gap-2 shadow-sm">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
            Tambah Produk
          </Link>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden flex flex-col">
        <div className="p-4 border-b border-gray-50 bg-gray-50/50 flex flex-col md:flex-row gap-3">
          <input
            type="text"
            placeholder="Cari produk..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-900 focus:border-transparent outline-none transition-all text-sm"
          />
          <select 
            value={brandFilter} 
            onChange={(e) => setBrandFilter(e.target.value)}
            className="w-full md:w-40 px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none text-sm bg-white"
          >
            <option value="">Semua Brand</option>
            {brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select 
            value={categoryFilter} 
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full md:w-40 px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none text-sm bg-white"
          >
            <option value="">Semua Kategori</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select 
            value={sortFilter} 
            onChange={(e) => setSortFilter(e.target.value)}
            className="w-full md:w-40 px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none text-sm bg-white"
          >
            <option value="desc">Terbaru</option>
            <option value="asc">Terlama</option>
          </select>
          
          {isFiltered && (
            <button 
              onClick={clearFilters}
              className="text-sm font-medium text-red-600 hover:text-red-800 transition-colors flex items-center justify-center md:justify-start"
            >
              Hapus Filter
            </button>
          )}
        </div>
        
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="p-8 text-center text-gray-500">Loading...</div>
          ) : (
            <table className="w-full text-left">
              <thead className="bg-white border-b border-gray-100">
                <tr>
                  <th className="px-6 py-4 w-12">
                    <input 
                      type="checkbox" 
                      className="rounded border-gray-300 text-gray-900 focus:ring-gray-900"
                      checked={products.length > 0 && selectedIds.size === products.length}
                      onChange={handleSelectAll}
                    />
                  </th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider w-16">No</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Info Produk</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Kategori</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Status BPOM</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {products.map((product, index) => (
                  <tr key={product.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <input 
                        type="checkbox" 
                        className="rounded border-gray-300 text-gray-900 focus:ring-gray-900"
                        checked={selectedIds.has(product.id)}
                        onChange={(e) => handleSelectRow(product.id, e.target.checked)}
                      />
                    </td>
                    <td className="px-6 py-4 text-sm font-medium text-gray-500">
                      {(page - 1) * 10 + index + 1}
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-sm font-bold text-gray-900">{product.name}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">{product.brand.name}</span>
                        <span className="text-xs text-gray-400">|</span>
                        <span className="text-xs font-mono text-gray-500">{product.barcode || '-'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">{product.category.name}</td>
                    <td className="px-6 py-4">{getBpomBadge(product.bpomStatus)}</td>
                    <td className="px-6 py-4 text-right space-x-2 whitespace-nowrap">
                      <Link href={`/admin/products/${product.id}/edit`} className="inline-block text-blue-600 hover:text-blue-800 text-sm font-medium px-3 py-1.5 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors">Edit</Link>
                      <button onClick={() => handleDelete(product.id)} className="text-red-600 hover:text-red-800 text-sm font-medium px-3 py-1.5 bg-red-50 hover:bg-red-100 rounded-lg transition-colors">Hapus</button>
                    </td>
                  </tr>
                ))}
                {products.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-gray-500">
                      <div className="flex flex-col items-center justify-center">
                        <svg className="w-12 h-12 mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" /></svg>
                        Tidak ada produk ditemukan.
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Controls */}
        {!isLoading && totalPages > 1 && (
          <div className="p-4 border-t border-gray-50 bg-gray-50/30 flex items-center justify-between">
            <span className="text-sm text-gray-500">
              Menampilkan {(page - 1) * 10 + 1} - {Math.min(page * 10, total)} dari {total} produk
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
                className="px-3 py-1.5 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Sebelumnya
              </button>
              <button
                disabled={page === totalPages}
                onClick={() => setPage(page + 1)}
                className="px-3 py-1.5 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                Selanjutnya
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-500">Loading...</div>}>
      <ProductsContent />
    </Suspense>
  );
}
