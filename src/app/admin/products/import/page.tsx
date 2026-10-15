'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';

type ImportStatus = 'NEW' | 'DUPLICATE' | 'POSSIBLE_DUPLICATE' | 'ERROR';

interface PreviewRow {
  _rowIndex: number;
  status: ImportStatus;
  errors: string[];
  warnings: string[];
  duplicateReason: string;
  existingProductId: string | null;
  matchScore: number;
  parsedData: any;
  originalData: any;
  action: 'skip' | 'import_new' | 'update';
}

interface BulkReviewItem {
  id: string;
  name: string;
  status: 'PENDING' | 'LOADING' | 'SUCCESS' | 'ERROR';
  suggestedBenefits: string[];
  selectedBenefits: string[];
  customBenefitInput: string;
  error?: string;
  action: 'add' | 'ignore';
}

export default function ImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [previewData, setPreviewData] = useState<PreviewRow[] | null>(null);
  const [summary, setSummary] = useState<any>(null);
  const [importResult, setImportResult] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState('');
  
  // Ingredient Resolution States
  const [resolvedIngredients, setResolvedIngredients] = useState<Record<string, { action: 'add' | 'ignore', benefits: string[] }>>({});
  const [showIngredientModal, setShowIngredientModal] = useState(false);
  const [bulkReviewItems, setBulkReviewItems] = useState<BulkReviewItem[]>([]);
  const [isBulkSuggesting, setIsBulkSuggesting] = useState(false);
  
  // Custom Benefit Search
  const [allBenefits, setAllBenefits] = useState<any[]>([]);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch('/api/admin/benefits?limit=all')
      .then(res => res.json())
      .then(data => {
        if (data && data.data) {
          setAllBenefits(data.data);
        }
      })
      .catch(err => console.error(err));
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
      setErrorMsg('');
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setIsUploading(true);
    setErrorMsg('');
    
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/admin/products/import/preview', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan saat upload');
      
      const processedData = data.data.map((row: any) => {
        let action = 'skip';
        if (row.status === 'NEW') action = 'import_new';
        return { ...row, action };
      });

      setPreviewData(processedData);
      setSummary(data.summary);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleActionChange = (rowIndex: number, action: string) => {
    if (!previewData) return;
    const newData = [...previewData];
    const row = newData.find(r => r._rowIndex === rowIndex);
    if (row && row.status !== 'ERROR') {
      row.action = action as any;
      setPreviewData(newData);
    }
  };

  const handleBulkAction = (status: ImportStatus, action: string) => {
    if (!previewData) return;
    if (action === 'update' && status === 'DUPLICATE') {
      if (!confirm('Anda akan memperbarui produk yang sudah ada menggunakan data dari Excel. Data lama dapat berubah. Lanjutkan?')) return;
    }
    const newData = previewData.map(row => {
      if (row.status === status && row.status !== 'ERROR') {
        return { ...row, action };
      }
      return row;
    });
    setPreviewData(newData as PreviewRow[]);
  };

  const executeImport = async () => {
    if (!previewData) return;
    
    const rowsToImport = previewData.filter(r => r.action !== 'skip' && r.status !== 'ERROR');
    if (rowsToImport.length === 0) {
      alert('Tidak ada data valid yang dipilih untuk di-import');
      return;
    }

    setIsImporting(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/admin/products/import/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          rows: rowsToImport,
          newIngredientsConfig: resolvedIngredients
        })
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal eksekusi import');
      
      setImportResult(data.summary);
      setPreviewData(null);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setIsImporting(false);
    }
  };

  const resetAll = () => {
    setFile(null);
    setPreviewData(null);
    setSummary(null);
    setImportResult(null);
    setErrorMsg('');
    setResolvedIngredients({});
    setShowIngredientModal(false);
    setBulkReviewItems([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const openBulkReviewModal = () => {
    if (!summary || !summary.newIngredientsList) return;
    
    // Initialize bulk items if not already done
    if (bulkReviewItems.length === 0) {
      const initialItems = summary.newIngredientsList.map((name: string, index: number) => ({
        id: `temp-${Date.now()}-${index}`,
        name,
        status: 'PENDING',
        suggestedBenefits: [],
        selectedBenefits: [],
        customBenefitInput: '',
        action: 'add'
      }));
      setBulkReviewItems(initialItems);
    }
    setShowIngredientModal(true);
  };

  const handleBulkAiSuggestion = async () => {
    if (isBulkSuggesting) return;
    setIsBulkSuggesting(true);

    const itemsToFetch = bulkReviewItems.filter(item => item.status === 'PENDING' || item.status === 'ERROR');
    if (itemsToFetch.length === 0) {
      setIsBulkSuggesting(false);
      return;
    }

    setBulkReviewItems(prev => prev.map(item => 
      (item.status === 'PENDING' || item.status === 'ERROR') ? { ...item, status: 'LOADING', error: undefined } : item
    ));

    const CHUNK_SIZE = 10;
    
    // Proses chunking secara sequential (berurutan)
    for (let i = 0; i < itemsToFetch.length; i += CHUNK_SIZE) {
      const chunk = itemsToFetch.slice(i, i + CHUNK_SIZE);
      const payload = {
        ingredients: chunk.map(c => ({ id: c.id, name: c.name }))
      };

      try {
        const res = await fetch('/api/admin/ingredients/suggest-benefits', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        let data;
        try {
          data = await res.json();
        } catch (e) {
          throw new Error('Gagal menghubungi AI (Server error).');
        }

        if (!res.ok) throw new Error(data?.error || 'Gagal mendapatkan saran AI');

        const results = data.data?.results || [];
        
        setBulkReviewItems(prev => prev.map(item => {
          if (!chunk.some(c => c.id === item.id)) return item; // Not in this chunk

          const match = results.find((r: any) => r.ingredientId === item.id);
          if (match) {
            const benefitsArray = match.suggestedBenefits?.map((b: any) => b.name) || [];
            // Auto select new suggested benefits
            const newSelected = Array.from(new Set([...item.selectedBenefits, ...benefitsArray]));
            return { 
              ...item, 
              status: 'SUCCESS', 
              suggestedBenefits: benefitsArray,
              selectedBenefits: newSelected
            };
          }
          
          return { ...item, status: 'ERROR', error: 'Tidak ada respons untuk ingredient ini' };
        }));

      } catch (err: any) {
        setBulkReviewItems(prev => prev.map(item => {
          if (chunk.some(c => c.id === item.id)) {
            return { ...item, status: 'ERROR', error: err.message };
          }
          return item;
        }));
      }
    }

    setIsBulkSuggesting(false);
  };

  const updateBulkItem = (id: string, updates: Partial<BulkReviewItem>) => {
    setBulkReviewItems(prev => prev.map(item => item.id === id ? { ...item, ...updates } : item));
  };

  const toggleBenefitForBulkItem = (id: string, benefit: string) => {
    setBulkReviewItems(prev => prev.map(item => {
      if (item.id !== id) return item;
      const isSelected = item.selectedBenefits.includes(benefit);
      const newSelected = isSelected 
        ? item.selectedBenefits.filter(b => b !== benefit)
        : [...item.selectedBenefits, benefit];
      return { ...item, selectedBenefits: newSelected };
    }));
  };

  const addCustomBenefitToBulkItem = (id: string) => {
    setBulkReviewItems(prev => prev.map(item => {
      if (item.id !== id) return item;
      const trimmed = item.customBenefitInput.trim();
      if (trimmed && !item.selectedBenefits.includes(trimmed)) {
        return { 
          ...item, 
          selectedBenefits: [...item.selectedBenefits, trimmed],
          customBenefitInput: '' 
        };
      }
      return item;
    }));
  };

  const saveAllBulkReviews = () => {
    const newResolved: Record<string, { action: 'add' | 'ignore', benefits: string[] }> = {};
    
    bulkReviewItems.forEach(item => {
      newResolved[item.name.toLowerCase()] = {
        action: item.action,
        benefits: item.action === 'add' ? item.selectedBenefits : []
      };
    });
    
    setResolvedIngredients(prev => ({ ...prev, ...newResolved }));
    setShowIngredientModal(false);
  };

  const handleBulkAddAllIngredients = () => {
    if (!summary || !summary.newIngredientsList) return;
    const bulkResolved: any = {};
    summary.newIngredientsList.forEach((ing: string) => {
      bulkResolved[ing.toLowerCase()] = { action: 'add', benefits: [] };
    });
    setResolvedIngredients(bulkResolved);
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Import Produk dari Excel</h2>
          <p className="text-gray-500 mt-1">Tambahkan banyak produk sekaligus menggunakan file .xlsx atau .csv.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/products" className="bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 px-5 py-2.5 rounded-full font-medium transition-colors">
            Kembali
          </Link>
          <a href="/api/admin/products/import/template" download className="bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 px-5 py-2.5 rounded-full font-bold transition-colors flex items-center gap-2">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4-4m0 0l-4-4m4 4V4" /></svg>
            Download Template
          </a>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 bg-red-50 text-red-700 border border-red-200 rounded-2xl flex items-center gap-3">
          <svg className="w-6 h-6 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/></svg>
          <span className="font-medium text-sm">{errorMsg}</span>
        </div>
      )}

      {/* Tahap 1: Upload */}
      {!previewData && !importResult && (
        <div className="bg-white p-8 border border-gray-200 rounded-3xl shadow-sm text-center">
          <div className="max-w-md mx-auto">
            <div className="w-20 h-20 bg-gray-50 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-gray-100">
              <svg className="w-10 h-10 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" /></svg>
            </div>
            <h3 className="text-xl font-bold text-gray-900 mb-2">Pilih File Excel / CSV</h3>
            <p className="text-sm text-gray-500 mb-8">Pastikan format kolom sesuai dengan template. Kolom 'name', 'brand', 'category', dan 'ingredients' wajib diisi.</p>
            
            <input 
              type="file" 
              accept=".xlsx, .xls, .csv" 
              onChange={handleFileChange}
              className="hidden" 
              ref={fileInputRef}
            />
            
            <div className="flex flex-col gap-3">
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="w-full bg-white border-2 border-dashed border-gray-300 hover:border-gray-400 hover:bg-gray-50 text-gray-700 font-bold py-3 px-4 rounded-xl transition-all"
              >
                {file ? file.name : 'Telusuri File...'}
              </button>
              
              <button 
                onClick={handleUpload}
                disabled={!file || isUploading}
                className="w-full bg-gray-900 hover:bg-gray-800 text-white font-bold py-3 px-4 rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isUploading ? 'Memproses File...' : 'Proses & Preview'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tahap 2: Preview */}
      {previewData && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-gray-100 text-center">
              <div className="text-sm text-gray-500 font-medium">Total Baris</div>
              <div className="text-3xl font-extrabold text-gray-900 mt-1">{summary?.total}</div>
            </div>
            <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-100 text-center">
              <div className="text-sm text-emerald-600 font-bold">Produk Baru</div>
              <div className="text-3xl font-extrabold text-emerald-700 mt-1">{summary?.new}</div>
            </div>
            <div className="bg-red-50 p-4 rounded-2xl border border-red-100 text-center">
              <div className="text-sm text-red-600 font-bold">Duplikat Kuat</div>
              <div className="text-3xl font-extrabold text-red-700 mt-1">{summary?.duplicate}</div>
            </div>
            <div className="bg-yellow-50 p-4 rounded-2xl border border-yellow-100 text-center">
              <div className="text-sm text-yellow-600 font-bold">Kemungkinan Duplikat</div>
              <div className="text-3xl font-extrabold text-yellow-700 mt-1">{summary?.possible}</div>
            </div>
            <div className="bg-gray-100 p-4 rounded-2xl border border-gray-200 text-center">
              <div className="text-sm text-gray-600 font-bold">Error</div>
              <div className="text-3xl font-extrabold text-gray-800 mt-1">{summary?.error}</div>
            </div>
            {summary?.newIngredientsCount > 0 && (
              <div className="bg-purple-50 p-4 rounded-2xl border border-purple-100 text-center">
                <div className="text-sm text-purple-600 font-bold">Ingredient Baru</div>
                <div className="text-3xl font-extrabold text-purple-700 mt-1">{summary.newIngredientsCount}</div>
              </div>
            )}
          </div>
          
          {summary?.newIngredientsCount > 0 && Object.keys(resolvedIngredients).length < summary.newIngredientsCount && (
            <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h4 className="font-bold text-orange-800">Terdapat {summary.newIngredientsCount - Object.keys(resolvedIngredients).length} Ingredient Baru yang Perlu Ditinjau</h4>
                <p className="text-sm text-orange-700 mt-1">Anda harus menentukan apakah ingredient baru ini akan ditambahkan atau diabaikan sebelum mengimpor produk.</p>
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={handleBulkAddAllIngredients}
                  className="px-4 py-2.5 bg-white text-orange-700 border border-orange-200 hover:bg-orange-100 font-bold rounded-xl shadow-sm transition-colors whitespace-nowrap text-sm"
                >
                  Tambah Semua (Tanpa Benefit)
                </button>
                <button 
                  onClick={openBulkReviewModal}
                  className="px-5 py-2.5 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-xl shadow-sm transition-colors whitespace-nowrap text-sm"
                >
                  Buka Panel Tinjauan Masal
                </button>
              </div>
            </div>
          )}

          <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden flex flex-col shadow-sm">
            <div className="p-4 border-b border-gray-100 bg-gray-50/50 flex flex-wrap gap-4 items-center justify-between">
              <h3 className="font-bold text-gray-900 text-lg">Preview Import</h3>
              
              {/* Bulk Actions */}
              <div className="flex flex-wrap gap-2">
                {summary?.duplicate > 0 && (
                  <div className="flex items-center gap-2 bg-red-50 rounded-lg p-1 border border-red-100">
                    <span className="text-xs font-bold text-red-700 px-2">{summary.duplicate} Duplikat:</span>
                    <button onClick={() => handleBulkAction('DUPLICATE', 'skip')} className="px-3 py-1 bg-white rounded shadow-sm text-xs font-medium text-gray-700 hover:bg-gray-50">Lewati</button>
                    <button onClick={() => handleBulkAction('DUPLICATE', 'update')} className="px-3 py-1 bg-white rounded shadow-sm text-xs font-medium text-blue-600 hover:bg-blue-50">Update Semua</button>
                  </div>
                )}
                
                {summary?.possible > 0 && (
                  <div className="flex items-center gap-2 bg-yellow-50 rounded-lg p-1 border border-yellow-100">
                    <span className="text-xs font-bold text-yellow-700 px-2">{summary.possible} Mirip:</span>
                    <button onClick={() => handleBulkAction('POSSIBLE_DUPLICATE', 'skip')} className="px-3 py-1 bg-white rounded shadow-sm text-xs font-medium text-gray-700 hover:bg-gray-50">Lewati</button>
                    <button onClick={() => handleBulkAction('POSSIBLE_DUPLICATE', 'import_new')} className="px-3 py-1 bg-white rounded shadow-sm text-xs font-medium text-emerald-600 hover:bg-emerald-50">Jadikan Baru</button>
                  </div>
                )}
              </div>
            </div>
            
            <div className="overflow-x-auto max-h-[60vh]">
              <table className="w-full text-left whitespace-nowrap">
                <thead className="bg-white border-b border-gray-100 sticky top-0 z-10">
                  <tr>
                    <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase">#</th>
                    <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase">Status / Info</th>
                    <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase">Nama Produk & Brand</th>
                    <th className="px-4 py-3 text-xs font-bold text-gray-500 uppercase">Tindakan Admin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {previewData.map((row) => (
                    <tr key={row._rowIndex} className={row.status === 'ERROR' ? 'bg-red-50/30' : 'hover:bg-gray-50/50'}>
                      <td className="px-4 py-3 text-sm font-medium text-gray-500">{row._rowIndex}</td>
                      <td className="px-4 py-3">
                        {row.status === 'NEW' && <span className="inline-block px-2 py-1 bg-emerald-100 text-emerald-700 text-xs font-bold rounded-md">🟢 NEW</span>}
                        {row.status === 'DUPLICATE' && <span className="inline-block px-2 py-1 bg-red-100 text-red-700 text-xs font-bold rounded-md">🔴 DUPLICATE</span>}
                        {row.status === 'POSSIBLE_DUPLICATE' && <span className="inline-block px-2 py-1 bg-yellow-100 text-yellow-700 text-xs font-bold rounded-md">🟡 POSSIBLE</span>}
                        {row.status === 'ERROR' && <span className="inline-block px-2 py-1 bg-gray-200 text-gray-700 text-xs font-bold rounded-md">❌ ERROR</span>}
                        
                        {(row.duplicateReason || row.errors.length > 0 || row.warnings.length > 0) && (
                          <div className="mt-2 space-y-1 max-w-xs whitespace-normal">
                            {row.errors.map((e, i) => <div key={i} className="text-xs text-red-600 font-medium">{e}</div>)}
                            {row.warnings.map((w, i) => <div key={i} className="text-xs text-orange-600 font-medium">⚠ {w}</div>)}
                            {row.duplicateReason && <div className="text-xs text-gray-600 font-medium">Alasan: {row.duplicateReason}</div>}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-normal">
                        <div className="font-bold text-sm text-gray-900">{row.parsedData.name || row.originalData.name || '(Kosong)'}</div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          {row.parsedData.brandName} • {row.parsedData.categoryName} • {row.parsedData.parsedIngredients?.length || 0} Ing
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {row.status === 'ERROR' ? (
                          <span className="text-xs font-bold text-gray-400">Skip (Otomatis)</span>
                        ) : (
                          <select 
                            value={row.action} 
                            onChange={(e) => handleActionChange(row._rowIndex, e.target.value)}
                            className={`text-sm font-bold border-2 rounded-lg px-3 py-1.5 outline-none transition-colors ${
                              row.action === 'skip' ? 'border-gray-200 text-gray-500 bg-gray-50' : 
                              row.action === 'import_new' ? 'border-emerald-200 text-emerald-700 bg-emerald-50' :
                              'border-blue-200 text-blue-700 bg-blue-50'
                            }`}
                          >
                            <option value="skip">Lewati</option>
                            <option value="import_new">Import Baru</option>
                            {(row.status === 'DUPLICATE' || row.status === 'POSSIBLE_DUPLICATE') && (
                              <option value="update">Update Existing</option>
                            )}
                          </select>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            
            <div className="p-4 border-t border-gray-100 bg-gray-50 flex items-center justify-between">
              <button onClick={resetAll} className="px-5 py-2.5 font-bold text-gray-600 hover:bg-gray-200 rounded-xl transition-colors text-sm">
                Batal / Upload Ulang
              </button>
              <div className="flex items-center gap-4">
                <div className="text-sm font-medium text-gray-600">
                  <span className="font-bold text-gray-900">{previewData.filter(r => r.action !== 'skip' && r.status !== 'ERROR').length}</span> Produk siap di-import
                </div>
                <button 
                  onClick={executeImport} 
                  disabled={
                    isImporting || 
                    previewData.filter(r => r.action !== 'skip' && r.status !== 'ERROR').length === 0 ||
                    (summary?.newIngredientsCount > 0 && Object.keys(resolvedIngredients).length < summary.newIngredientsCount)
                  }
                  className="px-6 py-2.5 font-bold text-white bg-gray-900 hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-colors"
                >
                  {isImporting ? 'Menyimpan...' : 'Jalankan Import'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tahap 3: Result */}
      {importResult && (
        <div className="bg-white p-8 border border-gray-200 rounded-3xl shadow-sm max-w-2xl mx-auto">
          <div className="w-20 h-20 bg-emerald-50 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
          </div>
          <h3 className="text-2xl font-extrabold text-gray-900 text-center mb-2">Import Berhasil Selesai</h3>
          
          <div className="grid grid-cols-2 gap-4 my-8">
            <div className="bg-gray-50 p-4 rounded-2xl text-center">
              <div className="text-sm text-gray-500 font-medium">Berhasil Ditambahkan</div>
              <div className="text-3xl font-extrabold text-emerald-600">{importResult.imported}</div>
            </div>
            <div className="bg-gray-50 p-4 rounded-2xl text-center">
              <div className="text-sm text-gray-500 font-medium">Berhasil Diperbarui</div>
              <div className="text-3xl font-extrabold text-blue-600">{importResult.updated}</div>
            </div>
          </div>
          
          {importResult.errors > 0 && (
            <div className="bg-red-50 p-4 rounded-2xl border border-red-100 mb-8">
              <h4 className="font-bold text-red-800 mb-2">{importResult.errors} Produk Gagal Diproses</h4>
              <ul className="text-sm text-red-700 space-y-1 list-disc pl-4 max-h-32 overflow-y-auto">
                {importResult.errorDetails.map((e: any, i: number) => (
                  <li key={i}>Baris {e.row} ({e.product}): {e.error}</li>
                ))}
              </ul>
            </div>
          )}
          
          <div className="flex gap-3 justify-center">
            <button onClick={resetAll} className="px-6 py-2.5 font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors">
              Import File Lain
            </button>
            <Link href="/admin/products" className="px-6 py-2.5 font-bold text-white bg-gray-900 hover:bg-gray-800 rounded-xl transition-colors">
              Lihat Daftar Produk
            </Link>
          </div>
        </div>
      )}

      {/* Modal Resolusi Ingredient Baru - BULK REVIEW */}
      {showIngredientModal && bulkReviewItems.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-xl w-full max-w-6xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
              <div>
                <h3 className="text-xl font-bold text-gray-900">
                  Tinjauan Ingredient Masal ({bulkReviewItems.length} Ditemukan)
                </h3>
                <p className="text-sm text-gray-500">
                  Tinjau dan setujui penambahan ingredient baru sekaligus.
                </p>
              </div>
              <div className="flex gap-2">
                <button 
                  onClick={() => setShowIngredientModal(false)}
                  className="px-4 py-2 text-gray-600 hover:bg-gray-200 rounded-lg transition-colors text-sm font-bold"
                >
                  Tutup
                </button>
                <button 
                  onClick={handleBulkAiSuggestion}
                  disabled={isBulkSuggesting || bulkReviewItems.filter(i => i.status === 'PENDING' || i.status === 'ERROR').length === 0}
                  className="px-4 py-2 bg-blue-100 text-blue-700 hover:bg-blue-200 disabled:opacity-50 font-bold rounded-lg transition-colors flex items-center gap-2 text-sm"
                >
                  {isBulkSuggesting ? (
                    <span className="flex items-center gap-2">
                      <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                      Menganalisis...
                    </span>
                  ) : (
                    <span>✨ Minta Saran AI (Bulk)</span>
                  )}
                </button>
              </div>
            </div>
            
            <div className="overflow-y-auto flex-1 p-6 bg-gray-50">
              <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
                <table className="w-full text-left">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-4 py-3 text-sm font-bold text-gray-700 w-1/4">Nama Ingredient</th>
                      <th className="px-4 py-3 text-sm font-bold text-gray-700 w-1/2">Saran Benefit AI & Manual</th>
                      <th className="px-4 py-3 text-sm font-bold text-gray-700">Status</th>
                      <th className="px-4 py-3 text-sm font-bold text-gray-700 text-center">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {bulkReviewItems.map((item) => (
                      <tr key={item.id} className={item.action === 'ignore' ? 'bg-gray-50/50 opacity-60' : 'bg-white'}>
                        <td className="px-4 py-4 align-top">
                          <div className="font-bold text-gray-900">{item.name}</div>
                        </td>
                        <td className="px-4 py-4 align-top">
                          <div className="flex flex-col gap-3">
                            {item.selectedBenefits.length > 0 && (
                              <div className="flex flex-wrap gap-2">
                                {item.selectedBenefits.map((ben, idx) => (
                                  <div key={idx} className="flex items-center gap-1 px-3 py-1.5 bg-blue-50 text-blue-800 border border-blue-100 text-xs font-medium rounded-lg">
                                    {ben}
                                    <button 
                                      onClick={() => toggleBenefitForBulkItem(item.id, ben)} 
                                      className="text-blue-400 hover:text-red-500 ml-1"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                ))}
                              </div>
                            )}
                            
                            {item.suggestedBenefits.length > 0 && (
                              <div className="mt-2">
                                <div className="text-xs font-bold text-gray-500 mb-2">Saran AI yang Belum Terpilih:</div>
                                <div className="flex flex-wrap gap-2">
                                  {item.suggestedBenefits.filter(b => !item.selectedBenefits.includes(b)).map((ben, idx) => (
                                    <button 
                                      key={idx} 
                                      onClick={() => toggleBenefitForBulkItem(item.id, ben)}
                                      className="px-3 py-1.5 bg-white border border-gray-200 text-gray-600 hover:border-blue-300 hover:bg-blue-50 text-xs rounded-lg transition-colors text-left"
                                    >
                                      + {ben}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            <div className="flex gap-2 mt-2">
                              <input 
                                type="text"
                                placeholder="Ketik benefit manual lalu tekan Tambah..."
                                value={item.customBenefitInput}
                                onChange={(e) => updateBulkItem(item.id, { customBenefitInput: e.target.value })}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    addCustomBenefitToBulkItem(item.id);
                                  }
                                }}
                                className="flex-1 px-3 py-1.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                              />
                              <button 
                                onClick={() => addCustomBenefitToBulkItem(item.id)}
                                disabled={!item.customBenefitInput.trim()}
                                className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-medium rounded-lg transition-colors disabled:opacity-50"
                              >
                                Tambah
                              </button>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 align-top">
                          {item.status === 'PENDING' && <span className="inline-flex items-center px-2 py-1 bg-gray-100 text-gray-600 text-xs font-bold rounded">Menunggu</span>}
                          {item.status === 'LOADING' && <span className="inline-flex items-center px-2 py-1 bg-blue-50 text-blue-600 text-xs font-bold rounded animate-pulse">Memproses...</span>}
                          {item.status === 'SUCCESS' && <span className="inline-flex items-center px-2 py-1 bg-emerald-100 text-emerald-700 text-xs font-bold rounded">Berhasil</span>}
                          {item.status === 'ERROR' && (
                            <div className="flex flex-col gap-1">
                              <span className="inline-flex items-center px-2 py-1 bg-red-100 text-red-700 text-xs font-bold rounded w-max">Gagal</span>
                              <span className="text-xs text-red-600">{item.error}</span>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-4 align-top text-center">
                          <select
                            value={item.action}
                            onChange={(e) => updateBulkItem(item.id, { action: e.target.value as 'add' | 'ignore' })}
                            className={`text-sm font-bold border-2 rounded-lg px-3 py-1.5 outline-none transition-colors ${
                              item.action === 'ignore' ? 'border-gray-200 text-gray-500 bg-gray-50' : 'border-purple-200 text-purple-700 bg-purple-50'
                            }`}
                          >
                            <option value="add">Tambahkan</option>
                            <option value="ignore">Abaikan</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-gray-100 bg-white flex justify-between items-center">
              <div className="text-sm text-gray-500">
                Data akan ditambahkan ke Master Ingredient saat Anda mengeksekusi "Jalankan Import".
              </div>
              <button 
                onClick={saveAllBulkReviews}
                className="px-6 py-2.5 bg-gray-900 hover:bg-gray-800 text-white font-bold rounded-xl shadow-sm transition-colors"
              >
                Terima Semua yang Dipilih
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
