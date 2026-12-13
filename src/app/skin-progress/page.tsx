'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FINDING_STATUS_LABELS, jakartaDateKey } from '@/lib/skinProgress';
import {
  ArrowRightIcon,
  CameraIcon,
  ChartTrendIcon,
  ScanFaceIcon,
} from '@/components/ui/Icons';

type Finding = {
  key: string;
  label: string;
  severity: string;
  observation: string;
  area: string;
  confidence: string;
  status?: string;
};
type Product = {
  id: string;
  name: string;
  brand: string | null;
  timeOfDay: string;
  position: number;
  isCustom: boolean;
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
  photo: { id: string } | null;
  productsUsed?: Product[];
  feltConcerns?: string[];
  feltCondition?: string | null;
};
type Progress = {
  id: string;
  isDemo?: boolean;
  status: string;
  startedAt: string;
  completedAt: string | null;
  logs: Log[];
};

const fecha = (value: string | Date) =>
  new Date(value).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
const fechaCorta = (value: string | Date) =>
  new Date(value).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
const dayDiff = (fromKey: string, toKey: string) =>
  Math.round(
    (new Date(`${toKey}T00:00:00Z`).getTime() - new Date(`${fromKey}T00:00:00Z`).getTime()) /
      86_400_000
  );
const durationOf = (session: Progress) => {
  const start = jakartaDateKey(session.startedAt);
  const end = session.completedAt ? jakartaDateKey(session.completedAt) : jakartaDateKey();
  return Math.max(1, dayDiff(start, end) + 1);
};
const dateKey = (log: Log) =>
  log.entryDate ? String(log.entryDate).slice(0, 10) : jakartaDateKey(log.checkedAt);

export default function SkinProgressDashboard() {
  const [sessions, setSessions] = useState<Progress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/skin-progress', { cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Gagal memuat progres.');
        return data;
      })
      .then((data) => {
        if (!cancelled) setSessions(data.progress || []);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Gagal memuat progres.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeSession = sessions.find((session) => session.status === 'active') || null;
  const latestSession = sessions[0];
  const latestLog = latestSession?.logs.at(-1);
  const baseline = latestSession?.logs.find((log) => log.isBaseline) || latestSession?.logs[0];
  const trackedProblems = [
    ...new Set(latestSession?.logs.flatMap((log) => log.findings.map((finding) => finding.label)) || []),
  ].slice(0, 8);
  const latestNew = latestLog?.findings.filter((finding) => finding.status === 'new').length || 0;
  const latestProductNames = [
    ...new Set(latestLog?.productsUsed?.map((product) => product.name) || []),
  ];

  return (
    <div className="min-h-screen bg-[#FAF8F4] px-4 pb-24 pt-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <header className="mb-8 grid gap-5 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#4A5D4B]">
              Longitudinal Skin Tracking
            </p>
            <h1 className="mt-1 font-editorial text-3xl sm:text-4xl font-semibold text-[#1B1B19] tracking-tight">
              Skin Progress
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5C5E58]">
              Pantau perkembangan kondisi kulit melalui pemeriksaan berkala, bandingkan temuan visual, dan catat rutinitas produk yang benar-benar Anda pakai.
            </p>
            {activeSession && (
              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <span className="rounded-full bg-[#EAF0E9] border border-[#CFDCD0] px-3.5 py-1.5 font-bold text-[#3E5040]">
                  Pemantauan Aktif
                </span>
                <span className="rounded-full bg-white border border-[#E8E3D9] px-3.5 py-1.5 text-[#5C5E58]">
                  Mulai {fecha(activeSession.startedAt)}
                </span>
                <span className="rounded-full bg-white border border-[#E8E3D9] px-3.5 py-1.5 font-mono text-[#1C1D1B]">
                  {durationOf(activeSession)} hari
                </span>
                <span className="rounded-full bg-white border border-[#E8E3D9] px-3.5 py-1.5 font-mono text-[#1C1D1B]">
                  {activeSession.logs.length} pemeriksaan
                </span>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href={activeSession ? `/skin-progress/${activeSession.id}#update` : '/skin-analysis'}
              className="inline-flex items-center gap-2 rounded-full bg-[#1C1D1B] px-6 py-3 text-xs sm:text-sm font-semibold text-[#FAF8F5] shadow-xs hover:bg-[#3E5040] transition-colors"
            >
              <span>{activeSession ? 'Update Progress' : 'Mulai Pemantauan'}</span>
              <ArrowRightIcon className="w-4 h-4" />
            </Link>
            <Link
              href="/skin-analysis"
              className="inline-flex items-center gap-2 rounded-full border border-[#E8E3D9] bg-white px-5 py-3 text-xs sm:text-sm font-semibold text-[#1C1D1B] hover:bg-[#F3EFE8] transition-colors"
            >
              <ScanFaceIcon className="w-4 h-4 text-[#556B57]" />
              <span>{activeSession ? 'Face Scan Baru' : 'Face Scan'}</span>
            </Link>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-[#F3D4CF] bg-[#FDF2F0] p-4 text-sm text-[#A3483F]"
          >
            {error}
            {error.includes('Autentikasi') && (
              <Link href="/login" className="ml-2 font-semibold underline">
                Masuk
              </Link>
            )}
          </div>
        )}

        {loading ? (
          <div className="rounded-[28px] border border-[#E8E3D9] bg-white p-10 text-sm text-[#5C5E58]">
            Memuat data progres…
          </div>
        ) : sessions.length === 0 ? (
          <section className="rounded-[32px] border border-[#E8E3D9] bg-white p-10 sm:p-14 text-center shadow-xs">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF0E9] border border-[#CFDCD0] text-[#3E5040]">
              <ChartTrendIcon className="w-7 h-7" />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#1C1D1B]">
              Belum Ada Pemantauan
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#5C5E58]">
              Lakukan Face Scan, selesaikan langkah validasi, lalu pilih <b>Start Skin Progress</b> untuk memakai hasil scan sebagai baseline.
            </p>
            <Link
              href="/skin-analysis"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#1C1D1B] px-6 py-3 text-xs font-semibold text-[#FAF8F5] hover:bg-[#3E5040] transition-colors"
            >
              <span>Mulai dari Face Scan</span>
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </Link>
          </section>
        ) : (
          <>
            {/* Latest Session Showcase */}
            {latestSession && latestLog && (
              <section className="overflow-hidden rounded-[32px] border border-[#E8E3D9] bg-white shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EFECE4] p-6 sm:p-8">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#556B57]">
                      Pemantauan Terbaru
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-bold text-[#1C1D1B]">
                      Mulai {fecha(latestSession.startedAt)}
                    </h2>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          latestSession.status === 'active'
                            ? 'bg-[#EAF0E9] text-[#3E5040] border border-[#CFDCD0]'
                            : 'bg-[#F3EFE8] text-[#5C5E58]'
                        }`}
                      >
                        {latestSession.status === 'active' ? 'Active' : 'Completed'}
                      </span>
                      {latestSession.isDemo && (
                        <span className="rounded-full bg-[#FBF5EA] border border-[#EFE1C4] px-3 py-1 text-xs font-bold text-[#9A6B2F]">
                          DEMO / SIMULATED
                        </span>
                      )}
                      <span className="rounded-full bg-[#FAF8F5] border border-[#E8E3D9] px-3 py-1 text-xs text-[#5C5E58] font-mono">
                        Durasi {durationOf(latestSession)} hari
                      </span>
                      <span className="rounded-full bg-[#FAF8F5] border border-[#E8E3D9] px-3 py-1 text-xs text-[#5C5E58] font-mono">
                        {latestSession.logs.length} pemeriksaan
                      </span>
                      {baseline && (
                        <span className="rounded-full bg-[#FAF8F5] border border-[#E8E3D9] px-3 py-1 text-xs text-[#5C5E58]">
                          Baseline: {baseline.estimatedSkinType}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {latestSession.status === 'active' && (
                      <Link
                        href={`/skin-progress/${latestSession.id}#update`}
                        className="rounded-full bg-[#556B57] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#3E5040] transition-colors"
                      >
                        Update Progress
                      </Link>
                    )}
                    <Link
                      href={`/skin-progress/${latestSession.id}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E3D9] bg-[#FAF8F5] px-5 py-2.5 text-xs font-semibold text-[#1C1D1B] hover:bg-[#F3EFE8] transition-colors"
                    >
                      <span>Buka Detail</span>
                      <ArrowRightIcon className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>

                <div className="grid gap-0 lg:grid-cols-[1.02fr_.98fr]">
                  <div className="bg-[#F3EFE8] p-5 sm:p-7">
                    <div className="flex aspect-[4/3] min-h-64 items-center justify-center overflow-hidden rounded-2xl bg-[#191B18] border border-[#E8E3D9]">
                      {latestLog.photo ? (
                        <img
                          src={`/api/skin-progress/${latestSession.id}/photos/${latestLog.id}`}
                          alt="Foto pemeriksaan kulit terbaru"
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
                    <div className="mt-3.5 flex flex-wrap gap-2 text-xs">
                      <span className="rounded-full bg-white border border-[#E8E3D9] px-3 py-1 font-semibold text-[#1C1D1B]">
                        {latestLog.isBaseline
                          ? 'Baseline'
                          : latestLog.source === 'face_scan'
                          ? 'Face Scan'
                          : 'Update Progress'}
                      </span>
                      <span className="rounded-full bg-white border border-[#E8E3D9] px-3 py-1 font-mono text-[#5C5E58]">
                        {fecha(latestLog.checkedAt)}
                      </span>
                    </div>
                  </div>

                  <div className="p-6 sm:p-8 flex flex-col justify-between gap-5">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#868881]">
                        Pemeriksaan Terakhir
                      </p>
                      <h3 className="mt-1 font-display text-xl font-bold text-[#1C1D1B]">
                        {fecha(latestLog.checkedAt)}
                      </h3>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <span className="rounded-full bg-[#EAF0E9] border border-[#CFDCD0] px-3 py-1 text-xs font-semibold text-[#3E5040]">
                          Jenis kulit: {latestLog.estimatedSkinType}
                        </span>
                        <span className="rounded-full bg-[#FAF8F5] border border-[#E8E3D9] px-3 py-1 text-xs text-[#5C5E58]">
                          Keyakinan {latestLog.confidence}
                        </span>
                        {latestNew > 0 && (
                          <span className="rounded-full bg-[#FBF5EA] border border-[#EFE1C4] px-3 py-1 text-xs font-bold text-[#9A6B2F]">
                            {latestNew} masalah baru
                          </span>
                        )}
                      </div>

                      <div className="mt-5 border-t border-[#EFECE4] pt-4">
                        <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#5C5E58]">
                          Ringkasan Kondisi Kulit
                        </h4>
                        <p className="mt-2 text-sm leading-relaxed text-[#3C3E3A]">
                          {latestLog.overallSummary}
                        </p>
                      </div>

                      {latestLog.feltCondition && (
                        <div className="mt-4">
                          <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-[#5C5E58]">
                            Kondisi yang Dirasakan
                          </h4>
                          <p className="mt-1 text-sm leading-relaxed text-[#5C5E58]">
                            {latestLog.feltCondition}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="space-y-4">
                      <div>
                        <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#868881]">
                          Masalah yang Dipantau
                        </h4>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {trackedProblems.length ? (
                            trackedProblems.map((problem) => (
                              <span
                                key={problem}
                                className="rounded-full border border-[#E8E3D9] bg-[#FAF8F5] px-3 py-1 text-xs text-[#1C1D1B]"
                              >
                                {problem}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-[#868881]">
                              Belum ada temuan tersimpan.
                            </span>
                          )}
                        </div>
                      </div>

                      {latestProductNames.length > 0 && (
                        <div>
                          <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#868881]">
                            Produk Terakhir Digunakan
                          </h4>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#5C5E58]">
                            {latestProductNames.slice(0, 6).join(' · ')}
                            {latestProductNames.length > 6
                              ? ` · +${latestProductNames.length - 6} lainnya`
                              : ''}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Sessions List */}
            <section className="mt-10">
              <div className="mb-4 flex items-end justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#1C1D1B]">
                    Semua Sesi Pemantauan
                  </h2>
                  <p className="mt-1 text-sm text-[#5C5E58]">
                    Baseline dan seluruh pemeriksaan berkala yang telah Anda setujui.
                  </p>
                </div>
                <span className="font-mono text-xs text-[#868881]">{sessions.length} sesi</span>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {sessions.map((session) => {
                  const first = session.logs[0];
                  const last = session.logs.at(-1);
                  const problemLabels = [
                    ...new Set(session.logs.flatMap((log) => log.findings.map((finding) => finding.label))),
                  ];
                  const news =
                    last?.findings.filter((finding) => finding.status === 'new').length || 0;
                  const latestDateKey = last ? dateKey(last) : null;

                  return (
                    <Link
                      key={session.id}
                      href={`/skin-progress/${session.id}`}
                      className="rounded-[24px] border border-[#E8E3D9] bg-white p-5 sm:p-6 shadow-xs editorial-card-hover block"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-display font-bold text-base text-[#1C1D1B]">
                            Mulai {fecha(session.startedAt)}
                          </h3>
                          <p className="mt-1 text-xs text-[#5C5E58]">
                            {durationOf(session)} hari · {session.logs.length} pemeriksaan
                            {first ? ` · Baseline ${first.estimatedSkinType}` : ''}
                          </p>
                          {latestDateKey && (
                            <p className="mt-1 font-mono text-[11px] text-[#868881]">
                              Terakhir {fechaCorta(latestDateKey)}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold ${
                              session.status === 'active'
                                ? 'bg-[#EAF0E9] text-[#3E5040] border border-[#CFDCD0]'
                                : 'bg-[#F3EFE8] text-[#5C5E58]'
                            }`}
                          >
                            {session.status === 'active' ? 'Active' : 'Completed'}
                          </span>
                          {session.isDemo && (
                            <span className="rounded-full bg-[#FBF5EA] border border-[#EFE1C4] px-2 py-0.5 text-[10px] font-bold text-[#9A6B2F]">
                              DEMO
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="mt-4 line-clamp-2 text-sm leading-relaxed text-[#5C5E58]">
                        {last?.overallSummary || 'Belum ada ringkasan pemeriksaan.'}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        {news > 0 && (
                          <span className="rounded-full bg-[#FBF5EA] px-2.5 py-1 text-xs font-semibold text-[#9A6B2F]">
                            {news} masalah baru
                          </span>
                        )}
                        {problemLabels.slice(0, 4).map((problem) => (
                          <span
                            key={problem}
                            className="rounded-full bg-[#FAF8F5] border border-[#E8E3D9] px-2.5 py-1 text-xs text-[#5C5E58]"
                          >
                            {problem}
                          </span>
                        ))}
                        {problemLabels.length > 4 && (
                          <span className="text-xs text-[#868881]">
                            +{problemLabels.length - 4}
                          </span>
                        )}
                      </div>

                      {last?.findings.some(
                        (finding) => finding.status && FINDING_STATUS_LABELS[finding.status]
                      ) && (
                        <p className="mt-3 text-[11px] text-[#556B57] font-medium">
                          {last.findings
                            .filter((finding) =>
                              ['improving', 'worsening', 'not_visible'].includes(
                                finding.status || ''
                              )
                            )
                            .slice(0, 2)
                            .map(
                              (finding) =>
                                `${finding.label}: ${FINDING_STATUS_LABELS[finding.status || '']}`
                            )
                            .join(' · ')}
                        </p>
                      )}
                    </Link>
                  );
                })}
              </div>
            </section>
          </>
        )}

        <p className="mt-10 text-center text-xs text-[#868881]">
          Perbandingan bersifat visual dan informatif, dapat dipengaruhi pencahayaan serta sudut kamera, dan bukan diagnosis medis.
        </p>
      </div>
    </div>
  );
}
