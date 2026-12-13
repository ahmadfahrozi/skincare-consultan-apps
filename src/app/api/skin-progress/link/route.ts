import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { getProgressFindings, jakartaDateFromKey, jakartaDateKey } from '@/lib/skinProgress';

export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (auth.errorResponse) return auth.errorResponse;
  const body = await request.json().catch(() => null) as { analysisId?: unknown; progressId?: unknown } | null;
  if (!body || typeof body.analysisId !== 'string' || (body.progressId !== undefined && typeof body.progressId !== 'string')) {
    return NextResponse.json({ error: 'Pilih hasil scan dan sesi progres yang valid.' }, { status: 400 });
  }
  try {
    const analysis = await prisma.skinAnalysis.findFirst({ where: { id: body.analysisId, userId: auth.user.id } });
    if (!analysis) return NextResponse.json({ error: 'Hasil scan tidak ditemukan di akun Anda.' }, { status: 404 });
    const alreadyLinked = await prisma.skinProgressLog.findUnique({ where: { analysisId: analysis.id }, select: { progressId: true } });
    if (alreadyLinked) return NextResponse.json({ error: 'Hasil scan ini sudah masuk ke sesi Skin Progress.', progressId: alreadyLinked.progressId }, { status: 409 });
    const analysisResult = analysis.analysisResult as unknown as Record<string, unknown>;
    const demo = analysisResult.demo && typeof analysisResult.demo === 'object' ? analysisResult.demo as Record<string, unknown> : {};
    const isDemo = demo.isSimulated === true;
    const findingData = getProgressFindings(analysisResult);
    const entryDateKey = jakartaDateKey(analysis.createdAt);
    const entryDate = jakartaDateFromKey(entryDateKey);

    if (typeof body.progressId === 'string') {
      const progress = await prisma.skinProgress.findFirst({ where: { id: body.progressId, userId: auth.user.id }, select: { id: true, status: true } });
      if (!progress) return NextResponse.json({ error: 'Sesi Skin Progress tidak ditemukan di akun Anda.' }, { status: 404 });
      if (progress.status !== 'active') return NextResponse.json({ error: 'Pilih sesi progres yang masih aktif.' }, { status: 409 });
      const log = await prisma.skinProgressLog.create({ data: {
        progressId: progress.id, analysisId: analysis.id, isBaseline: false, checkedAt: analysis.createdAt,
        entryDate, source: 'face_scan',
        estimatedSkinType: analysis.estimatedSkinType, confidence: analysis.confidence, overallSummary: analysis.overallSummary,
        findings: { create: findingData },
      } });
      return NextResponse.json({ success: true, progressId: progress.id, logId: log.id }, { status: 201 });
    }

    const progress = await prisma.skinProgress.create({ data: {
      userId: auth.user.id, status: 'active', isDemo, startedAt: analysis.createdAt,
      logs: { create: {
        analysisId: analysis.id, isBaseline: true, checkedAt: analysis.createdAt,
        entryDate, source: 'baseline',
        estimatedSkinType: analysis.estimatedSkinType, confidence: analysis.confidence, overallSummary: analysis.overallSummary,
        findings: { create: findingData },
      } },
    }, select: { id: true } });
    return NextResponse.json({ success: true, progressId: progress.id }, { status: 201 });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') return NextResponse.json({ error: 'Hasil scan ini sudah masuk ke Skin Progress.' }, { status: 409 });
    console.error('[SkinProgress] Gagal menghubungkan scan:', error);
    return NextResponse.json({ error: 'Gagal menghubungkan hasil scan ke Skin Progress.' }, { status: 500 });
  }
}
