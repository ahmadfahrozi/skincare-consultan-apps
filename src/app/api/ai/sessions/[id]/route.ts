import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;

    // Ambil sesi dengan verifikasi kepemilikan (Pencegahan IDOR)
    const session = await prisma.chatSession.findFirst({
      where: {
        id,
        userId: auth.user.id, // IDOR check: hanya pemilik sesi yang dapat mengakses
      },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            role: true,
            content: true,
            metadata: true,
            createdAt: true,
          }
        }
      }
    });

    if (!session) {
      return NextResponse.json(
        { error: 'Sesi konsultasi tidak ditemukan atau Anda tidak memiliki akses.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      session,
    });
  } catch (error) {
    console.error('Failed to get chat session:', error);
    return NextResponse.json(
      { error: 'Gagal mengambil data percakapan.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await params;

    // Periksa kepemilikan sebelum menghapus (Pencegahan IDOR)
    const session = await prisma.chatSession.findFirst({
      where: {
        id,
        userId: auth.user.id,
      }
    });

    if (!session) {
      return NextResponse.json(
        { error: 'Sesi konsultasi tidak ditemukan atau Anda tidak memiliki akses.' },
        { status: 404 }
      );
    }

    await prisma.chatSession.delete({
      where: { id }
    });

    return NextResponse.json({
      success: true,
      message: 'Sesi konsultasi berhasil dihapus.',
    });
  } catch (error) {
    console.error('Failed to delete chat session:', error);
    return NextResponse.json(
      { error: 'Gagal menghapus sesi percakapan.' },
      { status: 500 }
    );
  }
}

