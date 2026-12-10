'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

type Finding = { key: string; label: string; severity: string; observation: string; area: string; confidence: string };
type Log = { id: string; checkedAt: string; isBaseline: boolean; estimatedSkinType: string; confidence: string; overallSummary: string; findings: Finding[]; photo: { id: string } | null; routineUsed?: string | null; newProducts?: string | null; reaction?: string | null; additionalNote?: string | null };
type Progress = { id: string; status: string; isDemo: boolean; startedAt: string; completedAt: string | null; logs: Log[] };

export default function SkinProgressDashboard() {
  const [sessions, setSessions] = useState<Progress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/skin-progress').then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal memuat progres.');
      setSessions(data.progress || []);
    }).catch(e => setError(e instanceof Error ? e.message : 'Gagal memuat progres.')).finally(() => setLoading(false));
  }, []);

  const date = (value: string) => new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const duration = (startedAt: string, end = new Date()) => Math.max(1, Math.floor((end.getTime() - new Date(startedAt).getTime()) / 86_400_000) + 1);

  return <main className="min-h-screen bg-slate-50 px-4 pb-16 pt-28 sm:px-6"><div className="mx-auto max-w-5xl">
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-700">SkinCheck</p><h1 className="mt-2 text-3xl font-bold text-slate-900">Skin Progress</h1><p className="mt-2 text-sm text-slate-600">Pantau pemeriksaan berkala dan perubahan temuan visual kulit Anda.</p></div><Link href="/skin-analysis" className="rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white">Scan wajah</Link></header>
    {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}{error.includes('Autentikasi') && <Link href="/login" className="ml-2 font-semibold underline">Masuk</Link>}</div>}
    {loading ? <div className="rounded-2xl border bg-white p-8 text-sm text-slate-500">Memuat data progres…</div> : sessions.length === 0 ? <section className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm"><div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-2xl text-emerald-700">↗</div><h2 className="text-xl font-bold">Belum ada pemantauan aktif</h2><p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">Lakukan Face Scan, selesaikan alurnya, lalu pilih <b>Start Skin Progress</b> untuk memakai hasil scan sebagai baseline.</p><Link href="/skin-analysis" className="mt-5 inline-flex rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white">Mulai dari Face Scan</Link></section> : <div className="space-y-4">{sessions.map(session => {
      const first = session.logs[0]; const latest = session.logs.at(-1); const days = duration(session.startedAt, session.completedAt ? new Date(session.completedAt) : new Date());
      const problemLabels = [...new Set(session.logs.flatMap(log => log.findings.map(finding => finding.label)))];
      return <Link key={session.id} href={`/skin-progress/${session.id}`} className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-300 hover:shadow-md sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-bold">Pemantauan mulai {date(session.startedAt)}</h2><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${session.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{session.status === 'active' ? 'Active' : 'Completed'}</span></div><p className="mt-1 text-sm text-slate-500">{days} hari · {session.logs.length} pemeriksaan{first ? ` · Baseline: ${first.estimatedSkinType}` : ''}</p></div><span className="text-sm font-semibold text-emerald-700">Lihat detail →</span></div><p className="mt-4 line-clamp-2 text-sm text-slate-700">{latest?.overallSummary || 'Belum ada ringkasan pemeriksaan.'}</p><div className="mt-3 flex flex-wrap gap-2">{problemLabels.slice(0, 6).map(problem => <span key={problem} className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">{problem}</span>)}</div></Link>;
    })}</div>}
    <p className="mt-6 text-center text-xs text-slate-500">Perbandingan berdasarkan observasi visual dan bukan diagnosis medis.</p>
  </div></main>;
}
