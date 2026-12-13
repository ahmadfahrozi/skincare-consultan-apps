import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import {
  boundedNote,
  getProgressFindings,
  jakartaDateFromKey,
  jakartaDateKey,
  normalizeRoutine,
  parsePhotoQuality,
  parseProgressPhoto,
  PROGRESS_TIME_PERIODS,
} from '@/lib/skinProgress';

const record = (value: unknown) => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const stringValue = (value: unknown, max = 500) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const dateValue = (value: unknown) => {
  const key = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : jakartaDateKey();
  const date = jakartaDateFromKey(key);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== key) throw new Error('Tanggal pemeriksaan tidak valid.');
  return { key, date };
};

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request);
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await params;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: 'Data pemeriksaan tidak valid.' }, { status: 400 });

  const report = record(body.report);
  const analysisSnapshot = record(body.analysisSnapshot);
  const usesSavedAnalysis = typeof body.analysisId === 'string';
  if (!usesSavedAnalysis && (analysisSnapshot.isValidFace !== true || !Array.isArray(analysisSnapshot.findings))) {
    return NextResponse.json({ error: 'Analisis foto belum tersedia atau wajah tidak tervalidasi.' }, { status: 400 });
  }

  let photo: ReturnType<typeof parseProgressPhoto>;
  let photoQuality: ReturnType<typeof parsePhotoQuality>;
  let nextRoutine: Prisma.InputJsonValue | typeof Prisma.DbNull = Prisma.DbNull;
  try {
    photo = parseProgressPhoto(body);
    photoQuality = parsePhotoQuality(body.photoQuality);
    if (body.nextRoutine && typeof body.nextRoutine === 'object') nextRoutine = normalizeRoutine(body.nextRoutine) as unknown as Prisma.InputJsonValue;
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Data pemeriksaan tidak valid.' }, { status: 400 });
  }

  const selectedFindings = Array.isArray(body.findings) ? body.findings : analysisSnapshot.findings;
  const findings = getProgressFindings({ findings: selectedFindings });
  const rawProducts = Array.isArray(body.productsUsed) ? body.productsUsed.slice(0, 36) : [];
  const products = rawProducts.flatMap((item, index) => {
    const product = record(item); const name = stringValue(product.name, 140); const timeOfDay = stringValue(product.timeOfDay, 20);
    if (!name || !PROGRESS_TIME_PERIODS.includes(timeOfDay as typeof PROGRESS_TIME_PERIODS[number])) return [];
    return [{
      productId: typeof product.productId === 'string' ? product.productId : null,
      name,
      brand: stringValue(product.brand, 100) || null,
      category: stringValue(product.category, 100) || null,
      timeOfDay,
      position: Number.isInteger(product.position) ? Math.max(0, Number(product.position)) : index,
      isCustom: product.isCustom === true || typeof product.productId !== 'string',
    }];
  });
  const feltConcerns = Array.isArray(report.feltConcerns) ? report.feltConcerns.filter((item): item is string => typeof item === 'string').slice(0, 12).map(item => item.slice(0, 80)) : [];

  try {
    const progress = await prisma.skinProgress.findFirst({ where: { id, userId: auth.user.id }, select: { id: true, status: true } });
    if (!progress) return NextResponse.json({ error: 'Sesi progres tidak ditemukan.' }, { status: 404 });
    if (progress.status !== 'active') return NextResponse.json({ error: 'Sesi progres ini sudah selesai.' }, { status: 409 });

    let analysis = null;
    if (usesSavedAnalysis) {
      analysis = await prisma.skinAnalysis.findFirst({ where: { id: String(body.analysisId), userId: auth.user.id } });
      if (!analysis) return NextResponse.json({ error: 'Hasil scan tidak ditemukan di akun Anda.' }, { status: 404 });
    }

    // Pemeriksaan dari Face Scan memakai tanggal foto/analisisnya sendiri agar riwayat tetap kronologis.
    let entryDate: { key: string; date: Date };
    try { entryDate = dateValue(body.entryDate ?? (analysis ? jakartaDateKey(analysis.createdAt) : undefined)); }
    catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Tanggal pemeriksaan tidak valid.' }, { status: 400 }); }
    const checkedAt = analysis && entryDate.key === jakartaDateKey(analysis.createdAt) ? analysis.createdAt : new Date();

    const productIds = [...new Set(products.map(product => product.productId).filter((productId): productId is string => Boolean(productId)))];
    if (productIds.length) {
      const allowedProducts = await prisma.product.findMany({ where: { id: { in: productIds } }, include: { brand: true, category: true } });
      if (allowedProducts.length !== productIds.length) return NextResponse.json({ error: 'Ada produk yang tidak ditemukan di katalog.' }, { status: 400 });
      const catalogById = new Map(allowedProducts.map(product => [product.id, product]));
      for (const product of products) {
        if (!product.productId) continue;
        const catalogProduct = catalogById.get(product.productId);
        if (!catalogProduct) continue;
        product.name = catalogProduct.name;
        product.brand = catalogProduct.brand.name;
        product.category = catalogProduct.category.name;
        product.isCustom = false;
      }
    }
    if (analysis) {
      const linkedLog = await prisma.skinProgressLog.findUnique({ where: { analysisId: analysis.id }, select: { id: true, progressId: true } });
      if (linkedLog && linkedLog.progressId !== progress.id) return NextResponse.json({ error: 'Scan ini sudah dipakai di sesi progres lain.' }, { status: 409 });
    }
    const sameDay = await prisma.skinProgressLog.findFirst({ where: { progressId: progress.id, entryDate: entryDate.date }, select: { id: true, analysisId: true, isBaseline: true } });
    if (sameDay && body.replaceToday !== true) return NextResponse.json({ error: 'Kamu sudah memiliki pemeriksaan hari ini.', sameDay: true }, { status: 409 });
    if (analysis) {
      const alreadyUsed = await prisma.skinProgressLog.findUnique({ where: { analysisId: analysis.id }, select: { id: true } });
      if (alreadyUsed && alreadyUsed.id !== sameDay?.id) return NextResponse.json({ error: 'Scan ini sudah digunakan dalam pemeriksaan Skin Progress lain.', duplicateScan: true }, { status: 409 });
    }

    const result = await prisma.$transaction(async tx => {
      const savedAnalysis = analysis || await tx.skinAnalysis.create({ data: {
        userId: auth.user.id,
        estimatedSkinType: stringValue(analysisSnapshot.estimatedSkinType, 40) || 'Unknown',
        confidence: stringValue(analysisSnapshot.confidence, 20) || 'Low',
        overallSummary: stringValue(analysisSnapshot.overallSummary, 2000) || 'Ringkasan visual tidak tersedia.',
        analysisResult: analysisSnapshot as Prisma.InputJsonValue,
        recommendedProducts: Prisma.DbNull,
      } });
      const values = {
        analysisId: savedAnalysis.id,
        isBaseline: sameDay?.isBaseline ?? false,
        checkedAt,
        entryDate: entryDate.date,
        source: body.source === 'face_scan' || analysis ? 'face_scan' : 'update',
        estimatedSkinType: savedAnalysis.estimatedSkinType,
        confidence: savedAnalysis.confidence,
        overallSummary: stringValue(body.overallSummary, 2000) || savedAnalysis.overallSummary,
        feltConcerns,
        feltCondition: boundedNote(report.feltCondition),
        selfTrend: stringValue(report.selfTrend, 30) || null,
        reaction: boundedNote(report.reaction),
        additionalNote: boundedNote(report.additionalNote),
        routineUsed: products.map(product => `${product.timeOfDay}: ${product.name}`).join('\n') || null,
        aiEvaluation: boundedNote(body.aiEvaluation),
        productEvaluation: boundedNote(body.productEvaluation),
        nextRoutine,
        ...(photoQuality ? { photoQuality } : {}),
      };
      let log;
      if (sameDay) {
        if (sameDay.analysisId && sameDay.analysisId !== savedAnalysis.id) {
          await tx.skinProgressLog.update({ where: { id: sameDay.id }, data: { analysisId: null } });
        }
        await tx.skinProgressFinding.deleteMany({ where: { logId: sameDay.id } });
        await tx.skinProgressProduct.deleteMany({ where: { logId: sameDay.id } });
        if (!photo) await tx.skinProgressPhoto.deleteMany({ where: { logId: sameDay.id } });
        log = await tx.skinProgressLog.update({ where: { id: sameDay.id }, data: {
          ...values, findings: { create: findings }, productsUsed: { create: products },
          ...(photo ? { photo: { upsert: { create: photo, update: photo } } } : {}),
        }, include: { findings: true, productsUsed: true, photo: { select: { id: true } } } });
      } else {
        log = await tx.skinProgressLog.create({ data: {
          progressId: progress.id, ...values,
          findings: { create: findings }, productsUsed: { create: products },
          ...(photo ? { photo: { create: photo } } : {}),
        }, include: { findings: true, productsUsed: true, photo: { select: { id: true } } } });
      }
      return log;
    });
    return NextResponse.json({ success: true, log: result, replaced: Boolean(sameDay) }, { status: sameDay ? 200 : 201 });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') return NextResponse.json({ error: 'Sudah ada satu pemeriksaan untuk sesi dan tanggal ini.', sameDay: true }, { status: 409 });
    console.error('[SkinProgress] Gagal menyimpan pemeriksaan:', error);
    return NextResponse.json({ error: 'Gagal menyimpan pemeriksaan progres.' }, { status: 500 });
  }
}
