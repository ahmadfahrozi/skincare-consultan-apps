'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRightIcon,
  BottlePlaceholderIcon,
  CheckIcon,
  MoonIcon,
  RoutineClockIcon,
  ScanFaceIcon,
  ShieldCheckIcon,
  SparklesIcon,
  SunHighIcon,
  SunIcon,
} from '@/components/ui/Icons';

export type RoutineTimelineItem = {
  id: string;
  productId: string | null;
  name: string;
  brand: string | null;
  category: string | null;
  timeOfDay: 'morning' | 'daytime' | 'evening';
  position: number;
  isCustom: boolean;
  imageUrl?: string | null;
  bpomStatus?: string | null;
  price?: number | null;
};

export type RoutineRecommendationItem = {
  productId: string | null;
  name: string;
  brand: string | null;
  category: string | null;
  timeOfDay: 'morning' | 'daytime' | 'evening';
  position: number;
  isCustom: boolean;
};

interface RoutineTimelineClientProps {
  activeItems: RoutineTimelineItem[];
  recommendedNext: RoutineRecommendationItem[];
  analysisPlan: { morning: string; evening: string } | null;
  progressId: string | null;
  progressStatus: string | null;
  lastCheckedAt: string | null;
  estimatedSkinType: string | null;
}

const PERIOD_META = {
  morning: {
    label: 'Pagi (AM)',
    subtitle: 'Perlindungan & hidrasi awal sebelum beraktivitas',
    icon: SunIcon,
    headerBg: 'bg-[#F5EFE2] text-[#1C1D1B] border-b border-[#E8E3D9]',
    iconWrap: 'bg-white text-[#9A6B2F] border border-[#E8E3D9]',
  },
  daytime: {
    label: 'Siang / Aktivitas',
    subtitle: 'Re-aplikasi pelindung UV & kontrol minyak tengah hari',
    icon: SunHighIcon,
    headerBg: 'bg-[#F3EFE8] text-[#1C1D1B] border-b border-[#E8E3D9]',
    iconWrap: 'bg-white text-[#556B57] border border-[#E8E3D9]',
  },
  evening: {
    label: 'Malam (PM)',
    subtitle: 'Pembersihan menyeluruh & pemulihan barrier malam hari',
    icon: MoonIcon,
    headerBg: 'bg-[#1C1D1B] text-[#FAF8F5]',
    iconWrap: 'bg-white/12 text-[#A8C1AA] border border-white/15',
  },
} as const;

function parseTextPlanSteps(text: string): string[] {
  return text
    .split(/\n+/)
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
    .filter((line) => line.length > 0);
}

export default function RoutineTimelineClient({
  activeItems,
  recommendedNext,
  analysisPlan,
  progressId,
  progressStatus,
  lastCheckedAt,
  estimatedSkinType,
}: RoutineTimelineClientProps) {
  const [filter, setFilter] = useState<'all' | 'morning' | 'daytime' | 'evening'>('all');
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});

  const todayKey = new Date().toISOString().slice(0, 10);
  const storageKey = `skincheck:routine-check:${todayKey}`;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(storageKey);
        if (saved) setCheckedIds(JSON.parse(saved));
      } catch {
        /* ignore localStorage read errors */
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [storageKey]);

  const toggleItem = (id: string) => {
    setCheckedIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const groupedActive = {
    morning: activeItems.filter((i) => i.timeOfDay === 'morning').sort((a, b) => a.position - b.position),
    daytime: activeItems.filter((i) => i.timeOfDay === 'daytime').sort((a, b) => a.position - b.position),
    evening: activeItems.filter((i) => i.timeOfDay === 'evening').sort((a, b) => a.position - b.position),
  };

  const hasStructuredRoutine = activeItems.length > 0;
  const morningPlanSteps = analysisPlan?.morning ? parseTextPlanSteps(analysisPlan.morning) : [];
  const eveningPlanSteps = analysisPlan?.evening ? parseTextPlanSteps(analysisPlan.evening) : [];
  const hasAnalysisPlan = morningPlanSteps.length > 0 || eveningPlanSteps.length > 0;

  const visiblePeriods: Array<'morning' | 'daytime' | 'evening'> =
    filter === 'all'
      ? hasStructuredRoutine
        ? (['morning', 'daytime', 'evening'] as const).filter(
            (p) => p !== 'daytime' || groupedActive.daytime.length > 0
          )
        : ['morning', 'evening']
      : [filter];

  const totalCount = activeItems.length;
  const completedToday = activeItems.filter((item) => checkedIds[item.id]).length;

  return (
    <div className="space-y-8">
      {/* Summary & Period Controls */}
      <div className="bg-white border border-[#E8E3D9] rounded-[28px] p-5 sm:p-7 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#EAF0E9] border border-[#CFDCD0] text-[#3E5040] flex items-center justify-center shrink-0">
            <RoutineClockIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold text-[#1C1D1B]">
                {hasStructuredRoutine
                  ? 'Rutinitas Aktif Anda'
                  : hasAnalysisPlan
                  ? 'Rencana Pemakaian dari Face Scan'
                  : 'Rutinitas Belum Disusun'}
              </h2>
              {progressStatus && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EAF0E9] text-[#3E5040] border border-[#CFDCD0]">
                  {progressStatus === 'active' ? 'Progress Aktif' : 'Progress Selesai'}
                </span>
              )}
              {estimatedSkinType && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#FAF8F5] text-[#5C5E58] border border-[#E8E3D9]">
                  Tipe: {estimatedSkinType}
                </span>
              )}
            </div>
            <p className="text-xs text-[#5C5E58] mt-1">
              {hasStructuredRoutine && lastCheckedAt
                ? `Disinkronkan dari pemeriksaan ${new Date(lastCheckedAt).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })} · Checklist hari ini: ${completedToday}/${totalCount} langkah`
                : 'Tandai langkah pemakaian harianmu langsung pada timeline di bawah ini.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-[#FAF8F4] p-1.5 rounded-2xl sm:rounded-full border border-[#E7DFD2] max-w-full">
          {[
            { key: 'all' as const, label: 'Semua' },
            { key: 'morning' as const, label: `Pagi (${groupedActive.morning.length})` },
            { key: 'daytime' as const, label: `Siang (${groupedActive.daytime.length})` },
            { key: 'evening' as const, label: `Malam (${groupedActive.evening.length})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                filter === tab.key
                  ? 'bg-[#171816] text-[#FAF8F4]'
                  : 'text-[#5E5C56] hover:text-[#171816]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State when neither progress products nor analysis plan exists */}
      {!hasStructuredRoutine && !hasAnalysisPlan ? (
        <div className="bg-white border border-[#E8E3D9] rounded-[32px] p-10 sm:p-14 text-center shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-[#EAF0E9] border border-[#CFDCD0] text-[#3E5040] flex items-center justify-center mx-auto mb-5">
            <ScanFaceIcon className="w-7 h-7" />
          </div>
          <h3 className="font-display text-2xl font-bold text-[#1C1D1B]">
            Belum Ada Rutinitas Tersimpan
          </h3>
          <p className="text-sm text-[#5C5E58] max-w-md mx-auto mt-2 leading-relaxed">
            Lakukan Skin Analysis untuk menyusun saran pemakaian AM/PM, atau tambahkan produk rutinitas Anda melalui Skin Progress.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/skin-analysis"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#1C1D1B] text-[#FAF8F5] text-xs font-semibold hover:bg-[#3E5040] transition-colors"
            >
              <span>Mulai Skin Analysis</span>
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/skin-progress"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white border border-[#E8E3D9] text-[#1C1D1B] text-xs font-semibold hover:bg-[#F3EFE8] transition-colors"
            >
              <span>Buka Skin Progress</span>
            </Link>
          </div>
        </div>
      ) : (
        /* Visual Timeline Columns */
        <div
          className={`grid gap-6 ${
            visiblePeriods.length === 1
              ? 'grid-cols-1 max-w-3xl'
              : visiblePeriods.length === 2
              ? 'grid-cols-1 lg:grid-cols-2'
              : 'grid-cols-1 lg:grid-cols-3'
          }`}
        >
          {visiblePeriods.map((period) => {
            const meta = PERIOD_META[period];
            const Icon = meta.icon;
            const items = groupedActive[period];
            const fallbackSteps =
              period === 'morning'
                ? morningPlanSteps
                : period === 'evening'
                ? eveningPlanSteps
                : [];

            return (
              <section
                key={period}
                className="bg-white border border-[#E8E3D9] rounded-[28px] overflow-hidden shadow-xs flex flex-col"
              >
                {/* Period Header */}
                <div className={`p-5 sm:p-6 flex items-center justify-between gap-3 ${meta.headerBg}`}>
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${meta.iconWrap}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-lg font-bold tracking-tight">
                        {meta.label}
                      </h3>
                      <p className="text-xs opacity-75 truncate">{meta.subtitle}</p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold opacity-80 shrink-0">
                    {items.length > 0 ? `${items.length} step` : `${fallbackSteps.length} step`}
                  </span>
                </div>

                {/* Vertical Timeline Spine */}
                <div className="p-5 sm:p-6 flex-1">
                  {items.length > 0 ? (
                    <ol className="relative pl-6 space-y-5 before:content-[''] before:absolute before:left-[11px] before:top-3 before:bottom-3 before:w-[2px] before:bg-[#E8E3D9]">
                      {items.map((item, idx) => {
                        const checked = Boolean(checkedIds[item.id]);
                        return (
                          <li key={item.id} className="relative">
                            {/* Step Node */}
                            <button
                              type="button"
                              onClick={() => toggleItem(item.id)}
                              aria-label={`Tandai ${item.name} selesai hari ini`}
                              className={`absolute -left-6 top-3 w-6 h-6 rounded-full border flex items-center justify-center text-[10px] font-mono font-bold transition-colors cursor-pointer ${
                                checked
                                  ? 'bg-[#556B57] border-[#556B57] text-white'
                                  : 'bg-white border-[#CFC7B8] text-[#1C1D1B] hover:border-[#556B57]'
                              }`}
                            >
                              {checked ? <CheckIcon className="w-3.5 h-3.5" /> : idx + 1}
                            </button>

                            <div
                              className={`rounded-2xl border p-4 transition-all ${
                                checked
                                  ? 'bg-[#EAF0E9]/45 border-[#CFDCD0]'
                                  : 'bg-[#FAF8F5] border-[#E8E3D9] hover:border-[#D4CEC1]'
                              }`}
                            >
                              <div className="flex items-start gap-3">
                                <div className="w-12 h-12 rounded-xl bg-white border border-[#E8E3D9] p-1.5 flex items-center justify-center shrink-0">
                                  {item.imageUrl ? (
                                    <img
                                      src={item.imageUrl}
                                      alt={item.name}
                                      className="w-full h-full object-contain mix-blend-multiply"
                                    />
                                  ) : (
                                    <BottlePlaceholderIcon className="w-5 h-5 text-[#C2B9A9]" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                                    {item.category && (
                                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#556B57]">
                                        {item.category}
                                      </span>
                                    )}
                                    {item.bpomStatus === 'verified' && (
                                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#3E5040] bg-[#EAF0E9] px-1.5 py-0.5 rounded-full">
                                        <ShieldCheckIcon className="w-2.5 h-2.5" />
                                        BPOM
                                      </span>
                                    )}
                                    {item.isCustom && (
                                      <span className="text-[10px] font-medium text-[#868881] bg-white border border-[#E8E3D9] px-1.5 py-0.5 rounded-full">
                                        Pribadi
                                      </span>
                                    )}
                                  </div>
                                  <h4
                                    className={`font-display text-sm font-bold leading-snug ${
                                      checked ? 'line-through text-[#5C5E58]' : 'text-[#1C1D1B]'
                                    }`}
                                  >
                                    {item.name}
                                  </h4>
                                  <p className="text-xs text-[#5C5E58] mt-0.5">
                                    {item.brand || 'Produk pribadi'}
                                  </p>
                                </div>
                              </div>

                              {item.productId && (
                                <div className="mt-3 pt-2.5 border-t border-[#E8E3D9]/70 flex justify-end">
                                  <Link
                                    href={`/products/${item.productId}`}
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3E5040] hover:underline"
                                  >
                                    <span>Detail Produk</span>
                                    <ArrowRightIcon className="w-3 h-3" />
                                  </Link>
                                </div>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  ) : fallbackSteps.length > 0 ? (
                    <ol className="relative pl-6 space-y-4 before:content-[''] before:absolute before:left-[11px] before:top-3 before:bottom-3 before:w-[2px] before:bg-[#E8E3D9]">
                      {fallbackSteps.map((stepText, idx) => (
                        <li key={idx} className="relative">
                          <span className="absolute -left-6 top-2.5 w-6 h-6 rounded-full bg-white border border-[#CFC7B8] text-[#1C1D1B] flex items-center justify-center text-[10px] font-mono font-bold">
                            {idx + 1}
                          </span>
                          <div className="rounded-2xl border border-[#E8E3D9] bg-[#FAF8F5] p-3.5 text-xs sm:text-sm text-[#3C3E3A] leading-relaxed">
                            {stepText}
                          </div>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-xs text-[#868881] py-6 text-center">
                      Belum ada produk tercatat untuk periode waktu ini.
                    </p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Recommended Next Routine (if exists from progress evaluation) */}
      {recommendedNext.length > 0 && (
        <section className="bg-[#EAF0E9]/60 border border-[#CFDCD0] rounded-[28px] p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#556B57] text-white flex items-center justify-center">
                <SparklesIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-[#1C1D1B]">
                  Usulan Penyesuaian Rutinitas Berikutnya
                </h3>
                <p className="text-xs text-[#3E5040]">
                  Saran dari evaluasi Skin Progress terakhir — belum otomatis menggantikan produk yang Anda pakai.
                </p>
              </div>
            </div>
            {progressId && (
              <Link
                href={`/skin-progress/${progressId}#update`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1C1D1B] text-[#FAF8F5] text-xs font-semibold hover:bg-[#3E5040] transition-colors"
              >
                <span>Update di Skin Progress</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {(['morning', 'daytime', 'evening'] as const).map((period) => {
              const list = recommendedNext
                .filter((i) => i.timeOfDay === period)
                .sort((a, b) => a.position - b.position);
              return (
                <div
                  key={period}
                  className="bg-white rounded-2xl border border-[#CFDCD0] p-4"
                >
                  <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#3E5040] mb-3">
                    {PERIOD_META[period].label}
                  </h4>
                  {list.length > 0 ? (
                    <ol className="space-y-2">
                      {list.map((p, i) => (
                        <li key={i} className="text-xs text-[#1C1D1B] flex items-start gap-2">
                          <span className="font-mono text-[#556B57] font-bold">{i + 1}.</span>
                          <span>
                            <b>{p.name}</b>
                            {p.brand ? <span className="text-[#5C5E58]"> · {p.brand}</span> : null}
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-xs text-[#868881]">Tetap ikuti rutinitas sebelumnya.</p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
