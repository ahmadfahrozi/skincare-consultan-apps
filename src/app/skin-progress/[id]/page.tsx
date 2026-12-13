'use client';

import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { validateImageFile, analyzeCanvasQuality, type ImageQualityMetrics } from '@/lib/imageValidation';
import RoutineEditor, { emptyRoutine, type EditableRoutine } from '@/components/skin-progress/RoutineEditor';
import ProgressTrendChart from '@/components/skin-progress/ProgressTrendChart';
import {
  FINDING_STATUS_LABELS,
  PROGRESS_TIME_PERIODS,
  TIME_PERIOD_LABELS,
  jakartaDateKey,
  normalizeRoutine,
  severityScore,
  type ProgressTimePeriod,
} from '@/lib/skinProgress';
import { ArrowLeftIcon, CameraIcon, UploadIcon } from '@/components/ui/Icons';

type Finding = {
  id?: string;
  key: string;
  label: string;
  severity: string;
  observation: string;
  area: string;
  confidence: string;
  status?: string;
  changeExplanation?: string | null;
};
type Product = {
  id?: string;
  productId?: string | null;
  name: string;
  brand?: string | null;
  category?: string | null;
  timeOfDay: string;
  position: number;
  isCustom?: boolean;
};
type Log = {
  id: string;
  checkedAt: string;
  entryDate?: string | null;
  isBaseline: boolean;
  source?: string | null;
  estimatedSkinType: string;
  confidence: string;
  overallSummary: string;
  findings: Finding[];
  photo: { id: string; mimeType?: string } | null;
  photoQuality?: { width: number; height: number; brightness: number; variance: number } | null;
  routineUsed?: string | null;
  newProducts?: string | null;
  reaction?: string | null;
  additionalNote?: string | null;
  feltConcerns?: string[];
  feltCondition?: string | null;
  selfTrend?: string | null;
  aiEvaluation?: string | null;
  productEvaluation?: string | null;
  nextRoutine?: unknown;
  productsUsed?: Product[];
};
type Progress = {
  id: string;
  status: string;
  isDemo: boolean;
  startedAt: string;
  completedAt: string | null;
  logs: Log[];
};

type Review = {
  analysis: Record<string, unknown>;
  analysisId?: string;
  evaluation: string;
  productEvaluation: string;
  routineNote: string;
  findings: Finding[];
  routine: EditableRoutine;
  previousEntryDate?: string | null;
  comparedWith?: { summary: string; findings: Finding[] } | null;
  baselineComparison?: { summary: string; findings: Finding[] } | null;
};

const HANDOFF_KEY = 'skincheck:face-scan-handoff';
const input =
  'w-full rounded-xl border border-[#E8E3D9] bg-[#FAF8F5] px-3.5 py-3 text-sm text-[#1C1D1B] placeholder-[#868881] outline-none focus:border-[#556B57] focus:ring-2 focus:ring-[#556B57]/20 focus:bg-white transition-all';
const statusStyle: Record<string, string> = {
  new: 'bg-[#FBF5EA] text-[#9A6B2F] border border-[#EFE1C4]',
  still_present: 'bg-[#F3EFE8] text-[#5C5E58] border border-[#E8E3D9]',
  improving: 'bg-[#EAF0E9] text-[#3E5040] border border-[#CFDCD0]',
  worsening: 'bg-[#FDF2F0] text-[#A3483F] border border-[#F3D4CF]',
  not_visible: 'bg-[#EFF4F7] text-[#3E5C6E] border border-[#D5E2EA]',
};
const selfTrendLabel: Record<string, string> = {
  improving: 'Membaik',
  same: 'Sama',
  worsening: 'Memburuk',
};
const sourceLabel: Record<string, string> = {
  baseline: 'Baseline',
  face_scan: 'Face Scan',
  update: 'Update Progress',
};

const dateKeyOf = (log: Log) =>
  log.entryDate ? String(log.entryDate).slice(0, 10) : jakartaDateKey(log.checkedAt);
const fecha = (value: string | Date) =>
  new Date(value).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
const fechaCorta = (key: string) =>
  new Date(`${key}T00:00:00Z`).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
const hora = (value: string | Date) =>
  new Date(value).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  });
const dayDiff = (fromKey: string, toKey: string) =>
  Math.round(
    (new Date(`${toKey}T00:00:00Z`).getTime() - new Date(`${fromKey}T00:00:00Z`).getTime()) /
      86_400_000
  );
const mondayOf = (key: string) => {
  const date = new Date(`${key}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
};
const weekLabel = (startKey: string, endKey: string) => {
  const start = new Date(`${startKey}T00:00:00Z`);
  const end = new Date(`${endKey}T00:00:00Z`);
  if (start.getUTCMonth() === end.getUTCMonth()) {
    return `${start.getUTCDate()}–${end.getUTCDate()} ${end.toLocaleDateString('id-ID', {
      month: 'short',
      timeZone: 'UTC',
    })}`;
  }
  return `${start.getUTCDate()} ${start.toLocaleDateString('id-ID', {
    month: 'short',
    timeZone: 'UTC',
  })}–${end.getUTCDate()} ${end.toLocaleDateString('id-ID', {
    month: 'short',
    timeZone: 'UTC',
  })}`;
};
const qualityLine = (quality?: Log['photoQuality']) => {
  if (!quality) return 'Kualitas foto tidak tersedia.';
  const label =
    quality.brightness >= 70 && quality.brightness <= 190 && quality.variance >= 30
      ? 'Baik'
      : quality.variance >= 20
      ? 'Cukup'
      : 'Perlu perbaikan';
  return `${label} · ${quality.width}×${quality.height} px · cahaya ${quality.brightness} · kontras ${quality.variance}`;
};
const routineFromProducts = (log?: Log): EditableRoutine => {
  const routine = emptyRoutine();
  if (!log) return routine;
  const saved = normalizeRoutine(log.nextRoutine);
  if (PROGRESS_TIME_PERIODS.some((period) => saved[period].length)) return saved;
  for (const product of log.productsUsed || []) {
    const period = product.timeOfDay as ProgressTimePeriod;
    if (!PROGRESS_TIME_PERIODS.includes(period)) continue;
    routine[period].push({
      productId: product.productId || null,
      name: product.name,
      brand: product.brand,
      category: product.category,
      timeOfDay: period,
      position: routine[period].length,
      isCustom: Boolean(product.isCustom || !product.productId),
    });
  }
  return routine;
};
const flattenRoutine = (routine: EditableRoutine) =>
  PROGRESS_TIME_PERIODS.flatMap((period) =>
    routine[period].map((product, position) => ({ ...product, timeOfDay: period, position }))
  );
const visibleFindings = (findings: Finding[]) =>
  findings.filter(
    (finding) =>
      !(severityScore(finding.severity) === 0 && !['not_visible', 'new'].includes(finding.status || ''))
  );

async function readJson(response: Response) {
  const text = await response.text();
  if (!text.trim()) throw new Error(`Server mengembalikan respons kosong (HTTP ${response.status}).`);
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error(`Respons server tidak valid (HTTP ${response.status}).`);
  }
}

function StatusPill({ status }: { status?: string }) {
  const key = status && FINDING_STATUS_LABELS[status] ? status : 'still_present';
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusStyle[key]}`}>
      {FINDING_STATUS_LABELS[key]}
    </span>
  );
}

function FindingCard({ finding, previous }: { finding: Finding; previous?: Finding }) {
  return (
    <article className="rounded-2xl border border-[#E8E3D9] bg-white p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <b className="font-display text-sm text-[#1C1D1B]">{finding.label}</b>
          <span className="ml-2 font-mono text-xs text-[#5C5E58]">
            {finding.severity}
            {previous ? ` ← ${previous.severity}` : ''}
          </span>
        </div>
        <StatusPill status={finding.status} />
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-[#5C5E58]">{finding.observation}</p>
      <p className="mt-1.5 text-[11px] text-[#868881]">
        Area: {finding.area} · Keyakinan {finding.confidence}
      </p>
      {finding.changeExplanation && (
        <p className="mt-2 rounded-xl bg-[#FAF8F5] border border-[#EFECE4] p-2.5 text-[11px] leading-relaxed text-[#3C3E3A]">
          {finding.changeExplanation}
        </p>
      )}
    </article>
  );
}

function RoutineSnapshot({ routine, emptyText }: { routine: EditableRoutine; emptyText: string }) {
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {PROGRESS_TIME_PERIODS.map((period) => (
        <div key={period} className="rounded-2xl bg-[#FAF8F5] border border-[#E8E3D9] p-4">
          <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#556B57]">
            {TIME_PERIOD_LABELS[period]}
          </h4>
          {routine[period].length ? (
            <ol className="mt-2.5 space-y-2">
              {routine[period].map((product, index) => (
                <li
                  key={`${product.productId || 'custom'}-${index}`}
                  className="text-xs leading-5 text-[#1C1D1B] flex items-start gap-2"
                >
                  <span className="font-mono font-bold text-[#556B57]">{index + 1}.</span>
                  <span>
                    <b>{product.name}</b>
                    {product.brand ? <span className="text-[#5C5E58]"> · {product.brand}</span> : null}
                    {product.isCustom ? <span className="text-[#868881]"> · custom</span> : null}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 text-xs text-[#868881]">{emptyText}</p>
          )}
        </div>
      ))}
    </div>
  );
}

export default function SkinProgressDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedLogId, setSelectedLogId] = useState('');
  const [openWeek, setOpenWeek] = useState('');
  const [image, setImage] = useState('');
  const [imageQuality, setImageQuality] = useState<ImageQualityMetrics | null>(null);
  const [camera, setCamera] = useState(false);
  const [photoConsent, setPhotoConsent] = useState(false);
  const [imported, setImported] = useState<{
    id: string;
    createdAt: string;
    analysis: Record<string, unknown>;
    recommendations: Array<Record<string, unknown>>;
  } | null>(null);
  const [feltConcerns, setFeltConcerns] = useState<string[]>([]);
  const [feltCondition, setFeltCondition] = useState('');
  const [selfTrend, setSelfTrend] = useState('same');
  const [reactionFlags, setReactionFlags] = useState<string[]>([]);
  const [reactionNote, setReactionNote] = useState('');
  const [additionalNote, setAdditionalNote] = useState('');
  const [routine, setRoutine] = useState<EditableRoutine>(emptyRoutine);
  const [step, setStep] = useState<'form' | 'review'>('form');
  const [review, setReview] = useState<Review | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const updateRef = useRef<HTMLElement>(null);
  const prefilled = useRef(false);

  const loadProgress = useCallback(async () => {
    const response = await fetch(`/api/skin-progress/${id}`, { cache: 'no-store' });
    const data = await readJson(response);
    if (!response.ok) throw new Error(String(data.error || 'Gagal memuat progres.'));
    setProgress(data.progress as Progress);
    return data.progress as Progress;
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/skin-progress/${id}`, { cache: 'no-store' })
      .then(async (response) => {
        const data = await readJson(response);
        if (!response.ok) throw new Error(String(data.error || 'Gagal memuat progres.'));
        return data.progress as Progress;
      })
      .then((loaded) => {
        if (cancelled) return;
        setProgress(loaded);
        const newest = loaded.logs.at(-1);
        if (newest) setSelectedLogId(newest.id);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Gagal memuat progres.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      stream.current?.getTracks().forEach((track) => track.stop());
    };
  }, [id]);

  useEffect(() => {
    if (!camera || !video.current || !stream.current) return;
    video.current.srcObject = stream.current;
    void video.current.play();
  }, [camera]);

  useEffect(() => {
    if (!progress || prefilled.current) return;
    prefilled.current = true;
    setRoutine(routineFromProducts(progress.logs.at(-1)));
  }, [progress]);

  useEffect(() => {
    const analysisId = new URLSearchParams(window.location.search).get('analysisId');
    if (!analysisId) return;
    let cancelled = false;
    (async () => {
      try {
        const handoffRaw = window.sessionStorage.getItem(HANDOFF_KEY);
        let handoff: { analysisId?: string; image?: string; quality?: ImageQualityMetrics } | null =
          null;
        if (handoffRaw) {
          try {
            handoff = JSON.parse(handoffRaw);
          } catch {
            handoff = null;
          }
        }
        window.sessionStorage.removeItem(HANDOFF_KEY);
        const response = await fetch(`/api/skin-analysis/${encodeURIComponent(analysisId)}`, {
          cache: 'no-store',
        });
        const data = await readJson(response);
        if (!response.ok) throw new Error(String(data.error || 'Hasil Face Scan tidak ditemukan.'));
        if (cancelled) return;
        const analysis = data.analysis as {
          id: string;
          createdAt: string;
          analysisResult: Record<string, unknown>;
          recommendedProducts?: unknown;
          progressLog?: { progressId: string; id: string } | null;
        };
        if (analysis.progressLog) {
          setError(
            'Hasil Face Scan ini sudah tercatat pada Progress Entry. Tidak bisa dimasukkan dua kali.'
          );
          return;
        }
        setImported({
          id: analysis.id,
          createdAt: analysis.createdAt,
          analysis: analysis.analysisResult,
          recommendations: Array.isArray(analysis.recommendedProducts)
            ? (analysis.recommendedProducts as Array<Record<string, unknown>>)
            : [],
        });
        if (handoff?.analysisId === analysis.id && handoff.image) {
          setImage(handoff.image);
          setImageQuality(handoff.quality || null);
        }
        setNotice(
          'Hasil Face Scan dimuat. Lengkapi kondisi, keluhan, dan produk yang benar-benar digunakan, lalu lanjutkan review.'
        );
        window.setTimeout(() => updateRef.current?.scrollIntoView({ behavior: 'smooth' }), 120);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Gagal memuat hasil Face Scan.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const logs = useMemo(() => progress?.logs || [], [progress]);
  const selectedLog = logs.find((log) => log.id === selectedLogId) || logs.at(-1);
  const selectedKey = selectedLog ? dateKeyOf(selectedLog) : '';
  const previousLog = useMemo(() => {
    if (!selectedLog) return undefined;
    const older = logs
      .filter((log) => dateKeyOf(log) < selectedKey)
      .sort((a, b) => dateKeyOf(a).localeCompare(dateKeyOf(b)));
    return older.at(-1);
  }, [logs, selectedKey, selectedLog]);
  const baselineLog = logs.find((log) => log.isBaseline) || logs[0];
  const todayKey = jakartaDateKey();
  const startedKey = progress ? jakartaDateKey(progress.startedAt) : todayKey;
  const endKey = progress?.completedAt ? jakartaDateKey(progress.completedAt) : todayKey;
  const durationDays = Math.max(1, dayDiff(startedKey, endKey) + 1);
  const isActive = progress?.status === 'active';
  const effectiveEntryDate = imported ? jakartaDateKey(imported.createdAt) : todayKey;
  const composedReaction = [reactionFlags.join(', '), reactionNote.trim()].filter(Boolean).join(' — ');

  const dateChips = useMemo(() => {
    const today = new Date(`${todayKey}T00:00:00Z`).getTime();
    const options = logs
      .map((log) => {
        const key = dateKeyOf(log);
        return {
          log,
          key,
          diff: Math.round((today - new Date(`${key}T00:00:00Z`).getTime()) / 86_400_000),
        };
      })
      .filter((option) => option.diff >= 0 && option.diff <= 92)
      .sort((a, b) => b.key.localeCompare(a.key));

    const chips: Array<{
      key: string;
      label: string;
      log: Log;
      options: Array<{ log: Log; key: string }>;
    }> = [];
    for (const option of options) {
      if (option.diff <= 6) {
        chips.push({
          key: `day-${option.key}`,
          label: option.diff === 0 ? 'Hari ini' : fechaCorta(option.key),
          log: option.log,
          options: [{ log: option.log, key: option.key }],
        });
        continue;
      }
      const start = mondayOf(option.key);
      const weekKey = `week-${start}`;
      const existing = chips.find((chip) => chip.key === weekKey);
      if (existing) {
        existing.options.push({ log: option.log, key: option.key });
        continue;
      }
      const endDate = new Date(`${start}T00:00:00Z`);
      endDate.setUTCDate(endDate.getUTCDate() + 6);
      chips.push({
        key: weekKey,
        label: weekLabel(start, endDate.toISOString().slice(0, 10)),
        log: option.log,
        options: [{ log: option.log, key: option.key }],
      });
    }
    return chips;
  }, [logs, todayKey]);

  const openWeekChip = dateChips.find(
    (chip) => chip.key === openWeek && chip.key.startsWith('week-') && chip.options.length > 1
  );

  const setImageFromCanvas = (target: HTMLCanvasElement) => {
    const quality = analyzeCanvasQuality(target);
    if (!quality.isValid) {
      setError(`${quality.reason || 'Kualitas foto kurang baik.'} ${quality.advice || ''}`.trim());
      return false;
    }
    setImage(target.toDataURL('image/jpeg', 0.88));
    setImageQuality(quality.metrics || null);
    setError('');
    return true;
  };

  const imageReady = (file?: File) => {
    if (!file || !canvas.current) return;
    const validation = validateImageFile(file);
    if (!validation.isValid) {
      setError(validation.error || 'Foto tidak valid.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const target = canvas.current;
        if (!target) return;
        const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
        target.width = Math.round(img.width * scale);
        target.height = Math.round(img.height * scale);
        target.getContext('2d')?.drawImage(img, 0, 0, target.width, target.height);
        if (setImageFromCanvas(target)) {
          setImported(null);
          setNotice('Foto baru dipakai; hasil Face Scan sebelumnya tidak dicampur dengan foto ini.');
        }
      };
      img.onerror = () => setError('Berkas gambar rusak atau tidak dapat dibaca.');
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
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

  const capture = () => {
    if (!video.current || !canvas.current) return;
    const target = canvas.current;
    const scale = Math.min(1, 1280 / Math.max(video.current.videoWidth, video.current.videoHeight));
    target.width = Math.round(video.current.videoWidth * scale);
    target.height = Math.round(video.current.videoHeight * scale);
    target.getContext('2d')?.drawImage(video.current, 0, 0, target.width, target.height);
    stopCamera();
    if (setImageFromCanvas(target)) {
      setImported(null);
      setNotice('Foto baru dipakai; hasil Face Scan sebelumnya tidak dicampur dengan foto ini.');
    }
  };

  const analyze = async () => {
    if (!image && !imported) {
      setError('Ambil atau unggah foto pemeriksaan terlebih dahulu, atau mulai dari hasil Face Scan.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      let analysis = imported?.analysis;
      let analysisId = imported?.id;
      if (!analysis) {
        const scanResponse = await fetch('/api/skin-analysis/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(50_000),
          body: JSON.stringify({
            imageBase64: image,
            draftOnly: true,
            profile: { concerns: feltConcerns, condition: feltCondition },
          }),
        });
        const scan = await readJson(scanResponse);
        if (!scanResponse.ok || !scan.analysis)
          throw new Error(String(scan.error || 'Analisis foto gagal.'));
        analysis = scan.analysis as Record<string, unknown>;
        analysisId = undefined;
      }
      const productsUsed = flattenRoutine(routine);
      const response = await fetch(`/api/skin-progress/${id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(60_000),
        body: JSON.stringify({
          entryDate: effectiveEntryDate,
          ...(analysisId ? { analysisId } : { analysisSnapshot: analysis }),
          feltConcerns,
          feltCondition,
          selfTrend,
          reaction: composedReaction,
          additionalNote,
          productsUsed,
          ...(imported ? { faceScanRecommendations: imported.recommendations } : {}),
        }),
      });
      const data = await readJson(response);
      if (!response.ok) throw new Error(String(data.error || 'Gagal menyiapkan review.'));
      setReview({
        analysis: analysis as Record<string, unknown>,
        analysisId,
        evaluation: String(data.evaluation || ''),
        productEvaluation: String(data.productEvaluation || ''),
        routineNote: String(data.routineNote || ''),
        findings: Array.isArray(data.findings) ? (data.findings as Finding[]) : [],
        routine: normalizeRoutine(data.nextRoutine),
        previousEntryDate: typeof data.previousEntryDate === 'string' ? data.previousEntryDate : null,
        comparedWith: (data.comparedWith as Review['comparedWith']) || null,
        baselineComparison: (data.baselineComparison as Review['baselineComparison']) || null,
      });
      setStep('review');
      setNotice('Hasil analisis belum disimpan. Tinjau dan setujui terlebih dahulu.');
      window.setTimeout(() => updateRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menganalisis pemeriksaan.');
    } finally {
      setBusy(false);
    }
  };

  const resetForm = () => {
    setImage('');
    setImageQuality(null);
    setImported(null);
    setPhotoConsent(false);
    setFeltConcerns([]);
    setFeltCondition('');
    setSelfTrend('same');
    setReactionFlags([]);
    setReactionNote('');
    setAdditionalNote('');
    setRoutine(emptyRoutine());
    setReview(null);
    setStep('form');
    setError('');
    setNotice('');
    prefilled.current = false;
  };

  const saveReviewed = async (replaceToday = false) => {
    if (!review) return;
    setBusy(true);
    setError('');
    try {
      const productsUsed = flattenRoutine(routine);
      const response = await fetch(`/api/skin-progress/${id}/logs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entryDate: effectiveEntryDate,
          ...(review.analysisId ? { analysisId: review.analysisId } : { analysisSnapshot: review.analysis }),
          findings: review.findings,
          overallSummary: String(review.analysis.overallSummary || ''),
          aiEvaluation: [review.evaluation, review.routineNote].filter(Boolean).join('\n\n'),
          productEvaluation: review.productEvaluation,
          nextRoutine: review.routine,
          source: imported ? 'face_scan' : 'update',
          report: {
            feltConcerns,
            feltCondition,
            selfTrend,
            reaction: composedReaction,
            additionalNote,
          },
          productsUsed,
          photoConsent,
          ...(photoConsent && image ? { imageBase64: image, photoQuality: imageQuality } : {}),
          replaceToday,
        }),
      });
      const data = await readJson(response);
      if (response.status === 409 && data.sameDay && !replaceToday) {
        if (
          window.confirm(
            'Kamu sudah memiliki pemeriksaan hari ini. Apakah ingin mengganti pemeriksaan sebelumnya dengan hasil terbaru?'
          )
        ) {
          await saveReviewed(true);
          return;
        }
        setError('Pemeriksaan hari ini tidak diubah. Hasil review masih tersimpan di layar ini.');
        return;
      }
      if (!response.ok) throw new Error(String(data.error || 'Gagal menyimpan pemeriksaan.'));
      const savedLog = data.log as { id?: string } | undefined;
      resetForm();
      const loaded = await loadProgress();
      if (savedLog?.id && loaded.logs.some((log) => log.id === savedLog.id)) {
        setSelectedLogId(savedLog.id);
      }
      setNotice(
        replaceToday
          ? 'Pemeriksaan hari ini berhasil diperbarui dan masuk ke riwayat.'
          : 'Pemeriksaan berhasil disimpan ke Skin Progress.'
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan pemeriksaan.');
    } finally {
      setBusy(false);
    }
  };

  const toggleStatus = async () => {
    if (!progress) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/skin-progress/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: isActive ? 'completed' : 'active' }),
      });
      const data = await readJson(response);
      if (!response.ok) throw new Error(String(data.error || 'Gagal memperbarui status.'));
      await loadProgress();
      setNotice(
        isActive ? 'Pemantauan ditandai selesai. Riwayat tetap tersimpan.' : 'Pemantauan diaktifkan kembali.'
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memperbarui status.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF8F4] px-4 pt-12">
        <div className="mx-auto max-w-6xl rounded-[28px] border border-[#E8E3D9] bg-white p-8 text-sm text-[#5C5E58]">
          Memuat Skin Progress…
        </div>
      </div>
    );
  }
  if (!progress) {
    return (
      <div className="min-h-screen bg-[#FAF8F4] px-4 pt-12">
        <div className="mx-auto max-w-6xl rounded-[28px] border border-[#E8E3D9] bg-white p-8">
          <p className="text-[#A3483F]">{error || 'Sesi progres tidak ditemukan.'}</p>
          <Link href="/skin-progress" className="mt-4 inline-block text-[#3E5040] font-semibold">
            Kembali
          </Link>
        </div>
      </div>
    );
  }

  const selectedFindings = selectedLog ? visibleFindings(selectedLog.findings) : [];
  const newCount = selectedFindings.filter((finding) => finding.status === 'new').length;

  return (
    <div className="min-h-screen bg-[#FAF8F4] px-4 pb-24 pt-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <Link
          href="/skin-progress"
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#5C5E58] hover:text-[#1C1D1B] transition-colors"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          <span>Semua Skin Progress</span>
        </Link>

        {/* Session Header */}
        <header className="mt-4 grid gap-5 rounded-[32px] border border-[#E8E3D9] bg-white p-6 sm:p-8 shadow-xs lg:grid-cols-[1fr_auto]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#556B57]">
              SkinCheck · Progress Monitoring
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
              <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1B1B19]">Skin Progress</h1>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  isActive
                    ? 'bg-[#EAF0E9] text-[#3E5040] border border-[#CFDCD0]'
                    : 'bg-[#F3EFE8] text-[#5C5E58]'
                }`}
              >
                {isActive ? 'Active' : 'Completed'}
              </span>
              {progress.isDemo && (
                <span className="rounded-full bg-[#FBF5EA] border border-[#EFE1C4] px-3 py-1 text-xs font-bold text-[#9A6B2F]">
                  DEMO / SIMULATED
                </span>
              )}
            </div>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5C5E58]">
              Pantau perkembangan kulit dari pemeriksaan berkala, catatan reaksi pribadi, dan snapshot produk harian.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-[#FAF8F5] border border-[#E8E3D9] px-3.5 py-1.5 text-[#1C1D1B]">
                Mulai <b>{fecha(progress.startedAt)}</b>
              </span>
              <span className="rounded-full bg-[#FAF8F5] border border-[#E8E3D9] px-3.5 py-1.5 font-mono text-[#1C1D1B]">
                Durasi <b>{durationDays} hari</b>
              </span>
              <span className="rounded-full bg-[#FAF8F5] border border-[#E8E3D9] px-3.5 py-1.5 font-mono text-[#1C1D1B]">
                <b>{logs.length}</b> pemeriksaan
              </span>
              {baselineLog && (
                <span className="rounded-full bg-[#FAF8F5] border border-[#E8E3D9] px-3.5 py-1.5 text-[#1C1D1B]">
                  Baseline <b>{baselineLog.estimatedSkinType}</b>
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-start gap-2 lg:flex-col lg:items-end">
            {isActive && (
              <button
                type="button"
                onClick={() => updateRef.current?.scrollIntoView({ behavior: 'smooth' })}
                className="rounded-full bg-[#1C1D1B] px-6 py-3 text-xs sm:text-sm font-semibold text-[#FAF8F5] shadow-xs hover:bg-[#3E5040] transition-colors cursor-pointer"
              >
                Update Progress
              </button>
            )}
            <button
              type="button"
              onClick={toggleStatus}
              disabled={busy}
              className="rounded-full border border-[#E8E3D9] bg-[#FAF8F5] px-4 py-2.5 text-xs font-semibold text-[#1C1D1B] hover:bg-[#F3EFE8] disabled:opacity-50 cursor-pointer"
            >
              {isActive ? 'Selesaikan Pemantauan' : 'Aktifkan Kembali'}
            </button>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-2xl border border-[#F3D4CF] bg-[#FDF2F0] p-4 text-sm text-[#A3483F]"
          >
            {error}
          </div>
        )}
        {notice && (
          <div
            role="status"
            className="mt-4 rounded-2xl border border-[#CFDCD0] bg-[#EAF0E9] p-4 text-sm text-[#3E5040]"
          >
            {notice}
          </div>
        )}

        {/* Date Selector Bar */}
        <nav
          aria-label="Tanggal pemeriksaan"
          className="mt-5 rounded-[24px] border border-[#E8E3D9] bg-white p-4"
        >
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#5C5E58]">
              Pilih Tanggal Pemeriksaan
            </span>
            <span className="text-[11px] text-[#868881]">
              7 hari terakhir per tanggal · lebih lama per minggu · maks. 3 bulan
            </span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {dateChips.map((chip) => {
              const isWeek = chip.key.startsWith('week-');
              const selected = isWeek
                ? chip.options.some((option) => option.log.id === selectedLog?.id)
                : selectedLog?.id === chip.log.id;
              return (
                <button
                  key={chip.key}
                  type="button"
                  aria-expanded={isWeek && chip.options.length > 1 ? openWeek === chip.key : undefined}
                  onClick={() => {
                    setSelectedLogId(chip.log.id);
                    if (isWeek && chip.options.length > 1) {
                      setOpenWeek((current) => (current === chip.key ? '' : chip.key));
                    }
                  }}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                    selected
                      ? 'bg-[#1C1D1B] text-[#FAF8F5] shadow-xs'
                      : 'bg-[#FAF8F5] border border-[#E8E3D9] text-[#5C5E58] hover:border-[#CFC7B8]'
                  }`}
                >
                  {chip.label}
                  {isWeek && chip.options.length > 1 && (
                    <span className="ml-1.5 font-mono text-[10px] opacity-75">
                      {chip.options.length}
                    </span>
                  )}
                </button>
              );
            })}
            {dateChips.length === 0 && (
              <span className="px-2 py-2 text-sm text-[#868881]">
                Belum ada pemeriksaan dalam 3 bulan terakhir.
              </span>
            )}
          </div>
          {openWeekChip && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#EFECE4] px-1 pt-3">
              <span className="text-[11px] font-semibold text-[#5C5E58]">
                Tanggal dalam minggu ini:
              </span>
              {openWeekChip.options.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => setSelectedLogId(option.log.id)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                    selectedLog?.id === option.log.id
                      ? 'bg-[#EAF0E9] text-[#3E5040] border border-[#CFDCD0]'
                      : 'bg-[#FAF8F5] text-[#5C5E58] hover:bg-[#F3EFE8]'
                  }`}
                >
                  {fechaCorta(option.key)}
                </button>
              ))}
            </div>
          )}
        </nav>

        {/* Visual Trend Chart */}
        <ProgressTrendChart logs={logs} />

        {/* Selected Log Detail */}
        {selectedLog && (
          <section className="mt-5 overflow-hidden rounded-[32px] border border-[#E8E3D9] bg-white shadow-xs">
            <div className="grid lg:grid-cols-[1.02fr_.98fr]">
              <div className="bg-[#F3EFE8] p-5 sm:p-7">
                <div className="flex aspect-[4/3] min-h-72 items-center justify-center overflow-hidden rounded-2xl bg-[#191B18] border border-[#E8E3D9]">
                  {selectedLog.photo ? (
                    <img
                      src={`/api/skin-progress/${id}/photos/${selectedLog.id}`}
                      alt={`Foto pemeriksaan ${fecha(selectedLog.checkedAt)}`}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="px-6 text-center text-[#B6B9B2]">
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10">
                        <CameraIcon className="h-7 w-7" />
                      </div>
                      <p className="mt-4 text-sm font-semibold text-[#FAF8F5]">
                        Foto Belum Tersedia
                      </p>
                      <p className="mt-1 text-xs text-[#B6B9B2]">
                        Foto tidak disimpan untuk pemeriksaan ini.
                      </p>
                    </div>
                  )}
                </div>
                <div className="mt-3.5 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-white border border-[#E8E3D9] px-3 py-1 text-xs font-semibold text-[#1C1D1B]">
                    {sourceLabel[selectedLog.source || ''] || 'Update Progress'}
                  </span>
                  {selectedLog.isBaseline && (
                    <span className="rounded-full bg-[#EAF0E9] border border-[#CFDCD0] px-3 py-1 text-xs font-semibold text-[#3E5040]">
                      Baseline
                    </span>
                  )}
                  {progress.isDemo && (
                    <span className="rounded-full bg-[#FBF5EA] border border-[#EFE1C4] px-3 py-1 text-xs font-bold text-[#9A6B2F]">
                      DEMO / SIMULATED
                    </span>
                  )}
                </div>
                <p className="mt-3 font-mono text-xs font-semibold text-[#1C1D1B]">
                  {fecha(selectedLog.checkedAt)} · {hora(selectedLog.checkedAt)} WIB
                </p>
                <p className="mt-1 text-xs text-[#5C5E58]">
                  Kualitas foto: {qualityLine(selectedLog.photoQuality)}
                </p>
                <p className="mt-3 text-[11px] leading-relaxed text-[#868881]">
                  Perbandingan visual dapat dipengaruhi pencahayaan, sudut kamera, dan kualitas foto. Bukan diagnosis medis.
                </p>
              </div>

              <div className="space-y-5 p-6 sm:p-8">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#868881]">
                    Ringkasan Kondisi
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <span className="rounded-full bg-[#EAF0E9] border border-[#CFDCD0] px-3 py-1 text-xs font-semibold text-[#3E5040]">
                      Jenis kulit: {selectedLog.estimatedSkinType}
                    </span>
                    <span className="rounded-full bg-[#FAF8F5] border border-[#E8E3D9] px-3 py-1 text-xs text-[#5C5E58]">
                      Keyakinan {selectedLog.confidence}
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-[#3C3E3A]">
                    {selectedLog.overallSummary}
                  </p>
                </div>

                {(selectedLog.feltConcerns?.length ||
                  selectedLog.feltCondition ||
                  selectedLog.selfTrend ||
                  selectedLog.reaction) && (
                  <div className="border-t border-[#EFECE4] pt-4">
                    <h3 className="font-display text-sm font-bold text-[#1C1D1B]">
                      Kondisi yang Dirasakan
                    </h3>
                    {selectedLog.feltConcerns?.length ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {selectedLog.feltConcerns.map((concern) => (
                          <span
                            key={concern}
                            className="rounded-full bg-[#FAF8F5] border border-[#E8E3D9] px-2.5 py-1 text-[11px] text-[#1C1D1B]"
                          >
                            {concern}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {selectedLog.feltCondition && (
                      <p className="mt-2 text-sm leading-relaxed text-[#5C5E58]">
                        {selectedLog.feltCondition}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                      {selectedLog.selfTrend && (
                        <span className="rounded-full bg-[#FAF8F5] border border-[#E8E3D9] px-2.5 py-1 text-[#5C5E58]">
                          Perasaan: {selfTrendLabel[selectedLog.selfTrend] || selectedLog.selfTrend}
                        </span>
                      )}
                      {selectedLog.reaction && (
                        <span className="rounded-full bg-[#FBF5EA] border border-[#EFE1C4] px-2.5 py-1 text-[#9A6B2F]">
                          Reaksi: {selectedLog.reaction}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div className="border-t border-[#EFECE4] pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-[#1C1D1B]">
                      Temuan Visual AI
                    </h3>
                    {newCount > 0 && (
                      <span className="rounded-full bg-[#FBF5EA] border border-[#EFE1C4] px-2.5 py-0.5 text-[11px] font-bold text-[#9A6B2F]">
                        {newCount} baru
                      </span>
                    )}
                  </div>
                  <div className="mt-2.5 grid gap-2.5">
                    {selectedFindings.length ? (
                      selectedFindings.map((finding) => (
                        <FindingCard
                          key={finding.key}
                          finding={finding}
                          previous={previousLog?.findings.find((item) => item.key === finding.key)}
                        />
                      ))
                    ) : (
                      <p className="text-sm text-[#868881]">Belum ada temuan yang dapat ditampilkan.</p>
                    )}
                  </div>
                  <p className="mt-2 text-[11px] text-[#868881]">
                    &ldquo;Tidak terdeteksi lagi&rdquo; berarti tidak terlihat pada foto ini, bukan bukti masalah benar-benar hilang.
                  </p>
                </div>

                {selectedLog.aiEvaluation && (
                  <div className="rounded-2xl bg-[#EAF0E9]/70 border border-[#CFDCD0] p-4">
                    <h3 className="font-display text-sm font-bold text-[#1C1D1B]">
                      Penjelasan Perkembangan
                    </h3>
                    <p className="mt-1.5 whitespace-pre-line text-xs sm:text-sm leading-relaxed text-[#3C3E3A]">
                      {selectedLog.aiEvaluation}
                    </p>
                  </div>
                )}
                {selectedLog.productEvaluation && (
                  <div className="rounded-2xl bg-[#EFF4F7] border border-[#D5E2EA] p-4">
                    <h3 className="font-display text-sm font-bold text-[#1C1D1B]">
                      Evaluasi Penggunaan Produk
                    </h3>
                    <p className="mt-1.5 whitespace-pre-line text-xs sm:text-sm leading-relaxed text-[#3C3E3A]">
                      {selectedLog.productEvaluation}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-[#EFECE4] p-6 sm:p-8">
              <h3 className="font-display font-bold text-base text-[#1C1D1B]">
                Produk yang Benar-Benar Digunakan
              </h3>
              <p className="mt-1 text-xs text-[#5C5E58]">
                Snapshot rutinitas pada tanggal pemeriksaan ini.
              </p>
              <div className="mt-3">
                <RoutineSnapshot routine={routineFromProducts(selectedLog)} emptyText="Tidak dicatat." />
              </div>
            </div>

            <div className="border-t border-[#EFECE4] p-6 sm:p-8">
              <h3 className="font-display font-bold text-base text-[#1C1D1B]">
                Saran Rutinitas Berikutnya
              </h3>
              <p className="mt-1 text-xs text-[#5C5E58]">
                Usulan rekomendasi, bukan produk yang otomatis dianggap sudah digunakan.
              </p>
              {PROGRESS_TIME_PERIODS.some(
                (period) => normalizeRoutine(selectedLog.nextRoutine)[period].length
              ) ? (
                <div className="mt-3">
                  <RoutineSnapshot
                    routine={normalizeRoutine(selectedLog.nextRoutine)}
                    emptyText="Tidak ada usulan pada waktu ini."
                  />
                </div>
              ) : (
                <p className="mt-3 rounded-2xl bg-[#FAF8F5] border border-[#E8E3D9] p-4 text-sm text-[#5C5E58]">
                  Rutinitas skincare masih sesuai dengan evaluasi saat ini. Lanjutkan seperti sebelumnya.
                </p>
              )}
            </div>

            {selectedLog.additionalNote && (
              <div className="border-t border-[#EFECE4] p-6 sm:p-8">
                <h3 className="text-sm font-bold text-[#1C1D1B]">Catatan Tambahan</h3>
                <p className="mt-1 text-sm text-[#5C5E58]">{selectedLog.additionalNote}</p>
              </div>
            )}
          </section>
        )}

        {/* Baseline Comparison */}
        {baselineLog && selectedLog && baselineLog.id !== selectedLog.id && (
          <section className="mt-5 rounded-[24px] border border-[#E8E3D9] bg-white p-6">
            <h2 className="font-display text-lg font-bold text-[#1C1D1B]">
              Perbandingan dengan Baseline
            </h2>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {visibleFindings(selectedLog.findings).map((finding) => {
                const base = baselineLog.findings.find((item) => item.key === finding.key);
                if (!base) return null;
                return (
                  <div
                    key={finding.key}
                    className="rounded-2xl bg-[#FAF8F5] border border-[#E8E3D9] p-3.5 text-sm"
                  >
                    <b className="text-[#1C1D1B]">{finding.label}</b>
                    <span className="block text-xs text-[#5C5E58] mt-0.5">
                      {base.severity} → {finding.severity} ·{' '}
                      {FINDING_STATUS_LABELS[finding.status || 'still_present']}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-[#868881]">
              Baseline: {fecha(baselineLog.checkedAt)}. Perubahan label visual bukan bukti pasti efektivitas produk.
            </p>
          </section>
        )}

        {/* Update Progress Form / Review */}
        {isActive && (
          <section
            id="update"
            ref={updateRef}
            className="mt-6 scroll-mt-24 rounded-[32px] border border-[#CFDCD0] bg-white p-6 sm:p-8 shadow-xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#556B57]">
                  New Check-in
                </p>
                <h2 className="font-display text-2xl font-bold text-[#1C1D1B] mt-1">
                  Update Progress
                </h2>
                <p className="mt-1 text-sm text-[#5C5E58]">
                  {step === 'form'
                    ? 'Pemeriksaan baru hanya masuk ke riwayat setelah kamu meninjau dan menyetujuinya.'
                    : 'Tinjau hasil analisis dan rekomendasi. Belum ada yang disimpan.'}
                </p>
              </div>
              {imported && (
                <span className="rounded-full bg-[#EFF4F7] border border-[#D5E2EA] px-3 py-1 text-xs font-bold text-[#3E5C6E]">
                  Dari Face Scan
                </span>
              )}
            </div>

            {step === 'form' ? (
              <div className="mt-6 space-y-5">
                {imported && (
                  <div className="rounded-2xl border border-[#D5E2EA] bg-[#EFF4F7] p-4 text-sm text-[#1C1D1B]">
                    <b>Hasil Face Scan dipakai ulang.</b>{' '}
                    {String(imported.analysis.overallSummary || '')}
                    <p className="mt-1 text-xs text-[#3E5C6E]">
                      Tanggal pemeriksaan: {fecha(imported.createdAt)}.{' '}
                      {image
                        ? 'Foto dari Face Scan ikut disiapkan.'
                        : 'Foto Face Scan tidak tersedia; unggah foto bila ingin menyimpan gambar pada entry ini.'}
                    </p>
                  </div>
                )}

                <div className="rounded-2xl border border-[#E8E3D9] bg-[#FAF8F5] p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display font-bold text-[#1C1D1B]">1. Foto Wajah</h3>
                      <p className="mt-1 text-xs text-[#5C5E58]">
                        JPG, PNG, atau WebP maksimal 5 MB. Foto diperiksa kualitasnya sebelum dianalisis.
                      </p>
                    </div>
                    {image && !imported && (
                      <button
                        type="button"
                        onClick={() => {
                          setImage('');
                          setImageQuality(null);
                          fileRef.current?.click();
                        }}
                        className="text-xs font-semibold text-[#A3483F] hover:underline cursor-pointer"
                      >
                        Ganti Foto
                      </button>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2.5">
                    {camera ? (
                      <>
                        <video
                          ref={video}
                          playsInline
                          className="max-h-80 w-full rounded-2xl bg-[#191B18] object-contain"
                        />
                        <button
                          type="button"
                          onClick={capture}
                          className="inline-flex items-center gap-2 rounded-full bg-[#1C1D1B] px-5 py-2.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          <CameraIcon className="w-4 h-4" />
                          <span>Ambil Foto</span>
                        </button>
                        <button
                          type="button"
                          onClick={stopCamera}
                          className="rounded-full border border-[#E8E3D9] bg-white px-5 py-2.5 text-xs font-semibold cursor-pointer"
                        >
                          Batal
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={startCamera}
                          className="inline-flex items-center gap-2 rounded-full bg-[#1C1D1B] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#3E5040] cursor-pointer"
                        >
                          <CameraIcon className="w-4 h-4" />
                          <span>Buka Kamera</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => fileRef.current?.click()}
                          className="inline-flex items-center gap-2 rounded-full border border-[#E8E3D9] bg-white px-5 py-2.5 text-xs font-semibold text-[#1C1D1B] hover:bg-[#F3EFE8] cursor-pointer"
                        >
                          <UploadIcon className="w-4 h-4" />
                          <span>Unggah Foto</span>
                        </button>
                        <input
                          ref={fileRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(event) => imageReady(event.target.files?.[0])}
                        />
                      </>
                    )}
                  </div>

                  {image && (
                    <div className="mt-4 flex items-start gap-4">
                      <img
                        src={image}
                        alt="Preview foto pemeriksaan"
                        className="h-44 w-36 rounded-2xl bg-[#191B18] object-contain border border-[#E8E3D9]"
                      />
                      <div>
                        <p className="text-xs text-[#5C5E58]">{qualityLine(imageQuality)}</p>
                        <button
                          type="button"
                          onClick={() => {
                            setImage('');
                            setImageQuality(null);
                          }}
                          className="mt-2 text-xs font-semibold text-[#A3483F] hover:underline cursor-pointer"
                        >
                          Hapus Foto
                        </button>
                      </div>
                    </div>
                  )}

                  <label className="mt-4 flex items-start gap-2.5 text-xs text-[#5C5E58] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={photoConsent}
                      onChange={(event) => setPhotoConsent(event.target.checked)}
                      className="mt-0.5 accent-[#556B57]"
                    />
                    <span>
                      Saya setuju foto ini disimpan privat untuk perbandingan progres. Tanpa persetujuan, foto hanya dipakai untuk analisis.
                    </span>
                  </label>
                </div>

                <div className="rounded-2xl border border-[#E8E3D9] bg-white p-5">
                  <h3 className="font-display font-bold text-[#1C1D1B]">
                    2. Profil dan Kondisi Kulit
                  </h3>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <fieldset>
                      <legend className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-[#5C5E58]">
                        Keluhan yang Sedang Dirasakan
                      </legend>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          'Acne',
                          'Blackheads',
                          'Oiliness',
                          'Dryness',
                          'Redness',
                          'Acne Marks',
                          'Uneven Tone',
                          'Texture',
                        ].map((item) => (
                          <label
                            key={item}
                            className={`rounded-full border px-3 py-1.5 text-xs cursor-pointer transition-colors ${
                              feltConcerns.includes(item)
                                ? 'bg-[#EAF0E9] border-[#556B57] text-[#3E5040] font-semibold'
                                : 'bg-[#FAF8F5] border-[#E8E3D9] text-[#5C5E58]'
                            }`}
                          >
                            <input
                              className="sr-only"
                              type="checkbox"
                              checked={feltConcerns.includes(item)}
                              onChange={(event) =>
                                setFeltConcerns((current) =>
                                  event.target.checked
                                    ? [...current, item]
                                    : current.filter((value) => value !== item)
                                )
                              }
                            />
                            {item}
                          </label>
                        ))}
                      </div>
                    </fieldset>

                    <label className="grid gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#5C5E58]">
                      Kondisi Kulit Saat Ini
                      <textarea
                        className={`${input} font-normal tracking-normal`}
                        rows={3}
                        value={feltCondition}
                        onChange={(event) => setFeltCondition(event.target.value)}
                        placeholder="Contoh: terasa lebih nyaman, masih berminyak di T-zone"
                      />
                    </label>

                    <label className="grid gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#5C5E58]">
                      Perubahan yang Kamu Rasakan
                      <select
                        className={`${input} font-normal tracking-normal`}
                        value={selfTrend}
                        onChange={(event) => setSelfTrend(event.target.value)}
                      >
                        <option value="improving">Membaik</option>
                        <option value="same">Sama</option>
                        <option value="worsening">Memburuk</option>
                      </select>
                    </label>

                    <fieldset>
                      <legend className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-[#5C5E58]">
                        Reaksi yang Muncul
                      </legend>
                      <div className="flex flex-wrap gap-1.5">
                        {['Iritasi', 'Kemerahan', 'Perih', 'Gatal', 'Kering'].map((item) => (
                          <label
                            key={item}
                            className={`rounded-full border px-3 py-1.5 text-xs cursor-pointer transition-colors ${
                              reactionFlags.includes(item)
                                ? 'bg-[#FBF5EA] border-[#9A6B2F] text-[#9A6B2F] font-semibold'
                                : 'bg-[#FAF8F5] border-[#E8E3D9] text-[#5C5E58]'
                            }`}
                          >
                            <input
                              className="sr-only"
                              type="checkbox"
                              checked={reactionFlags.includes(item)}
                              onChange={(event) =>
                                setReactionFlags((current) =>
                                  event.target.checked
                                    ? [...current, item]
                                    : current.filter((value) => value !== item)
                                )
                              }
                            />
                            {item}
                          </label>
                        ))}
                      </div>
                      <input
                        className={`${input} mt-2.5`}
                        value={reactionNote}
                        onChange={(event) => setReactionNote(event.target.value)}
                        placeholder="Catatan reaksi lain (opsional)"
                      />
                    </fieldset>
                  </div>

                  <label className="mt-4 grid gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#5C5E58]">
                    Catatan Tambahan
                    <textarea
                      className={`${input} font-normal tracking-normal`}
                      rows={2}
                      value={additionalNote}
                      onChange={(event) => setAdditionalNote(event.target.value)}
                      placeholder="Opsional"
                    />
                  </label>
                </div>

                <RoutineEditor
                  value={routine}
                  onChange={setRoutine}
                  title="3. Produk yang Benar-Benar Digunakan"
                  description="Rutinitas terakhir dimuat otomatis. Ubah urutan, pindahkan waktu pemakaian, atau tambahkan produk custom sesuai yang benar-benar kamu pakai."
                />

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E8E3D9] bg-[#FAF8F5] p-4">
                  <p className="text-xs text-[#5C5E58]">
                    Tanggal pemeriksaan: <b>{fecha(effectiveEntryDate)}</b> (Asia/Jakarta). Maksimal satu pemeriksaan per tanggal.
                  </p>
                  <button
                    type="button"
                    onClick={analyze}
                    disabled={busy || (!image && !imported)}
                    className="rounded-full bg-[#1C1D1B] px-6 py-3 text-xs sm:text-sm font-semibold text-[#FAF8F5] hover:bg-[#3E5040] disabled:opacity-45 cursor-pointer"
                  >
                    {busy ? 'Menganalisis…' : imported ? 'Analisis & Review Face Scan' : 'Analisis'}
                  </button>
                </div>
              </div>
            ) : review ? (
              <div className="mt-6 space-y-6">
                <div className="grid gap-5 lg:grid-cols-[.8fr_1.2fr]">
                  <div>
                    {image ? (
                      <img
                        src={image}
                        alt="Foto pemeriksaan yang dianalisis"
                        className="max-h-[420px] w-full rounded-2xl bg-[#191B18] object-contain border border-[#E8E3D9]"
                      />
                    ) : (
                      <div className="flex min-h-64 items-center justify-center rounded-2xl bg-[#F3EFE8] p-6 text-center text-sm text-[#5C5E58]">
                        Foto tidak disertakan pada entry ini.
                      </div>
                    )}
                    <p className="mt-2 text-xs text-[#5C5E58]">{qualityLine(imageQuality)}</p>
                  </div>
                  <div className="space-y-4">
                    <h3 className="font-display text-lg font-bold text-[#1C1D1B]">
                      Kondisi Terbaru · {String(review.analysis.estimatedSkinType || 'Unknown')}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#3C3E3A]">
                      {String(review.analysis.overallSummary || '')}
                    </p>
                    <div className="rounded-2xl bg-[#FAF8F5] border border-[#E8E3D9] p-4">
                      <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#556B57]">
                        Evaluasi Perkembangan
                      </h4>
                      <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[#3C3E3A]">
                        {review.evaluation}
                      </p>
                    </div>
                    {review.productEvaluation && (
                      <div className="rounded-2xl bg-[#EFF4F7] border border-[#D5E2EA] p-4">
                        <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#3E5C6E]">
                          Evaluasi Penggunaan Produk
                        </h4>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#3C3E3A]">
                          {review.productEvaluation}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {review.previousEntryDate && (
                  <p className="text-xs text-[#5C5E58]">
                    Dibandingkan dengan pemeriksaan {fecha(review.previousEntryDate)}.{' '}
                    {review.comparedWith?.summary
                      ? `Ringkasan sebelumnya: ${review.comparedWith.summary}`
                      : ''}
                  </p>
                )}

                <div>
                  <h3 className="font-display font-bold text-base text-[#1C1D1B]">
                    Temuan dan Status Perbandingan
                  </h3>
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                    {visibleFindings(review.findings).map((finding) => (
                      <FindingCard
                        key={finding.key}
                        finding={finding}
                        previous={review.comparedWith?.findings.find(
                          (item) => item.key === finding.key
                        )}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="font-display font-bold text-base text-[#1C1D1B]">
                    Saran Rutinitas Berikutnya
                  </h3>
                  <p className="mt-1 text-xs text-[#5C5E58]">
                    Boleh diedit. Saran ini belum otomatis dianggap produk yang sudah digunakan.
                  </p>
                  {review.routineNote && (
                    <p className="mt-2 rounded-2xl bg-[#FAF8F5] border border-[#E8E3D9] p-3.5 text-sm text-[#3C3E3A]">
                      {review.routineNote}
                    </p>
                  )}
                  <div className="mt-3">
                    <RoutineEditor
                      value={review.routine}
                      onChange={(next) =>
                        setReview((current) => (current ? { ...current, routine: next } : current))
                      }
                      title="Usulan Rutinitas"
                      description="Tambahkan, hapus, pindahkan, atau urutkan ulang produk sebelum menyimpan."
                    />
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-2.5 border-t border-[#EFECE4] pt-5">
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('Hapus draft pemeriksaan yang belum disimpan?')) resetForm();
                    }}
                    className="rounded-full border border-[#F3D4CF] bg-[#FDF2F0] px-5 py-2.5 text-xs font-semibold text-[#A3483F] cursor-pointer"
                  >
                    Hapus Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReview(null);
                      setStep('form');
                      setNotice('Kembali ke formulir. Ubah foto atau informasi lalu analisis ulang.');
                    }}
                    className="rounded-full border border-[#E8E3D9] bg-white px-5 py-2.5 text-xs font-semibold text-[#1C1D1B] cursor-pointer"
                  >
                    Update Ulang
                  </button>
                  <button
                    type="button"
                    onClick={() => saveReviewed()}
                    disabled={busy}
                    className="rounded-full bg-[#556B57] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#3E5040] disabled:opacity-50 cursor-pointer"
                  >
                    {busy ? 'Menyimpan…' : 'Simpan ke Progress Hari Ini'}
                  </button>
                </div>
              </div>
            ) : null}
          </section>
        )}

        {/* Log History List */}
        <section className="mt-8">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-[#1C1D1B]">
                Riwayat Pemeriksaan
              </h2>
              <p className="mt-1 text-xs text-[#5C5E58]">
                Setiap item adalah pemeriksaan yang sudah disetujui dan tersimpan.
              </p>
            </div>
            <span className="font-mono text-xs text-[#868881]">{logs.length} pemeriksaan</span>
          </div>

          <div className="space-y-3">
            {[...logs].reverse().map((log) => {
              const findings = visibleFindings(log.findings);
              const news = findings.filter((finding) => finding.status === 'new').length;
              const changes = findings.filter((finding) =>
                ['new', 'improving', 'worsening', 'not_visible'].includes(finding.status || '')
              );
              const isSelected = selectedLog?.id === log.id;
              return (
                <article
                  key={log.id}
                  className={`rounded-[22px] border bg-white p-4 sm:p-5 transition-colors ${
                    isSelected ? 'border-[#556B57] shadow-xs' : 'border-[#E8E3D9]'
                  }`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-start gap-3.5">
                      <div className="h-16 w-14 shrink-0 overflow-hidden rounded-xl bg-[#F3EFE8] border border-[#E8E3D9]">
                        {log.photo ? (
                          <img
                            src={`/api/skin-progress/${id}/photos/${log.id}`}
                            alt="Foto pemeriksaan"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[#868881]">
                            <CameraIcon className="h-5 w-5" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-[#3E5040]">
                            {log.isBaseline ? 'BASELINE' : sourceLabel[log.source || ''] || 'PEMERIKSAAN'}
                          </span>
                          <span className="font-mono text-xs text-[#868881]">
                            {fecha(log.checkedAt)} · {hora(log.checkedAt)}
                          </span>
                          {progress.isDemo && (
                            <span className="rounded-full bg-[#FBF5EA] px-2 py-0.5 text-[10px] font-bold text-[#9A6B2F]">
                              DEMO
                            </span>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-sm text-[#3C3E3A]">{log.overallSummary}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                          <span className="rounded-full bg-[#FAF8F5] border border-[#E8E3D9] px-2.5 py-0.5 text-[#5C5E58]">
                            {log.estimatedSkinType}
                          </span>
                          <span className="rounded-full bg-[#FBF5EA] px-2.5 py-0.5 text-[#9A6B2F]">
                            {news} masalah baru
                          </span>
                          {changes.slice(0, 3).map((finding) => (
                            <span
                              key={finding.key}
                              className="rounded-full bg-[#FAF8F5] px-2.5 py-0.5 text-[#5C5E58]"
                            >
                              {finding.label}: {FINDING_STATUS_LABELS[finding.status || 'still_present']}
                            </span>
                          ))}
                          {changes.length > 3 && (
                            <span className="text-[#868881]">+{changes.length - 3} perubahan lain</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedLogId(log.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`shrink-0 self-end rounded-full px-4 py-2 text-xs font-semibold sm:self-center cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-[#EAF0E9] text-[#3E5040] border border-[#CFDCD0]'
                          : 'border border-[#E8E3D9] bg-white text-[#1C1D1B] hover:bg-[#F3EFE8]'
                      }`}
                    >
                      {isSelected ? 'Sedang Ditampilkan' : 'Lihat Detail'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <p className="mt-10 text-center text-xs text-[#868881]">
          Analisis dan tren bersifat informatif, dapat dipengaruhi cahaya serta kondisi foto, dan bukan diagnosis medis.
        </p>
        <canvas ref={canvas} className="hidden" />
      </div>
    </div>
  );
}
