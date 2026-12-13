import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { geminiClient, GEMINI_DEFAULT_MODEL } from '@/lib/ai/gemini';
import { checkRateLimit } from '@/lib/rateLimit';
import {
  FINDING_STATUSES,
  getProgressFindings,
  inferFindingStatus,
  jakartaDateKey,
  normalizeRoutine,
  PROGRESS_TIME_PERIODS,
} from '@/lib/skinProgress';

type RoutineProduct = { productId?: string | null; name: string; brand?: string | null; category?: string | null; timeOfDay: string; position: number; isCustom?: boolean };
const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const text = (value: unknown, max = 1200) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const ROUTINE_UNCHANGED = 'Rutinitas skincare masih sesuai dengan evaluasi saat ini. Lanjutkan seperti sebelumnya.';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request);
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await params;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Data review tidak valid.' }, { status: 400 });

  const rate = checkRateLimit(`progress_review:${auth.user.id}`, 8, 60 * 1000);
  if (!rate.success) return NextResponse.json({ error: 'Terlalu banyak permintaan analisis progres. Tunggu satu menit lalu coba lagi.' }, { status: 429 });

  try {
    const progress = await prisma.skinProgress.findFirst({
      where: { id, userId: auth.user.id, status: 'active' },
      include: { logs: { orderBy: { checkedAt: 'desc' }, take: 12, include: { findings: true, productsUsed: true } } },
    });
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

    // Bandingkan dengan pemeriksaan terakhir sebelum tanggal yang sedang diisi, bukan dengan entry yang lebih baru.
    const proposedKey = typeof body.entryDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.entryDate) ? body.entryDate : jakartaDateKey();
    const prior = [...progress.logs]
      .sort((a, b) => (a.entryDate ?? a.checkedAt).getTime() - (b.entryDate ?? b.checkedAt).getTime())
      .filter(log => (log.entryDate ? log.entryDate.toISOString().slice(0, 10) : jakartaDateKey(log.checkedAt)) < proposedKey)
      .at(-1);
    const baseline = progress.logs.find(log => log.isBaseline) || await prisma.skinProgressLog.findFirst({ where: { progressId: progress.id, isBaseline: true }, include: { findings: true }, orderBy: { checkedAt: 'asc' } });

    const reportedConcerns = Array.isArray(body.feltConcerns) ? body.feltConcerns.filter((item): item is string => typeof item === 'string').slice(0, 12) : [];
    const latestFindings = Array.isArray(latestAnalysis.findings) ? latestAnalysis.findings : getProgressFindings(latestAnalysis);
    const usedProducts = Array.isArray(body.productsUsed) ? body.productsUsed.slice(0, 36).map(item => {
      const product = record(item);
      return { productId: typeof product.productId === 'string' ? product.productId : null, name: text(product.name, 140), brand: text(product.brand, 100), category: text(product.category, 100), timeOfDay: text(product.timeOfDay, 20), position: Number.isInteger(product.position) ? Number(product.position) : 0 } satisfies RoutineProduct;
    }).filter(product => product.name && PROGRESS_TIME_PERIODS.includes(product.timeOfDay as typeof PROGRESS_TIME_PERIODS[number])) : [];

    const catalog = await prisma.product.findMany({ take: 200, orderBy: { name: 'asc' }, include: { brand: true, category: true } });
    const allowedIds = new Set(catalog.map(product => product.id));
    const priorRoutine = normalizeRoutine(prior?.nextRoutine && Object.values(prior.nextRoutine as Record<string, unknown>).some(items => Array.isArray(items) && items.length)
      ? prior.nextRoutine
      : {
        morning: prior?.productsUsed.filter(product => product.timeOfDay === 'morning').map(product => ({ productId: product.productId, name: product.name, brand: product.brand, category: product.category })),
        daytime: prior?.productsUsed.filter(product => product.timeOfDay === 'daytime').map(product => ({ productId: product.productId, name: product.name, brand: product.brand, category: product.category })),
        evening: prior?.productsUsed.filter(product => product.timeOfDay === 'evening').map(product => ({ productId: product.productId, name: product.name, brand: product.brand, category: product.category })),
      });
    const productFacts = catalog.map(product => ({ id: product.id, name: product.name, brand: product.brand.name, category: product.category.name }));
    const scanRecommendations = Array.isArray(body.faceScanRecommendations)
      ? body.faceScanRecommendations.slice(0, 12).map(item => record(item)).flatMap(item => {
        const productId = text(item.id, 100);
        const product = catalog.find(candidate => candidate.id === productId);
        return product ? [{ productId, name: product.name, brand: product.brand.name, category: product.category.name }] : [];
      })
      : [];

    const prompt = `Kamu mengevaluasi perkembangan kulit pada sesi pemantauan. Jawab hanya JSON bahasa Indonesia dengan bentuk:
{"evaluation": string, "productEvaluation": string, "routineNote": string, "changes": [{"key": string, "status": "new|still_present|improving|worsening|not_visible", "explanation": string}], "nextRoutine": {"morning":[{"productId":string}],"daytime":[{"productId":string}],"evening":[{"productId":string}]}}
Aturan wajib:
- Jangan mendiagnosis medis. Gunakan istilah visual.
- Jangan menyimpulkan suatu produk menyebabkan perbaikan atau masalah hanya dari urutan waktu. Korelasi bukan sebab-akibat.
- Satu foto tidak membuktikan masalah hilang. Gunakan not_visible hanya berarti tidak terlihat pada foto ini.
- Bandingkan kondisi terbaru dengan pemeriksaan sebelumnya dan baseline secara eksplisit bila datanya cukup.
- Evaluasi penggunaan produk: kecocokan produk/rutinitas dengan kondisi terbaru, keluhan, dan reaksi yang dilaporkan. Jangan mengarang kandungan produk.
- Rekomendasi rutinitas hanya boleh memakai productId dari katalog. Pertahankan rutinitas lama bila tidak ada alasan kuat mengubahnya.
- Jika tidak ada perubahan rutinitas, isi routineNote tepat: "${ROUTINE_UNCHANGED}" dan kosongkan semua array nextRoutine.
- Jangan menganggap produk rekomendasi Face Scan sebagai produk yang sudah digunakan.
Data:
Latest: ${JSON.stringify({ summary: latestAnalysis.overallSummary, type: latestAnalysis.estimatedSkinType, findings: latestFindings, userConcerns: reportedConcerns, feltCondition: text(body.feltCondition), selfTrend: text(body.selfTrend), reaction: text(body.reaction), usedProducts, note: text(body.additionalNote) })}
Previous: ${JSON.stringify(prior ? { date: prior.entryDate ?? prior.checkedAt, summary: prior.overallSummary, findings: prior.findings, products: prior.productsUsed, evaluation: prior.aiEvaluation } : null)}
Baseline: ${JSON.stringify(baseline ? { date: baseline.entryDate ?? baseline.checkedAt, summary: baseline.overallSummary, findings: baseline.findings } : null)}
Previous approved routine: ${JSON.stringify(priorRoutine)}
Face Scan recommendations (usulan, belum dipakai): ${JSON.stringify(scanRecommendations)}
Catalog: ${JSON.stringify(productFacts)}`;

    const generated = await Promise.race([
      geminiClient.models.generateContent({ model: GEMINI_DEFAULT_MODEL, contents: prompt, config: { responseMimeType: 'application/json', temperature: 0.2 } }),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Review AI melebihi batas waktu.')), 40_000)),
    ]);
    const parsed = record(JSON.parse(generated.text || '{}'));
    const routine = record(parsed.nextRoutine);
    const normalizeSuggestions = (value: unknown, period: string) => Array.isArray(value) ? value.slice(0, 10).flatMap(item => {
      const suggested = record(item); const productId = text(suggested.productId, 100);
      if (!allowedIds.has(productId)) return [];
      const product = catalog.find(candidate => candidate.id === productId)!;
      return [{ productId, name: product.name, brand: product.brand.name, category: product.category.name, timeOfDay: period, position: 0 }];
    }) : [];
    const changes = Array.isArray(parsed.changes) ? parsed.changes.slice(0, 20).map(item => {
      const change = record(item);
      return { key: text(change.key, 80), status: FINDING_STATUSES.includes(String(change.status)) ? String(change.status) : 'still_present', explanation: text(change.explanation, 400) };
    }) : [];
    const changeByKey = new Map(changes.map(change => [change.key, change]));

    const priorByKey = new Map([...(baseline?.findings || []), ...(prior?.findings || [])].map(finding => [finding.key, finding]));
    const findings: Record<string, unknown>[] = latestFindings.map(item => {
      const finding = record(item);
      const key = text(finding.key, 80);
      const change = changeByKey.get(key);
      const previous = priorByKey.get(key);
      const currentSeverity = text(finding.severity, 20);
      const inferred = currentSeverity === 'None'
        ? (previous ? 'not_visible' : 'still_present')
        : inferFindingStatus(currentSeverity, previous?.severity);
      return {
        ...finding,
        key,
        status: change?.status || inferred,
        changeExplanation: change?.explanation || (previous
          ? `Dibandingkan pemeriksaan sebelumnya (${previous.severity} → ${currentSeverity}).`
          : 'Belum ada pembanding sebelumnya untuk temuan ini.'),
      };
    });
    const visibleKeys = new Set(findings.map(finding => String(finding.key)));
    for (const finding of priorByKey.values()) {
      if (visibleKeys.has(finding.key)) continue;
      findings.push({
        key: finding.key, label: finding.label, severity: finding.severity, observation: finding.observation,
        area: finding.area, confidence: 'Low', status: 'not_visible',
        changeExplanation: 'Tidak terlihat pada foto ini. Satu pemeriksaan tidak membuktikan masalah telah hilang.',
      });
    }

    let nextRoutine = {
      morning: normalizeSuggestions(routine.morning, 'morning'),
      daytime: normalizeSuggestions(routine.daytime, 'daytime'),
      evening: normalizeSuggestions(routine.evening, 'evening'),
    };
    if (scanRecommendations.length && !nextRoutine.morning.length && !nextRoutine.daytime.length && !nextRoutine.evening.length) {
      for (const recommendation of scanRecommendations) {
        const period = recommendation.category.toLowerCase().includes('sun') ? 'daytime' : 'morning';
        nextRoutine[period].push({ ...recommendation, timeOfDay: period, position: nextRoutine[period].length });
      }
    }
    nextRoutine = Object.fromEntries(PROGRESS_TIME_PERIODS.map(period => [period, nextRoutine[period].map((product, position) => ({ ...product, timeOfDay: period, position }))])) as typeof nextRoutine;

    const sameRoutine = PROGRESS_TIME_PERIODS.every(period => {
      const before = priorRoutine[period].map(product => product.productId || product.name).sort().join('|');
      const after = nextRoutine[period].map(product => product.productId || product.name).sort().join('|');
      return before === after;
    });
    const routineNote = text(parsed.routineNote, 500) || (sameRoutine ? ROUTINE_UNCHANGED : '');
    const evaluation = text(parsed.evaluation, 2500) || 'Data belum cukup untuk menjelaskan perubahan secara spesifik.';
    const productEvaluation = text(parsed.productEvaluation, 1800) || 'Evaluasi produk belum dapat disimpulkan dari data yang tersedia.';

    return NextResponse.json({
      success: true,
      evaluation,
      productEvaluation,
      routineNote,
      routineChanged: !sameRoutine,
      findings,
      changes,
      nextRoutine,
      previousEntryDate: prior?.entryDate ?? prior?.checkedAt ?? null,
      comparedWith: prior ? { summary: prior.overallSummary, findings: prior.findings } : null,
      baselineComparison: baseline ? { summary: baseline.overallSummary, findings: baseline.findings } : null,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error(`[SkinProgress] Review AI gagal: ${detail}`);
    return NextResponse.json({ error: process.env.NODE_ENV === 'development' ? `Review AI gagal: ${detail}` : 'Gagal menyiapkan evaluasi progres. Coba lagi beberapa saat.' }, { status: 502 });
  }
}
