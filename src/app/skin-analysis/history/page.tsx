'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

interface WorkflowData {
  findings?: Array<{ key?: string; label?: string; observation?: string }>;
  priorities?: string[];
  validations?: Record<string, { status?: string; correction?: string }>;
  recommendations?: Array<{ id: string; name: string; brand?: string; category?: string }>;
  selectedProducts?: string[];
  plan?: { morning?: string; evening?: string };
  addedToProgressAt?: string;
}

interface HistoryItem {
  id: string;
  estimatedSkinType: string;
  confidence: string;
  overallSummary: string;
  createdAt: string;
  updatedAt: string;
  analysisResult?: { workflow?: WorkflowData; demo?: { isSimulated?: boolean; label?: string } };
  progressLog?: { id: string; progressId: string; progress: { id: string; status: string; startedAt: string; isDemo: boolean }; photo: { id: string } | null } | null;
}

interface FullAnalysisDetail {
  id: string;
  userId: string | null;
  estimatedSkinType: string;
  confidence: string;
  overallSummary: string;
  analysisResult: {
    overallSummary: string;
    estimatedSkinType: string;
    confidence: string;
    acne: { visualSeverity: string; distribution: string; description: string };
    redness: { visualIntensity: string; areas: string; description: string };
    oiliness: { visualShine: string; areas: string; description: string };
    dryness: { visualFlakiness: string; areas: string; description: string };
    texture: { poresAppearance: string; surfaceTexture: string; description: string };
    observations: string[];
    recommendations: string[];
    limitations: string[];
    workflow?: WorkflowData;
    demo?: { isSimulated?: boolean; label?: string };
  };
  recommendedProducts: Array<{
    id: string;
    name: string;
    brand: string;
    category: string;
    price: number | null;
    imageUrl: string | null;
    bpomStatus: string;
    recommendationReason: string;
  }> | null;
  createdAt: string;
  progressLog?: { id: string; progressId: string; photo: { id: string } | null } | null;
}

export default function SkinAnalysisHistoryPage() {
  const router = useRouter();
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<boolean>(false);
  const [selectedDetail, setSelectedDetail] = useState<FullAnalysisDetail | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState<boolean>(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [scanToLink, setScanToLink] = useState<HistoryItem | null>(null);
  const [progressOptions, setProgressOptions] = useState<Array<{ id: string; status: string; startedAt: string; isDemo: boolean }>>([]);
  const [targetProgressId, setTargetProgressId] = useState('');
  const [isLinking, setIsLinking] = useState(false);
  const getWorkflow = (item: HistoryItem | FullAnalysisDetail) => item.analysisResult?.workflow;
  const selectedProductsFor = (workflow?: WorkflowData) => workflow?.recommendations?.filter(product => workflow.selectedProducts?.includes(product.id)) || [];

  const fetchHistory = async () => {
    setIsLoading(true);
    setAuthError(false);
    try {
      const res = await fetch('/api/skin-analysis');
      if (res.status === 401) {
        setAuthError(true);
        setIsLoading(false);
        return;
      }

      const data = await res.json();
      if (data.success && Array.isArray(data.analyses)) {
        setHistory(data.analyses);
      }
    } catch (err) {
      console.error('Failed to load history:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    fetch('/api/skin-analysis').then(async response => {
      if (response.status === 401) return { authRequired: true, analyses: [] };
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal memuat riwayat.');
      return data;
    }).then(data => {
      if (cancelled) return;
      setAuthError(Boolean(data.authRequired));
      if (Array.isArray(data.analyses)) setHistory(data.analyses);
    }).catch(err => { if (!cancelled) console.error('Failed to load history:', err); }).finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const openProgressChoices = async (item: HistoryItem) => {
    setScanToLink(item);
    setTargetProgressId('');
    try {
      const response = await fetch('/api/skin-progress');
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal memuat sesi progres.');
      const options = (data.progress || []).filter((progress: { status: string }) => progress.status === 'active');
      setProgressOptions(options);
      if (options.length) setTargetProgressId(options[0].id);
    } catch (error) {
      setScanToLink(null);
      alert(error instanceof Error ? error.message : 'Gagal memuat sesi progres.');
    }
  };

  const addScanToProgress = async () => {
    if (!scanToLink) return;
    if (targetProgressId) {
      const scanId = scanToLink.id;
      const progressId = targetProgressId;
      setScanToLink(null);
      router.push(`/skin-progress/${encodeURIComponent(progressId)}?analysisId=${encodeURIComponent(scanId)}`);
      return;
    }
    setIsLinking(true);
    try {
      const response = await fetch('/api/skin-progress/link', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ analysisId: scanToLink.id, ...(targetProgressId ? { progressId: targetProgressId } : {}) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal menambahkan scan ke progres.');
      setScanToLink(null);
      await fetchHistory();
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Gagal menambahkan scan ke progres.');
    } finally { setIsLinking(false); }
  };

  const openDetail = async (id: string) => {
    setIsDetailLoading(true);
    try {
      const res = await fetch(`/api/skin-analysis/${id}`);
      const data = await res.json();
      if (data.success && data.analysis) {
        setSelectedDetail(data.analysis);
      }
    } catch (err) {
      console.error('Failed to fetch detail:', err);
    } finally {
      setIsDetailLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Apakah Anda yakin ingin menghapus catatan analisis ini?')) return;

    setDeleteId(id);
    try {
      const res = await fetch(`/api/skin-analysis/${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        setHistory((prev) => prev.filter((item) => item.id !== id));
        if (selectedDetail?.id === id) {
          setSelectedDetail(null);
        }
      } else {
        alert(data.error || 'Gagal menghapus riwayat analisis.');
      }
    } catch (err) {
      console.error('Failed to delete item:', err);
      alert('Terjadi kesalahan saat menghapus data.');
    } finally {
      setDeleteId(null);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50/40 pb-24 pt-8">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between mb-8">
          <Link
            href="/skin-analysis"
            className="flex items-center text-gray-500 hover:text-gray-900 transition-colors text-sm font-medium"
          >
            <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
            Kembali ke Face Scan
          </Link>
          <Link
            href="/skin-analysis"
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-colors shadow-sm flex items-center gap-1.5"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
            Scan Baru
          </Link>
        </div>

        {/* Page Title */}
        <div className="mb-8">
          <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
            Riwayat Pemeriksaan Kulit
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Daftar seluruh hasil visual skin check yang tersimpan pada akun Anda.
          </p>
        </div>

        {/* State 1: Memerlukan Login */}
        {authError ? (
          <div className="bg-white rounded-3xl border border-gray-100 p-8 sm:p-12 text-center shadow-sm">
            <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Masuk untuk Melihat Riwayat</h2>
            <p className="text-sm text-gray-500 max-w-sm mx-auto mb-6">
              Riwayat analisis kulit hanya tersimpan bagi pengguna yang memiliki akun terdaftar.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                href="/login"
                className="px-6 py-2.5 bg-gray-900 text-white font-bold rounded-xl text-sm hover:bg-gray-800 transition-colors"
              >
                Masuk ke Akun
              </Link>
              <Link
                href="/register"
                className="px-6 py-2.5 bg-gray-100 text-gray-800 font-bold rounded-xl text-sm hover:bg-gray-200 transition-colors"
              >
                Daftar Akun Baru
              </Link>
            </div>
          </div>
        ) : isLoading ? (
          /* State 2: Loading Skeleton */
          <div className="space-y-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm animate-pulse flex items-center justify-between">
                <div className="space-y-2.5 w-2/3">
                  <div className="h-4 bg-gray-200 rounded w-1/4"></div>
                  <div className="h-3 bg-gray-100 rounded w-3/4"></div>
                </div>
                <div className="h-8 bg-gray-100 rounded-xl w-24"></div>
              </div>
            ))}
          </div>
        ) : history.length === 0 ? (
          /* State 3: Riwayat Kosong */
          <div className="bg-white rounded-3xl border border-gray-100 p-12 text-center shadow-sm">
            <div className="w-16 h-16 bg-gray-50 text-gray-400 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
            </div>
            <h3 className="text-lg font-bold text-gray-900 mb-2">Belum Ada Riwayat Analisis</h3>
            <p className="text-sm text-gray-500 max-w-sm mx-auto mb-6">
              Mulai scan wajah pertama Anda untuk melihat jenis kulit, temuan visual, dan rekomendasi produk BPOM.
            </p>
            <Link
              href="/skin-analysis"
              className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm transition-colors shadow"
            >
              Mulai Scan Wajah Sekarang
            </Link>
          </div>
        ) : (
          /* State 4: List Riwayat */
          <div className="space-y-4">
            {history.map((item) => (
              <div
                key={item.id}
                className="bg-white p-5 sm:p-6 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex flex-1 items-start gap-4">
                  {item.progressLog?.photo ? <img src={`/api/skin-progress/${item.progressLog.progressId}/photos/${item.progressLog.id}`} alt="Foto scan privat" className="hidden h-16 w-14 flex-shrink-0 rounded-xl bg-slate-100 object-cover sm:block"/> : <div aria-label="Foto tidak disimpan" className="hidden h-16 w-14 flex-shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-400 sm:flex"><svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 7h3l2-2h6l2 2h3v12H4zM12 10a3 3 0 100 6 3 3 0 000-6z"/></svg></div>}
                  <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700">
                      Tipe: {item.estimatedSkinType}
                    </span>
                    {item.progressLog ? <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">Sudah masuk Progress</span> : <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">Belum masuk Progress</span>}
                    <span className="text-xs text-gray-400">
                      • {new Date(item.createdAt).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed">
                    {item.overallSummary}
                  </p>
                  {getWorkflow(item) && <div className="mt-2 space-y-1 text-xs text-gray-600">
                    <p><b>Temuan:</b> {getWorkflow(item)?.findings?.length ? getWorkflow(item)?.findings?.map(finding => finding.label).filter(Boolean).join(', ') : 'Tidak ada temuan tersimpan'}</p>
                    <p><b>Prioritas:</b> {getWorkflow(item)?.priorities?.length ? getWorkflow(item)?.priorities?.join(', ') : 'Belum ada prioritas dipilih'}</p>
                    <p><b>Produk pilihan:</b> {selectedProductsFor(getWorkflow(item)).length ? selectedProductsFor(getWorkflow(item)).map(product => product.name).join(', ') : 'Tidak ada produk tambahan'}</p>
                  </div>}
                </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 flex-shrink-0 self-end sm:self-center">
                  {item.progressLog ? <Link href={`/skin-progress/${item.progressLog.progressId}`} className="px-3 py-2 text-emerald-700 text-xs font-semibold">Lihat sesi</Link> : <button type="button" onClick={() => openProgressChoices(item)} className="px-3 py-2 border border-emerald-200 text-emerald-700 text-xs font-semibold rounded-xl">Tambahkan ke Progress</button>}
                  <button
                    type="button"
                    onClick={() => openDetail(item.id)}
                    disabled={isDetailLoading}
                    className="px-4 py-2 bg-gray-900 hover:bg-gray-800 text-white text-xs font-semibold rounded-xl transition-colors"
                  >
                    {isDetailLoading ? 'Memuat…' : 'Buka Detail'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    disabled={deleteId === item.id}
                    className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                    title="Hapus analisis"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {scanToLink && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"><section role="dialog" aria-modal="true" aria-labelledby="link-progress-title" className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"><h2 id="link-progress-title" className="text-lg font-bold">Tambahkan scan ke Skin Progress</h2><p className="mt-2 text-sm text-gray-600">Pilih sesi aktif untuk meninjau scan ini sebagai pemeriksaan baru. Jika membuat sesi baru, scan menjadi baseline.</p><label className="mt-5 grid gap-2 text-sm font-semibold">Sesi progres aktif<select className="w-full rounded-xl border border-gray-200 px-3 py-3 text-sm font-normal" value={targetProgressId} onChange={event => setTargetProgressId(event.target.value)}><option value="">Buat sesi baru (scan ini menjadi baseline)</option>{progressOptions.map(progress => <option key={progress.id} value={progress.id}>Mulai {new Date(progress.startedAt).toLocaleDateString('id-ID')} · {progress.status === 'active' ? 'Active' : 'Completed'}</option>)}</select></label><p className="mt-2 text-xs text-gray-500">Foto scan lama tidak tersedia untuk disimpan; sesi aktif akan memakai hasil analisis dan meminta persetujuan sebelum menambah riwayat.</p><div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setScanToLink(null)} disabled={isLinking} className="rounded-xl border px-4 py-2.5 text-sm">Batal</button><button type="button" onClick={addScanToProgress} disabled={isLinking} className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{isLinking ? 'Menyiapkan…' : targetProgressId ? 'Review & tambahkan' : 'Buat sesi baru'}</button></div></section></div>}

        {/* MODAL DETAIL ANALISIS */}
        {selectedDetail && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl animate-in zoom-in-95">
              <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-6">
                <div>
                  <span className="text-xs text-emerald-700 font-bold bg-emerald-50 px-2.5 py-0.5 rounded-full">
                    Tipe Kulit: {selectedDetail.estimatedSkinType}
                  </span>
                  {history.find(item => item.id === selectedDetail.id)?.progressLog ? <span className="ml-2 text-xs text-emerald-800 font-bold bg-emerald-100 px-2.5 py-0.5 rounded-full">Sudah masuk Progress</span> : <span className="ml-2 text-xs text-slate-600 font-bold bg-slate-100 px-2.5 py-0.5 rounded-full">Belum masuk Progress</span>}
                  <h3 className="text-xl font-extrabold text-gray-900 mt-1">
                    Detail Riwayat Analisis Kulit
                  </h3>
                  <p className="text-xs text-gray-400">
                    {new Date(selectedDetail.createdAt).toLocaleString('id-ID')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDetail(null)}
                  className="p-2 text-gray-400 hover:text-gray-900 rounded-full hover:bg-gray-100 transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              </div>

              <div className="mb-6 overflow-hidden rounded-2xl bg-slate-100">
                {selectedDetail.progressLog?.photo ? <img src={`/api/skin-progress/${selectedDetail.progressLog.progressId}/photos/${selectedDetail.progressLog.id}`} alt="Foto pemeriksaan privat" className="max-h-[65vh] w-full bg-slate-100 object-contain"/> : <div className="flex min-h-64 flex-col items-center justify-center px-6 text-center"><span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-slate-400"><svg className="h-7 w-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M4 7h3l2-2h6l2 2h3v12H4zM12 10a3 3 0 100 6 3 3 0 000-6z"/></svg></span><p className="mt-3 text-sm font-semibold text-slate-700">Foto pemeriksaan tidak tersedia</p><p className="mt-1 text-xs text-slate-500">Foto tidak disimpan untuk scan ini.</p></div>}
              </div>

              {/* Summary */}
              <div className="mb-6">
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                  Ringkasan Analisis
                </h4>
                <p className="text-xs text-gray-700 leading-relaxed bg-gray-50 p-4 rounded-xl border border-gray-100">
                  {selectedDetail.overallSummary}
                </p>
              </div>

              {selectedDetail.analysisResult?.workflow && <div className="mb-6 space-y-4">
                <section className="rounded-xl border border-gray-100 p-4">
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-400">Masalah yang ditemukan dan diprioritaskan</h4>
                  <ul className="space-y-2 text-sm text-gray-700">{(selectedDetail.analysisResult.workflow.findings || []).map((finding, index) => {
                    const status = finding.key ? selectedDetail.analysisResult.workflow?.validations?.[finding.key]?.status : undefined;
                    return <li key={finding.key || index}><b>{finding.label || 'Temuan'}</b>{status ? ` · ${status === 'confirmed' ? 'Dikonfirmasi' : status === 'rejected' ? 'Dikoreksi' : 'Belum yakin'}` : ''}{finding.observation ? <span className="block text-xs text-gray-500">{finding.observation}</span> : null}</li>;
                  })}</ul>
                  <p className="mt-3 text-xs text-gray-500"><b>Prioritas:</b> {selectedDetail.analysisResult.workflow.priorities?.join(', ') || 'Belum ada prioritas'}</p>
                </section>
                <section className="rounded-xl border border-gray-100 p-4">
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-400">Produk yang dipilih</h4>
                  {selectedProductsFor(selectedDetail.analysisResult.workflow).length ? <ul className="space-y-1 text-sm text-gray-700">{selectedProductsFor(selectedDetail.analysisResult.workflow).map(product => <li key={product.id}>{product.name}{product.brand ? ` · ${product.brand}` : ''}{product.category ? ` · ${product.category}` : ''}</li>)}</ul> : <p className="text-sm text-gray-500">Tidak ada produk rekomendasi tambahan yang dipilih.</p>}
                </section>
                {(selectedDetail.analysisResult.workflow.plan?.morning || selectedDetail.analysisResult.workflow.plan?.evening) && <section className="rounded-xl border border-gray-100 p-4">
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-400">Rencana pemakaian tersimpan</h4>
                  <p className="whitespace-pre-line text-sm text-gray-700"><b>Pagi</b>{'\n'}{selectedDetail.analysisResult.workflow.plan.morning || 'Belum ada langkah.'}{'\n\n'}<b>Malam</b>{'\n'}{selectedDetail.analysisResult.workflow.plan.evening || 'Belum ada langkah.'}</p>
                </section>}
              </div>}

              {/* Temuan Parameter */}
              <div className="grid grid-cols-2 gap-3 mb-6 text-xs">
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                  <span className="text-gray-400 block mb-0.5">Jerawat & Noda:</span>
                  <span className="font-bold text-gray-900">{selectedDetail.analysisResult?.acne?.visualSeverity || '-'}</span>
                </div>
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                  <span className="text-gray-400 block mb-0.5">Kemerahan:</span>
                  <span className="font-bold text-gray-900">{selectedDetail.analysisResult?.redness?.visualIntensity || '-'}</span>
                </div>
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                  <span className="text-gray-400 block mb-0.5">Kilap Minyak:</span>
                  <span className="font-bold text-gray-900">{selectedDetail.analysisResult?.oiliness?.visualShine || '-'}</span>
                </div>
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                  <span className="text-gray-400 block mb-0.5">Kekeringan:</span>
                  <span className="font-bold text-gray-900">{selectedDetail.analysisResult?.dryness?.visualFlakiness || '-'}</span>
                </div>
              </div>

              {/* Rekomendasi Produk */}
              {selectedDetail.recommendedProducts && selectedDetail.recommendedProducts.length > 0 && (
                <div className="mb-6">
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
                    Produk Rekomendasi
                  </h4>
                  <div className="space-y-2.5">
                    {selectedDetail.recommendedProducts.map((p) => (
                      <div key={p.id} className="p-3 rounded-xl border border-gray-100 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <span className="text-[10px] text-emerald-700 font-bold uppercase">{p.brand}</span>
                          <p className="font-bold text-gray-900">{p.name}</p>
                          <p className="text-[11px] text-gray-500">{p.recommendationReason}</p>
                        </div>
                        <Link
                          href={`/products/${p.id}`}
                          className="px-3 py-1.5 bg-gray-900 text-white font-semibold rounded-lg text-[11px] hover:bg-gray-800 transition-colors whitespace-nowrap"
                        >
                          Lihat
                        </Link>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Close Button */}
              <div className="pt-4 border-t border-gray-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedDetail(null)}
                  className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-xs rounded-xl transition-colors"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
