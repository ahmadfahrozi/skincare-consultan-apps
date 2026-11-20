import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';

export async function GET(request: Request) {
  const auth = await requireUser(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const sessions = await prisma.chatSession.findMany({
      where: { userId: auth.user.id },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        title: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: { messages: true }
        }
      }
    });

    return NextResponse.json({
      success: true,
      sessions,
    });
  } catch (error) {
    console.error('Failed to fetch chat sessions:', error);
    return NextResponse.json(
      { error: 'Gagal mengambil riwayat sesi konsultasi.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json().catch(() => ({}));
    const title = (body.title && typeof body.title === 'string') 
      ? body.title.trim().slice(0, 60) 
      : 'Konsultasi Baru';

    const newSession = await prisma.chatSession.create({
      data: {
        userId: auth.user.id,
        title,
      },
      select: {
        id: true,
        title: true,
        createdAt: true,
        updatedAt: true,
      }
    });

    return NextResponse.json({
      success: true,
      session: newSession,
    }, { status: 201 });
  } catch (error) {
    console.error('Failed to create chat session:', error);
    return NextResponse.json(
      { error: 'Gagal membuat sesi konsultasi baru.' },
      { status: 500 }
    );
  }
}

