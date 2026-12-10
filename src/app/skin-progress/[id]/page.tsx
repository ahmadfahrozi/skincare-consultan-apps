'use client';

import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { validateImageFile, analyzeCanvasQuality } from '@/lib/imageValidation';

type Finding = { id?: string; key: string; label: string; severity: string; observation: string; area: string; confidence: string };
type Log = { id: string; checkedAt: string; isBaseline: boolean; estimatedSkinType: string; confidence: string; overallSummary: string; findings: Finding[]; photo: { id: string; mimeType?: string } | null; routineUsed?: string | null; newProducts?: string | null; reaction?: string | null; additionalNote?: string | null };
type Progress = { id: string; status: string; isDemo: boolean; startedAt: string; completedAt: string | null; logs: Log[] };
const severityLevel: Record<string, number> = { None: 0, Low: 1, Mild: 1, Moderate: 2, High: 3, Severe: 4 };
const input = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100';

function TrendChart({ logs }: { logs: Log[] }) {
  const keys = [...new Set(logs.flatMap(log => log.findings.map(finding => finding.key)))];
  const labels = Object.fromEntries(logs.flatMap(log => log.findings.map(finding => [finding.key, finding.label])));
  const hasMappableValue = logs.some(log => log.findings.some(finding => severityLevel[finding.severity] !== undefined));
  if (!keys.length || logs.length < 2 || !hasMappableValue) return <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Grafik akan tampil setelah ada setidaknya dua pemeriksaan dan temuan dengan label visual yang dapat dibandingkan.</p>;
  const colors = ['#059669', '#2563eb', '#d97706', '#dc2626', '#7c3aed', '#0891b2', '#db2777'];
  const x = (index: number) => 42 + index * (510 / Math.max(1, logs.length - 1));
  const y = (value: number) => 150 - value * 32;
  return <div><div className="overflow-x-auto"><svg viewBox="0 0 570 180" className="min-w-[540px] w-full" role="img" aria-label="Grafik level temuan visual dari waktu ke waktu">
    {[0, 1, 2, 3, 4].map(level => <g key={level}><line x1="38" x2="558" y1={y(level)} y2={y(level)} stroke="#e2e8f0" strokeDasharray="3 4"/><text x="4" y={y(level) + 4} fill="#64748b" fontSize="10">{['None','Low','Moderate','High','Severe'][level]}</text></g>)}
    {keys.map((key, seriesIndex) => {
      const points = logs.map((log, index) => { const finding = log.findings.find(item => item.key === key); const value = finding ? severityLevel[finding.severity] : undefined; return value === undefined ? null : `${x(index)},${y(value)}`; }).filter((point): point is string => point !== null);
      return <g key={key}><polyline points={points.join(' ')} fill="none" stroke={colors[seriesIndex % colors.length]} strokeWidth="2.5" strokeLinejoin="round"/>{logs.map((log, index) => { const finding = log.findings.find(item => item.key === key); const value = finding ? severityLevel[finding.severity] : undefined; return value === undefined ? null : <circle key={log.id} cx={x(index)} cy={y(value)} r="4" fill={colors[seriesIndex % colors.length]}><title>{`${new Date(log.checkedAt).toLocaleDateString('id-ID')}: ${finding?.severity || 'Unknown'}`}</title></circle>; })}</g>;
    })}
    {logs.map((log, index) => <text key={log.id} x={x(index)} y="171" textAnchor="middle" fill="#64748b" fontSize="9">{new Date(log.checkedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}</text>)}
  </svg></div><div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">{keys.map((key, index) => <span key={key} className="flex items-center gap-1.5 text-xs text-slate-600"><i className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colors[index % colors.length] }}/>{labels[key]}</span>)}</div><p className="mt-3 text-xs text-slate-500">Skala ordinal dari label visual yang diberikan AI; “Unknown” tidak dipetakan. Nilai bukan skor klinis dan foto dengan pencahayaan berbeda dapat memengaruhi hasil.</p></div>;
}

export default function SkinProgressDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [image, setImage] = useState('');
  const [camera, setCamera] = useState(false);
  const [photoConsent, setPhotoConsent] = useState(false);
  const [routineUsed, setRoutineUsed] = useState('');
  const [newProducts, setNewProducts] = useState('');
  const [reaction, setReaction] = useState('');
  const [additionalNote, setAdditionalNote] = useState('');
  const [leftId, setLeftId] = useState('');
  const [rightId, setRightId] = useState('');
  const [openLog, setOpenLog] = useState<Log | null>(null);
  const video = useRef<HTMLVideoElement>(null); const stream = useRef<MediaStream | null>(null); const canvas = useRef<HTMLCanvasElement>(null); const fileRef = useRef<HTMLInputElement>(null);
  const reload = useCallback(async () => { const response = await fetch(`/api/skin-progress/${id}`); const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Gagal memuat progres.'); setProgress(data.progress); }, [id]);
  useEffect(() => { let cancelled = false; fetch(`/api/skin-progress/${id}`).then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Gagal memuat progres.'); return data; }).then(data => { if (!cancelled) setProgress(data.progress); }).catch(e => { if (!cancelled) setError(e instanceof Error ? e.message : 'Gagal memuat progres.'); }).finally(() => { if (!cancelled) setLoading(false); }); return () => { cancelled = true; stream.current?.getTracks().forEach(track => track.stop()); }; }, [id]);
  useEffect(() => { if (camera && video.current && stream.current) { video.current.srcObject = stream.current; void video.current.play(); } }, [camera]);
  const logs = progress?.logs || [];
  const photoLogs = logs.filter(log => log.photo);
  const selectedLeftId = leftId || photoLogs[0]?.id || '';
  const selectedRightId = rightId || photoLogs.at(-1)?.id || '';
  const baseline = logs.find(log => log.isBaseline) || logs[0]; const latest = logs.at(-1);
  const comparison = useMemo(() => {
    if (!baseline || !latest || baseline.id === latest.id) return [];
    return baseline.findings.flatMap(initial => { const current = latest.findings.find(item => item.key === initial.key); if (!current) return []; const before = severityLevel[initial.severity]; const after = severityLevel[current.severity]; if (before === undefined || after === undefined) return []; return [{ label: initial.label, from: initial.severity, to: current.severity, direction: after < before ? 'level visual lebih rendah' : after > before ? 'level visual lebih tinggi' : 'level visual sama' }]; });
  }, [baseline, latest]);

  const imageReady = (selected?: File) => {
    if (!selected || !canvas.current) return;
    const validation = validateImageFile(selected); if (!validation.isValid) { setError(validation.error || 'Foto tidak valid.'); return; }
    const reader = new FileReader(); reader.onload = () => { const img = new window.Image(); img.onload = () => { const target = canvas.current; if (!target) return; const scale = Math.min(1, 1280 / Math.max(img.width, img.height)); target.width = Math.round(img.width * scale); target.height = Math.round(img.height * scale); target.getContext('2d')?.drawImage(img, 0, 0, target.width, target.height); const quality = analyzeCanvasQuality(target); if (!quality.isValid) { setError(`${quality.reason || 'Kualitas foto kurang baik.'} ${quality.advice || ''}`); return; } setImage(target.toDataURL('image/jpeg', 0.88)); setError(''); }; img.src = String(reader.result); }; reader.readAsDataURL(selected);
  };
  const startCamera = async () => { try { stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }); setCamera(true); setError(''); } catch { setError('Kamera tidak dapat diakses. Silakan unggah foto.'); } };
  const capture = () => { if (!video.current || !canvas.current) return; const target = canvas.current; const scale = Math.min(1, 1280 / Math.max(video.current.videoWidth, video.current.videoHeight)); target.width = Math.round(video.current.videoWidth * scale); target.height = Math.round(video.current.videoHeight * scale); target.getContext('2d')?.drawImage(video.current, 0, 0, target.width, target.height); const quality = analyzeCanvasQuality(target); if (!quality.isValid) { setError(quality.reason || 'Kualitas foto kurang baik.'); return; } setImage(target.toDataURL('image/jpeg', 0.88)); stream.current?.getTracks().forEach(track => track.stop()); stream.current = null; setCamera(false); setError(''); };

  const addCheck = async () => {
    if (!image) { setError('Ambil atau unggah foto pemeriksaan terlebih dahulu.'); return; }
    setBusy(true); setError('');
    try {
      const scanResponse = await fetch('/api/skin-analysis/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(45_000), body: JSON.stringify({ imageBase64: image, consentSavePhoto: false }) });
      const scan = await scanResponse.json(); if (!scanResponse.ok || !scan.id) throw new Error(scan.error || 'Analisis pemeriksaan gagal.');
      const response = await fetch(`/api/skin-progress/${id}/logs`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ analysisId: scan.id, photoConsent, ...(photoConsent ? { imageBase64: image } : {}), routineUsed, newProducts, reaction, additionalNote }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Gagal menyimpan hasil pemeriksaan.');
      setImage(''); setRoutineUsed(''); setNewProducts(''); setReaction(''); setAdditionalNote(''); await reload();
    } catch (e) { setError(e instanceof Error ? e.message : 'Gagal menambahkan pemeriksaan.'); }
    finally { setBusy(false); }
  };
  const toggleStatus = async () => { if (!progress) return; setBusy(true); setError(''); try { const response = await fetch(`/api/skin-progress/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: progress.status === 'active' ? 'completed' : 'active' }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Gagal memperbarui status.'); await reload(); } catch (e) { setError(e instanceof Error ? e.message : 'Gagal memperbarui status.'); } finally { setBusy(false); } };
  const format = (value: string) => new Date(value).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' });

  if (loading) return <main className="min-h-screen bg-slate-50 px-4 pt-28"><div className="mx-auto max-w-5xl rounded-2xl border bg-white p-8 text-slate-500">Memuat Skin Progress…</div></main>;
  if (!progress) return <main className="min-h-screen bg-slate-50 px-4 pt-28"><div className="mx-auto max-w-5xl rounded-2xl border bg-white p-8"><p className="text-rose-700">{error || 'Sesi progres tidak ditemukan.'}</p><Link href="/skin-progress" className="mt-4 inline-block text-emerald-700">Kembali</Link></div></main>;

  return <main className="min-h-screen bg-slate-50 px-4 pb-16 pt-28 sm:px-6"><div className="mx-auto max-w-5xl">
    <Link href="/skin-progress" className="text-sm font-medium text-emerald-700">← Semua Skin Progress</Link>
    <header className="mt-4 flex flex-wrap items-start justify-between gap-4"><div><div className="flex flex-wrap items-center gap-2"><h1 className="text-3xl font-bold">Skin Progress</h1><span className={`rounded-full px-3 py-1 text-xs font-bold ${progress.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-700'}`}>{progress.status === 'active' ? 'Active' : 'Completed'}</span></div><p className="mt-2 text-sm text-slate-600">Mulai {format(progress.startedAt)} · {logs.length} pemeriksaan</p></div><button type="button" onClick={toggleStatus} disabled={busy} className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold">{progress.status === 'active' ? 'Selesaikan pemantauan' : 'Aktifkan kembali'}</button></header>
    {error && <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
    {baseline && latest && <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-lg font-bold">Ringkasan perubahan visual</h2><p className="mt-1 text-xs text-slate-500">Dibandingkan dengan baseline; perubahan label saja tidak memastikan kondisi kulit membaik atau memburuk.</p>{comparison.length ? <ul className="mt-4 grid gap-2 sm:grid-cols-2">{comparison.map(item => <li key={item.label} className="rounded-xl bg-slate-50 p-3 text-sm"><b>{item.label}</b><span className="block text-slate-600">{item.from} → {item.to} · {item.direction}</span></li>)}</ul> : <p className="mt-4 text-sm text-slate-500">Belum cukup data temuan yang dapat dibandingkan.</p>}</section>}
    <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5"><h2 className="mb-3 text-lg font-bold">Grafik level temuan</h2><TrendChart logs={logs}/></section>
    {photoLogs.length > 0 && <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-bold">Perbandingan foto</h2><p className="text-xs text-slate-500">Foto hanya diambil dari server privat setelah autentikasi.</p></div><div className="mt-4 grid gap-4 md:grid-cols-2">{[[selectedLeftId, setLeftId, 'Foto pertama'], [selectedRightId, setRightId, 'Foto pembanding']].map(([value, setter, label]) => <label key={String(label)} className="grid gap-2 text-sm font-semibold">{String(label)}<select className={input} value={String(value)} onChange={event => (setter as (value: string) => void)(event.target.value)}>{photoLogs.map(log => <option key={log.id} value={log.id}>{log.isBaseline ? 'Baseline' : 'Pemeriksaan'} · {format(log.checkedAt)}</option>)}</select>{value && <img src={`/api/skin-progress/${id}/photos/${String(value)}`} alt={`${String(label)} Skin Progress`} className="h-72 w-full rounded-xl bg-slate-100 object-contain"/>}</label>)}</div></section>}
    {progress.status === 'active' && <section className="mt-6 rounded-2xl border border-emerald-100 bg-white p-5"><h2 className="text-lg font-bold">Tambah pemeriksaan</h2><p className="mt-1 text-sm text-slate-600">Gunakan pencahayaan dan posisi wajah yang serupa untuk membantu perbandingan.</p><div className="mt-4 flex flex-wrap gap-2">{camera ? <><video ref={video} playsInline className="max-h-72 w-full rounded-xl bg-slate-950 object-contain"/><button type="button" onClick={capture} className="rounded-xl bg-emerald-600 px-4 py-2.5 font-semibold text-white">Ambil foto</button><button type="button" onClick={() => { stream.current?.getTracks().forEach(track => track.stop()); stream.current = null; setCamera(false); }} className="rounded-xl border px-4 py-2.5">Batal</button></> : <><button type="button" onClick={startCamera} className="rounded-xl bg-emerald-600 px-4 py-2.5 font-semibold text-white">Buka kamera</button><button type="button" onClick={() => fileRef.current?.click()} className="rounded-xl border px-4 py-2.5 font-semibold">Unggah foto</button><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={event => imageReady(event.target.files?.[0])}/></>}</div>{image && <div className="mt-4 flex items-start gap-3"><img src={image} alt="Preview pemeriksaan" className="h-44 w-36 rounded-xl object-cover"/><button onClick={() => setImage('')} className="text-sm text-rose-700">Ganti foto</button></div>}
      <div className="mt-5 grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-xs font-semibold text-slate-600">Rutinitas skincare<textarea className={input} rows={2} value={routineUsed} onChange={event => setRoutineUsed(event.target.value)} placeholder="Contoh: rutin pakai moisturizer pagi dan malam"/></label><label className="grid gap-1 text-xs font-semibold text-slate-600">Produk baru<textarea className={input} rows={2} value={newProducts} onChange={event => setNewProducts(event.target.value)} placeholder="Produk yang mulai digunakan"/></label><label className="grid gap-1 text-xs font-semibold text-slate-600">Reaksi atau iritasi<textarea className={input} rows={2} value={reaction} onChange={event => setReaction(event.target.value)} placeholder="Catat reaksi bila ada"/></label><label className="grid gap-1 text-xs font-semibold text-slate-600">Catatan lain<textarea className={input} rows={2} value={additionalNote} onChange={event => setAdditionalNote(event.target.value)} placeholder="Opsional"/></label></div>
      <label className="mt-4 flex items-start gap-2 text-sm text-slate-600"><input type="checkbox" checked={photoConsent} onChange={event => setPhotoConsent(event.target.checked)} className="mt-1 accent-emerald-600"/>Saya setuju foto pemeriksaan ini disimpan privat agar bisa dibandingkan. Tanpa persetujuan, hasil analisis tetap tersimpan tetapi fotonya tidak disimpan.</label><button type="button" onClick={addCheck} disabled={busy || !image} className="mt-4 rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white disabled:opacity-50">{busy ? 'Menganalisis dan menyimpan…' : 'Analisis & simpan pemeriksaan'}</button>
    </section>}
    <section className="mt-6"><h2 className="mb-3 text-lg font-bold">Riwayat pemeriksaan</h2><div className="space-y-3">{[...logs].reverse().map(log => <article key={log.id} className="rounded-2xl border border-slate-200 bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-2"><div><span className="text-xs font-bold text-emerald-700">{log.isBaseline ? 'BASELINE' : 'PEMERIKSAAN'}</span><h3 className="mt-1 font-semibold">{format(log.checkedAt)} · {log.estimatedSkinType} · keyakinan {log.confidence}</h3></div><button type="button" onClick={() => setOpenLog(openLog?.id === log.id ? null : log)} className="rounded-lg border px-3 py-2 text-sm">{openLog?.id === log.id ? 'Tutup detail' : 'Detail'}</button></div><p className="mt-3 text-sm text-slate-700">{log.overallSummary}</p>{openLog?.id === log.id && <div className="mt-4 space-y-3 border-t pt-4"><h4 className="text-sm font-bold">Temuan visual</h4><div className="grid gap-2 sm:grid-cols-2">{log.findings.map(finding => <div key={finding.key} className="rounded-xl bg-slate-50 p-3"><b className="text-sm">{finding.label} · {finding.severity}</b><p className="mt-1 text-xs text-slate-600">{finding.observation} · Area: {finding.area} · Keyakinan {finding.confidence}</p></div>)}</div>{log.routineUsed && <p className="text-sm"><b>Rutinitas:</b> {log.routineUsed}</p>}{log.newProducts && <p className="text-sm"><b>Produk baru:</b> {log.newProducts}</p>}{log.reaction && <p className="text-sm"><b>Reaksi:</b> {log.reaction}</p>}{log.additionalNote && <p className="text-sm"><b>Catatan:</b> {log.additionalNote}</p>}{log.photo && <img src={`/api/skin-progress/${id}/photos/${log.id}`} alt="Foto pemeriksaan privat" className="max-h-80 rounded-xl object-contain"/>}</div>}</article>)}</div></section>
    <p className="mt-6 text-center text-xs text-slate-500">Analisis dan tren bersifat informatif, dapat dipengaruhi cahaya dan kondisi foto, serta bukan diagnosis medis.</p><canvas ref={canvas} className="hidden"/>
  </div></main>;
}
