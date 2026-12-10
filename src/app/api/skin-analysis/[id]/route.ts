import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';

/**
 * GET /api/skin-analysis/[id]
 * Mengambil detail analisis kulit tertentu dengan verifikasi kepemilikan (Anti-IDOR).
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;

    const analysis = await prisma.skinAnalysis.findFirst({
      where: {
        id,
        userId: auth.user.id, // Verifikasi kepemilikan ketat (Anti-IDOR)
      },
      include: { progressLog: { select: { id: true, progressId: true, photo: { select: { id: true } } } } },
    });

    if (!analysis) {
      return NextResponse.json(
        { error: 'Data analisis kulit tidak ditemukan atau Anda tidak memiliki akses.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      analysis,
    });
  } catch (error) {
    console.error('Failed to get skin analysis detail:', error);
    return NextResponse.json(
      { error: 'Gagal mengambil detail analisis kulit.' },
      { status: 500 }
    );
  }
}

/** Save the private, user-owned SkinCheck workflow inside the existing JSON column. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser(request);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const { id } = await params;
    const body = await request.json().catch(() => null);
    if (!body?.workflow || typeof body.workflow !== 'object' || Array.isArray(body.workflow)) {
      return NextResponse.json({ error: 'Data workflow tidak valid.' }, { status: 400 });
    }
    const encoded = JSON.stringify(body.workflow);
    if (encoded.length > 100_000) return NextResponse.json({ error: 'Data terlalu besar.' }, { status: 413 });
    const existing = await prisma.skinAnalysis.findFirst({ where: { id, userId: auth.user.id } });
    if (!existing) return NextResponse.json({ error: 'Data analisis tidak ditemukan.' }, { status: 404 });
    const previous = existing.analysisResult && typeof existing.analysisResult === 'object' && !Array.isArray(existing.analysisResult)
      ? existing.analysisResult as Record<string, unknown> : {};
    const updated = await prisma.skinAnalysis.update({
      where: { id },
      data: { analysisResult: { ...previous, workflow: body.workflow } as object },
      select: { id: true, updatedAt: true },
    });
    return NextResponse.json({ success: true, analysis: updated });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error(`[SkinAnalysis] Gagal menyimpan progres: ${detail}`);
    return NextResponse.json({ error: process.env.NODE_ENV === 'development' ? `Gagal menyimpan progres: ${detail}` : 'Gagal menyimpan progres analisis.' }, { status: 500 });
  }
}

/**
 * DELETE /api/skin-analysis/[id]
 * Menghapus riwayat analisis kulit tertentu dengan verifikasi kepemilikan (Anti-IDOR).
 */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;

    // Periksa kepemilikan terlebih dahulu
    const existing = await prisma.skinAnalysis.findFirst({
      where: {
        id,
        userId: auth.user.id,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: 'Data analisis tidak ditemukan atau Anda tidak memiliki akses.' },
        { status: 404 }
      );
    }

    await prisma.skinAnalysis.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: 'Riwayat analisis kulit berhasil dihapus.',
    });
  } catch (error) {
    console.error('Failed to delete skin analysis:', error);
    return NextResponse.json(
      { error: 'Gagal menghapus riwayat analisis kulit.' },
      { status: 500 }
    );
  }
}
