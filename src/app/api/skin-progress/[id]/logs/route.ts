import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { boundedNote, getProgressFindings, parseProgressPhoto } from '@/lib/skinProgress';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request);
  if (auth.errorResponse) return auth.errorResponse;
  const { id } = await params;
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body || typeof body.analysisId !== 'string') return NextResponse.json({ error: 'Hasil pemeriksaan tidak valid.' }, { status: 400 });
  let photo: ReturnType<typeof parseProgressPhoto>;
  try { photo = parseProgressPhoto(body); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Foto tidak valid.' }, { status: 400 }); }
  try {
    const progress = await prisma.skinProgress.findFirst({ where: { id, userId: auth.user.id }, select: { id: true, status: true } });
    if (!progress) return NextResponse.json({ error: 'Sesi progres tidak ditemukan.' }, { status: 404 });
    if (progress.status !== 'active') return NextResponse.json({ error: 'Sesi progres ini sudah selesai.' }, { status: 409 });
    const analysis = await prisma.skinAnalysis.findFirst({ where: { id: body.analysisId, userId: auth.user.id } });
    if (!analysis) return NextResponse.json({ error: 'Hasil scan tidak ditemukan di akun Anda.' }, { status: 404 });
    const result = analysis.analysisResult as unknown as Record<string, unknown>;
    const created = await prisma.skinProgressLog.create({
      data: {
        progressId: progress.id, analysisId: analysis.id, estimatedSkinType: analysis.estimatedSkinType,
        confidence: analysis.confidence, overallSummary: analysis.overallSummary,
        routineUsed: boundedNote(body.routineUsed), newProducts: boundedNote(body.newProducts),
        reaction: boundedNote(body.reaction), additionalNote: boundedNote(body.additionalNote),
        findings: { create: getProgressFindings(result) },
        ...(photo ? { photo: { create: photo } } : {}),
      },
      include: { findings: true, photo: { select: { id: true } } },
    });
    return NextResponse.json({ success: true, log: created }, { status: 201 });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') return NextResponse.json({ error: 'Hasil scan ini sudah ditambahkan ke Skin Progress.' }, { status: 409 });
    console.error('[SkinProgress] Gagal menambahkan pemeriksaan:', error);
    return NextResponse.json({ error: 'Gagal menyimpan pemeriksaan progres.' }, { status: 500 });
  }
}
