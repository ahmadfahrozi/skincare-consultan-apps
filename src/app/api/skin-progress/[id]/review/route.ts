import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { geminiClient, GEMINI_DEFAULT_MODEL } from '@/lib/ai/gemini';

type RoutineProduct = { productId?: string | null; name: string; brand?: string | null; category?: string | null; timeOfDay: string; position: number; isCustom?: boolean };
const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const text = (value: unknown, max = 1200) => typeof value === 'string' ? value.trim().slice(0, max) : '';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request);
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await params;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Data review tidak valid.' }, { status: 400 });
  try {
    const progress = await prisma.skinProgress.findFirst({ where: { id, userId: auth.user.id, status: 'active' }, include: { logs: { orderBy: { checkedAt: 'desc' }, take: 12, include: { findings: true, productsUsed: true } } } });
    if (!progress) return NextResponse.json({ error: 'Sesi aktif tidak ditemukan.' }, { status: 404 });
    let latestAnalysis: Record<string, unknown>;
    if (typeof body.analysisId === 'string') {
      const analysis = await prisma.skinAnalysis.findFirst({ where: { id: body.analysisId, userId: auth.user.id }, select: { analysisResult: true } });
      if (!analysis) return NextResponse.json({ error: 'Hasil scan tidak ditemukan di akun Anda.' }, { status: 404 });
      latestAnalysis = record(analysis.analysisResult);
    } else {
      latestAnalysis = record(body.analysisSnapshot);
      if (typeof latestAnalysis.isValidFace !== 'boolean' || !Array.isArray(latestAnalysis.findings)) return NextResponse.json({ error: 'Hasil analisis foto tidak valid.' }, { status: 400 });
    }
    const reportedConcerns = Array.isArray(body.feltConcerns) ? body.feltConcerns.filter((item): item is string => typeof item === 'string').slice(0, 12) : [];
    const usedProducts = Array.isArray(body.productsUsed) ? body.productsUsed.slice(0, 36).map(item => {
      const product = record(item);
      return { productId: typeof product.productId === 'string' ? product.productId : null, name: text(product.name, 140), brand: text(product.brand, 100), category: text(product.category, 100), timeOfDay: text(product.timeOfDay, 20), position: Number.isInteger(product.position) ? Number(product.position) : 0 } satisfies RoutineProduct;
    }).filter(product => product.name && ['morning','daytime','evening'].includes(product.timeOfDay)) : [];
    const prior = progress.logs[0];
    const baseline = progress.logs.find(log => log.isBaseline) || await prisma.skinProgressLog.findFirst({ where: { progressId: progress.id, isBaseline: true }, include: { findings: true }, orderBy: { checkedAt: 'asc' } });
    const catalog = await prisma.product.findMany({ take: 100, orderBy: { name: 'asc' }, include: { brand: true, category: true } });
    const allowedIds = new Set(catalog.map(product => product.id));
    const allowedRoutine = (body.nextRoutine && typeof body.nextRoutine === 'object') ? body.nextRoutine : {
      morning: prior?.productsUsed.filter(product => product.timeOfDay === 'morning').map(product => ({ productId: product.productId, name: product.name, brand: product.brand, category: product.category })) || [],
      daytime: prior?.productsUsed.filter(product => product.timeOfDay === 'daytime').map(product => ({ productId: product.productId, name: product.name, brand: product.brand, category: product.category })) || [],
      evening: prior?.productsUsed.filter(product => product.timeOfDay === 'evening').map(product => ({ productId: product.productId, name: product.name, brand: product.brand, category: product.category })) || [],
    };
    const productFacts = catalog.map(product => ({ id: product.id, name: product.name, brand: product.brand.name, category: product.category.name }));
    const scanRecommendations = Array.isArray(body.faceScanRecommendations) ? body.faceScanRecommendations.slice(0, 12).map(item => record(item)).flatMap(item => { const productId = text(item.id, 100); const product = catalog.find(candidate => candidate.id === productId); return product ? [{ productId, name: product.name, brand: product.brand.name, category: product.category.name }] : []; }) : [];
    const prompt = `Bandingkan hasil pemeriksaan kulit terbaru dengan data pemantauan. Jawab bahasa Indonesia dan JSON saja: {"evaluation": string, "changes": [{"key":string,"status":"new|still_present|improving|worsening|not_visible","explanation":string}], "nextRoutine": {"morning":[{"productId":string,"timeOfDay":"morning"}],"daytime":[{"productId":string,"timeOfDay":"daytime"}],"evening":[{"productId":string,"timeOfDay":"evening"}]}}. Jangan mendiagnosis, jangan klaim produk menyebabkan perubahan, satu foto tidak membuktikan masalah hilang. Jika data tidak cukup, katakan demikian. Jika tidak ada perubahan yang diperlukan, jelaskan tepat: Rutinitas skincare masih sesuai dengan evaluasi saat ini. Lanjutkan seperti sebelumnya. Hanya referensikan productId dari katalog berikut; pertahankan routine sebelumnya bila tidak ada alasan kuat mengubahnya. Produk yang pernah direkomendasikan Face Scan (masih usulan, belum dianggap digunakan): ${JSON.stringify(scanRecommendations)}. Latest: ${JSON.stringify({ summary: latestAnalysis.overallSummary, type: latestAnalysis.estimatedSkinType, findings: latestAnalysis.findings, userConcerns: reportedConcerns, feltCondition: text(body.feltCondition), selfTrend: text(body.selfTrend), reaction: text(body.reaction), usedProducts, note: text(body.additionalNote) })}. Previous: ${JSON.stringify(prior ? { summary: prior.overallSummary, findings: prior.findings, products: prior.productsUsed } : null)}. Baseline: ${JSON.stringify(baseline ? { summary: baseline.overallSummary, findings: baseline.findings } : null)}. Previous approved next routine: ${JSON.stringify(allowedRoutine)}. Catalog: ${JSON.stringify(productFacts)}`;
    const generated = await geminiClient.models.generateContent({ model: GEMINI_DEFAULT_MODEL, contents: prompt, config: { responseMimeType: 'application/json', temperature: 0.2 } });
    const parsed = record(JSON.parse(generated.text || '{}'));
    const routine = record(parsed.nextRoutine);
    const normalizeSuggestions = (value: unknown, period: string) => Array.isArray(value) ? value.slice(0, 10).flatMap(item => {
      const suggested = record(item); const productId = text(suggested.productId, 100);
      if (!allowedIds.has(productId)) return [];
      const product = catalog.find(candidate => candidate.id === productId)!;
      return [{ productId, name: product.name, brand: product.brand.name, category: product.category.name, timeOfDay: period, position: 0 }];
    }) : [];
    const changes = Array.isArray(parsed.changes) ? parsed.changes.slice(0, 20).map(item => {
      const change = record(item); const allowed = ['new','still_present','improving','worsening','not_visible'];
      return { key: text(change.key, 80), status: allowed.includes(String(change.status)) ? String(change.status) : 'still_present', explanation: text(change.explanation, 400) };
    }) : [];
    const changeByKey = new Map(changes.map(change => [change.key, change]));
    const findings: Record<string, unknown>[] = Array.isArray(latestAnalysis.findings) ? latestAnalysis.findings.map(item => {
      const finding = record(item); const status = changeByKey.get(text(finding.key, 80));
      return { ...finding, status: status?.status || 'still_present', changeExplanation: status?.explanation || '' };
    }) : [];
    const visibleKeys = new Set(findings.map(finding => text(finding.key, 80)));
    const priorFindings = [...new Map([...(prior?.findings || []), ...(baseline?.findings || [])].map(finding => [finding.key, finding])).values()];
    for (const finding of priorFindings) if (!visibleKeys.has(finding.key)) findings.push({ key: finding.key, label: finding.label, severity: finding.severity, observation: finding.observation, area: finding.area, confidence: 'Low', status: 'not_visible', changeExplanation: 'Tidak terlihat pada foto ini. Satu pemeriksaan tidak membuktikan masalah telah hilang.' });
    const nextRoutine = { morning: normalizeSuggestions(routine.morning, 'morning'), daytime: normalizeSuggestions(routine.daytime, 'daytime'), evening: normalizeSuggestions(routine.evening, 'evening') };
    if (scanRecommendations.length && !nextRoutine.morning.length && !nextRoutine.daytime.length && !nextRoutine.evening.length) for (const recommendation of scanRecommendations) {
      const period = recommendation.category.toLowerCase().includes('sun') ? 'daytime' : 'morning';
      nextRoutine[period].push({ ...recommendation, timeOfDay: period, position: nextRoutine[period].length });
    }
    return NextResponse.json({ success: true, evaluation: text(parsed.evaluation, 2500) || 'Data belum cukup untuk menjelaskan perubahan secara spesifik.', findings, changes, nextRoutine, previousEntryDate: prior?.entryDate });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error(`[SkinProgress] Review AI gagal: ${detail}`);
    return NextResponse.json({ error: process.env.NODE_ENV === 'development' ? `Review AI gagal: ${detail}` : 'Gagal menyiapkan evaluasi progres. Coba lagi beberapa saat.' }, { status: 502 });
  }
}
