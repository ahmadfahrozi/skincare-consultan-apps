'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { validateImageFile, analyzeCanvasQuality, type ImageQualityMetrics } from '@/lib/imageValidation';
import SkinMetricsChart from '@/components/skin-analysis/SkinMetricsChart';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BottlePlaceholderIcon,
  CameraIcon,
  CheckIcon,
  HistoryIcon,
  MoonIcon,
  ScanFaceIcon,
  SearchIcon,
  ShieldCheckIcon,
  SparklesIcon,
  SunIcon,
  UploadIcon,
} from '@/components/ui/Icons';

type Finding = {
  key: string;
  label: string;
  observation: string;
  area: string;
  severity: string;
  confidence: string;
};
type Product = {
  id: string;
  name: string;
  brand: string;
  category: string;
  imageUrl: string | null;
  price: number | null;
  bpomStatus?: string;
  manual?: boolean;
  ingredients?: string[];
  recommendationReason?: string;
};
type Solution = {
  problem: string;
  goal: string;
  ingredients: { name: string; function: string; reason?: string; alreadyCovered?: boolean }[];
  sensitivityNote: string;
  dataStatus?: string;
};
type Analysis = {
  id: string | null;
  analysis: {
    estimatedSkinType: string;
    confidence: string;
    overallSummary: string;
    findings: Finding[];
    limitations?: string[];
  };
};
type RecommendationResponse = {
  error?: string;
  solutions?: Solution[];
  products?: Product[];
  plan?: { morning?: string; evening?: string };
};
type ProgressSummary = { id: string; status: string; logs: Array<{ analysisId?: string | null }> };
const HANDOFF_KEY = 'skincheck:face-scan-handoff';

const steps = [
  'Scan & Profil',
  'Analisis & Validasi',
  'Prioritas & Solusi',
  'Pilih Produk',
  'Rencana Pemakaian',
];
const concerns = [
  'Acne',
  'Blackheads',
  'Oiliness',
  'Dryness',
  'Redness',
  'Acne Marks',
  'Uneven Tone',
  'Texture',
];
const skinTypes = ['Normal', 'Dry', 'Oily', 'Combination', 'Sensitive', 'Not Sure'];
const skinTones = ['Fair', 'Light', 'Medium', 'Tan', 'Deep', 'Not Sure'];
const categories = ['Facial Wash', 'Toner', 'Serum', 'Moisturizer', 'Sunscreen', 'Lainnya'];
const budgets = ['< Rp50 ribu', 'Rp50–150 ribu', 'Rp150–300 ribu', '> Rp300 ribu', 'Tidak dibatasi'];

async function readApiJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (!text.trim()) {
    throw new Error(
      response.ok
        ? `Server mengembalikan respons kosong (HTTP ${response.status}). Coba muat ulang halaman.`
        : `Server gagal memproses permintaan (HTTP ${response.status}) dan tidak mengirim detail error.`
    );
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    const detail = text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180);
    throw new Error(`Respons server tidak valid (HTTP ${response.status})${detail ? `: ${detail}` : '.'}`);
  }
}

export default function SkinAnalysisPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [image, setImage] = useState('');
  const [skinType, setSkinType] = useState('Not Sure');
  const [tone, setTone] = useState('Not Sure');
  const [selectedConcerns, setSelectedConcerns] = useState<string[]>([]);
  const [condition, setCondition] = useState('');
  const [allergies, setAllergies] = useState('');
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [validations, setValidations] = useState<
    Record<string, { status: string; correction: string }>
  >({});
  const [priorities, setPriorities] = useState<string[]>([]);
  const [budgetIndex, setBudgetIndex] = useState(4);
  const [category, setCategory] = useState(categories[0]);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<Product[]>([]);
  const [owned, setOwned] = useState<Product[]>([]);
  const [manualName, setManualName] = useState('');
  const [solutions, setSolutions] = useState<Solution[]>([]);
  const [recommendations, setRecommendations] = useState<Product[]>([]);
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [plan, setPlan] = useState({ morning: '', evening: '' });
  const [progressPhotoConsent, setProgressPhotoConsent] = useState(false);
  const [progressId, setProgressId] = useState('');
  const [error, setError] = useState('');
  const [qualityInvalid, setQualityInvalid] = useState(false);
  const [qualityMetrics, setQualityMetrics] = useState<ImageQualityMetrics | null>(null);
  const [activeProgressId, setActiveProgressId] = useState('');
  const [linkedProgressId, setLinkedProgressId] = useState('');
  const [busy, setBusy] = useState(false);
  const [camera, setCamera] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => () => stream.current?.getTracks().forEach((track) => track.stop()), []);

  useEffect(() => {
    if (camera && video.current && stream.current) {
      video.current.srcObject = stream.current;
      void video.current.play();
    }
  }, [camera]);

  useEffect(() => {
    if (query.trim().length < 2) return;
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/skin-analysis/products?q=${encodeURIComponent(query)}&category=${encodeURIComponent(category)}`
        );
        const data = await response.json();
        setMatches(data.products || []);
      } catch {
        setMatches([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query, category]);

  useEffect(() => {
    if (step !== 5 || !analysis?.id) return;
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch('/api/skin-progress', { cache: 'no-store' });
        if (!response.ok) return;
        const data = await response.json();
        const sessions = (data.progress || []) as ProgressSummary[];
        if (cancelled) return;
        const linked = sessions.find((session) =>
          session.logs.some((log) => log.analysisId === analysis.id)
        );
        setLinkedProgressId(linked?.id || '');
        setActiveProgressId(
          linked?.id || sessions.find((session) => session.status === 'active')?.id || ''
        );
      } catch {
        /* biarkan pengguna memakai alur baseline */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [step, analysis?.id, progressId]);

  const profile = { skinType, tone, concerns: selectedConcerns, condition, allergies };
  const recommendationGroups = recommendations.reduce<Record<string, Product[]>>(
    (groups, product) => {
      const name = product.category || 'Lainnya';
      (groups[name] ||= []).push(product);
      return groups;
    },
    {}
  );

  const save = async (workflow: Record<string, unknown>) => {
    if (!analysis?.id) throw new Error('ID analisis tidak tersedia untuk disimpan.');
    const response = await fetch(`/api/skin-analysis/${analysis.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workflow: {
          profile,
          findings: analysis.analysis.findings,
          validations,
          priorities,
          preferences: { budget: budgets[budgetIndex] },
          ownedProducts: owned,
          solutions,
          recommendations,
          selectedProducts,
          plan,
          ...workflow,
        },
      }),
    });
    if (!response.ok) throw new Error((await response.json()).error || 'Gagal menyimpan progres.');
  };

  const captureFile = (selected?: File) => {
    if (!selected) return;
    const validation = validateImageFile(selected);
    if (!validation.isValid) {
      setError(validation.error || 'Foto tidak valid.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const img = new window.Image();
      img.onload = () => {
        const c = canvas.current;
        if (!c) return;
        const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
        const quality = analyzeCanvasQuality(c);
        if (!quality.isValid) {
          setError(`${quality.reason || 'Kualitas foto kurang baik.'} ${quality.advice || ''}`.trim());
          setQualityInvalid(true);
          setQualityMetrics(quality.metrics || null);
        } else {
          setError('');
          setQualityInvalid(false);
          setQualityMetrics(quality.metrics || null);
        }
        setImage(c.toDataURL('image/jpeg', 0.88));
      };
      img.onerror = () => setError('Berkas gambar rusak atau tidak dapat dibaca.');
      img.src = dataUrl;
    };
    reader.readAsDataURL(selected);
  };

  const startCamera = async () => {
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false,
      });
      setCamera(true);
      setError('');
    } catch {
      setError('Kamera tidak dapat diakses. Silakan unggah foto.');
    }
  };

  const stopCamera = () => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    setCamera(false);
  };

  const takePhoto = () => {
    if (!video.current || !canvas.current) return;
    const c = canvas.current;
    const scale = Math.min(1, 1280 / Math.max(video.current.videoWidth, video.current.videoHeight));
    c.width = Math.round(video.current.videoWidth * scale);
    c.height = Math.round(video.current.videoHeight * scale);
    c.getContext('2d')?.drawImage(video.current, 0, 0, c.width, c.height);
    const quality = analyzeCanvasQuality(c);
    if (!quality.isValid) {
      setError(`${quality.reason || 'Kualitas foto kurang baik.'} ${quality.advice || ''}`.trim());
      setQualityInvalid(true);
      setQualityMetrics(quality.metrics || null);
    } else {
      setError('');
      setQualityInvalid(false);
      setQualityMetrics(quality.metrics || null);
    }
    setImage(c.toDataURL('image/jpeg', 0.88));
    stopCamera();
  };

  const runAnalysis = async () => {
    if (!image || qualityInvalid) {
      setError(
        qualityInvalid
          ? 'Ambil foto baru dengan kualitas yang lebih baik sebelum analisis.'
          : 'Ambil atau unggah foto terlebih dahulu.'
      );
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/skin-analysis/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(45_000),
        body: JSON.stringify({ imageBase64: image, consentSavePhoto: false, profile }),
      });
      const data = await readApiJson<Analysis & { error?: string }>(response);
      if (!response.ok) throw new Error(data.error || 'Analisis gagal.');
      setAnalysis(data);
      setValidations(
        Object.fromEntries(
          (data.analysis.findings || []).map((finding: Finding) => [
            finding.key,
            { status: 'unsure', correction: '' },
          ])
        )
      );
      setStep(1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Terjadi kesalahan saat menganalisis foto.');
    } finally {
      setBusy(false);
    }
  };

  const buildSolutions = async (problems: string[]) => {
    if (!analysis?.id) throw new Error('Analisis belum tersedia.');
    const response = await fetch('/api/skin-analysis/recommendations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        analysisId: analysis.id,
        priorities: problems,
        skinType,
        allergies,
        budget: budgets[budgetIndex],
        ownedProducts: owned,
      }),
    });
    const data = await readApiJson<RecommendationResponse>(response);
    if (!response.ok) throw new Error(data.error || 'Gagal menyusun solusi.');
    setSolutions(data.solutions || []);
    setRecommendations(data.products || []);
    setPlan({ morning: data.plan?.morning || '', evening: data.plan?.evening || '' });
  };

  const buildUsagePlan = async () => {
    if (!analysis?.id) throw new Error('Analisis belum tersedia.');
    const chosen = recommendations.filter((product) => selectedProducts.includes(product.id));
    const response = await fetch('/api/skin-analysis/recommendations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        analysisId: analysis.id,
        priorities,
        skinType,
        allergies,
        budget: budgets[budgetIndex],
        ownedProducts: [...owned, ...chosen],
        selectedProductIds: selectedProducts,
      }),
    });
    const data = await readApiJson<RecommendationResponse>(response);
    if (!response.ok) throw new Error(data.error || 'Gagal menyusun saran pemakaian.');
    setPlan({ morning: data.plan?.morning || '', evening: data.plan?.evening || '' });
  };

  const startSkinProgress = async () => {
    if (!analysis?.id) {
      setError('Hasil scan baseline belum tersedia.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/skin-progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analysisId: analysis.id,
          photoConsent: progressPhotoConsent,
          ...(progressPhotoConsent ? { imageBase64: image } : {}),
        }),
      });
      const data = await readApiJson<{ error?: string; progressId?: string; progress?: { id: string } }>(
        response
      );
      if (!response.ok) {
        if (response.status === 409 && data.progressId) {
          setProgressId(data.progressId);
          return;
        }
        throw new Error(data.error || 'Gagal memulai Skin Progress.');
      }
      setProgressId(data.progress?.id || '');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memulai Skin Progress.');
    } finally {
      setBusy(false);
    }
  };

  const addToProgress = () => {
    if (!analysis?.id || !activeProgressId) return;
    try {
      window.sessionStorage.setItem(
        HANDOFF_KEY,
        JSON.stringify({ analysisId: analysis.id, image, quality: qualityMetrics })
      );
    } catch {
      /* sessionStorage bisa diblokir; foto dapat diunggah ulang di halaman progress */
    }
    router.push(`/skin-progress/${activeProgressId}?analysisId=${encodeURIComponent(analysis.id)}`);
  };

  const toggle = (values: string[], value: string, setter: (next: string[]) => void) =>
    setter(values.includes(value) ? values.filter((item) => item !== value) : [...values, value]);

  const next = async () => {
    setError('');
    setBusy(true);
    try {
      if (step === 1) {
        const confirmed =
          analysis?.analysis.findings
            .filter((f) => validations[f.key]?.status === 'confirmed')
            .map((f) => f.label) || [];
        const rejected = new Set(
          analysis?.analysis.findings
            .filter((f) => validations[f.key]?.status === 'rejected')
            .map((f) => f.label) || []
        );
        const initial = [...new Set([...confirmed, ...selectedConcerns])].filter(
          (x) => !rejected.has(x)
        );
        setPriorities(initial);
        await buildSolutions(initial);
        setStep(2);
      } else if (step === 2) {
        await buildSolutions(priorities);
        setSelectedProducts([]);
        setStep(3);
      } else if (step === 3) {
        await buildUsagePlan();
        setStep(4);
      } else if (step === 4) {
        await save({ selectedProducts, plan, addedToProgressAt: new Date().toISOString() });
        setStep(5);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memproses langkah ini.');
    } finally {
      setBusy(false);
    }
  };

  const addOwned = (product: Product) => {
    if (!owned.some((item) => item.id === product.id)) setOwned((current) => [...current, product]);
    setQuery('');
    setMatches([]);
  };

  const inputClass =
    'w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F5] px-4 py-3 text-sm text-[#1C1D1B] placeholder-[#868881] outline-none focus:border-[#556B57] focus:ring-2 focus:ring-[#556B57]/20 focus:bg-white transition-all';

  return (
    <div className="min-h-screen bg-[#FAF8F4] px-4 py-8 sm:px-6 lg:px-8 pb-20">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#4A5D4B]">
              Skin Genius Diagnostic
            </p>
            <h1 className="mt-1 font-editorial text-3xl sm:text-4xl font-semibold text-[#1B1B19] tracking-tight">
              Analisis Kulit Personal
            </h1>
          </div>
          <Link
            href="/skin-analysis/history"
            className="inline-flex items-center gap-2 rounded-full bg-white border border-[#E7DFD2] px-4 py-2.5 text-xs font-semibold text-[#1B1B19] hover:bg-[#F2ECE2] transition-colors"
          >
            <HistoryIcon className="w-4 h-4 text-[#4A5D4B]" />
            <span>Riwayat Analisis</span>
          </Link>
        </header>

        {/* Stepper Bar */}
        <nav
          aria-label="Tahapan analisis"
          className="mb-6 rounded-[24px] border border-[#E8E3D9] bg-white p-4 sm:p-5 shadow-xs"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-semibold text-[#5C5E58]">
              {step === 5 ? 'Selesai & Tersimpan' : `Langkah ${step + 1} dari ${steps.length}`}
            </span>
            <span className="text-xs font-bold text-[#3E5040]">
              {step === 5 ? 'Ringkasan Akhir' : steps[step]}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-[#EFECE4]">
            <div
              className="h-full rounded-full bg-[#556B57] transition-all duration-500"
              style={{ width: `${Math.min(((step + 1) / steps.length) * 100, 100)}%` }}
            />
          </div>
          <div className="mt-4 hidden grid-cols-5 gap-2 sm:grid">
            {steps.map((label, index) => {
              const active = index === step;
              const done = index < step || step === 5;
              return (
                <div
                  key={label}
                  className={`flex items-center gap-2 text-xs ${
                    active
                      ? 'font-bold text-[#1C1D1B]'
                      : done
                      ? 'font-semibold text-[#556B57]'
                      : 'text-[#9B978C]'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-mono font-bold shrink-0 ${
                      active
                        ? 'bg-[#1C1D1B] text-white'
                        : done
                        ? 'bg-[#EAF0E9] text-[#3E5040] border border-[#CFDCD0]'
                        : 'bg-[#F3EFE8] text-[#868881]'
                    }`}
                  >
                    {done && !active ? <CheckIcon className="w-3 h-3" /> : index + 1}
                  </span>
                  <span className="truncate">{label}</span>
                </div>
              );
            })}
          </div>
        </nav>

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-[#F3D4CF] bg-[#FDF2F0] p-4 text-sm text-[#A3483F] font-medium"
          >
            {error}
          </div>
        )}

        {/* Main Studio Surface */}
        <section className="rounded-[32px] border border-[#E8E3D9] bg-white p-5 sm:p-8 lg:p-10 shadow-xs">
          {/* STEP 0: SCAN & PROFILE */}
          {step === 0 && (
            <div className="grid gap-8 lg:grid-cols-12 items-start">
              {/* Left: Face Scan Studio Viewport */}
              <div className="lg:col-span-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#1C1D1B]">
                      1. Pemindaian Wajah
                    </h2>
                    <p className="text-xs text-[#5C5E58] mt-1">
                      Hadapkan wajah ke cahaya merata tanpa filter. Foto tidak disimpan permanen pada tahap ini.
                    </p>
                  </div>
                </div>

                {/* Dark Studio Reticle Viewport */}
                <div className="relative rounded-[26px] bg-[#191B18] border border-[#2C2F2A] overflow-hidden min-h-[340px] flex flex-col items-center justify-center p-5 scan-grid-bg">
                  {/* Corner Brackets */}
                  <div className="pointer-events-none absolute top-4 left-4 w-5 h-5 border-t-2 border-l-2 border-[#A8C1AA]/70 rounded-tl-md" />
                  <div className="pointer-events-none absolute top-4 right-4 w-5 h-5 border-t-2 border-r-2 border-[#A8C1AA]/70 rounded-tr-md" />
                  <div className="pointer-events-none absolute bottom-4 left-4 w-5 h-5 border-b-2 border-l-2 border-[#A8C1AA]/70 rounded-bl-md" />
                  <div className="pointer-events-none absolute bottom-4 right-4 w-5 h-5 border-b-2 border-r-2 border-[#A8C1AA]/70 rounded-br-md" />

                  {camera ? (
                    <div className="w-full space-y-4 relative z-10">
                      <div className="relative mx-auto max-w-sm overflow-hidden rounded-2xl bg-black">
                        <video
                          ref={video}
                          playsInline
                          className="w-full max-h-[340px] object-cover scale-x-[-1]"
                        />
                        {/* Oval Guide Overlay */}
                        <svg
                          viewBox="0 0 200 240"
                          className="pointer-events-none absolute inset-0 w-full h-full"
                        >
                          <ellipse
                            cx="100"
                            cy="115"
                            rx="58"
                            ry="80"
                            fill="none"
                            stroke="rgba(168,193,170,0.8)"
                            strokeWidth="1.5"
                            strokeDasharray="5 5"
                          />
                        </svg>
                        <div className="pointer-events-none absolute inset-x-8 top-6 h-0.5 bg-gradient-to-r from-transparent via-[#A8C1AA] to-transparent animate-scan-sweep" />
                      </div>
                      <div className="flex justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={takePhoto}
                          className="inline-flex items-center gap-2 rounded-full bg-[#EAF0E9] text-[#1C1D1B] px-6 py-2.5 text-xs font-bold hover:bg-white transition-colors cursor-pointer"
                        >
                          <CameraIcon className="w-4 h-4" />
                          <span>Ambil Foto</span>
                        </button>
                        <button
                          type="button"
                          onClick={stopCamera}
                          className="rounded-full bg-white/10 text-[#FAF8F5] border border-white/20 px-5 py-2.5 text-xs font-semibold hover:bg-white/20 transition-colors cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  ) : image ? (
                    <div className="w-full flex flex-col items-center gap-4 relative z-10">
                      <div className="relative rounded-2xl overflow-hidden border border-white/15 bg-black/40 max-h-[320px]">
                        <img
                          src={image}
                          alt="Pratinjau foto wajah"
                          className="max-h-[320px] w-auto object-contain"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={startCamera}
                          className="inline-flex items-center gap-1.5 rounded-full bg-white/12 border border-white/20 text-[#FAF8F5] px-4 py-2 text-xs font-semibold hover:bg-white/20 transition-colors cursor-pointer"
                        >
                          <CameraIcon className="w-3.5 h-3.5" />
                          <span>Foto Ulang</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => file.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-full bg-white/12 border border-white/20 text-[#FAF8F5] px-4 py-2 text-xs font-semibold hover:bg-white/20 transition-colors cursor-pointer"
                        >
                          <UploadIcon className="w-3.5 h-3.5" />
                          <span>Ganti File</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setImage('');
                            setQualityMetrics(null);
                            setQualityInvalid(false);
                          }}
                          className="rounded-full bg-[#A3483F]/30 border border-[#F3D4CF]/30 text-[#F8D7D3] px-4 py-2 text-xs font-semibold hover:bg-[#A3483F]/50 transition-colors cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center max-w-xs space-y-5 relative z-10 py-6">
                      <div className="mx-auto w-16 h-16 rounded-2xl bg-white/8 border border-white/15 flex items-center justify-center text-[#A8C1AA]">
                        <ScanFaceIcon className="w-8 h-8" strokeWidth={1.4} />
                      </div>
                      <div>
                        <p className="font-display text-base font-semibold text-[#FAF8F5]">
                          Siapkan Foto Potret Wajah
                        </p>
                        <p className="text-xs text-[#B6B9B2] mt-1.5 leading-relaxed">
                          Gunakan kamera depan atau unggah foto JPG/PNG/WebP dengan pencahayaan alami.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={startCamera}
                          className="inline-flex items-center gap-2 rounded-full bg-[#EAF0E9] text-[#1C1D1B] px-5 py-2.5 text-xs font-bold hover:bg-white transition-colors cursor-pointer"
                        >
                          <CameraIcon className="w-4 h-4" />
                          <span>Buka Kamera</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => file.current?.click()}
                          className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 text-[#FAF8F5] px-5 py-2.5 text-xs font-semibold hover:bg-white/20 transition-colors cursor-pointer"
                        >
                          <UploadIcon className="w-4 h-4" />
                          <span>Unggah Foto</span>
                        </button>
                      </div>
                    </div>
                  )}
                  <input
                    ref={file}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(event) => captureFile(event.target.files?.[0])}
                  />
                </div>

                {/* Live Quality Indicator HUD */}
                {qualityMetrics && (
                  <div
                    className={`rounded-2xl border p-4 ${
                      qualityInvalid
                        ? 'bg-[#FDF2F0] border-[#F3D4CF]'
                        : 'bg-[#FAF8F4] border-[#E7DFD2]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#5E5C56]">
                        Indikator Kualitas Foto
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          qualityInvalid
                            ? 'bg-white text-[#A3483F] border border-[#F3D4CF]'
                            : 'bg-[#ECF1EC] text-[#364637] border border-[#CED9CF]'
                        }`}
                      >
                        {qualityInvalid ? 'Perlu Perbaikan' : 'Siap Dianalisis'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5 text-xs">
                      <div className="bg-white rounded-xl p-2.5 border border-[#E7DFD2]">
                        <span className="text-[10px] text-[#8A877F] block">Resolusi</span>
                        <span className="font-mono font-semibold text-[#1B1B19]">
                          {qualityMetrics.width}×{qualityMetrics.height}
                        </span>
                      </div>
                      <div className="bg-white rounded-xl p-2.5 border border-[#E7DFD2]">
                        <span className="text-[10px] text-[#8A877F] block">Cahaya</span>
                        <span className="font-mono font-semibold text-[#1B1B19]">
                          {qualityMetrics.brightness}/255
                        </span>
                      </div>
                      <div className="bg-white rounded-xl p-2.5 border border-[#E7DFD2]">
                        <span className="text-[10px] text-[#8A877F] block">Ketajaman</span>
                        <span className="font-mono font-semibold text-[#1B1B19]">
                          {qualityMetrics.variance}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Right: Skin Profile Form */}
              <div className="lg:col-span-6 space-y-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#1C1D1B]">
                    2. Profil & Konteks Kulit
                  </h2>
                  <p className="text-xs text-[#5C5E58] mt-1">
                    Informasi ini membantu AI menyaring rekomendasi dan menghindari bahan pemicu iritasi.
                  </p>
                </div>

                {/* Skin Type Pills */}
                <div>
                  <span className="block text-xs font-bold uppercase tracking-[0.14em] text-[#5C5E58] mb-2">
                    Perkiraan Jenis Kulit
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {skinTypes.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setSkinType(item)}
                        className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                          skinType === item
                            ? 'bg-[#1C1D1B] text-[#FAF8F5] border-[#1C1D1B]'
                            : 'bg-[#FAF8F5] text-[#5C5E58] border-[#E8E3D9] hover:border-[#C5BEB0] hover:text-[#1C1D1B]'
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Skin Tone Pills */}
                <div>
                  <span className="block text-xs font-bold uppercase tracking-[0.14em] text-[#5C5E58] mb-2">
                    Skin Tone (Opsional)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {skinTones.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setTone(item)}
                        className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                          tone === item
                            ? 'bg-[#556B57] text-white border-[#556B57]'
                            : 'bg-[#FAF8F5] text-[#5C5E58] border-[#E8E3D9] hover:border-[#C5BEB0] hover:text-[#1C1D1B]'
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Concerns */}
                <div>
                  <span className="block text-xs font-bold uppercase tracking-[0.14em] text-[#5C5E58] mb-2">
                    Keluhan yang Dirasakan
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {concerns.map((item) => {
                      const active = selectedConcerns.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => toggle(selectedConcerns, item, setSelectedConcerns)}
                          className={`rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'border-[#556B57] bg-[#EAF0E9] text-[#3E5040]'
                              : 'border-[#E8E3D9] bg-[#FAF8F5] text-[#5C5E58] hover:border-[#C5BEB0]'
                          }`}
                        >
                          {item}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="grid gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#5C5E58]">
                  Kondisi Kulit Saat Ini
                  <textarea
                    className={`${inputClass} font-normal tracking-normal`}
                    rows={2}
                    value={condition}
                    onChange={(event) => setCondition(event.target.value)}
                    placeholder="Contoh: terasa sensitif setelah memakai eksfoliator baru"
                  />
                </label>

                <label className="grid gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#5C5E58]">
                  Alergi / Ingredient yang Dihindari
                  <input
                    className={`${inputClass} font-normal tracking-normal`}
                    value={allergies}
                    onChange={(event) => setAllergies(event.target.value)}
                    placeholder="Pisahkan dengan koma, contoh: Fragrance, Alcohol"
                  />
                </label>
              </div>

              {/* Submit Row */}
              <div className="lg:col-span-12 flex flex-wrap items-center justify-between gap-4 border-t border-[#EFECE4] pt-6">
                <p className="text-xs text-[#868881]">
                  Hasil analisis berupa estimasi visual non-medis dan tetap memerlukan konfirmasimu di langkah berikutnya.
                </p>
                <button
                  type="button"
                  onClick={runAnalysis}
                  disabled={busy || !image || qualityInvalid}
                  className="inline-flex items-center gap-2 rounded-full bg-[#1C1D1B] px-7 py-3.5 text-sm font-semibold text-[#FAF8F5] hover:bg-[#3E5040] disabled:opacity-45 transition-colors cursor-pointer shadow-xs"
                >
                  <SparklesIcon className="w-4 h-4" />
                  <span>{busy ? 'Menganalisis Wajah…' : 'Analisis Kulitku'}</span>
                  <ArrowRightIcon className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 1: ANALYSIS RESULTS, CHARTS & VALIDATION */}
          {step === 1 && analysis && (
            <div className="space-y-8">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#EFECE4] pb-5">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#556B57]">
                    Visual Findings & User Validation
                  </p>
                  <h2 className="font-display text-2xl font-bold text-[#1C1D1B] mt-1">
                    Hasil Analisis & Validasi Anda
                  </h2>
                </div>
                <span className="rounded-full bg-[#EAF0E9] border border-[#CFDCD0] px-3.5 py-1.5 text-xs font-bold text-[#3E5040]">
                  Estimasi: {analysis.analysis.estimatedSkinType} · Keyakinan {analysis.analysis.confidence}
                </span>
              </div>

              {/* Photo + Chart Bento */}
              <div className="grid gap-6 lg:grid-cols-12 items-start">
                <div className="lg:col-span-4 space-y-4">
                  <div className="relative rounded-[24px] overflow-hidden bg-[#191B18] border border-[#E7DFD2] p-3">
                    <img
                      src={image}
                      alt="Pratinjau foto yang dianalisis"
                      className="mx-auto max-h-[340px] w-full rounded-2xl object-contain"
                    />
                    <div className="absolute bottom-5 left-5 right-5 glass-dark rounded-xl px-3.5 py-2 flex items-center justify-between text-[#FAF8F4]">
                      <span className="text-[10px] uppercase tracking-wider text-[#CED9CF]">Estimasi</span>
                      <span className="text-xs font-bold">{analysis.analysis.estimatedSkinType}</span>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-[#FAF8F5] border border-[#E8E3D9] p-4">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#556B57] mb-1.5">
                      Ringkasan Visual
                    </p>
                    <p className="text-sm text-[#3C3E3A] leading-relaxed">
                      {analysis.analysis.overallSummary}
                    </p>
                  </div>
                  {analysis.analysis.limitations && analysis.analysis.limitations.length > 0 && (
                    <div className="rounded-2xl bg-[#FBF5EA] border border-[#EFE1C4] p-4">
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#9A6B2F] mb-1">
                        Batasan Pengamatan
                      </p>
                      <ul className="text-xs text-[#735123] space-y-1 list-disc pl-4">
                        {analysis.analysis.limitations.slice(0, 3).map((lim, i) => (
                          <li key={i}>{lim}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-8 space-y-5">
                  <SkinMetricsChart
                    findings={analysis.analysis.findings}
                    confidence={analysis.analysis.confidence}
                    estimatedSkinType={analysis.analysis.estimatedSkinType}
                  />

                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-[#5C5E58] mb-3">
                      Konfirmasi Setiap Temuan Visual
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {analysis.analysis.findings.map((finding) => {
                        const currentStatus = validations[finding.key]?.status || 'unsure';
                        return (
                          <article
                            key={finding.key}
                            className="rounded-2xl border border-[#E8E3D9] bg-white p-4 flex flex-col justify-between gap-3"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <h4 className="font-display text-sm font-bold text-[#1C1D1B]">
                                    {finding.label}
                                  </h4>
                                  <span className="text-[11px] font-mono text-[#556B57]">
                                    Intensitas: {finding.severity}
                                  </span>
                                </div>
                                <span className="text-[10px] font-semibold bg-[#FAF8F5] border border-[#E8E3D9] text-[#5C5E58] px-2 py-0.5 rounded-full shrink-0">
                                  {finding.confidence}
                                </span>
                              </div>
                              <p className="mt-2 text-xs text-[#5C5E58] leading-relaxed">
                                {finding.observation}
                              </p>
                              <p className="mt-1.5 text-[11px] text-[#868881]">
                                Area: {finding.area}
                              </p>
                            </div>

                            <div className="pt-2 border-t border-[#F3EFE8] space-y-2">
                              <div className="grid grid-cols-3 gap-1 sm:gap-1.5">
                                {[
                                  ['confirmed', 'Sesuai'],
                                  ['rejected', 'Kurang tepat'],
                                  ['unsure', 'Belum yakin'],
                                ].map(([value, label]) => (
                                  <button
                                    key={value}
                                    type="button"
                                    onClick={() =>
                                      setValidations((current) => ({
                                        ...current,
                                        [finding.key]: { ...current[finding.key], status: value },
                                      }))
                                    }
                                    className={`rounded-xl border px-1.5 sm:px-2 py-1.5 text-[10px] sm:text-[11px] font-semibold transition-colors cursor-pointer truncate ${
                                      currentStatus === value
                                        ? 'border-[#4A5D4B] bg-[#ECF1EC] text-[#354536]'
                                        : 'border-[#E7DFD2] bg-[#FAF8F4] text-[#5E5C56] hover:text-[#171816]'
                                    }`}
                                  >
                                    {label}
                                  </button>
                                ))}
                              </div>
                              {currentStatus === 'rejected' && (
                                <input
                                  className={`${inputClass} py-2 text-xs`}
                                  placeholder="Koreksi temuan menurut pengamatanmu"
                                  value={validations[finding.key]?.correction || ''}
                                  onChange={(event) =>
                                    setValidations((current) => ({
                                      ...current,
                                      [finding.key]: {
                                        ...current[finding.key],
                                        correction: event.target.value,
                                      },
                                    }))
                                  }
                                />
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-between border-t border-[#EFECE4] pt-6">
                <button
                  type="button"
                  onClick={() => setStep(0)}
                  className="inline-flex items-center gap-2 rounded-full border border-[#E8E3D9] bg-white px-5 py-3 text-xs font-semibold text-[#1C1D1B] hover:bg-[#F3EFE8] cursor-pointer"
                >
                  <ArrowLeftIcon className="w-4 h-4" />
                  <span>Kembali</span>
                </button>
                <button
                  type="button"
                  onClick={next}
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-full bg-[#1C1D1B] px-6 py-3 text-xs sm:text-sm font-semibold text-[#FAF8F5] hover:bg-[#3E5040] disabled:opacity-50 cursor-pointer"
                >
                  <span>{busy ? 'Menyiapkan Solusi…' : 'Lanjut ke Prioritas'}</span>
                  <ArrowRightIcon className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: PRIORITIES, INGREDIENTS, BUDGET & OWNED PRODUCTS */}
          {step === 2 && (
            <div className="space-y-8">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#556B57]">
                  Priorities & Active Formulation
                </p>
                <h2 className="font-display text-2xl font-bold text-[#1C1D1B] mt-1">
                  Prioritaskan Masalah & Batas Harga
                </h2>
                <p className="mt-1.5 text-sm text-[#5C5E58]">
                  Maksimal tiga kandungan saran untuk setiap masalah. Produk yang sudah kamu miliki akan diperhitungkan agar tidak duplikasi.
                </p>
              </div>

              {/* Priority Checklist Cards */}
              <div className="space-y-3">
                {[
                  ...(analysis?.analysis.findings || [])
                    .filter((f) => f.severity !== 'None')
                    .map((f) => f.label),
                  ...selectedConcerns,
                ]
                  .filter((value, index, all) => all.indexOf(value) === index)
                  .map((problem) => {
                    const solution = solutions.find((item) => item.problem === problem);
                    const checked = priorities.includes(problem);
                    return (
                      <article
                        key={problem}
                        className={`rounded-2xl border p-5 transition-colors ${
                          checked
                            ? 'border-[#556B57] bg-[#EAF0E9]/35'
                            : 'border-[#E8E3D9] bg-[#FAF8F5]/60'
                        }`}
                      >
                        <label className="flex items-center gap-3 font-display font-bold text-sm sm:text-base text-[#1C1D1B] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              const updated = checked
                                ? priorities.filter((item) => item !== problem)
                                : [...priorities, problem];
                              setPriorities(updated);
                              if (updated.length > priorities.length) {
                                void buildSolutions(updated).catch((e) =>
                                  setError(e instanceof Error ? e.message : 'Gagal memuat ingredient.')
                                );
                              }
                            }}
                            className="w-4 h-4 accent-[#556B57] rounded"
                          />
                          <span>{problem}</span>
                        </label>

                        {checked && (
                          <div className="mt-4 pl-7 space-y-3">
                            {solution?.ingredients.length ? (
                              <>
                                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#3E5040]">
                                  Kandungan yang Dapat Dipertimbangkan
                                </p>
                                <div className="grid gap-2.5 sm:grid-cols-3">
                                  {solution.ingredients.slice(0, 3).map((ingredient) => (
                                    <div
                                      key={ingredient.name}
                                      className="rounded-xl bg-white border border-[#E8E3D9] p-3 text-xs"
                                    >
                                      <p className="font-bold text-[#1C1D1B]">{ingredient.name}</p>
                                      <p className="text-[#5C5E58] mt-1 leading-relaxed">
                                        {ingredient.function}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                                <p className="text-xs text-[#5C5E58]">{solution.sensitivityNote}</p>
                              </>
                            ) : (
                              <p className="text-xs text-[#9A6B2F] bg-[#FBF5EA] border border-[#EFE1C4] rounded-xl px-3 py-2 inline-block">
                                Data komposisi untuk masalah ini belum tersedia (Unknown/Incomplete).
                              </p>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
              </div>

              {/* Budget Slider */}
              <div className="rounded-2xl bg-[#FAF8F5] border border-[#E8E3D9] p-5">
                <div className="flex flex-wrap justify-between gap-3 text-sm font-semibold">
                  <span className="text-[#1C1D1B]">Batas Harga per Produk</span>
                  <span className="font-mono text-[#3E5040] font-bold">{budgets[budgetIndex]}</span>
                </div>
                <input
                  aria-label="Rentang budget"
                  type="range"
                  min={0}
                  max={4}
                  step={1}
                  value={budgetIndex}
                  onChange={(event) => setBudgetIndex(Number(event.target.value))}
                  className="mt-4 w-full accent-[#556B57]"
                />
                <div className="mt-2 flex justify-between text-[11px] text-[#868881]">
                  <span>&lt; 50rb</span>
                  <span>50–150rb</span>
                  <span>150–300rb</span>
                  <span>&gt; 300rb</span>
                  <span>Bebas</span>
                </div>
              </div>

              {/* Owned Products Shelf */}
              <div className="rounded-2xl border border-[#E8E3D9] bg-white p-5 space-y-4">
                <div>
                  <h3 className="font-display text-base font-bold text-[#1C1D1B]">
                    Produk yang Sudah Kamu Miliki
                  </h3>
                  <p className="text-xs text-[#5C5E58] mt-0.5">
                    Tambahkan produk yang sedang kamu pakai agar rekomendasi melengkapi rutinitasmu.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-[190px_1fr]">
                  <select
                    className={inputClass}
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                  >
                    {categories.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                  <div className="relative">
                    <SearchIcon className="w-4 h-4 text-[#868881] absolute left-3.5 top-3.5" />
                    <input
                      className={`${inputClass} pl-10`}
                      value={query}
                      onChange={(event) => {
                        setQuery(event.target.value);
                        if (event.target.value.trim().length < 2) setMatches([]);
                      }}
                      placeholder="Cari nama produk atau brand…"
                    />
                  </div>
                </div>

                {matches.length > 0 && (
                  <div className="max-h-56 overflow-auto rounded-2xl border border-[#E8E3D9] divide-y divide-[#EFECE4]">
                    {matches.map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => addOwned(product)}
                        className="flex w-full items-center gap-3 p-3 text-left hover:bg-[#EAF0E9]/50 transition-colors cursor-pointer"
                      >
                        {product.imageUrl && (
                          <img
                            src={product.imageUrl}
                            alt=""
                            className="h-10 w-10 rounded-xl bg-[#F3EFE8] object-contain p-1"
                          />
                        )}
                        <span className="flex-1 text-sm">
                          <b className="text-[#1C1D1B]">{product.name}</b>
                          <span className="block text-xs text-[#5C5E58]">
                            {product.brand} · {product.category}
                          </span>
                        </span>
                        <span className="text-xs font-semibold text-[#3E5040]">+ Tambah</span>
                      </button>
                    ))}
                  </div>
                )}

                {query.trim().length >= 2 && matches.length === 0 && (
                  <div className="rounded-2xl bg-[#FAF8F5] border border-[#E8E3D9] p-4 text-xs text-[#5C5E58]">
                    Tidak ditemukan di katalog. Tambahkan manual sebagai{' '}
                    <b className="text-[#1C1D1B]">Belum diverifikasi</b>:
                    <div className="mt-2.5 flex gap-2">
                      <input
                        className={inputClass}
                        value={manualName}
                        onChange={(event) => setManualName(event.target.value)}
                        placeholder="Nama produk pribadi"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (manualName.trim()) {
                            addOwned({
                              id: `manual:${crypto.randomUUID()}`,
                              name: manualName.trim(),
                              brand: '',
                              category,
                              imageUrl: null,
                              price: null,
                              manual: true,
                            });
                          }
                          setManualName('');
                        }}
                        className="rounded-xl bg-[#1C1D1B] px-5 text-xs font-semibold text-white shrink-0 cursor-pointer"
                      >
                        Tambah
                      </button>
                    </div>
                  </div>
                )}

                {owned.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {owned.map((product) => (
                      <div
                        key={product.id}
                        className="inline-flex items-center gap-2 rounded-full border border-[#E8E3D9] bg-[#FAF8F5] px-3.5 py-1.5 text-xs text-[#1C1D1B]"
                      >
                        <span className="font-medium">
                          {product.name} ·{' '}
                          <span className="text-[#5C5E58]">
                            {product.manual ? 'Belum diverifikasi' : product.brand}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setOwned((current) => current.filter((item) => item.id !== product.id))
                          }
                          className="text-[#A3483F] font-bold hover:underline cursor-pointer"
                        >
                          Hapus
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-between border-t border-[#EFECE4] pt-6">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-2 rounded-full border border-[#E8E3D9] bg-white px-5 py-3 text-xs font-semibold text-[#1C1D1B] hover:bg-[#F3EFE8] cursor-pointer"
                >
                  <ArrowLeftIcon className="w-4 h-4" />
                  <span>Kembali</span>
                </button>
                <button
                  type="button"
                  onClick={next}
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-full bg-[#1C1D1B] px-6 py-3 text-xs sm:text-sm font-semibold text-[#FAF8F5] hover:bg-[#3E5040] disabled:opacity-50 cursor-pointer"
                >
                  <span>{busy ? 'Menyusun Rekomendasi…' : 'Lihat Rekomendasi Produk'}</span>
                  <ArrowRightIcon className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: PRODUCT SELECTION */}
          {step === 3 && (
            <div className="space-y-7">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#556B57]">
                  Grounded Catalog Matching
                </p>
                <h2 className="font-display text-2xl font-bold text-[#1C1D1B] mt-1">
                  Pilih Produk Rekomendasi
                </h2>
                <p className="mt-1.5 text-sm text-[#5C5E58]">
                  Produk dikelompokkan per kategori dan disaring sesuai profil, prioritas, budget, serta alergi. Memilih produk tambahan bersifat opsional.
                </p>
              </div>

              {recommendations.length ? (
                <div className="space-y-8">
                  {Object.entries(recommendationGroups)
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([group, products]) => (
                      <section key={group} className="space-y-3">
                        <div className="flex items-center justify-between border-b border-[#EFECE4] pb-2">
                          <h3 className="font-display text-base font-bold text-[#1C1D1B]">
                            {group}
                          </h3>
                          <span className="font-mono text-xs text-[#868881]">
                            {products.length} produk
                          </span>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                          {products.map((product) => {
                            const checked = selectedProducts.includes(product.id);
                            return (
                              <label
                                key={product.id}
                                className={`cursor-pointer rounded-[22px] border p-4 transition-all flex flex-col justify-between gap-3 ${
                                  checked
                                    ? 'border-[#556B57] bg-[#EAF0E9]/45 shadow-xs'
                                    : 'border-[#E8E3D9] bg-white hover:border-[#CFC7B8]'
                                }`}
                              >
                                <div className="flex items-start gap-3.5">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      toggle(selectedProducts, product.id, setSelectedProducts)
                                    }
                                    className="mt-1.5 w-4 h-4 accent-[#556B57]"
                                  />
                                  <div className="h-20 w-20 rounded-2xl bg-[#F3EFE8] p-2 flex items-center justify-center shrink-0">
                                    {product.imageUrl ? (
                                      <img
                                        src={product.imageUrl}
                                        alt={product.name}
                                        className="h-full w-full object-contain mix-blend-multiply"
                                      />
                                    ) : (
                                      <BottlePlaceholderIcon className="w-8 h-8 text-[#C2B9A9]" />
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#556B57] truncate">
                                        {product.brand}
                                      </p>
                                      {product.bpomStatus === 'verified' && (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#3E5040] bg-[#EAF0E9] px-2 py-0.5 rounded-full shrink-0">
                                          <ShieldCheckIcon className="w-3 h-3" />
                                          BPOM
                                        </span>
                                      )}
                                    </div>
                                    <h4 className="mt-1 font-display font-bold text-sm text-[#1C1D1B] line-clamp-2">
                                      {product.name}
                                    </h4>
                                    <p className="mt-1 font-mono text-xs font-bold text-[#1C1D1B]">
                                      {product.price == null
                                        ? 'Harga tidak tersedia'
                                        : new Intl.NumberFormat('id-ID', {
                                            style: 'currency',
                                            currency: 'IDR',
                                            maximumFractionDigits: 0,
                                          }).format(product.price)}
                                    </p>
                                  </div>
                                </div>

                                {product.recommendationReason && (
                                  <p className="rounded-xl bg-[#FAF8F5] border border-[#EFECE4] p-3 text-xs text-[#5C5E58] leading-relaxed">
                                    {product.recommendationReason}
                                  </p>
                                )}

                                {product.ingredients?.length ? (
                                  <p className="text-[11px] text-[#868881]">
                                    Kandungan: {product.ingredients.join(', ')}
                                  </p>
                                ) : null}
                              </label>
                            );
                          })}
                        </div>
                      </section>
                    ))}
                </div>
              ) : (
                <div className="rounded-2xl bg-[#FAF8F5] border border-[#E8E3D9] p-6 text-sm text-[#5C5E58]">
                  Belum ada produk katalog yang cocok dengan batasan saat ini. Anda tetap dapat lanjut dengan produk yang sudah dimiliki.
                </div>
              )}

              <div className="flex justify-between border-t border-[#EFECE4] pt-6">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-2 rounded-full border border-[#E8E3D9] bg-white px-5 py-3 text-xs font-semibold text-[#1C1D1B] hover:bg-[#F3EFE8] cursor-pointer"
                >
                  <ArrowLeftIcon className="w-4 h-4" />
                  <span>Kembali</span>
                </button>
                <button
                  type="button"
                  onClick={next}
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-full bg-[#1C1D1B] px-6 py-3 text-xs sm:text-sm font-semibold text-[#FAF8F5] hover:bg-[#3E5040] disabled:opacity-50 cursor-pointer"
                >
                  <span>{busy ? 'Menyusun Saran…' : 'Lanjut ke Saran Pemakaian'}</span>
                  <ArrowRightIcon className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: USAGE PLAN (MORNING & EVENING) */}
          {step === 4 && (
            <div className="space-y-6">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#556B57]">
                  AM / PM Application Guide
                </p>
                <h2 className="font-display text-2xl font-bold text-[#1C1D1B] mt-1">
                  Saran Pemakaian Harian
                </h2>
                <p className="mt-1.5 text-sm text-[#5C5E58]">
                  Sesuaikan urutan pemakaian pagi dan malam sesuai kenyamanan sebelum menyimpannya ke riwayat.
                </p>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <div className="rounded-[24px] border border-[#E8E3D9] bg-[#FAF8F5] p-5">
                  <div className="flex items-center gap-2.5 mb-3">
                    <span className="w-8 h-8 rounded-xl bg-[#F5EFE2] text-[#9A6B2F] flex items-center justify-center">
                      <SunIcon className="w-4 h-4" />
                    </span>
                    <span className="font-display text-base font-bold text-[#1C1D1B]">
                      Rutinitas Pagi (AM)
                    </span>
                  </div>
                  <textarea
                    className={`${inputClass} bg-white`}
                    rows={6}
                    value={plan.morning}
                    onChange={(event) =>
                      setPlan((current) => ({ ...current, morning: event.target.value }))
                    }
                  />
                </div>

                <div className="rounded-[24px] border border-[#E8E3D9] bg-[#FAF8F5] p-5">
                  <div className="flex items-center gap-2.5 mb-3">
                    <span className="w-8 h-8 rounded-xl bg-[#1C1D1B] text-[#FAF8F5] flex items-center justify-center">
                      <MoonIcon className="w-4 h-4" />
                    </span>
                    <span className="font-display text-base font-bold text-[#1C1D1B]">
                      Rutinitas Malam (PM)
                    </span>
                  </div>
                  <textarea
                    className={`${inputClass} bg-white`}
                    rows={6}
                    value={plan.evening}
                    onChange={(event) =>
                      setPlan((current) => ({ ...current, evening: event.target.value }))
                    }
                  />
                </div>
              </div>

              <p className="rounded-2xl bg-[#FBF5EA] border border-[#EFE1C4] p-4 text-xs text-[#735123]">
                Selalu ikuti petunjuk pada kemasan produk dan lakukan patch test bila mencoba bahan aktif baru. Hentikan pemakaian jika terjadi iritasi.
              </p>

              <div className="flex justify-between border-t border-[#EFECE4] pt-6">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-2 rounded-full border border-[#E8E3D9] bg-white px-5 py-3 text-xs font-semibold text-[#1C1D1B] hover:bg-[#F3EFE8] cursor-pointer"
                >
                  <ArrowLeftIcon className="w-4 h-4" />
                  <span>Kembali</span>
                </button>
                <button
                  type="button"
                  onClick={next}
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-full bg-[#1C1D1B] px-6 py-3 text-xs sm:text-sm font-semibold text-[#FAF8F5] hover:bg-[#3E5040] disabled:opacity-50 cursor-pointer"
                >
                  <span>{busy ? 'Menyimpan…' : 'Simpan & Lanjut ke Progress'}</span>
                  <ArrowRightIcon className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 5: COMPLETION & SKIN PROGRESS HANDOFF */}
          {step === 5 && (
            <div className="py-10 text-center max-w-2xl mx-auto">
              <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF0E9] border border-[#CFDCD0] text-[#3E5040]">
                <CheckIcon className="w-7 h-7" />
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1D1B]">
                Hasil Skin Analysis Tersimpan
              </h2>
              <p className="mt-2 text-sm text-[#5C5E58]">
                Validasi temuan, pilihan produk, dan saran pemakaian telah tercatat pada riwayat privat akun Anda.
              </p>

              <div className="mt-8 text-left">
                {progressId ? (
                  <div className="rounded-[24px] border border-[#CFDCD0] bg-[#EAF0E9]/60 p-6">
                    <h3 className="font-display text-base font-bold text-[#1C1D1B]">
                      Skin Progress Dimulai
                    </h3>
                    <p className="mt-1.5 text-sm text-[#5C5E58]">
                      Hasil scan ini menjadi baseline. Foto hanya disimpan apabila Anda memberikan persetujuan.
                    </p>
                    <Link
                      href={`/skin-progress/${progressId}`}
                      className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#1C1D1B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#3E5040]"
                    >
                      <span>Lihat Skin Progress</span>
                      <ArrowRightIcon className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                ) : linkedProgressId ? (
                  <div className="rounded-[24px] border border-[#EFE1C4] bg-[#FBF5EA] p-6">
                    <h3 className="font-display text-base font-bold text-[#1C1D1B]">
                      Hasil Scan Ini Sudah Tercatat
                    </h3>
                    <p className="mt-1.5 text-sm text-[#735123]">
                      Scan ini sudah dipakai dalam Progress Entry sehingga tidak dimasukkan dua kali.
                    </p>
                    <Link
                      href={`/skin-progress/${linkedProgressId}`}
                      className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#1C1D1B] px-5 py-2.5 text-xs font-semibold text-white"
                    >
                      <span>Buka Skin Progress</span>
                      <ArrowRightIcon className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                ) : activeProgressId ? (
                  <div className="rounded-[24px] border border-[#CFDCD0] bg-[#EAF0E9]/60 p-6">
                    <h3 className="font-display text-base font-bold text-[#1C1D1B]">
                      Tambahkan ke Pemantauan Aktif
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#5C5E58]">
                      Anda memiliki sesi pemantauan aktif. Hasil scan ini akan dimuat ke halaman Update Progress untuk ditinjau terlebih dahulu sebelum disimpan.
                    </p>
                    <button
                      type="button"
                      onClick={addToProgress}
                      className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#556B57] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#3E5040] cursor-pointer"
                    >
                      <span>Tambahkan ke Progress</span>
                      <ArrowRightIcon className="w-3.5 h-3.5" />
                    </button>
                    <p className="mt-3 text-xs text-[#868881]">
                      Maksimal satu pemeriksaan per tanggal pada satu sesi. Jika tanggal ini sudah memiliki entry, Anda akan diminta konfirmasi.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-[24px] border border-[#CFDCD0] bg-[#EAF0E9]/60 p-6">
                    <h3 className="font-display text-base font-bold text-[#1C1D1B]">
                      Mulai Pantau Perubahan Kulit
                    </h3>
                    <p className="mt-1.5 text-sm text-[#5C5E58]">
                      Gunakan hasil scan ini sebagai baseline Skin Progress. Foto tidak disimpan kecuali Anda menyetujuinya.
                    </p>
                    <label className="mt-4 flex items-start gap-2.5 text-xs sm:text-sm text-[#3C3E3A] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={progressPhotoConsent}
                        onChange={(event) => setProgressPhotoConsent(event.target.checked)}
                        className="mt-1 accent-[#556B57]"
                      />
                      <span>
                        Saya setuju foto baseline disimpan secara privat untuk perbandingan progres.
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={startSkinProgress}
                      disabled={busy}
                      className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#556B57] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#3E5040] disabled:opacity-50 cursor-pointer"
                    >
                      <span>{busy ? 'Memulai…' : 'Start Skin Progress'}</span>
                      <ArrowRightIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link
                  href="/routine"
                  className="inline-flex items-center gap-2 rounded-full bg-[#1C1D1B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#3E5040]"
                >
                  <span>Lihat My Routine</span>
                </Link>
                <Link
                  href="/skin-analysis/history"
                  className="inline-flex items-center gap-2 rounded-full border border-[#E8E3D9] bg-white px-5 py-2.5 text-xs font-semibold text-[#1C1D1B] hover:bg-[#F3EFE8]"
                >
                  <span>Buka Riwayat Analisis</span>
                </Link>
              </div>
            </div>
          )}
        </section>

        <p className="mt-5 text-center text-xs text-[#868881]">
          Analisis visual AI bersifat informatif, dapat dipengaruhi pencahayaan serta kamera, dan bukan merupakan diagnosis medis.
        </p>
        <canvas ref={canvas} className="hidden" />
      </div>
    </div>
  );
}
