import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const { id } = await params;
    const progress = await prisma.skinProgress.findFirst({
      where: { id, userId: auth.user.id },
      include: { logs: { orderBy: { checkedAt: 'asc' }, include: { findings: true, productsUsed: { orderBy: [{ timeOfDay: 'asc' }, { position: 'asc' }] }, photo: { select: { id: true, mimeType: true } } } } },
    });
    if (!progress) return NextResponse.json({ error: 'Sesi progres tidak ditemukan.' }, { status: 404 });
    return NextResponse.json({ success: true, progress });
  } catch (error) {
    console.error('[SkinProgress] Gagal memuat detail:', error);
    return NextResponse.json({ error: 'Gagal memuat detail Skin Progress.' }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(request);
  if (auth.errorResponse) return auth.errorResponse;
  const body = await request.json().catch(() => null) as { status?: unknown } | null;
  if (body?.status !== 'completed' && body?.status !== 'active') return NextResponse.json({ error: 'Status progres tidak valid.' }, { status: 400 });
  try {
    const { id } = await params;
    const existing = await prisma.skinProgress.findFirst({ where: { id, userId: auth.user.id }, select: { id: true } });
    if (!existing) return NextResponse.json({ error: 'Sesi progres tidak ditemukan.' }, { status: 404 });
    const progress = await prisma.skinProgress.update({
      where: { id }, data: { status: body.status, completedAt: body.status === 'completed' ? new Date() : null },
      select: { id: true, status: true, completedAt: true },
    });
    return NextResponse.json({ success: true, progress });
  } catch (error) {
    console.error('[SkinProgress] Gagal memperbarui status:', error);
    return NextResponse.json({ error: 'Gagal memperbarui sesi progres.' }, { status: 500 });
  }
}
