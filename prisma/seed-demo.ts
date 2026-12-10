import 'dotenv/config';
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
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

const scans = [
  { id: 'skincheck-demo-scan-01', daysAgo: 90, acne: 'Moderate', blackheads: 'Moderate', oiliness: 'High', redness: 'Low', confidence: 'Medium', note: 'Kilap dan bintik tampak cukup menonjol di area dahi, hidung, dan pipi.' },
  { id: 'skincheck-demo-scan-02', daysAgo: 60, acne: 'Moderate', blackheads: 'Moderate', oiliness: 'Moderate', redness: 'Low', confidence: 'Medium', note: 'Kilap di area T-zone tampak berkurang; bintik masih terlihat di beberapa area.' },
  { id: 'skincheck-demo-scan-03', daysAgo: 30, acne: 'Mild', blackheads: 'Low', oiliness: 'Moderate', redness: 'Low', confidence: 'High', note: 'Bintik dan tampilan pori terlihat lebih ringan dibanding pemeriksaan sebelumnya.' },
  { id: 'skincheck-demo-scan-04', daysAgo: 0, acne: 'Mild', blackheads: 'Low', oiliness: 'Low', redness: 'Low', confidence: 'Medium', note: 'Kilap tampak lebih terkendali; beberapa bintik kecil masih terlihat di pipi.' },
];

function analysisFor(scan: typeof scans[number]) {
  const findings = [
    { key: 'acne', label: 'Jerawat / bintik', severity: scan.acne, observation: 'Tampilan bintik yang terlihat pada permukaan kulit.', area: 'Pipi dan dahi', confidence: scan.confidence },
    { key: 'blackheads', label: 'Komedo / pori', severity: scan.blackheads, observation: 'Tampilan pori dan komedo yang terlihat.', area: 'Hidung', confidence: scan.confidence },
    { key: 'oiliness', label: 'Kilap minyak', severity: scan.oiliness, observation: 'Kilap pada permukaan kulit terlihat di area T-zone.', area: 'T-zone', confidence: scan.confidence },
    { key: 'redness', label: 'Kemerahan', severity: scan.redness, observation: 'Rona kemerahan tampak ringan.', area: 'Pipi', confidence: scan.confidence },
  ];
  const summary = scan.note;
  return {
    isValidFace: true, overallSummary: summary, estimatedSkinType: 'Oily', confidence: scan.confidence,
    acne: { visualSeverity: scan.acne, distribution: 'Pipi dan dahi (simulasi)', description: findings[0].observation },
    redness: { visualIntensity: scan.redness, areas: 'Pipi (simulasi)', description: findings[3].observation },
    oiliness: { visualShine: scan.oiliness, areas: 'T-zone (simulasi)', description: findings[2].observation },
    dryness: { visualFlakiness: 'None', areas: 'Tidak dinilai', description: 'Data demo tidak menunjukkan temuan kekeringan.' },
    texture: { poresAppearance: `${scan.blackheads} (simulasi)`, surfaceTexture: 'Data simulasi', description: findings[1].observation },
    observations: findings.map(finding => `${finding.label}: ${finding.severity}.`),
    recommendations: ['Pertahankan rutinitas yang sesuai dan gunakan tabir surya pada pagi hari.'],
    limitations: ['Hasil visual dapat dipengaruhi pencahayaan, sudut kamera, dan kondisi foto.'],
    findings,
    demo: { isSimulated: true, label: 'Seeded account data' },
    workflow: {
      profile: { skinType: 'Oily', tone: 'Not Sure', concerns: ['Acne', 'Blackheads', 'Oiliness'], condition: '', allergies: '' },
      findings,
      validations: Object.fromEntries(findings.map(finding => [finding.key, { status: 'confirmed', correction: '' }])),
      priorities: ['Acne', 'Blackheads', 'Oiliness'],
    },
  };
}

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

  const demoProgress = await prisma.skinProgress.upsert({
    where: { id: demoProgressId },
    update: { userId: user.id, status: 'active', isDemo: true, startedAt: daysAgo(90), completedAt: null },
    create: { id: demoProgressId, userId: user.id, status: 'active', isDemo: true, startedAt: daysAgo(90) },
  });

  for (const scan of scans) {
    const checkedAt = daysAgo(scan.daysAgo);
    const analysisResult = analysisFor(scan);
    const existingAnalysis = await prisma.skinAnalysis.findUnique({ where: { id: scan.id }, select: { userId: true } });
    if (existingAnalysis && existingAnalysis.userId !== user.id) throw new Error(`Identifier scan demo ${scan.id} sudah dimiliki pengguna lain; seed dibatalkan.`);
    const analysis = await prisma.skinAnalysis.upsert({
      where: { id: scan.id },
      update: { userId: user.id, estimatedSkinType: 'Oily', confidence: scan.confidence, overallSummary: analysisResult.overallSummary, analysisResult, recommendedProducts: Prisma.DbNull, imageUrl: null, createdAt: checkedAt },
      create: { id: scan.id, userId: user.id, estimatedSkinType: 'Oily', confidence: scan.confidence, overallSummary: analysisResult.overallSummary, analysisResult, recommendedProducts: Prisma.DbNull, imageUrl: null, createdAt: checkedAt },
    });
    const linked = await prisma.skinProgressLog.findUnique({ where: { analysisId: analysis.id }, select: { id: true, progressId: true } });
    if (linked && linked.progressId !== demoProgress.id) throw new Error(`Scan demo ${scan.id} sudah terhubung ke sesi lain; seed tidak memindahkan data tersebut.`);
    const noteFields = scan.daysAgo === 90
      ? { routineUsed: null, newProducts: null, reaction: null, additionalNote: 'Pemeriksaan awal sebelum rutinitas skincare lebih teratur.' }
      : { routineUsed: 'Menggunakan skincare secara rutin pada pagi dan malam hari.', newProducts: scan.daysAgo === 60 ? 'Mulai menggunakan moisturizer.' : null, reaction: null, additionalNote: scan.note };
    const log = await prisma.skinProgressLog.upsert({
      where: { id: `skincheck-demo-log-${scan.id.slice(-2)}` },
      update: { progressId: demoProgress.id, analysisId: analysis.id, isBaseline: scan.daysAgo === 90, checkedAt, estimatedSkinType: 'Oily', confidence: scan.confidence, overallSummary: analysisResult.overallSummary, ...noteFields },
      create: { id: `skincheck-demo-log-${scan.id.slice(-2)}`, progressId: demoProgress.id, analysisId: analysis.id, isBaseline: scan.daysAgo === 90, checkedAt, estimatedSkinType: 'Oily', confidence: scan.confidence, overallSummary: analysisResult.overallSummary, ...noteFields },
    });
    for (const finding of analysisResult.findings) {
      await prisma.skinProgressFinding.upsert({
        where: { logId_key: { logId: log.id, key: finding.key } },
        update: { label: finding.label, severity: finding.severity, observation: finding.observation, area: finding.area, confidence: finding.confidence },
        create: { logId: log.id, key: finding.key, label: finding.label, severity: finding.severity, observation: finding.observation, area: finding.area, confidence: finding.confidence },
      });
    }
  }

  const [analysisCount, logCount, baseline, savedUser] = await Promise.all([
    prisma.skinAnalysis.count({ where: { userId: user.id, id: { in: scans.map(scan => scan.id) } } }),
    prisma.skinProgressLog.count({ where: { progressId: demoProgress.id } }),
    prisma.skinProgressLog.findFirst({ where: { progressId: demoProgress.id, isBaseline: true }, select: { analysisId: true } }),
    prisma.user.findUnique({ where: { email: demoEmail }, select: { password: true, role: true } }),
  ]);
  if (analysisCount !== 4 || logCount !== 4 || baseline?.analysisId !== scans[0].id || !demoProgress.isDemo || savedUser?.role !== 'user' || !await bcrypt.compare(demoPassword, savedUser.password)) {
    throw new Error('Verifikasi seed demo gagal: periksa jumlah scan/log, baseline, flag demo, atau hash password.');
  }

  console.log('Demo seed selesai.');
  console.log(`Verifikasi: ${analysisCount} scan, ${logCount} log, baseline scan pertama, sesi DEMO, password bcrypt valid.`);
  console.log(`Email: ${demoEmail}`);
  console.log(`Password: ${demoPassword}`);
  console.log('Tidak ada foto yang dibuat atau diunggah.');
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => { await prisma.$disconnect(); await pool.end(); });
