'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SkinMetricsChart from '@/components/skin-analysis/SkinMetricsChart';
import {
  ArrowLeftIcon,
  CameraIcon,
  CloseIcon,
  HistoryIcon,
  PlusIcon,
  TrashIcon,
  UserIcon,
} from '@/components/ui/Icons';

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
  progressLog?: {
    id: string;
    progressId: string;
    progress: { id: string; status: string; startedAt: string; isDemo: boolean };
    photo: { id: string } | null;
  } | null;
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
  const [progressOptions, setProgressOptions] = useState<
    Array<{ id: string; status: string; startedAt: string; isDemo: boolean }>
  >([]);
  const [targetProgressId, setTargetProgressId] = useState('');
  const [isLinking, setIsLinking] = useState(false);

  const getWorkflow = (item: HistoryItem | FullAnalysisDetail) => item.analysisResult?.workflow;
  const selectedProductsFor = (workflow?: WorkflowData) =>
    workflow?.recommendations?.filter((product) =>
      workflow.selectedProducts?.includes(product.id)
    ) || [];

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
    fetch('/api/skin-analysis')
      .then(async (response) => {
        if (response.status === 401) return { authRequired: true, analyses: [] };
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Gagal memuat riwayat.');
        return data;
      })
      .then((data) => {
        if (cancelled) return;
        setAuthError(Boolean(data.authRequired));
        if (Array.isArray(data.analyses)) setHistory(data.analyses);
      })
      .catch((err) => {
        if (!cancelled) console.error('Failed to load history:', err);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const openProgressChoices = async (item: HistoryItem) => {
    setScanToLink(item);
    setTargetProgressId('');
    try {
      const response = await fetch('/api/skin-progress');
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal memuat sesi progres.');
      const options = (data.progress || []).filter(
        (progress: { status: string }) => progress.status === 'active'
      );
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
      router.push(
        `/skin-progress/${encodeURIComponent(progressId)}?analysisId=${encodeURIComponent(scanId)}`
      );
      return;
    }
    setIsLinking(true);
    try {
      const response = await fetch('/api/skin-progress/link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analysisId: scanToLink.id,
          ...(targetProgressId ? { progressId: targetProgressId } : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal menambahkan scan ke progres.');
      setScanToLink(null);
      await fetchHistory();
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Gagal menambahkan scan ke progres.');
    } finally {
      setIsLinking(false);
    }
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
      const res = await fetch(`/api/skin-analysis/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setHistory((prev) => prev.filter((item) => item.id !== id));
        if (selectedDetail?.id === id) setSelectedDetail(null);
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
    <div className="min-h-screen bg-[#FAF8F5] pb-24 pt-8">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4 mb-8">
          <Link
            href="/skin-analysis"
            className="inline-flex items-center gap-2 text-[#5C5E58] hover:text-[#1C1D1B] transition-colors text-xs sm:text-sm font-medium"
          >
            <ArrowLeftIcon className="w-4 h-4" />
            <span>Kembali ke Skin Analysis</span>
          </Link>
          <Link
            href="/skin-analysis"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#1C1D1B] hover:bg-[#3E5040] text-[#FAF8F5] text-xs font-semibold rounded-full transition-colors shadow-xs"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            <span>Scan Baru</span>
          </Link>
        </div>

        <div className="mb-8">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#556B57]">
            Private Skin Archive
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1D1B] tracking-tight mt-1">
            Riwayat Pemeriksaan Kulit
          </h1>
          <p className="text-sm text-[#5C5E58] mt-1.5">
            Daftar seluruh hasil visual skin check yang tersimpan pada akun Anda.
          </p>
        </div>

        {authError ? (
          <div className="bg-white rounded-[28px] border border-[#E8E3D9] p-10 text-center shadow-xs">
            <div className="w-14 h-14 bg-[#EAF0E9] text-[#3E5040] rounded-2xl flex items-center justify-center mx-auto mb-4">
              <UserIcon className="w-7 h-7" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#1C1D1B] mb-2">
              Masuk untuk Melihat Riwayat
            </h2>
            <p className="text-sm text-[#5C5E58] max-w-sm mx-auto mb-6">
              Riwayat analisis kulit tersimpan secara privat bagi pengguna yang memiliki akun terdaftar.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                href="/login"
                className="px-6 py-2.5 bg-[#1C1D1B] text-[#FAF8F5] font-semibold rounded-full text-sm hover:bg-[#3E5040] transition-colors"
              >
                Masuk ke Akun
              </Link>
              <Link
                href="/register"
                className="px-6 py-2.5 bg-[#F3EFE8] text-[#1C1D1B] font-semibold rounded-full text-sm hover:bg-[#EBE5DA] transition-colors"
              >
                Daftar Akun Baru
              </Link>
            </div>
          </div>
        ) : isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="bg-white p-6 rounded-[24px] border border-[#E8E3D9] animate-pulse flex items-center justify-between"
              >
                <div className="space-y-2.5 w-2/3">
                  <div className="h-4 bg-[#EFECE4] rounded w-1/4" />
                  <div className="h-3 bg-[#F3EFE8] rounded w-3/4" />
                </div>
                <div className="h-8 bg-[#F3EFE8] rounded-full w-24" />
              </div>
            ))}
          </div>
        ) : history.length === 0 ? (
          <div className="bg-white rounded-[28px] border border-[#E8E3D9] p-12 text-center shadow-xs">
            <div className="w-14 h-14 bg-[#F3EFE8] text-[#5C5E58] rounded-2xl flex items-center justify-center mx-auto mb-4">
              <HistoryIcon className="w-7 h-7" />
            </div>
            <h3 className="font-display text-lg font-bold text-[#1C1D1B] mb-2">
              Belum Ada Riwayat Analisis
            </h3>
            <p className="text-sm text-[#5C5E58] max-w-sm mx-auto mb-6">
              Mulai scan wajah pertama Anda untuk melihat estimasi tipe kulit, temuan visual, dan rekomendasi produk BPOM.
            </p>
            <Link
              href="/skin-analysis"
              className="inline-flex px-6 py-3 bg-[#1C1D1B] hover:bg-[#3E5040] text-white font-semibold rounded-full text-xs transition-colors"
            >
              Mulai Scan Wajah Sekarang
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {history.map((item) => (
              <div
                key={item.id}
                className="bg-white p-5 sm:p-6 rounded-[24px] border border-[#E8E3D9] shadow-xs hover:border-[#CFC7B8] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex flex-1 items-start gap-4">
                  {item.progressLog?.photo ? (
                    <img
                      src={`/api/skin-progress/${item.progressLog.progressId}/photos/${item.progressLog.id}`}
                      alt="Foto scan privat"
                      className="hidden h-16 w-14 shrink-0 rounded-2xl bg-[#F3EFE8] object-cover sm:block border border-[#E8E3D9]"
                    />
                  ) : (
                    <div
                      aria-label="Foto tidak disimpan"
                      className="hidden h-16 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#F3EFE8] text-[#868881] sm:flex border border-[#E8E3D9]"
                    >
                      <CameraIcon className="h-5 w-5" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className="px-3 py-0.5 rounded-full text-xs font-bold bg-[#EAF0E9] text-[#3E5040] border border-[#CFDCD0]">
                        Tipe: {item.estimatedSkinType}
                      </span>
                      {item.progressLog ? (
                        <span className="px-3 py-0.5 rounded-full text-xs font-semibold bg-[#1C1D1B] text-[#FAF8F5]">
                          Masuk Progress
                        </span>
                      ) : (
                        <span className="px-3 py-0.5 rounded-full text-xs font-semibold bg-[#F3EFE8] text-[#5C5E58]">
                          Belum di Progress
                        </span>
                      )}
                      <span className="text-xs font-mono text-[#868881]">
                        {new Date(item.createdAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-[#3C3E3A] line-clamp-2 leading-relaxed">
                      {item.overallSummary}
                    </p>

                    {getWorkflow(item) && (
                      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#5C5E58]">
                        <span>
                          <b className="text-[#1C1D1B]">Prioritas:</b>{' '}
                          {getWorkflow(item)?.priorities?.length
                            ? getWorkflow(item)?.priorities?.join(', ')
                            : 'Belum dipilih'}
                        </span>
                        <span>
                          <b className="text-[#1C1D1B]">Produk pilihan:</b>{' '}
                          {selectedProductsFor(getWorkflow(item)).length
                            ? selectedProductsFor(getWorkflow(item))
                                .map((product) => product.name)
                                .join(', ')
                            : 'Tidak ada tambahan'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-center">
                  {item.progressLog ? (
                    <Link
                      href={`/skin-progress/${item.progressLog.progressId}`}
                      className="px-3.5 py-2 text-[#3E5040] text-xs font-semibold hover:underline"
                    >
                      Lihat Sesi
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openProgressChoices(item)}
                      className="px-3.5 py-2 border border-[#CFDCD0] bg-[#EAF0E9]/60 text-[#3E5040] text-xs font-semibold rounded-full hover:bg-[#EAF0E9] transition-colors cursor-pointer"
                    >
                      + Progress
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openDetail(item.id)}
                    disabled={isDetailLoading}
                    className="px-4 py-2 bg-[#1C1D1B] hover:bg-[#3E5040] text-[#FAF8F5] text-xs font-semibold rounded-full transition-colors cursor-pointer"
                  >
                    {isDetailLoading ? 'Memuat…' : 'Detail'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    disabled={deleteId === item.id}
                    className="p-2 text-[#868881] hover:text-[#A3483F] hover:bg-[#FDF2F0] rounded-full transition-colors cursor-pointer"
                    title="Hapus analisis"
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Modal Link to Progress */}
        {scanToLink && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1D1B]/45 backdrop-blur-sm p-4">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="link-progress-title"
              className="w-full max-w-lg rounded-[28px] bg-[#FAF8F5] border border-[#E8E3D9] p-6 sm:p-7 shadow-2xl"
            >
              <h2 id="link-progress-title" className="font-display text-lg font-bold text-[#1C1D1B]">
                Tambahkan Scan ke Skin Progress
              </h2>
              <p className="mt-2 text-sm text-[#5C5E58]">
                Pilih sesi aktif untuk meninjau scan ini sebagai pemeriksaan baru, atau buat sesi baru sebagai baseline.
              </p>
              <label className="mt-5 grid gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#5C5E58]">
                Sesi Progres Aktif
                <select
                  className="w-full rounded-xl border border-[#E8E3D9] bg-white px-3.5 py-3 text-sm font-normal text-[#1C1D1B]"
                  value={targetProgressId}
                  onChange={(event) => setTargetProgressId(event.target.value)}
                >
                  <option value="">Buat sesi baru (scan ini menjadi baseline)</option>
                  {progressOptions.map((progress) => (
                    <option key={progress.id} value={progress.id}>
                      Mulai {new Date(progress.startedAt).toLocaleDateString('id-ID')} ·{' '}
                      {progress.status === 'active' ? 'Active' : 'Completed'}
                    </option>
                  ))}
                </select>
              </label>
              <p className="mt-2 text-xs text-[#868881]">
                Foto scan lama tidak tersimpan; sesi aktif akan memakai hasil analisis dan meminta persetujuan sebelum menambah riwayat.
              </p>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setScanToLink(null)}
                  disabled={isLinking}
                  className="rounded-full border border-[#E8E3D9] bg-white px-5 py-2.5 text-xs font-semibold text-[#1C1D1B] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={addScanToProgress}
                  disabled={isLinking}
                  className="rounded-full bg-[#1C1D1B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#3E5040] disabled:opacity-50 cursor-pointer"
                >
                  {isLinking
                    ? 'Menyiapkan…'
                    : targetProgressId
                    ? 'Review & Tambahkan'
                    : 'Buat Sesi Baru'}
                </button>
              </div>
            </section>
          </div>
        )}

        {/* Modal Detail Analisis */}
        {selectedDetail && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1B1B19]/45 backdrop-blur-md">
            <div className="glass-overlay rounded-[32px] max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl space-y-6">
              <div className="flex items-start justify-between pb-4 border-b border-[#E8E3D9]">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-[#3E5040] font-bold bg-[#EAF0E9] border border-[#CFDCD0] px-3 py-0.5 rounded-full">
                      Tipe Kulit: {selectedDetail.estimatedSkinType}
                    </span>
                    <span className="text-xs font-mono text-[#868881]">
                      {new Date(selectedDetail.createdAt).toLocaleString('id-ID')}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#1C1D1B] mt-2">
                    Detail Riwayat Analisis Kulit
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDetail(null)}
                  aria-label="Tutup detail"
                  className="p-2 text-[#5C5E58] hover:text-[#1C1D1B] rounded-full bg-white border border-[#E8E3D9] transition-colors cursor-pointer"
                >
                  <CloseIcon className="w-4 h-4" />
                </button>
              </div>

              {selectedDetail.progressLog?.photo ? (
                <div className="overflow-hidden rounded-2xl bg-[#191B18] border border-[#E8E3D9]">
                  <img
                    src={`/api/skin-progress/${selectedDetail.progressLog.progressId}/photos/${selectedDetail.progressLog.id}`}
                    alt="Foto pemeriksaan privat"
                    className="max-h-[55vh] w-full object-contain"
                  />
                </div>
              ) : (
                <div className="rounded-2xl bg-white border border-[#E8E3D9] py-8 px-6 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3EFE8] text-[#868881]">
                    <CameraIcon className="w-6 h-6" />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-[#1C1D1B]">
                    Foto Pemeriksaan Tidak Tersedia
                  </p>
                  <p className="mt-1 text-xs text-[#868881]">
                    Foto tidak disimpan secara permanen untuk scan ini demi privasi Anda.
                  </p>
                </div>
              )}

              <div>
                <h4 className="text-[11px] font-bold text-[#5C5E58] uppercase tracking-[0.16em] mb-2">
                  Ringkasan Visual
                </h4>
                <p className="text-sm text-[#3C3E3A] leading-relaxed bg-white p-4 rounded-2xl border border-[#E8E3D9]">
                  {selectedDetail.overallSummary}
                </p>
              </div>

              <SkinMetricsChart
                findings={[
                  {
                    key: 'acne',
                    label: 'Jerawat',
                    severity: selectedDetail.analysisResult?.acne?.visualSeverity || 'Unknown',
                  },
                  {
                    key: 'redness',
                    label: 'Kemerahan',
                    severity: selectedDetail.analysisResult?.redness?.visualIntensity || 'Unknown',
                  },
                  {
                    key: 'oiliness',
                    label: 'Kilap Minyak',
                    severity: selectedDetail.analysisResult?.oiliness?.visualShine || 'Unknown',
                  },
                  {
                    key: 'dryness',
                    label: 'Kekeringan',
                    severity: selectedDetail.analysisResult?.dryness?.visualFlakiness || 'Unknown',
                  },
                ]}
                confidence={selectedDetail.confidence}
                estimatedSkinType={selectedDetail.estimatedSkinType}
              />

              {selectedDetail.analysisResult?.workflow && (
                <div className="space-y-4">
                  <section className="rounded-2xl bg-white border border-[#E8E3D9] p-4">
                    <h4 className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#5C5E58]">
                      Masalah & Prioritas
                    </h4>
                    <p className="text-xs text-[#5C5E58]">
                      <b className="text-[#1C1D1B]">Prioritas:</b>{' '}
                      {selectedDetail.analysisResult.workflow.priorities?.join(', ') ||
                        'Belum ada prioritas'}
                    </p>
                  </section>

                  {(selectedDetail.analysisResult.workflow.plan?.morning ||
                    selectedDetail.analysisResult.workflow.plan?.evening) && (
                    <section className="rounded-2xl bg-white border border-[#E8E3D9] p-4 space-y-2">
                      <h4 className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#5C5E58]">
                        Rencana Pemakaian Tersimpan
                      </h4>
                      <div className="grid gap-3 sm:grid-cols-2 text-xs text-[#3C3E3A]">
                        <div className="rounded-xl bg-[#FAF8F5] p-3 border border-[#E8E3D9]">
                          <b className="block text-[#1C1D1B] mb-1">Pagi (AM)</b>
                          <p className="whitespace-pre-line leading-relaxed">
                            {selectedDetail.analysisResult.workflow.plan.morning ||
                              'Belum ada langkah.'}
                          </p>
                        </div>
                        <div className="rounded-xl bg-[#FAF8F5] p-3 border border-[#E8E3D9]">
                          <b className="block text-[#1C1D1B] mb-1">Malam (PM)</b>
                          <p className="whitespace-pre-line leading-relaxed">
                            {selectedDetail.analysisResult.workflow.plan.evening ||
                              'Belum ada langkah.'}
                          </p>
                        </div>
                      </div>
                    </section>
                  )}
                </div>
              )}

              {selectedDetail.recommendedProducts &&
                selectedDetail.recommendedProducts.length > 0 && (
                  <div>
                    <h4 className="text-[11px] font-bold text-[#5C5E58] uppercase tracking-[0.16em] mb-3">
                      Produk Rekomendasi
                    </h4>
                    <div className="space-y-2">
                      {selectedDetail.recommendedProducts.map((p) => (
                        <div
                          key={p.id}
                          className="p-3.5 rounded-2xl bg-white border border-[#E8E3D9] flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="text-[10px] text-[#556B57] font-bold uppercase tracking-wider">
                              {p.brand}
                            </span>
                            <p className="font-bold text-[#1C1D1B] truncate">{p.name}</p>
                            <p className="text-[11px] text-[#5C5E58] line-clamp-2 mt-0.5">
                              {p.recommendationReason}
                            </p>
                          </div>
                          <Link
                            href={`/products/${p.id}`}
                            className="px-3.5 py-2 bg-[#1C1D1B] text-[#FAF8F5] font-semibold rounded-full text-[11px] hover:bg-[#3E5040] transition-colors shrink-0"
                          >
                            Lihat
                          </Link>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              <div className="pt-4 border-t border-[#E8E3D9] flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedDetail(null)}
                  className="px-6 py-2.5 bg-[#1C1D1B] hover:bg-[#3E5040] text-white font-semibold text-xs rounded-full transition-colors cursor-pointer"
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
