'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import NotificationModal from '@/components/admin/NotificationModal';

interface ProductFormProps {
  initialData?: any;
  isEditing?: boolean;
}

const SKIN_TYPES = [
  'Normal', 'Kering', 'Berminyak', 'Kombinasi', 'Sensitif', 'Berjerawat', 'Semua Jenis Kulit'
];

export default function ProductForm({ initialData, isEditing = false }: ProductFormProps) {
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [modalState, setModalState] = useState({
    isOpen: false,
    type: 'success' as 'success' | 'error',
    title: '',
    message: ''
  });
  
  // Data Options
  const [brands, setBrands] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [ingredients, setIngredients] = useState<any[]>([]);
  const [ingredientSearch, setIngredientSearch] = useState('');
  
  // Form State
  const [formData, setFormData] = useState({
    name: initialData?.name || '',
    barcode: initialData?.barcode || '',
    brandId: initialData?.brandId || '',
    categoryId: initialData?.categoryId || '',
    description: initialData?.description || '',
    size: initialData?.size || '',
    imageUrl: initialData?.imageUrl || '',
    purchaseUrl: initialData?.purchaseUrl || '',
    price: initialData?.price || '',
    skinTypes: initialData?.skinTypes?.length ? initialData.skinTypes : ['Normal'],
    ingredientIds: initialData?.ingredients?.map((i: any) => i.ingredientId) || [],
    bpomStatus: initialData?.bpomStatus || 'verified',
    bpomNumber: initialData?.bpomNumber || '',
    bpomUrl: initialData?.bpomUrl || '',
  });

  useEffect(() => {
    Promise.all([
      fetch('/api/admin/brands?limit=all').then(r => r.json()),
      fetch('/api/admin/categories?limit=all').then(r => r.json()),
      fetch('/api/admin/ingredients?limit=all').then(r => r.json())
    ]).then(([b, c, i]) => {
      if (b && b.data) setBrands(b.data);
      else if (Array.isArray(b)) setBrands(b);

      if (c && c.data) setCategories(c.data);
      else if (Array.isArray(c)) setCategories(c);

      if (i && i.data) setIngredients(i.data);
      else if (Array.isArray(i)) setIngredients(i);
    }).catch(console.error);
  }, []);

  const selectedIngredients = ingredients.filter(ingredient => formData.ingredientIds.includes(ingredient.id));
  const filteredIngredients = ingredients.filter(ingredient => {
    const query = ingredientSearch.trim().toLocaleLowerCase();
    if (!query) return true;
    const searchable = [ingredient.name, ingredient.inciName, ...(ingredient.aliases || [])].filter(Boolean).join(' ').toLocaleLowerCase();
    return searchable.includes(query);
  });

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSkinTypeToggle = (type: string) => {
    setFormData(prev => {
      let newTypes = [...prev.skinTypes];
      if (type === 'Semua Jenis Kulit') {
        newTypes = newTypes.includes(type) ? [] : [type];
      } else {
        newTypes = newTypes.filter(t => t !== 'Semua Jenis Kulit');
        if (newTypes.includes(type)) {
          newTypes = newTypes.filter(t => t !== type);
        } else {
          newTypes.push(type);
        }
      }
      return { ...prev, skinTypes: newTypes };
    });
  };

  const handleIngredientToggle = (id: string) => {
    setFormData(prev => {
      const newIds = prev.ingredientIds.includes(id)
        ? prev.ingredientIds.filter((i: string) => i !== id)
        : [...prev.ingredientIds, id];
      return { ...prev, ingredientIds: newIds };
    });
  };

  const checkBpom = async () => {
    if (!formData.bpomNumber.trim()) {
      alert("Masukkan nomor BPOM/NA terlebih dahulu!");
      return;
    }
    try {
      const res = await fetch('/api/bpom/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: formData.bpomNumber.trim() })
      });
      const data = await res.json();
      if (res.ok && data.found && data.status === 'verified') {
        alert(`Produk terverifikasi di BPOM!\nNama: ${data.productName || '-'}\nBrand: ${data.brandName || '-'}`);
        handleChange('bpomStatus', 'verified');
        if (data.sourceUrl) {
          handleChange('bpomUrl', data.sourceUrl);
        }
      } else {
        alert(data.error || "Data produk tidak ditemukan di BPOM atau format belum sesuai.");
        handleChange('bpomStatus', 'not_found');
      }
    } catch (err) {
      alert("Gagal menghubungi server BPOM. Silakan coba beberapa saat lagi.");
    }
  };

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Remove all non-digit characters
    const rawValue = e.target.value.replace(/\D/g, '');
    handleChange('price', rawValue);
  };

  const formatPriceForDisplay = (value: string | number) => {
    if (!value) return '';
    return new Intl.NumberFormat('id-ID').format(Number(value));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    const url = isEditing ? `/api/admin/products/${initialData.id}` : `/api/admin/products`;
    const method = isEditing ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan');
      
      setModalState({
        isOpen: true,
        type: 'success',
        title: isEditing ? 'Berhasil Diperbarui!' : 'Produk Berhasil Ditambahkan!',
        message: `Produk "${data.name}" berhasil disimpan ke katalog.`
      });
    } catch (err: any) {
      setModalState({
        isOpen: true,
        type: 'error',
        title: isEditing ? 'Gagal Memperbarui Produk' : 'Gagal Menambahkan Produk',
        message: err.message
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-8 animate-in fade-in duration-500 pb-12">

      {/* SECTION 1 - INFORMASI PRODUK */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-gray-50 bg-gray-50/50">
          <h3 className="text-lg font-bold text-gray-900">1. Informasi Produk</h3>
        </div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Nama Produk *</label>
              <input required type="text" value={formData.name} onChange={e => handleChange('name', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none" placeholder="Misal: Niacinamide 10% Serum" />
            </div>
            {!isEditing && (
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">Barcode (Opsional)</label>
                <input type="text" value={formData.barcode} onChange={e => handleChange('barcode', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none" placeholder="Kosongkan untuk generate otomatis" />
              </div>
            )}
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Brand *</label>
              <select required value={formData.brandId} onChange={e => handleChange('brandId', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none">
                <option value="">-- Pilih Brand --</option>
                {brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Kategori *</label>
              <select required value={formData.categoryId} onChange={e => handleChange('categoryId', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none">
                <option value="">-- Pilih Kategori --</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Ukuran (Opsional)</label>
              <input type="text" value={formData.size} onChange={e => handleChange('size', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none" placeholder="Misal: 20ml / 50gr" />
            </div>
          </div>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Deskripsi Produk</label>
              <textarea value={formData.description} onChange={e => handleChange('description', e.target.value)} rows={6} className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none" placeholder="Penjelasan lengkap produk..." />
            </div>
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">URL Foto Produk (Opsional)</label>
              <input type="url" value={formData.imageUrl} onChange={e => handleChange('imageUrl', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none" placeholder="https://..." />
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2 - KANDUNGAN & MANFAAT */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-gray-50 bg-gray-50/50">
          <h3 className="text-lg font-bold text-gray-900">2. Kandungan & Manfaat</h3>
        </div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-3">Pilih Ingredients</label>
            <div className="relative mb-3">
              <input
                type="search"
                value={ingredientSearch}
                onChange={event => setIngredientSearch(event.target.value)}
                aria-label="Cari ingredient"
                placeholder="Cari nama ingredient, INCI, atau alias..."
                className="w-full rounded-xl border border-[#E7DFD2] bg-white px-4 py-2.5 text-sm text-[#171816] outline-none transition focus:border-[#82917E] focus:ring-2 focus:ring-[#4A5D4B]/10"
              />
            </div>
            <div className="grid max-h-72 grid-cols-1 gap-2 overflow-y-auto pr-2 sm:grid-cols-2">
              {filteredIngredients.map(ing => (
                <label key={ing.id} className="flex items-center gap-2 p-2 border border-gray-100 rounded-xl cursor-pointer hover:bg-gray-50 transition-colors">
                  <input type="checkbox" checked={formData.ingredientIds.includes(ing.id)} onChange={() => handleIngredientToggle(ing.id)} className="rounded border-gray-300 text-gray-900 focus:ring-gray-900" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-gray-700">{ing.name}</span>
                    {ing.inciName && ing.inciName !== ing.name && <span className="block truncate text-[10px] text-gray-400">INCI: {ing.inciName}</span>}
                  </span>
                </label>
              ))}
              {filteredIngredients.length === 0 && <p className="col-span-full rounded-xl border border-dashed border-[#D8CFBF] p-4 text-sm text-[#77736B]">Ingredient tidak ditemukan.</p>}
            </div>
            <p className="mt-2 text-xs text-[#77736B]">Terpilih: {selectedIngredients.length} ingredient</p>
          </div>
          <div className="rounded-2xl border border-[#E7DFD2] bg-[#F4F0E8]/60 p-5">
            <h4 className="mb-3 text-sm font-bold text-[#354536]">Manfaat Produk (Otomatis)</h4>
            <p className="mb-4 text-xs text-[#4A5D4B]">Manfaat ditampilkan per ingredient, termasuk rujukan yang tercatat untuk ditinjau.</p>
            <div className="max-h-[30rem] space-y-3 overflow-y-auto pr-1">
              {selectedIngredients.length > 0 ? (
                selectedIngredients.map(ingredient => (
                  <section key={ingredient.id} className="rounded-2xl border border-[#E7DFD2] bg-white p-4">
                    <h5 className="font-semibold text-[#171816]">{ingredient.name}</h5>
                    {ingredient.inciName && <p className="mt-0.5 text-[11px] text-[#77736B]">INCI: {ingredient.inciName}</p>}
                    {ingredient.benefits?.length ? (
                      <ul className="mt-3 space-y-2.5">
                        {ingredient.benefits.map((benefit: any) => (
                          <li key={benefit.id} className="border-t border-[#F0ECE4] pt-2.5 first:border-0 first:pt-0">
                            <p className="text-sm font-medium text-[#354536]">{benefit.name}</p>
                            {benefit.evidence?.length ? benefit.evidence.map((item: any, evidenceIndex: number) => (
                              <details key={item.id || evidenceIndex} className="mt-1.5 rounded-lg border border-[#E7DFD2] bg-[#FAF8F4] px-3 py-2 text-xs text-[#5E5C56]">
                                <summary className="cursor-pointer font-semibold text-[#4A5D4B]">Rujukan kandidat · perlu ditinjau</summary>
                                {item.sourceNames?.length > 0 && <p className="mt-1.5">Sumber tercatat: {item.sourceNames.join(', ')}.</p>}
                                {item.evidenceSummary && <p className="mt-1">Catatan bahan: {item.evidenceSummary}</p>}
                                {item.limitations && <p className="mt-1">Batasan: {item.limitations}</p>}
                                {item.sourceCaveat && <p className="mt-1">{item.sourceCaveat}</p>}
                                <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                                  {item.sourceUrls?.map((url: string, sourceIndex: number) => <a key={`${url}-${sourceIndex}`} href={url} target="_blank" rel="noreferrer" className="font-semibold text-[#4A5D4B] underline">Buka situs rujukan {sourceIndex + 1}</a>)}
                                </div>
                              </details>
                            )) : <p className="mt-1 text-xs text-[#8B4A42]">Rujukan spesifik untuk pasangan ini belum tersedia.</p>}
                          </li>
                        ))}
                      </ul>
                    ) : <p className="mt-2 text-xs italic text-[#77736B]">Belum ada manfaat yang terhubung.</p>}
                  </section>
                ))
              ) : (
                <p className="text-sm italic text-[#77736B]">Pilih ingredient untuk melihat manfaat dan rujukannya.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 3 - SKIN TYPE */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-gray-50 bg-gray-50/50">
          <h3 className="text-lg font-bold text-gray-900">3. Skin Type</h3>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {SKIN_TYPES.map(type => (
              <label key={type} className={`flex items-center justify-center p-3 border rounded-xl cursor-pointer transition-all ${formData.skinTypes.includes(type) ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 hover:border-gray-300 text-gray-700'}`}>
                <input type="checkbox" className="hidden" checked={formData.skinTypes.includes(type)} onChange={() => handleSkinTypeToggle(type)} />
                <span className="text-sm font-bold text-center">{type}</span>
              </label>
            ))}
          </div>
          {formData.skinTypes.length === 0 && <p className="text-xs text-red-500 mt-2">Pilih minimal satu tipe kulit.</p>}
        </div>
      </div>

      {/* SECTION 4 - VERIFIKASI BPOM */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-gray-50 bg-gray-50/50">
          <h3 className="text-lg font-bold text-gray-900">4. Verifikasi BPOM</h3>
        </div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-3">Status BPOM *</label>
              <div className="space-y-2">
                {[
                  { id: 'unverified', label: 'Belum Diverifikasi' },
                  { id: 'verified', label: 'Terverifikasi' },
                  { id: 'not_found', label: 'Tidak Ditemukan' }
                ].map(opt => (
                  <label key={opt.id} className="flex items-center gap-2">
                    <input type="radio" name="bpomStatus" value={opt.id} checked={formData.bpomStatus === opt.id} onChange={e => handleChange('bpomStatus', e.target.value)} className="text-gray-900 focus:ring-gray-900" />
                    <span className="text-sm font-medium text-gray-700">{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>
            
            <div className="p-4 bg-gray-50 rounded-xl border border-gray-100">
              <p className="text-xs text-gray-500 font-medium">Pesan sistem untuk Publik:</p>
              <p className="text-sm text-gray-800 font-bold mt-1">
                {formData.bpomStatus === 'verified' && '✓ Terverifikasi BPOM'}
                {formData.bpomStatus === 'unverified' && 'Sistem kami belum melakukan verifikasi produk tersebut pada data BPOM.'}
                {formData.bpomStatus === 'not_found' && 'Sistem kami tidak menemukan produk tersebut pada data BPOM.'}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-1">Nomor BPOM / NIE *</label>
              <div className="flex gap-2">
                <input required type="text" value={formData.bpomNumber} onChange={e => handleChange('bpomNumber', e.target.value)} className="min-w-0 flex-1 rounded-xl border border-gray-200 px-4 py-2 uppercase outline-none focus:ring-2 focus:ring-gray-900" placeholder="Misal: NA18210100..." />
                <button type="button" onClick={checkBpom} className="whitespace-nowrap rounded-xl bg-[#ECF1EC] px-4 py-2 text-sm font-bold text-[#354536] transition-colors hover:bg-[#DFEBDF]">
                  Cek BPOM
                </button>
              </div>
              <p className="mt-1 text-xs text-gray-500">Nomor diperlukan untuk menyimpan produk, termasuk bila statusnya belum terverifikasi.</p>
            </div>
            {formData.bpomStatus === 'verified' && (
              <>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Link CekBPOM *</label>
                  <input required type="url" value={formData.bpomUrl} onChange={e => handleChange('bpomUrl', e.target.value)} className="w-full rounded-xl border border-gray-200 px-4 py-2 outline-none focus:ring-2 focus:ring-gray-900" placeholder="https://cekbpom.pom.go.id/..." />
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* SECTION 5 - PEMBELIAN */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-gray-50 bg-gray-50/50">
          <h3 className="text-lg font-bold text-gray-900">5. Pembelian / E-commerce</h3>
        </div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1">Harga (Opsional)</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-gray-400">Rp</span>
              <input 
                type="text" 
                value={formatPriceForDisplay(formData.price)} 
                onChange={handlePriceChange} 
                className="w-full pl-12 pr-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none" 
                placeholder="0" 
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-1">Link Pembelian (Opsional)</label>
            <input type="url" value={formData.purchaseUrl} onChange={e => handleChange('purchaseUrl', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none" placeholder="Link Shopee/Tokopedia..." />
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-4 sticky bottom-6 z-10 p-4 bg-white/80 backdrop-blur-md rounded-2xl border border-gray-100 shadow-lg">
        <Link href="/admin/products" className="px-6 py-3 text-sm font-bold text-gray-600 hover:bg-gray-100 rounded-full transition-colors">
          Batal
        </Link>
        <button type="submit" disabled={isSaving || formData.skinTypes.length === 0} className="px-8 py-3 text-sm font-bold text-white bg-gray-900 hover:bg-gray-800 rounded-full transition-colors disabled:opacity-50">
          {isSaving ? 'Menyimpan...' : 'Simpan Produk'}
        </button>
      </div>
    </form>

    <NotificationModal 
      isOpen={modalState.isOpen}
      type={modalState.type}
      title={modalState.title}
      message={modalState.message}
      actionHref="/admin/products"
      actionText="Lihat Daftar Produk"
      onClose={() => {
        setModalState(prev => ({ ...prev, isOpen: false }));
        if (modalState.type === 'success' && !isEditing) {
          // Reset form or router push? They can click "Lihat Daftar Produk" to go there.
          // If they click Tutup, they stay on the page. We should probably clear the form if they stay.
          router.push('/admin/products'); // Redirect anyway if they close a success modal, or we can just let them be. Let's redirect.
        }
      }}
    />
    </>
  );
}
