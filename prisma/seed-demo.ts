import 'dotenv/config';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import bcrypt from 'bcryptjs';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

const demoUsername = 'skincheck-demo';
const demoEmail = 'demo@gmail.com';
const demoPassword = 'Password123';
const demoProgressId = 'skincheck-demo-progress-v1';
const demoLimitations = [
  'Data demo ini disimulasikan dan tidak berasal dari Gemini atau analisis foto asli.',
  'Pemeriksaan visual bukan diagnosis medis dan tidak membuktikan efektivitas produk.',
];

const jakartaDate = (daysAgo: number, hour = 10) => {
  const local = new Date(Date.now() + 7 * 60 * 60 * 1000);
  local.setUTCHours(0, 0, 0, 0);
  local.setUTCDate(local.getUTCDate() - daysAgo);
  return { date: new Date(local), checkedAt: new Date(local.getTime() + (hour - 7) * 60 * 60 * 1000) };
};

type Severity = 'None' | 'Low' | 'Mild' | 'Moderate' | 'High';
type Status = 'new' | 'still_present' | 'improving' | 'worsening' | 'not_visible';
type FindingSeed = {
  key: string; label: string; severity: Severity; observation: string; area: string;
  confidence: string; status: Status; changeExplanation?: string;
};
type Period = 'morning' | 'daytime' | 'evening';
type RoutinePlan = Record<Period, string[]>;
type ResolvedProduct = {
  productId: string; name: string; brand: string; category: string;
};

const productSeeds = [
  { key: 'cleanser', name: 'Wardah Nature Daily Aloe Hydramild Facial Wash', brand: 'Wardah', category: 'Facial Cleanser', skinTypes: ['Oily', 'Combination', 'Normal'] },
  { key: 'moisturizer', name: 'Wardah Nature Daily Aloe Hydramild Moisturizer Gel', brand: 'Wardah', category: 'Moisturizer', skinTypes: ['Oily', 'Combination', 'Normal'] },
  { key: 'sunscreen', name: 'Azarine Hydrasoothe Sunscreen Gel SPF45 PA++++', brand: 'Azarine', category: 'Sunscreen', skinTypes: ['Oily', 'Combination', 'Normal'] },
  { key: 'niacinamide', name: 'Somethinc Niacinamide + Moisture Sabi Beet Serum', brand: 'Somethinc', category: 'Serum', skinTypes: ['Oily', 'Combination'] },
  { key: 'salicylic', name: 'Avoskin Your Skin Bae Salicylic Acid 2% + Zinc', brand: 'Avoskin', category: 'Serum', skinTypes: ['Oily', 'Combination'] },
] as const;
type ProductKey = typeof productSeeds[number]['key'];

const finding = (
  key: string, label: string, severity: Severity, status: Status, area: string,
  observation: string, confidence: string, changeExplanation?: string,
): FindingSeed => ({ key, label, severity, status, area, observation, confidence, changeExplanation });

const oldRoutine: RoutinePlan = {
  morning: ['cleanser', 'moisturizer'],
  daytime: ['sunscreen'],
  evening: ['cleanser', 'moisturizer'],
};
const newRoutine: RoutinePlan = {
  morning: ['cleanser', 'moisturizer'],
  daytime: ['sunscreen'],
  evening: ['cleanser', 'niacinamide', 'salicylic', 'moisturizer'],
};

const checks = [
  {
    id: '01', daysAgo: 10, hour: 8, source: 'baseline', routine: oldRoutine, nextRoutine: null as RoutinePlan | null,
    confidence: 'Medium',
    summary: 'Pemeriksaan awal menunjukkan kilap di area T-zone, bintik di pipi dan dahi, serta pori yang terlihat. Kekeringan ringan juga terlihat pada area pipi.',
    feltConcerns: ['Acne', 'Blackheads', 'Oiliness'],
    feltCondition: 'Kulit terasa berminyak dan kurang nyaman di area T-zone.',
    selfTrend: 'same', reaction: null as string | null,
    additionalNote: 'Pemeriksaan awal sebelum rutinitas ditata lebih konsisten.',
    aiEvaluation: 'Baseline simulasi: jerawat dan komedo tampak Moderate, kilap High, serta kekeringan ringan. Belum ada pembanding sehingga belum ada evaluasi tren.',
    productEvaluation: 'Rutinitas dasar (pembersih, pelembap, tabir surya) tercatat. Baseline belum cukup untuk menilai efek produk.',
    routineUsed: 'Pembersih pagi dan malam, pelembap pagi dan malam, tabir surya siang.',
    newProducts: null as string | null,
    findings: [
      finding('acne', 'Jerawat / bintik', 'Moderate', 'still_present', 'Pipi dan dahi', 'Bintik kemerahan terlihat pada pipi dan dahi (observasi visual simulasi).', 'Medium', 'Temuan awal; belum ada pembanding.'),
      finding('blackheads', 'Komedo / pori', 'Moderate', 'still_present', 'Hidung dan area T-zone', 'Pori dan komedo tampak terlihat pada hidung (observasi visual simulasi).', 'Medium', 'Temuan awal; belum ada pembanding.'),
      finding('oiliness', 'Kilap minyak', 'High', 'still_present', 'T-zone', 'Kilap tampak jelas pada dahi dan hidung (observasi visual simulasi).', 'Medium', 'Temuan awal; belum ada pembanding.'),
      finding('dryness', 'Kekeringan', 'Low', 'still_present', 'Pipi', 'Area pipi tampak sedikit kering (observasi visual simulasi).', 'Medium', 'Temuan awal; belum ada pembanding.'),
      finding('texture', 'Tekstur kulit', 'Moderate', 'still_present', 'Pipi', 'Tekstur permukaan tampak tidak rata (observasi visual simulasi).', 'Medium', 'Temuan awal; belum ada pembanding.'),
    ],
  },
  {
    id: '02', daysAgo: 8, hour: 10, source: 'update', routine: oldRoutine, nextRoutine: null,
    confidence: 'Medium',
    summary: 'Kilap di T-zone tampak sedikit lebih rendah. Jerawat dan komedo belum menunjukkan perubahan jelas. Kekeringan tidak terlihat pada foto ini.',
    feltConcerns: ['Acne', 'Blackheads', 'Oiliness'],
    feltCondition: 'Kulit terasa sedikit lebih nyaman, tetapi masih berminyak di siang hari.',
    selfTrend: 'same', reaction: null,
    additionalNote: 'Belum ada perubahan rutinitas.',
    aiEvaluation: 'Dibanding pemeriksaan sebelumnya, kilap tampak menurun. Jerawat dan komedo belum berubah jelas. Perbedaan dapat dipengaruhi cahaya dan sudut foto; belum dapat dikaitkan dengan produk tertentu.',
    productEvaluation: 'Rutinitas belum berubah dan jeda pemeriksaan masih singkat. Data ini belum cukup untuk menilai efektivitas produk.',
    routineUsed: 'Rutinitas dasar yang sama dengan baseline.',
    newProducts: null,
    findings: [
      finding('acne', 'Jerawat / bintik', 'Moderate', 'still_present', 'Pipi dan dahi', 'Bintik masih terlihat dengan intensitas serupa (simulasi).', 'Medium', 'Belum tampak perubahan jelas dibanding pemeriksaan sebelumnya.'),
      finding('blackheads', 'Komedo / pori', 'Moderate', 'still_present', 'Hidung dan area T-zone', 'Pori dan komedo masih tampak (simulasi).', 'Medium', 'Belum tampak perubahan jelas dibanding pemeriksaan sebelumnya.'),
      finding('oiliness', 'Kilap minyak', 'Moderate', 'improving', 'T-zone', 'Kilap pada dahi dan hidung tampak lebih rendah (simulasi).', 'Medium', 'Kilap tampak menurun; pencahayaan foto dapat memengaruhi penilaian.'),
      finding('dryness', 'Kekeringan', 'None', 'not_visible', 'Pipi', 'Kekeringan tidak terlihat pada foto ini (simulasi).', 'Low', 'Tidak terlihat pada foto ini, bukan bukti kekeringan sudah hilang.'),
      finding('texture', 'Tekstur kulit', 'Moderate', 'still_present', 'Pipi', 'Tekstur permukaan masih tampak tidak rata (simulasi).', 'Medium', 'Belum tampak perubahan jelas.'),
    ],
  },
  {
    id: '03', daysAgo: 6, hour: 13, source: 'face_scan', routine: oldRoutine, nextRoutine: newRoutine,
    confidence: 'Medium',
    summary: 'Jerawat tampak lebih ringan, tetapi muncul kemerahan baru di pipi yang perlu dipantau. Kilap dan komedo belum berubah jelas.',
    feltConcerns: ['Acne', 'Redness', 'Oiliness'],
    feltCondition: 'Ada kemerahan di pipi setelah beberapa hari terakhir; kulit terasa sedikit perih.',
    selfTrend: 'worsening', reaction: 'Kemerahan ringan dilaporkan; penyebab belum jelas.',
    additionalNote: 'Face Scan mencatat kemerahan baru. Belum ada perubahan rutinitas yang disetujui.',
    aiEvaluation: 'Jerawat tampak membaik dibanding pemeriksaan sebelumnya, tetapi kemerahan baru terlihat di pipi. Kemerahan dapat dipengaruhi iritasi, cuaca, atau faktor lain. Belum dapat disimpulkan bahwa produk tertentu menjadi penyebab.',
    productEvaluation: 'Rutinitas lama masih tercatat. Face Scan mengusulkan penambahan serum niacinamide dan salicylic acid, tetapi usulan ini belum berarti produk tersebut sudah digunakan.',
    routineUsed: 'Rutinitas dasar yang sama dengan pemeriksaan sebelumnya.',
    newProducts: null,
    findings: [
      finding('acne', 'Jerawat / bintik', 'Mild', 'improving', 'Pipi dan dahi', 'Bintik tampak lebih sedikit dan lebih kecil (simulasi).', 'Medium', 'Tampak lebih ringan dibanding pemeriksaan sebelumnya.'),
      finding('blackheads', 'Komedo / pori', 'Moderate', 'still_present', 'Hidung dan area T-zone', 'Pori dan komedo masih tampak (simulasi).', 'Medium', 'Belum tampak perubahan jelas.'),
      finding('oiliness', 'Kilap minyak', 'Moderate', 'still_present', 'T-zone', 'Kilap masih terlihat dengan intensitas serupa (simulasi).', 'Medium', 'Belum ada perubahan jelas dibanding pemeriksaan sebelumnya.'),
      finding('redness', 'Kemerahan', 'Moderate', 'new', 'Pipi', 'Kemerahan baru terlihat pada area pipi (simulasi).', 'Medium', 'Kemerahan baru muncul dan perlu dipantau; belum dapat dikaitkan dengan produk tertentu.'),
      finding('dryness', 'Kekeringan', 'None', 'not_visible', 'Pipi', 'Kekeringan tidak terlihat pada foto ini (simulasi).', 'Low', 'Tidak terlihat pada foto ini, bukan bukti kekeringan sudah hilang.'),
      finding('texture', 'Tekstur kulit', 'Moderate', 'still_present', 'Pipi', 'Tekstur permukaan masih tampak tidak rata (simulasi).', 'Medium', 'Belum tampak perubahan jelas.'),
    ],
  },
  {
    id: '04', daysAgo: 3, hour: 9, source: 'update', routine: newRoutine, nextRoutine: null,
    confidence: 'Medium',
    summary: 'Kemerahan masih terlihat di pipi dan belum menunjukkan perbaikan jelas. Komedo dan tekstur tampak membaik. Jerawat relatif stabil.',
    feltConcerns: ['Redness', 'Blackheads'],
    feltCondition: 'Kemerahan di pipi belum hilang, tetapi tidak terasa makin perih.',
    selfTrend: 'same', reaction: 'Kemerahan masih ada; tidak ada reaksi baru yang menonjol.',
    additionalNote: 'Rutinitas baru mulai dipakai setelah persetujuan pada pemeriksaan sebelumnya.',
    aiEvaluation: 'Kemerahan masih terlihat dan belum membaik jelas. Komedo dan tekstur tampak lebih baik. Perubahan ini belum dapat dikaitkan secara langsung dengan produk karena rutinitas baru baru dimulai dan faktor lain dapat berpengaruh.',
    productEvaluation: 'Rutinitas baru dengan niacinamide dan salicylic acid baru digunakan. Jeda pemakaian masih singkat untuk menilai efektivitas atau hubungan sebab akibat.',
    routineUsed: 'Pembersih, pelembap, tabir surya, serum niacinamide, dan salicylic acid sesuai snapshot.',
    newProducts: 'Serum niacinamide dan salicylic acid mulai digunakan pada rutinitas malam.',
    findings: [
      finding('acne', 'Jerawat / bintik', 'Mild', 'still_present', 'Pipi dan dahi', 'Bintik kecil masih terlihat (simulasi).', 'Medium', 'Relatif stabil dibanding pemeriksaan sebelumnya.'),
      finding('blackheads', 'Komedo / pori', 'Low', 'improving', 'Hidung dan area T-zone', 'Pori dan komedo tampak berkurang (simulasi).', 'Medium', 'Tampak lebih sedikit; tetap dapat dipengaruhi kualitas foto.'),
      finding('oiliness', 'Kilap minyak', 'Moderate', 'still_present', 'T-zone', 'Kilap masih terlihat (simulasi).', 'Medium', 'Belum ada perubahan jelas.'),
      finding('redness', 'Kemerahan', 'Moderate', 'still_present', 'Pipi', 'Kemerahan masih terlihat pada pipi (simulasi).', 'Medium', 'Masih terlihat dan belum menunjukkan perbaikan jelas.'),
      finding('dryness', 'Kekeringan', 'None', 'not_visible', 'Pipi', 'Kekeringan tidak terlihat pada foto ini (simulasi).', 'Low', 'Tidak terlihat pada foto ini, bukan bukti kekeringan sudah hilang.'),
      finding('texture', 'Tekstur kulit', 'Low', 'improving', 'Pipi', 'Tekstur tampak lebih rata (simulasi).', 'Medium', 'Tampak membaik; bukan bukti pasti efektivitas produk.'),
    ],
  },
  {
    id: '05', daysAgo: 0, hour: 16, source: 'update', routine: newRoutine, nextRoutine: null,
    confidence: 'High',
    summary: 'Pemeriksaan terbaru menunjukkan kilap dan kemerahan yang lebih ringan. Jerawat dan komedo relatif stabil dengan beberapa bintik kecil. Tekstur tampak lebih rata.',
    feltConcerns: ['Blackheads'],
    feltCondition: 'Kulit terasa lebih nyaman dan tidak terlalu berminyak dibanding awal pemantauan.',
    selfTrend: 'improving', reaction: 'Tidak ada reaksi baru yang dilaporkan.',
    additionalNote: 'Pemeriksaan terbaru dalam rangkaian demo.',
    aiEvaluation: 'Dibanding baseline, kilap, komedo, dan kemerahan tampak lebih ringan. Jerawat relatif stabil. Perbaikan ini belum membuktikan efektivitas produk tertentu karena perubahan rutinitas dan faktor lain dapat berpengaruh.',
    productEvaluation: 'Rutinitas yang sama dengan pemeriksaan sebelumnya masih digunakan. Perbaikan visual tidak dapat diatribusikan hanya kepada produk berdasarkan waktu pemakaian.',
    routineUsed: 'Rutinitas yang sama dengan pemeriksaan sebelumnya.',
    newProducts: null,
    findings: [
      finding('acne', 'Jerawat / bintik', 'Mild', 'still_present', 'Pipi dan dahi', 'Beberapa bintik kecil masih terlihat (simulasi).', 'High', 'Relatif stabil dibanding pemeriksaan sebelumnya.'),
      finding('blackheads', 'Komedo / pori', 'Low', 'still_present', 'Hidung dan area T-zone', 'Komedo tampak sedikit (simulasi).', 'High', 'Masih terlihat, tetapi tidak tampak memburuk.'),
      finding('oiliness', 'Kilap minyak', 'Low', 'improving', 'T-zone', 'Kilap berkurang dibanding baseline (simulasi).', 'High', 'Tampak lebih ringan; pencahayaan tetap dapat memengaruhi.'),
      finding('redness', 'Kemerahan', 'Low', 'improving', 'Pipi', 'Kemerahan tampak lebih ringan (simulasi).', 'Medium', 'Tampak membaik; bukan bukti bahwa masalah sudah hilang.'),
      finding('dryness', 'Kekeringan', 'None', 'not_visible', 'Pipi', 'Kekeringan tidak terlihat pada foto ini (simulasi).', 'Low', 'Tidak terlihat pada foto ini, bukan bukti kekeringan sudah hilang.'),
      finding('texture', 'Tekstur kulit', 'Low', 'still_present', 'Pipi', 'Tekstur tampak lebih rata (simulasi).', 'High', 'Relatif stabil dibanding pemeriksaan sebelumnya.'),
    ],
  },
];

async function ensureDemoCatalog() {
  const existing = await prisma.product.count();
  if (existing > 0) return false;
  for (const item of productSeeds) {
    const brand = await prisma.brand.upsert({ where: { name: item.brand }, update: {}, create: { name: item.brand } });
    const category = await prisma.category.upsert({ where: { name: item.category }, update: {}, create: { name: item.category } });
    const already = await prisma.product.findFirst({ where: { name: item.name }, select: { id: true } });
    if (!already) {
      await prisma.product.create({
        data: {
          name: item.name, brandId: brand.id, categoryId: category.id, skinTypes: [...item.skinTypes],
          description: 'Entri katalog demo. Kandungan, harga, dan status BPOM belum diverifikasi.',
          bpomStatus: 'unverified',
        },
      });
    }
  }
  demoLimitations.push('Katalog demo berisi produk nyata dengan data terbatas: kandungan, harga, dan status BPOM tidak diklaim.');
  return true;
}

async function resolveProducts() {
  const catalog = await prisma.product.findMany({ include: { brand: true, category: true }, orderBy: { name: 'asc' } });
  const pick = (needles: string[], used = new Set<string>()) => catalog.find(product => !used.has(product.id) && needles.some(needle => product.category.name.toLowerCase().includes(needle)));
  const resolved: Partial<Record<ProductKey, ResolvedProduct>> = {};
  const used = new Set<string>();
  const add = (key: ProductKey, product: typeof catalog[number] | undefined) => {
    if (!product) return;
    used.add(product.id);
    resolved[key] = { productId: product.id, name: product.name, brand: product.brand.name, category: product.category.name };
  };
  add('cleanser', pick(['cleanser', 'facial wash', 'pembersih'], used) || catalog[0]);
  add('moisturizer', pick(['moisturizer', 'moisturiser', 'pelembap'], used) || catalog[0]);
  add('sunscreen', pick(['sunscreen', 'sun', 'tabir'], used) || catalog[0]);
  add('niacinamide', pick(['serum', 'ampoule'], used) || catalog[0]);
  add('salicylic', pick(['serum', 'ampoule'], used) || catalog[0]);
  return resolved;
}

type SnapshotItem = {
  productId: string; name: string; brand: string; category: string;
  timeOfDay: string; position: number; isCustom: boolean;
};
type RoutineSnapshot = Record<Period, SnapshotItem[]>;

const buildSnapshot = (plan: RoutinePlan, products: Partial<Record<ProductKey, ResolvedProduct>>): RoutineSnapshot => {
  const snapshot: RoutineSnapshot = { morning: [], daytime: [], evening: [] };
  for (const period of ['morning', 'daytime', 'evening'] as Period[]) {
    for (const key of plan[period]) {
      const product = products[key as ProductKey];
      if (!product) continue;
      snapshot[period].push({
        productId: product.productId, name: product.name, brand: product.brand, category: product.category,
        timeOfDay: period, position: snapshot[period].length, isCustom: false,
      });
    }
  }
  return snapshot;
};

const photoDir = join(process.cwd(), 'prisma', 'demo-photos');
const readDemoPhoto = (index: number) => {
  for (const extension of ['jpg', 'jpeg', 'png', 'webp']) {
    const file = join(photoDir, `check-${index}.${extension}`);
    if (!existsSync(file)) continue;
    return { data: readFileSync(file), mimeType: extension === 'jpg' ? 'image/jpeg' : `image/${extension}` };
  }
  return null;
};

async function main() {
  const byEmail = await prisma.user.findUnique({ where: { email: demoEmail } });
  const byUsername = await prisma.user.findUnique({ where: { username: demoUsername } });
  if ((byEmail && byEmail.username !== demoUsername) || (byUsername && byUsername.email !== demoEmail)) {
    throw new Error('Email atau username demo sudah digunakan akun lain; seed dibatalkan tanpa mengubah akun tersebut.');
  }
  const password = await bcrypt.hash(demoPassword, 10);
  const user = await prisma.user.upsert({
    where: { username: demoUsername },
    update: { email: demoEmail, name: 'Demo User', password, role: 'user' },
    create: { username: demoUsername, email: demoEmail, name: 'Demo User', password, role: 'user' },
  });

  const existingDemoProgress = await prisma.skinProgress.findUnique({ where: { id: demoProgressId }, select: { userId: true } });
  if (existingDemoProgress && existingDemoProgress.userId !== user.id) throw new Error('Identifier sesi demo sudah dimiliki pengguna lain; seed dibatalkan.');

  const seededCatalog = await ensureDemoCatalog();
  const products = await resolveProducts();
  const missingProducts = productSeeds.map(item => item.key).filter(key => !products[key as ProductKey]);
  if (missingProducts.length) demoLimitations.push(`Snapshot produk tidak lengkap untuk: ${missingProducts.join(', ')}.`);

  const baseline = jakartaDate(checks[0].daysAgo, checks[0].hour);
  const demoProgress = await prisma.skinProgress.upsert({
    where: { id: demoProgressId },
    update: { userId: user.id, status: 'active', isDemo: true, startedAt: baseline.checkedAt, completedAt: null },
    create: { id: demoProgressId, userId: user.id, status: 'active', isDemo: true, startedAt: baseline.checkedAt },
  });

  const logIds = checks.map(check => `skincheck-demo-log-${check.id}`);
  await prisma.skinProgressLog.updateMany({ where: { id: { in: logIds }, progressId: demoProgress.id }, data: { entryDate: null } });

  let photoCount = 0;
  for (const [index, check] of checks.entries()) {
    const { checkedAt, date: entryDate } = jakartaDate(check.daysAgo, check.hour);
    const analysisId = `skincheck-demo-scan-${check.id}`;
    const logId = `skincheck-demo-log-${check.id}`;
    const analysisResult = {
      isValidFace: true,
      overallSummary: check.summary,
      estimatedSkinType: 'Oily',
      confidence: check.confidence,
      observations: check.findings.map(item => `${item.label}: ${item.severity}.`),
      recommendations: ['Pertahankan rutinitas yang sesuai dan gunakan tabir surya pada pagi hari.'],
      limitations: demoLimitations,
      findings: check.findings,
      demo: { isSimulated: true, label: 'DEMO / SIMULATED', source: 'prisma/seed-demo.ts' },
      progress: {
        aiEvaluation: check.aiEvaluation, productEvaluation: check.productEvaluation,
        selfTrend: check.selfTrend, source: check.source,
      },
    };

    const existingAnalysis = await prisma.skinAnalysis.findUnique({ where: { id: analysisId }, select: { userId: true } });
    if (existingAnalysis && existingAnalysis.userId !== user.id) throw new Error(`Identifier scan demo ${analysisId} sudah dimiliki pengguna lain; seed dibatalkan.`);
    const analysis = await prisma.skinAnalysis.upsert({
      where: { id: analysisId },
      update: { userId: user.id, estimatedSkinType: 'Oily', confidence: check.confidence, overallSummary: check.summary, analysisResult, recommendedProducts: Prisma.DbNull, imageUrl: null, createdAt: checkedAt },
      create: { id: analysisId, userId: user.id, estimatedSkinType: 'Oily', confidence: check.confidence, overallSummary: check.summary, analysisResult, recommendedProducts: Prisma.DbNull, imageUrl: null, createdAt: checkedAt },
    });
    const linked = await prisma.skinProgressLog.findUnique({ where: { analysisId: analysis.id }, select: { id: true, progressId: true } });
    if (linked && linked.progressId !== demoProgress.id) throw new Error(`Scan demo ${analysisId} sudah terhubung ke sesi lain; seed tidak memindahkan data tersebut.`);

    const nextRoutine: Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput = check.nextRoutine
      ? buildSnapshot(check.nextRoutine, products) as unknown as Prisma.InputJsonValue
      : Prisma.DbNull;
    const photoQuality = { width: 1024, height: 1024, brightness: 126 + index, variance: 38, simulated: true };
    const log = await prisma.skinProgressLog.upsert({
      where: { id: logId },
      update: {
        progressId: demoProgress.id, analysisId: analysis.id, isBaseline: index === 0, checkedAt, entryDate,
        estimatedSkinType: 'Oily', confidence: check.confidence, overallSummary: check.summary,
        routineUsed: check.routineUsed, newProducts: check.newProducts, reaction: check.reaction, additionalNote: check.additionalNote,
        feltConcerns: check.feltConcerns, feltCondition: check.feltCondition, selfTrend: check.selfTrend,
        aiEvaluation: check.aiEvaluation, productEvaluation: check.productEvaluation, nextRoutine, photoQuality, source: check.source,
      },
      create: {
        id: logId, progressId: demoProgress.id, analysisId: analysis.id, isBaseline: index === 0, checkedAt, entryDate,
        estimatedSkinType: 'Oily', confidence: check.confidence, overallSummary: check.summary,
        routineUsed: check.routineUsed, newProducts: check.newProducts, reaction: check.reaction, additionalNote: check.additionalNote,
        feltConcerns: check.feltConcerns, feltCondition: check.feltCondition, selfTrend: check.selfTrend,
        aiEvaluation: check.aiEvaluation, productEvaluation: check.productEvaluation, nextRoutine, photoQuality, source: check.source,
      },
    });

    await prisma.skinProgressFinding.deleteMany({ where: { logId: log.id } });
    await prisma.skinProgressFinding.createMany({
      data: check.findings.map(item => ({
        logId: log.id, key: item.key, label: item.label, severity: item.severity, observation: item.observation,
        area: item.area, confidence: item.confidence, status: item.status,
        changeExplanation: item.changeExplanation || null,
      })),
    });

    await prisma.skinProgressProduct.deleteMany({ where: { logId: log.id } });
    const used = buildSnapshot(check.routine, products);
    for (const period of ['morning', 'daytime', 'evening'] as Period[]) {
      const items = used[period];
      if (!items.length) continue;
      await prisma.skinProgressProduct.createMany({
        data: items.map((item, position) => ({
          logId: log.id, productId: item.productId as string, name: item.name as string,
          brand: item.brand as string, category: item.category as string,
          timeOfDay: period, position, isCustom: false,
        })),
      });
    }

    const photo = readDemoPhoto(index + 1);
    if (photo) {
      await prisma.skinProgressPhoto.upsert({
        where: { logId: log.id },
        update: { mimeType: photo.mimeType, data: photo.data },
        create: { logId: log.id, mimeType: photo.mimeType, data: photo.data },
      });
      photoCount += 1;
    }
  }

  const [analysisCount, logCount, baselineLog, savedUser, usedProductCount, latestLog, redProposal] = await Promise.all([
    prisma.skinAnalysis.count({ where: { userId: user.id, id: { in: checks.map(check => `skincheck-demo-scan-${check.id}`) } } }),
    prisma.skinProgressLog.count({ where: { progressId: demoProgress.id, id: { in: logIds } } }),
    prisma.skinProgressLog.findFirst({ where: { progressId: demoProgress.id, isBaseline: true }, select: { analysisId: true, source: true } }),
    prisma.user.findUnique({ where: { email: demoEmail }, select: { password: true, role: true } }),
    prisma.skinProgressProduct.count({ where: { logId: { in: logIds } } }),
    prisma.skinProgressLog.findUnique({ where: { id: 'skincheck-demo-log-05' }, select: { checkedAt: true, findings: { select: { key: true, status: true } } } }),
    prisma.skinProgressLog.findUnique({ where: { id: 'skincheck-demo-log-03' }, select: { nextRoutine: true } }),
  ]);
  const latestDate = latestLog ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(latestLog.checkedAt) : null;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
  const trendOk = Boolean(latestLog?.findings.some(item => item.key === 'redness' && item.status === 'improving'));
  const proposalOk = Boolean(redProposal?.nextRoutine && !Array.isArray(redProposal.nextRoutine) && (redProposal.nextRoutine as Record<string, unknown>).evening);
  if (analysisCount !== 5 || logCount !== 5 || baselineLog?.analysisId !== 'skincheck-demo-scan-01' || baselineLog.source !== 'baseline'
    || !demoProgress.isDemo || savedUser?.role !== 'user' || !savedUser.password || !await bcrypt.compare(demoPassword, savedUser.password)
    || latestDate !== today || !trendOk || !proposalOk) {
    throw new Error('Verifikasi seed demo gagal: periksa jumlah scan/log, baseline, tanggal terbaru, tren, usulan rutin, flag demo, atau hash password.');
  }

  console.log('Demo seed selesai.');
  console.log(`Verifikasi: ${analysisCount} scan, ${logCount} log, ${usedProductCount} snapshot produk, ${photoCount} foto demo, baseline scan pertama, sesi DEMO, tren terbaru valid, usulan rutin 5 Des valid.`);
  console.log(`Tanggal terakhir: ${latestDate} (Asia/Jakarta). Tanggal 1/3/5/8/11 Des digeser relatif agar tidak berada di masa depan.`);
  console.log(`Email: ${demoEmail}`);
  console.log(`Password: ${demoPassword}`);
  console.log(`Katalog demo dibuat: ${seededCatalog ? 'ya (produk nyata dengan data terbatas)' : 'tidak (memakai katalog yang sudah ada)'}.`);
  if (photoCount < 5) {
    console.log('Sebagian foto demo tidak ditemukan di prisma/demo-photos (check-1.jpg … check-5.jpg). Entry tetap dibuat tanpa foto.');
  }
  if (missingProducts.length) console.log(`Keterbatasan katalog: ${missingProducts.join(', ')} tidak ditemukan.`);
  console.log('Tidak ada panggilan Gemini dan tidak ada reset database.');
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { await prisma.$disconnect(); await pool.end(); });
