import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const id = (await params).id;
    const { name, description } = await request.json();

    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Nama benefit wajib diisi' }, { status: 400 });
    }

    const trimmedName = name.trim();

    const existing = await prisma.benefit.findFirst({
      where: {
        name: trimmedName,
        NOT: { id: id }
      }
    });

    if (existing) {
      return NextResponse.json({ error: 'Benefit dengan nama ini sudah terdaftar' }, { status: 400 });
    }

    const benefit = await prisma.benefit.update({
      where: { id: id },
      data: {
        name: trimmedName,
        description: description ? String(description).trim() : null
      }
    });

    return NextResponse.json(benefit);
  } catch (error) {
    console.error('Failed to update benefit:', error);
    return NextResponse.json({ error: 'Gagal memperbarui benefit' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const id = (await params).id;
    
    const ingredientUsage = await prisma.ingredientBenefit.count({
      where: { benefitId: id }
    });

    if (ingredientUsage > 0) {
      return NextResponse.json(
        { error: 'Benefit tidak dapat dihapus karena masih digunakan oleh ingredient.' }, 
        { status: 400 }
      );
    }

    await prisma.benefit.delete({
      where: { id: id }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete benefit:', error);
    return NextResponse.json({ error: 'Gagal menghapus benefit' }, { status: 500 });
  }
}
