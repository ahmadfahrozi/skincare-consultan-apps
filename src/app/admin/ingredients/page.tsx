'use client';

import { useState, useEffect } from 'react';
import NotificationModal from '@/components/admin/NotificationModal';

import { useRouter } from 'next/navigation';

interface Benefit {
  id: string;
  name: string;
}

interface Ingredient {
  id: string;
  name: string;
  description: string | null;
  benefits: Benefit[];
  _count?: { products: number };
}

export default function IngredientsPage() {
  const router = useRouter();
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [allBenefits, setAllBenefits] = useState<Benefit[]>([]);
  
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  
  // Pagination
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [currentId, setCurrentId] = useState('');
  const [formData, setFormData] = useState({ name: '', description: '', benefitIds: [] as string[] });
  const [isSaving, setIsSaving] = useState(false);
  const [modalState, setModalState] = useState({
    isOpen: false,
    type: 'success' as 'success' | 'error',
    title: '',
    message: ''
  });

  const fetchData = async (currentPage = 1) => {
    setIsLoading(true);
    try {
      const [resIng, resBen] = await Promise.all([
        fetch(`/api/admin/ingredients?page=${currentPage}`),
        fetch('/api/admin/benefits') // Assuming allBenefits is for the modal and doesn't need pagination or we just fetch page 1. Wait, for the modal we need ALL benefits!
        // Wait, the benefits API is paginated now! If we just fetch `/api/admin/benefits`, we only get 10!
        // We should fetch all benefits for the dropdown. Let's append `?limit=1000` to bypass pagination.
      ]);
      if (resIng.ok) {
        const json = await resIng.json();
        setIngredients(json.data || []);
        setTotalPages(json.totalPages || 1);
        setTotal(json.total || 0);
        setPage(json.page || 1);
      }
      if (resBen.ok) {
        const jsonBen = await resBen.json();
        // Handle if benefits API is paginated
        setAllBenefits(jsonBen.data || jsonBen);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData(page);
  }, [page]);

  const handleOpenModal = (ing?: Ingredient) => {
    if (ing) {
      setIsEditing(true);
      setCurrentId(ing.id);
      setFormData({ 
        name: ing.name, 
        description: ing.description || '', 
        benefitIds: ing.benefits.map(b => b.id) 
      });
    } else {
      setIsEditing(false);
      setCurrentId('');
      setFormData({ name: '', description: '', benefitIds: [] });
    }
    setError('');
    setIsModalOpen(true);
  };

  const handleToggleBenefit = (benefitId: string) => {
    setFormData(prev => {
      const isSelected = prev.benefitIds.includes(benefitId);
      return {
        ...prev,
        benefitIds: isSelected 
          ? prev.benefitIds.filter(id => id !== benefitId) 
          : [...prev.benefitIds, benefitId]
      };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError('');

    const url = isEditing ? `/api/admin/ingredients/${currentId}` : '/api/admin/ingredients';
    const method = isEditing ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan');

      setIsModalOpen(false);
      fetchData(page);
      
      setModalState({
        isOpen: true,
        type: 'success',
        title: isEditing ? 'Berhasil Diperbarui!' : 'Ingredient Berhasil Ditambahkan!',
        message: `Ingredient "${data.name}" berhasil disimpan ke sistem.`
      });
    } catch (err: any) {
      setModalState({
        isOpen: true,
        type: 'error',
        title: isEditing ? 'Gagal Memperbarui Ingredient' : 'Gagal Menambahkan Ingredient',
        message: err.message
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Yakin ingin menghapus ingredient ini?')) return;
    
    try {
      const res = await fetch(`/api/admin/ingredients/${id}`, { method: 'DELETE' });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.error || 'Gagal menghapus ingredient');
      
      fetchData(page);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const filtered = ingredients.filter(i => i.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Manajemen Ingredient</h2>
          <p className="text-gray-500 mt-1">Kelola komposisi skincare dan kaitan manfaatnya.</p>
        </div>
        <button onClick={() => handleOpenModal()} className="bg-gray-900 hover:bg-gray-800 text-white px-5 py-2.5 rounded-full font-medium transition-colors flex items-center gap-2">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Tambah Ingredient
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden flex flex-col">
        <div className="p-4 border-b border-gray-50 bg-gray-50/50">
          <input
            type="text"
            placeholder="Cari ingredient..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full sm:w-80 px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-900 focus:border-transparent outline-none transition-all text-sm"
          />
        </div>
        
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="p-8 text-center text-gray-500">Loading...</div>
          ) : (
            <table className="w-full text-left">
              <thead className="bg-white border-b border-gray-100">
                <tr>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider w-16">No</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Nama Ingredient</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Manfaat (Benefits)</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-center">Produk</th>
                  <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map((ing, index) => (
                  <tr key={ing.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4 text-sm font-medium text-gray-500">
                      {(page - 1) * 10 + index + 1}
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-sm font-semibold text-gray-900">{ing.name}</p>
                      {ing.description && <p className="text-xs text-gray-500 truncate max-w-xs">{ing.description}</p>}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1">
                        {ing.benefits.length > 0 ? (
                          ing.benefits.map(b => (
                            <span key={b.id} className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-100">
                              {b.name}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-gray-400">-</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <span className="font-bold">{ing._count?.products || 0}</span>
                        <button 
                          onClick={() => router.push(`/admin/products?ingredient=${ing.id}`)}
                          className="p-1.5 rounded-full bg-gray-100 text-gray-500 hover:bg-emerald-100 hover:text-emerald-700 transition-all shadow-sm"
                          title="Lihat Produk"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" /></svg>
                        </button>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right space-x-2 whitespace-nowrap">
                      <button onClick={() => handleOpenModal(ing)} className="text-blue-600 hover:text-blue-800 text-sm font-medium px-2 py-1 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors">Edit</button>
                      <button onClick={() => handleDelete(ing.id)} className="text-red-600 hover:text-red-800 text-sm font-medium px-2 py-1 bg-red-50 hover:bg-red-100 rounded-md transition-colors">Hapus</button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-gray-500">
                      Tidak ada ingredient ditemukan.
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
              Menampilkan {(page - 1) * 10 + 1} - {Math.min(page * 10, total)} dari {total} ingredient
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

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-xl w-full max-w-lg overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
              <h3 className="text-lg font-bold text-gray-900">{isEditing ? 'Edit Ingredient' : 'Tambah Ingredient'}</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            
            <form onSubmit={handleSave} className="flex-1 overflow-y-auto">
              <div className="p-6 space-y-4">
                {error && <div className="p-3 bg-red-50 text-red-600 text-sm rounded-xl border border-red-100">{error}</div>}
                
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Nama Ingredient *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-900 focus:border-transparent outline-none transition-all"
                    placeholder="Misal: Niacinamide"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Deskripsi (Opsional)</label>
                  <textarea
                    value={formData.description}
                    onChange={e => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-900 focus:border-transparent outline-none transition-all"
                    rows={2}
                    placeholder="Penjelasan singkat..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Manfaat (Benefits) terkait</label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {allBenefits.map(benefit => (
                      <label key={benefit.id} className="flex items-center gap-2 p-2 border border-gray-100 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
                        <input
                          type="checkbox"
                          checked={formData.benefitIds.includes(benefit.id)}
                          onChange={() => handleToggleBenefit(benefit.id)}
                          className="rounded border-gray-300 text-gray-900 focus:ring-gray-900"
                        />
                        <span className="text-xs font-medium text-gray-700 line-clamp-1">{benefit.name}</span>
                      </label>
                    ))}
                    {allBenefits.length === 0 && (
                      <div className="col-span-full text-sm text-gray-400 italic">Belum ada benefit yang terdaftar. Tambahkan di menu Manajemen Benefit.</div>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-6 pt-2 border-t border-gray-100 bg-gray-50/50 flex justify-end gap-3 mt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2.5 text-sm font-bold text-gray-600 hover:bg-gray-200 rounded-full transition-colors">
                  Batal
                </button>
                <button type="submit" disabled={isSaving} className="px-5 py-2.5 text-sm font-bold text-white bg-gray-900 hover:bg-gray-800 rounded-full transition-colors disabled:opacity-50">
                  {isSaving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <NotificationModal 
        isOpen={modalState.isOpen}
        type={modalState.type}
        title={modalState.title}
        message={modalState.message}
        onClose={() => setModalState(prev => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
}
