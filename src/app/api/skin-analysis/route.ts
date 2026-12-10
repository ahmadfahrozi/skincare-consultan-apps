import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';

/**
 * GET /api/skin-analysis
 * Mengambil seluruh riwayat analisis kulit milik pengguna yang sedang login.
 */
export async function GET(request: Request) {
  const auth = await requireUser(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const analyses = await prisma.skinAnalysis.findMany({
      where: {
        userId: auth.user.id,
      },
      orderBy: {
        createdAt: 'desc',
      },
      select: {
        id: true,
        estimatedSkinType: true,
        confidence: true,
        overallSummary: true,
        analysisResult: true,
        recommendedProducts: true,
        progressLog: {
          select: {
            id: true,
            progressId: true,
            photo: { select: { id: true } },
            progress: { select: { id: true, status: true, startedAt: true, isDemo: true } },
          },
        },
        createdAt: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      analyses,
    });
  } catch (error) {
    console.error('Failed to fetch user skin analyses:', error);
    return NextResponse.json(
      { error: 'Gagal memuat riwayat analisis kulit.' },
      { status: 500 }
    );
  }
}
