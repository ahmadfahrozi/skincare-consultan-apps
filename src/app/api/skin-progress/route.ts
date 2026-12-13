import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { getProgressFindings, jakartaDateFromKey, jakartaDateKey, parsePhotoQuality, parseProgressPhoto } from '@/lib/skinProgress';

function getRecord(value: unknown) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export async function GET(request: Request) {
  const auth = await requireUser(request);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const progress = await prisma.skinProgress.findMany({
      where: { userId: auth.user.id }, orderBy: { startedAt: 'desc' },
      include: { logs: { orderBy: { checkedAt: 'asc' }, include: { findings: true, productsUsed: { orderBy: [{ timeOfDay: 'asc' }, { position: 'asc' }] }, photo: { select: { id: true } } } } },
    });
    return NextResponse.json({ success: true, progress });
  } catch (error) {
    console.error('[SkinProgress] Gagal memuat dashboard:', error);
    return NextResponse.json({ error: 'Gagal memuat Skin Progress.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (auth.errorResponse) return auth.errorResponse;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body || typeof body.analysisId !== 'string') return NextResponse.json({ error: 'Hasil scan baseline tidak valid.' }, { status: 400 });
  let photo: ReturnType<typeof parseProgressPhoto>;
  let photoQuality: ReturnType<typeof parsePhotoQuality>;
  try { photo = parseProgressPhoto(body); photoQuality = parsePhotoQuality(body.photoQuality); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Foto tidak valid.' }, { status: 400 }); }

  try {
    const analysis = await prisma.skinAnalysis.findFirst({ where: { id: body.analysisId, userId: auth.user.id } });
    if (!analysis) return NextResponse.json({ error: 'Hasil scan tidak ditemukan di akun Anda.' }, { status: 404 });
    const existing = await prisma.skinProgressLog.findUnique({ where: { analysisId: analysis.id }, select: { progressId: true } });
    if (existing) return NextResponse.json({ error: 'Hasil scan ini sudah dipakai untuk memulai Skin Progress.', progressId: existing.progressId }, { status: 409 });
    const result = getRecord(analysis.analysisResult);
    const demo = getRecord(result.demo);
    const findings = getProgressFindings(result);
    const entryDateKey = jakartaDateKey(analysis.createdAt);
    const created = await prisma.skinProgress.create({
      data: {
        userId: auth.user.id, isDemo: demo.isSimulated === true, startedAt: analysis.createdAt,
        logs: { create: {
          analysisId: analysis.id, isBaseline: true, checkedAt: analysis.createdAt,
          entryDate: jakartaDateFromKey(entryDateKey), source: 'baseline',
          estimatedSkinType: analysis.estimatedSkinType,
          confidence: analysis.confidence, overallSummary: analysis.overallSummary,
          ...(photoQuality ? { photoQuality } : {}),
          findings: { create: findings },
          ...(photo ? { photo: { create: photo } } : {}),
        } },
      },
      include: { logs: { include: { findings: true, photo: { select: { id: true, mimeType: true } } } } },
    });
    return NextResponse.json({ success: true, progress: created }, { status: 201 });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') {
      return NextResponse.json({ error: 'Hasil scan ini sudah ditambahkan ke Skin Progress.' }, { status: 409 });
    }
    console.error('[SkinProgress] Gagal membuat sesi:', error);
    return NextResponse.json({ error: 'Gagal memulai Skin Progress.' }, { status: 500 });
  }
}
