'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { validateImageFile, analyzeCanvasQuality } from '@/lib/imageValidation';

type Finding = { key: string; label: string; observation: string; area: string; severity: string; confidence: string };
type Product = { id: string; name: string; brand: string; category: string; imageUrl: string | null; price: number | null; bpomStatus?: string; manual?: boolean; ingredients?: string[]; recommendationReason?: string };
type Solution = { problem: string; goal: string; ingredients: { name: string; function: string; reason?: string; alreadyCovered?: boolean }[]; sensitivityNote: string; dataStatus?: string };
type Analysis = { id: string | null; analysis: { estimatedSkinType: string; confidence: string; overallSummary: string; findings: Finding[]; limitations?: string[] } };
type RecommendationResponse = { error?: string; solutions?: Solution[]; products?: Product[]; plan?: { morning?: string; evening?: string } };

const steps = ['Scan & profil', 'Analisis & validasi', 'Prioritas & solusi', 'Pilih produk', 'Rencana pemakaian'];
const concerns = ['Acne', 'Blackheads', 'Oiliness', 'Dryness', 'Redness', 'Acne Marks', 'Uneven Tone', 'Texture'];
const skinTypes = ['Normal', 'Dry', 'Oily', 'Combination', 'Sensitive', 'Not Sure'];
const categories = ['Facial Wash', 'Toner', 'Serum', 'Moisturizer', 'Sunscreen', 'Lainnya'];
const budgets = ['< Rp50 ribu', 'Rp50–150 ribu', 'Rp150–300 ribu', '> Rp300 ribu', 'Tidak dibatasi'];

async function readApiJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  if (!text.trim()) {
    throw new Error(response.ok
      ? `Server mengembalikan respons kosong (HTTP ${response.status}). Coba muat ulang halaman.`
      : `Server gagal memproses permintaan (HTTP ${response.status}) dan tidak mengirim detail error.`);
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    const detail = text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180);
    throw new Error(`Respons server tidak valid (HTTP ${response.status})${detail ? `: ${detail}` : '.'}`);
  }
}

export default function SkinAnalysisPage() {
  const [step, setStep] = useState(0);
  const [image, setImage] = useState('');
  const [skinType, setSkinType] = useState('Not Sure');
  const [tone, setTone] = useState('Not Sure');
  const [selectedConcerns, setSelectedConcerns] = useState<string[]>([]);
  const [condition, setCondition] = useState('');
  const [allergies, setAllergies] = useState('');
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [validations, setValidations] = useState<Record<string, { status: string; correction: string }>>({});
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
  const [busy, setBusy] = useState(false);
  const [camera, setCamera] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => () => stream.current?.getTracks().forEach(track => track.stop()), []);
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
        const response = await fetch(`/api/skin-analysis/products?q=${encodeURIComponent(query)}&category=${encodeURIComponent(category)}`);
        const data = await response.json();
        setMatches(data.products || []);
      } catch { setMatches([]); }
    }, 300);
    return () => clearTimeout(timer);
  }, [query, category]);

  const profile = { skinType, tone, concerns: selectedConcerns, condition, allergies };
  const recommendationGroups = recommendations.reduce<Record<string, Product[]>>((groups, product) => {
    const name = product.category || 'Lainnya';
    (groups[name] ||= []).push(product);
    return groups;
  }, {});
  const save = async (workflow: Record<string, unknown>) => {
    if (!analysis?.id) throw new Error('ID analisis tidak tersedia untuk disimpan.');
    const response = await fetch(`/api/skin-analysis/${analysis.id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workflow: { profile, findings: analysis.analysis.findings, validations, priorities, preferences: { budget: budgets[budgetIndex] }, ownedProducts: owned, solutions, recommendations, selectedProducts, plan, ...workflow } }),
    });
    if (!response.ok) throw new Error((await response.json()).error || 'Gagal menyimpan progres.');
  };
  const captureFile = (selected?: File) => {
    if (!selected) return;
    const validation = validateImageFile(selected);
    if (!validation.isValid) { setError(validation.error || 'Foto tidak valid.'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const img = new window.Image();
      img.onload = () => {
        const c = canvas.current;
        if (!c) return;
        const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
        c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
        const quality = analyzeCanvasQuality(c);
        if (!quality.isValid) { setError(`${quality.reason || 'Kualitas foto kurang baik.'} ${quality.advice || ''}`.trim()); setQualityInvalid(true); }
        else { setError(''); setQualityInvalid(false); }
        setImage(c.toDataURL('image/jpeg', 0.88));
      };
      img.onerror = () => setError('Berkas gambar rusak atau tidak dapat dibaca.');
      img.src = dataUrl;
    };
    reader.readAsDataURL(selected);
  };
  const startCamera = async () => {
    try { stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }); setCamera(true); setError(''); }
    catch { setError('Kamera tidak dapat diakses. Silakan unggah foto.'); }
  };
  const takePhoto = () => {
    if (!video.current || !canvas.current) return;
    const c = canvas.current;
    const scale = Math.min(1, 1280 / Math.max(video.current.videoWidth, video.current.videoHeight));
    c.width = Math.round(video.current.videoWidth * scale); c.height = Math.round(video.current.videoHeight * scale);
    c.getContext('2d')?.drawImage(video.current, 0, 0, c.width, c.height);
    const quality = analyzeCanvasQuality(c);
    if (!quality.isValid) { setError(`${quality.reason || 'Kualitas foto kurang baik.'} ${quality.advice || ''}`.trim()); setQualityInvalid(true); }
    else { setError(''); setQualityInvalid(false); }
    setImage(c.toDataURL('image/jpeg', 0.88));
    stream.current?.getTracks().forEach(track => track.stop()); stream.current = null; setCamera(false);
  };
  const runAnalysis = async () => {
    if (!image || qualityInvalid) { setError(qualityInvalid ? 'Ambil foto baru dengan kualitas yang lebih baik sebelum analisis.' : 'Ambil atau unggah foto terlebih dahulu.'); return; }
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/skin-analysis/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(45_000), body: JSON.stringify({ imageBase64: image, consentSavePhoto: false, profile }) });
      const data = await readApiJson<Analysis & { error?: string }>(response);
      if (!response.ok) throw new Error(data.error || 'Analisis gagal.');
      setAnalysis(data);
      setValidations(Object.fromEntries((data.analysis.findings || []).map((finding: Finding) => [finding.key, { status: 'unsure', correction: '' }])));
      setStep(1);
    } catch (e) { setError(e instanceof Error ? e.message : 'Terjadi kesalahan saat menganalisis foto.'); }
    finally { setBusy(false); }
  };
  const buildSolutions = async (problems: string[]) => {
    if (!analysis?.id) throw new Error('Analisis belum tersedia.');
    const response = await fetch('/api/skin-analysis/recommendations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20_000), body: JSON.stringify({ analysisId: analysis.id, priorities: problems, skinType, allergies, budget: budgets[budgetIndex], ownedProducts: owned }) });
    const data = await readApiJson<RecommendationResponse>(response);
    if (!response.ok) throw new Error(data.error || 'Gagal menyusun solusi.');
    setSolutions(data.solutions || []);
    setRecommendations(data.products || []);
    setPlan({ morning: data.plan?.morning || '', evening: data.plan?.evening || '' });
  };
  const buildUsagePlan = async () => {
    if (!analysis?.id) throw new Error('Analisis belum tersedia.');
    const chosen = recommendations.filter(product => selectedProducts.includes(product.id));
    const response = await fetch('/api/skin-analysis/recommendations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(20_000), body: JSON.stringify({ analysisId: analysis.id, priorities, skinType, allergies, budget: budgets[budgetIndex], ownedProducts: [...owned, ...chosen], selectedProductIds: selectedProducts }) });
    const data = await readApiJson<RecommendationResponse>(response);
    if (!response.ok) throw new Error(data.error || 'Gagal menyusun saran pemakaian.');
    setPlan({ morning: data.plan?.morning || '', evening: data.plan?.evening || '' });
  };
  const startSkinProgress = async () => {
    if (!analysis?.id) { setError('Hasil scan baseline belum tersedia.'); return; }
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/skin-progress', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ analysisId: analysis.id, photoConsent: progressPhotoConsent, ...(progressPhotoConsent ? { imageBase64: image } : {}) }) });
      const data = await readApiJson<{ error?: string; progressId?: string; progress?: { id: string } }>(response);
      if (!response.ok) {
        if (response.status === 409 && data.progressId) { setProgressId(data.progressId); return; }
        throw new Error(data.error || 'Gagal memulai Skin Progress.');
      }
      setProgressId(data.progress?.id || '');
    } catch (e) { setError(e instanceof Error ? e.message : 'Gagal memulai Skin Progress.'); }
    finally { setBusy(false); }
  };
  const toggle = (values: string[], value: string, setter: (next: string[]) => void) => setter(values.includes(value) ? values.filter(item => item !== value) : [...values, value]);
  const next = async () => {
    setError(''); setBusy(true);
    try {
      if (step === 1) {
        const confirmed = analysis?.analysis.findings.filter(f => validations[f.key]?.status === 'confirmed').map(f => f.label) || [];
        const rejected = new Set(analysis?.analysis.findings.filter(f => validations[f.key]?.status === 'rejected').map(f => f.label) || []);
        const initial = [...new Set([...confirmed, ...selectedConcerns])].filter(x => !rejected.has(x));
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
    } catch (e) { setError(e instanceof Error ? e.message : 'Gagal memproses langkah ini.'); }
    finally { setBusy(false); }
  };
  const addOwned = (product: Product) => {
    if (!owned.some(item => item.id === product.id)) setOwned(current => [...current, product]);
    setQuery(''); setMatches([]);
  };
  const input = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100';

  return <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6"><div className="mx-auto max-w-5xl">
    <header className="mb-7 flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-emerald-700">SkinCheck · Personalized AI</p><h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">Analisis kulit personal</h1></div><Link className="text-sm font-semibold text-emerald-700" href="/skin-analysis/history">Riwayat analisis</Link></header>
    <nav aria-label="Tahapan analisis" className="mb-6 rounded-2xl border border-slate-200 bg-white p-4"><div className="mb-3 flex justify-between text-xs font-medium text-slate-500"><span>{step === 5 ? 'Tersimpan' : `Langkah ${step + 1} dari ${steps.length}`}</span><span>{step === 5 ? 'Selesai' : steps[step]}</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${Math.min(((step + 1) / steps.length) * 100, 100)}%` }}/></div><div className="mt-3 hidden grid-cols-5 gap-2 sm:grid">{steps.map((label, index) => <div key={label} className={`text-[10px] ${index <= step ? 'font-semibold text-emerald-700' : 'text-slate-400'}`}>{index + 1}. {label}</div>)}</div></nav>
    {error && <div role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>}
    <section className="min-h-[420px] rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      {step === 0 && <div className="grid gap-8 lg:grid-cols-2"><div className="space-y-4"><h2 className="text-xl font-bold">1. Scan wajah</h2><p className="text-sm text-slate-500">Foto wajah dari depan, dengan cahaya merata. Foto hanya dikirim untuk dianalisis.</p>{camera ? <div className="space-y-3"><video ref={video} playsInline className="mx-auto max-h-[360px] w-full rounded-2xl bg-slate-950 object-contain"/><button type="button" onClick={takePhoto} className="rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white">Ambil foto</button></div> : <div className="flex flex-wrap gap-3"><button type="button" onClick={startCamera} className="rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white">Buka kamera</button><button type="button" onClick={() => file.current?.click()} className="rounded-xl border border-slate-200 px-5 py-3 font-semibold">Unggah foto</button><input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={event => captureFile(event.target.files?.[0])}/></div>}{image && <div className="flex items-start gap-4"><img src={image} alt="Pratinjau foto wajah" className="h-44 w-36 rounded-2xl object-cover"/><button type="button" onClick={() => setImage('')} className="text-sm text-rose-700">Ganti foto</button></div>}</div>
        <div className="space-y-4"><h2 className="text-xl font-bold">2. Profil kulit</h2><label className="grid gap-2 text-sm font-medium text-slate-700">Jenis kulit<select className={input} value={skinType} onChange={event => setSkinType(event.target.value)}>{skinTypes.map(item => <option key={item}>{item}</option>)}</select></label><label className="grid gap-2 text-sm font-medium text-slate-700">Skin tone (opsional)<select className={input} value={tone} onChange={event => setTone(event.target.value)}>{['Fair','Light','Medium','Tan','Deep','Not Sure'].map(item => <option key={item}>{item}</option>)}</select></label><div className="grid gap-2 text-sm font-medium text-slate-700">Keluhan yang dirasakan<div className="flex flex-wrap gap-2">{concerns.map(item => <button key={item} type="button" onClick={() => toggle(selectedConcerns,item,setSelectedConcerns)} className={`rounded-full border px-3 py-2 text-xs ${selectedConcerns.includes(item) ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-slate-200'}`}>{item}</button>)}</div></div><label className="grid gap-2 text-sm font-medium text-slate-700">Kondisi kulit saat ini<textarea className={input} rows={2} value={condition} onChange={event => setCondition(event.target.value)} placeholder="Contoh: terasa sensitif setelah memakai produk baru"/></label><label className="grid gap-2 text-sm font-medium text-slate-700">Alergi / ingredient yang dihindari<input className={input} value={allergies} onChange={event => setAllergies(event.target.value)} placeholder="Pisahkan dengan koma"/></label></div>
        <div className="flex justify-end border-t border-slate-100 pt-5 lg:col-span-2"><button type="button" onClick={runAnalysis} disabled={busy || !image || qualityInvalid} className="rounded-xl bg-emerald-600 px-6 py-3 font-semibold text-white disabled:opacity-50">{busy ? 'Menganalisis…' : 'Analisis kulitku'}</button></div>
      </div>}

      {step === 1 && analysis && <><h2 className="mb-5 text-xl font-bold">Temuan analisis · Validasi Anda</h2><div className="grid gap-6 lg:grid-cols-[.8fr_1.2fr]"><div className="space-y-3"><img src={image} alt="Pratinjau foto yang dianalisis" className="mx-auto max-h-[480px] w-full rounded-2xl bg-slate-50 object-contain"/><p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">{analysis.analysis.overallSummary}</p><p className="text-xs text-slate-500">Estimasi jenis kulit: {analysis.analysis.estimatedSkinType} · Keyakinan {analysis.analysis.confidence}</p></div><div className="space-y-3">{analysis.analysis.findings.map(finding => <article key={finding.key} className="rounded-2xl border border-slate-200 p-4"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{finding.label} · {finding.severity}</h3><span className="text-xs text-slate-500">Keyakinan {finding.confidence}</span></div><p className="mt-2 text-sm text-slate-600">{finding.observation}<span className="block text-xs text-slate-400">Area: {finding.area}</span></p><div className="mt-3 flex flex-wrap gap-2">{[['confirmed','Sesuai'],['rejected','Tidak sesuai'],['unsure','Belum yakin']].map(([value,label]) => <button key={value} type="button" onClick={() => setValidations(current => ({ ...current, [finding.key]: { ...current[finding.key], status: value } }))} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${validations[finding.key]?.status === value ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-slate-200'}`}>{label}</button>)}</div>{validations[finding.key]?.status === 'rejected' && <input className={`${input} mt-3`} placeholder="Koreksi temuan" value={validations[finding.key]?.correction || ''} onChange={event => setValidations(current => ({ ...current, [finding.key]: { ...current[finding.key], correction: event.target.value } }))}/>}</article>)}</div></div><div className="mt-6 flex justify-between border-t pt-5"><button onClick={() => setStep(0)} className="rounded-xl border px-5 py-3">Kembali</button><button onClick={next} disabled={busy} className="rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white">{busy ? 'Menyiapkan solusi…' : 'Lanjut ke prioritas'}</button></div></>}

      {step === 2 && <><h2 className="text-xl font-bold">Prioritaskan masalah dan pilih batas harga</h2><p className="mb-5 mt-2 text-sm text-slate-500">Maksimal tiga ingredient saran untuk setiap masalah. Produk yang sudah dimiliki akan diperhitungkan.</p><div className="space-y-3">{[...(analysis?.analysis.findings || []).filter(f => f.severity !== 'None').map(f => f.label), ...selectedConcerns].filter((value,index,all) => all.indexOf(value) === index).map(problem => { const solution = solutions.find(item => item.problem === problem); return <article key={problem} className="rounded-2xl border border-slate-200 p-4"><label className="flex items-center gap-3 font-semibold"><input type="checkbox" checked={priorities.includes(problem)} onChange={() => { const updated = priorities.includes(problem) ? priorities.filter(item => item !== problem) : [...priorities, problem]; setPriorities(updated); if (updated.length > priorities.length) void buildSolutions(updated).catch(e => setError(e instanceof Error ? e.message : 'Gagal memuat ingredient.')); }} className="accent-emerald-600"/>{problem}</label>{priorities.includes(problem) && <div className="mt-3 pl-7">{solution?.ingredients.length ? <><p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Ingredient yang dapat dipertimbangkan</p><ul className="mt-2 space-y-2 text-sm text-slate-700">{solution.ingredients.slice(0,3).map(ingredient => <li key={ingredient.name}><b>{ingredient.name}</b> — {ingredient.function}</li>)}</ul><p className="mt-2 text-xs text-slate-500">{solution.sensitivityNote}</p></> : <p className="text-sm text-amber-700">Data komposisi untuk masalah ini belum tersedia (Unknown/Incomplete).</p>}</div>}</article>; })}</div>
        <div className="mt-7 rounded-2xl bg-slate-50 p-4"><div className="flex justify-between gap-3 text-sm font-semibold"><span>Batas harga per produk</span><span className="text-emerald-700">{budgets[budgetIndex]}</span></div><input aria-label="Rentang budget" type="range" min={0} max={4} step={1} value={budgetIndex} onChange={event => setBudgetIndex(Number(event.target.value))} className="mt-3 w-full accent-emerald-600"/><div className="flex justify-between text-[10px] text-slate-500"><span>&lt; 50rb</span><span>50–150rb</span><span>150–300rb</span><span>&gt; 300rb</span><span>Bebas</span></div></div>
        <div className="mt-7 space-y-3"><h3 className="font-semibold">Produk yang sudah dimiliki</h3><div className="grid gap-3 sm:grid-cols-[180px_1fr]"><select className={input} value={category} onChange={event => setCategory(event.target.value)}>{categories.map(item => <option key={item}>{item}</option>)}</select><input className={input} value={query} onChange={event => { setQuery(event.target.value); if (event.target.value.trim().length < 2) setMatches([]); }} placeholder="Cari nama produk atau brand…"/></div>{matches.length > 0 && <div className="max-h-56 overflow-auto rounded-xl border">{matches.map(product => <button key={product.id} onClick={() => addOwned(product)} className="flex w-full items-center gap-3 border-b p-3 text-left hover:bg-emerald-50">{product.imageUrl && <img src={product.imageUrl} alt="" className="h-10 w-10 rounded-lg object-cover"/>}<span className="flex-1 text-sm"><b>{product.name}</b><span className="block text-xs text-slate-500">{product.brand} · {product.category}</span></span><span className="text-xs text-emerald-700">Tambah</span></button>)}</div>}{query.trim().length >= 2 && matches.length === 0 && <div className="rounded-xl bg-slate-50 p-3 text-sm">Tidak ditemukan di katalog. Tambahkan manual sebagai <b>Belum diverifikasi</b>:<div className="mt-2 flex gap-2"><input className={input} value={manualName} onChange={event => setManualName(event.target.value)} placeholder="Nama produk"/><button onClick={() => { if (manualName.trim()) addOwned({ id: `manual:${crypto.randomUUID()}`, name: manualName.trim(), brand: '', category, imageUrl: null, price: null, manual: true }); setManualName(''); }} className="rounded-xl bg-slate-900 px-4 text-white">Tambah</button></div></div>}{owned.map(product => <div key={product.id} className="flex items-center justify-between rounded-xl border p-3 text-sm"><span>{product.name} · {product.manual ? 'Belum diverifikasi' : `${product.brand} · ${product.category}`}</span><button onClick={() => setOwned(current => current.filter(item => item.id !== product.id))} className="text-rose-700">Hapus</button></div>)}</div>
        <div className="mt-6 flex justify-between border-t pt-5"><button onClick={() => setStep(1)} className="rounded-xl border px-5 py-3">Kembali</button><button onClick={next} disabled={busy} className="rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white">{busy ? 'Menyusun rekomendasi…' : 'Lihat rekomendasi produk'}</button></div>
      </>}

      {step === 3 && <><h2 className="text-xl font-bold">Pilih produk rekomendasi</h2><p className="mb-5 mt-2 text-sm text-slate-500">Produk dikelompokkan per kategori dan difilter sesuai profil, prioritas, budget, serta ingredient yang dihindari. Memilih produk tambahan bersifat opsional; Anda bisa lanjut hanya dengan produk yang sudah dimiliki.</p>{recommendations.length ? <div className="space-y-7">{Object.entries(recommendationGroups).sort(([a],[b]) => a.localeCompare(b)).map(([group, products]) => <section key={group}><div className="mb-3 flex items-center justify-between"><h3 className="font-bold">{group}</h3><span className="text-xs text-slate-500">{products.length} produk</span></div><div className="grid gap-3 sm:grid-cols-2">{products.map(product => <label key={product.id} className={`cursor-pointer rounded-2xl border p-4 ${selectedProducts.includes(product.id) ? 'border-emerald-500 bg-emerald-50/50' : 'border-slate-200'}`}><div className="flex items-start gap-3"><input type="checkbox" checked={selectedProducts.includes(product.id)} onChange={() => toggle(selectedProducts,product.id,setSelectedProducts)} className="mt-1 accent-emerald-600"/>{product.imageUrl && <img src={product.imageUrl} alt={product.name} className="h-20 w-20 rounded-xl bg-white object-contain"/>}<div><p className="text-xs font-semibold text-emerald-700">{product.brand} · {product.category}</p><h3 className="mt-1 font-bold">{product.name}</h3><p className="mt-1 text-sm">{product.price == null ? 'Harga tidak tersedia' : new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(product.price)}</p><p className="mt-1 text-xs text-slate-500">BPOM: {product.bpomStatus || 'Unknown'}</p></div></div><p className="mt-3 rounded-lg bg-white/80 p-3 text-xs text-slate-600">{product.recommendationReason}</p>{product.ingredients?.length ? <p className="mt-2 text-[11px] text-slate-500">Ingredient dari katalog: {product.ingredients.join(', ')}</p> : null}</label>)}</div></section>)}</div> : <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-600">Belum ada produk katalog yang cocok. Anda tetap dapat lanjut dengan produk yang sudah dimiliki.</p>}<div className="mt-6 flex justify-between border-t pt-5"><button onClick={() => setStep(2)} className="rounded-xl border px-5 py-3">Kembali</button><button onClick={next} disabled={busy} className="rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white disabled:opacity-50">{busy ? 'Menyusun saran…' : 'Lanjut ke saran pemakaian'}</button></div></>}

      {step === 4 && <><h2 className="text-xl font-bold">Saran pemakaian</h2><p className="mb-5 mt-2 text-sm text-slate-500">Ubah rencana sesuai kebutuhan Anda sebelum menambahkannya ke progres analisis.</p><label className="grid gap-2 text-sm font-medium text-slate-700">Pagi<textarea className={input} rows={5} value={plan.morning} onChange={event => setPlan(current => ({ ...current, morning: event.target.value }))}/></label><label className="mt-4 grid gap-2 text-sm font-medium text-slate-700">Malam<textarea className={input} rows={5} value={plan.evening} onChange={event => setPlan(current => ({ ...current, evening: event.target.value }))}/></label><p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">Ikuti petunjuk pada kemasan. Data katalog tidak selalu memuat frekuensi pemakaian; hentikan jika terjadi iritasi.</p><div className="mt-6 flex justify-between border-t pt-5"><button onClick={() => setStep(3)} className="rounded-xl border px-5 py-3">Kembali</button><button onClick={next} disabled={busy} className="rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white">{busy ? 'Menyimpan…' : 'Tambah ke progres'}</button></div></>}

      {step === 5 && <div className="py-12 text-center"><div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-700">✓</div><h2 className="text-2xl font-bold">Ditambahkan ke progres analisis</h2><p className="mx-auto mt-2 max-w-md text-sm text-slate-600">Pilihan produk, validasi, dan saran pemakaian tersimpan di riwayat privat Anda.</p><div className="mx-auto mt-7 max-w-lg rounded-2xl border border-emerald-100 bg-emerald-50/60 p-5 text-left"><h3 className="font-bold text-slate-900">Mulai pantau perubahan kulit</h3><p className="mt-1 text-sm text-slate-600">Gunakan hasil scan ini sebagai baseline. Foto tidak disimpan kecuali Anda menyetujuinya.</p><label className="mt-4 flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" checked={progressPhotoConsent} onChange={event => setProgressPhotoConsent(event.target.checked)} className="mt-1 accent-emerald-600"/>Saya setuju foto baseline disimpan privat untuk perbandingan progres.</label>{progressId ? <Link href={`/skin-progress/${progressId}`} className="mt-4 inline-flex rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white">Lihat Skin Progress</Link> : <button type="button" onClick={startSkinProgress} disabled={busy} className="mt-4 rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white disabled:opacity-50">{busy ? 'Memulai…' : 'Start Skin Progress'}</button>}</div><Link href="/skin-analysis/history" className="mt-5 inline-block rounded-xl border px-5 py-3 font-semibold">Buka riwayat analisis</Link></div>}
    </section><p className="mt-4 text-center text-xs text-slate-500">Analisis visual bersifat informatif dan bukan diagnosis medis.</p><canvas ref={canvas} className="hidden"/>
  </div></main>;
}
