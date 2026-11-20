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
    skinTypes: initialData?.skinTypes || [],
    ingredientIds: initialData?.ingredients?.map((i: any) => i.ingredientId) || [],
    bpomStatus: initialData?.bpomStatus || 'unverified',
    bpomNumber: initialData?.bpomNumber || '',
    bpomUrl: initialData?.bpomUrl || '',
  });

  // Derived state for benefits
  const [resolvedBenefits, setResolvedBenefits] = useState<any[]>([]);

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

  // Update resolved benefits when ingredient selection changes
  useEffect(() => {
    if (ingredients.length > 0) {
      const selectedIngs = ingredients.filter(ing => formData.ingredientIds.includes(ing.id));
      const benefitsMap = new Map();
      selectedIngs.forEach(ing => {
        ing.benefits?.forEach((ben: any) => {
          benefitsMap.set(ben.id, ben);
        });
      });
      setResolvedBenefits(Array.from(benefitsMap.values()));
    }
  }, [formData.ingredientIds, ingredients]);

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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-2">
              {ingredients.map(ing => (
                <label key={ing.id} className="flex items-center gap-2 p-2 border border-gray-100 rounded-xl cursor-pointer hover:bg-gray-50 transition-colors">
                  <input type="checkbox" checked={formData.ingredientIds.includes(ing.id)} onChange={() => handleIngredientToggle(ing.id)} className="rounded border-gray-300 text-gray-900 focus:ring-gray-900" />
                  <span className="text-sm font-medium text-gray-700 line-clamp-1">{ing.name}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="bg-blue-50/50 rounded-2xl p-5 border border-blue-50">
            <h4 className="text-sm font-bold text-blue-900 mb-3">Manfaat Produk (Otomatis)</h4>
            <p className="text-xs text-blue-700 mb-4">Manfaat berikut diekstrak secara otomatis dari ingredients yang Anda pilih. Anda tidak perlu mengaturnya secara manual.</p>
            <ul className="space-y-2">
              {resolvedBenefits.length > 0 ? (
                resolvedBenefits.map(ben => (
                  <li key={ben.id} className="flex items-start gap-2">
                    <svg className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                    <span className="text-sm font-medium text-blue-900">{ben.name}</span>
                  </li>
                ))
              ) : (
                <li className="text-sm text-blue-600/60 italic">Belum ada manfaat terdeteksi. Silakan pilih ingredient.</li>
              )}
            </ul>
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
            {formData.bpomStatus === 'verified' && (
              <>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Nomor BPOM / NIE</label>
                  <div className="flex gap-2">
                    <input type="text" value={formData.bpomNumber} onChange={e => handleChange('bpomNumber', e.target.value)} className="flex-1 px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none uppercase" placeholder="Misal: NA18210100..." />
                    <button type="button" onClick={checkBpom} className="px-4 py-2 bg-blue-50 text-blue-700 font-bold text-sm rounded-xl hover:bg-blue-100 transition-colors whitespace-nowrap">
                      Cek BPOM
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">Link CekBPOM</label>
                  <input type="url" value={formData.bpomUrl} onChange={e => handleChange('bpomUrl', e.target.value)} className="w-full px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-gray-900 outline-none" placeholder="https://cekbpom.pom.go.id/..." />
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
