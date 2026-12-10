'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

type Finding = { key: string; label: string; severity: string; observation: string; area: string; confidence: string };
type Log = { id: string; checkedAt: string; isBaseline: boolean; estimatedSkinType: string; confidence: string; overallSummary: string; findings: Finding[]; photo: { id: string } | null };
type Progress = { id: string; isDemo?: boolean; status: string; startedAt: string; completedAt: string | null; logs: Log[] };

export default function SkinProgressDashboard() {
  const [sessions, setSessions] = useState<Progress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/skin-progress').then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Gagal memuat progres.');
      return data;
    }).then(data => { if (!cancelled) setSessions(data.progress || []); })
      .catch(e => { if (!cancelled) setError(e instanceof Error ? e.message : 'Gagal memuat progres.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const date = (value: string) => new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const duration = (startedAt: string, end = new Date()) => Math.max(1, Math.floor((end.getTime() - new Date(startedAt).getTime()) / 86_400_000) + 1);
  const latestSession = sessions[0];
  const latestLog = latestSession?.logs.at(-1);
  const baseline = latestSession?.logs.find(log => log.isBaseline) || latestSession?.logs[0];
  const trackedProblems = [...new Set(latestSession?.logs.flatMap(log => log.findings.map(finding => finding.label)) || [])];

  return <main className="min-h-screen bg-slate-50 px-4 pb-16 pt-28 sm:px-6"><div className="mx-auto max-w-6xl">
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-700">SkinCheck</p><h1 className="mt-2 text-3xl font-bold text-slate-900">Skin Progress</h1><p className="mt-2 max-w-xl text-sm text-slate-600">Lihat riwayat pemeriksaan, bandingkan temuan, dan catat perubahan kulit dari waktu ke waktu.</p></div><Link href="/skin-analysis" className="rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700">Scan Wajah</Link></header>
    {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}{error.includes('Autentikasi') && <Link href="/login" className="ml-2 font-semibold underline">Masuk</Link>}</div>}
    {loading ? <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-500">Memuat data progres…</div> : sessions.length === 0 ? <section className="rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm"><div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-2xl text-emerald-700">↗</div><h2 className="text-xl font-bold">Belum ada pemantauan aktif</h2><p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">Lakukan Face Scan, selesaikan alurnya, lalu pilih <b>Start Skin Progress</b> untuk memakai hasil scan sebagai baseline.</p><Link href="/skin-analysis" className="mt-5 inline-flex rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white">Mulai dari Face Scan</Link></section> : <>
      {latestSession && latestLog && <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 p-5 sm:p-7"><div><p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Pemantauan terbaru</p><h2 className="mt-1 text-xl font-bold text-slate-900">Mulai {date(latestSession.startedAt)}</h2><div className="mt-3 flex flex-wrap gap-2"><span className={`rounded-full px-3 py-1 text-xs font-bold ${latestSession.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-700'}`}>{latestSession.status === 'active' ? 'Active' : 'Completed'}</span>{latestSession.isDemo && <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">DEMO / SIMULATED</span>}<span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">{duration(latestSession.startedAt, latestSession.completedAt ? new Date(latestSession.completedAt) : new Date())} hari</span><span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">{latestSession.logs.length} pemeriksaan</span>{baseline && <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">Baseline: {baseline.estimatedSkinType}</span>}</div></div><Link href={`/skin-progress/${latestSession.id}`} className="rounded-xl border border-emerald-200 px-4 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-50">Buka detail →</Link></div>
        <div className="grid gap-0 lg:grid-cols-[1.08fr_.92fr]">
          <div className="bg-slate-100 p-4 sm:p-6"><div className="flex aspect-[4/3] min-h-64 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-slate-100 to-emerald-50">{latestLog.photo ? <img src={`/api/skin-progress/${latestSession.id}/photos/${latestLog.id}`} alt="Foto pemeriksaan kulit terbaru" className="h-full w-full object-contain"/> : <div className="px-6 text-center"><div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-sm"><svg className="h-8 w-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M4 7h3l2-2h6l2 2h3v12H4zM12 10a3 3 0 100 6 3 3 0 000-6z"/></svg></div><p className="mt-4 font-semibold text-slate-700">Foto belum tersedia</p><p className="mt-1 text-xs text-slate-500">Foto tidak disimpan untuk pemeriksaan ini.</p></div>}</div></div>
          <div className="p-5 sm:p-7"><p className="text-xs font-bold uppercase tracking-wide text-slate-400">Pemeriksaan terbaru</p><h3 className="mt-1 text-lg font-bold text-slate-900">{date(latestLog.checkedAt)}</h3><div className="mt-3 flex flex-wrap gap-2"><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">Jenis kulit: {latestLog.estimatedSkinType}</span><span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">Keyakinan {latestLog.confidence}</span></div><div className="mt-5 border-t border-slate-100 pt-4"><h4 className="text-sm font-bold text-slate-800">Ringkasan kondisi kulit</h4><p className="mt-2 text-sm leading-6 text-slate-600">{latestLog.overallSummary}</p></div><div className="mt-5"><h4 className="text-xs font-bold uppercase tracking-wide text-slate-400">Masalah yang dipantau</h4><div className="mt-2 flex flex-wrap gap-2">{trackedProblems.length ? trackedProblems.map(problem => <span key={problem} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs text-slate-600">{problem}</span>) : <span className="text-sm text-slate-500">Belum ada temuan tersimpan.</span>}</div></div></div>
        </div>
      </section>}
      <section className="mt-8"><div className="mb-4 flex items-end justify-between gap-3"><div><h2 className="text-xl font-bold text-slate-900">Sesi pemantauan</h2><p className="mt-1 text-sm text-slate-500">Baseline dan seluruh pemeriksaan yang sudah tersimpan.</p></div><span className="text-sm text-slate-500">{sessions.length} sesi</span></div><div className="grid gap-3 md:grid-cols-2">{sessions.map(session => { const first = session.logs[0]; const end = session.completedAt ? new Date(session.completedAt) : new Date(); const problemLabels = [...new Set(session.logs.flatMap(log => log.findings.map(finding => finding.label)))]; return <Link key={session.id} href={`/skin-progress/${session.id}`} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-300 hover:shadow-md"><div className="flex items-start justify-between gap-3"><div><h3 className="font-bold text-slate-900">Mulai {date(session.startedAt)}</h3><p className="mt-1 text-xs text-slate-500">{duration(session.startedAt, end)} hari · {session.logs.length} pemeriksaan{first ? ` · Baseline ${first.estimatedSkinType}` : ''}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${session.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{session.status === 'active' ? 'Active' : 'Completed'}</span></div><p className="mt-4 line-clamp-2 text-sm leading-5 text-slate-600">{session.logs.at(-1)?.overallSummary || 'Belum ada ringkasan pemeriksaan.'}</p><div className="mt-3 flex flex-wrap gap-2">{problemLabels.slice(0, 5).map(problem => <span key={problem} className="rounded-full bg-slate-50 px-2.5 py-1 text-xs text-slate-600">{problem}</span>)}</div></Link>; })}</div></section>
    </>}
    <p className="mt-8 text-center text-xs text-slate-500">Perbandingan bersifat visual dan informatif, bukan diagnosis medis.</p>
  </div></main>;
}
