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
