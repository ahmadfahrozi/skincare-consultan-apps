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
      return NextResponse.json({ error: 'Nama kategori wajib diisi' }, { status: 400 });
    }

    const trimmedName = name.trim();

    const existing = await prisma.category.findFirst({
      where: {
        name: trimmedName,
        NOT: { id: id }
      }
    });

    if (existing) {
      return NextResponse.json({ error: 'Kategori dengan nama ini sudah terdaftar' }, { status: 400 });
    }

    const category = await prisma.category.update({
      where: { id: id },
      data: {
        name: trimmedName,
        description: description ? String(description).trim() : null
      }
    });

    return NextResponse.json(category);
  } catch (error) {
    console.error('Failed to update category:', error);
    return NextResponse.json({ error: 'Gagal memperbarui kategori' }, { status: 500 });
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
    
    const usageCount = await prisma.product.count({
      where: { categoryId: id }
    });

    if (usageCount > 0) {
      return NextResponse.json(
        { error: 'Kategori tidak dapat dihapus karena masih digunakan oleh produk.' }, 
        { status: 400 }
      );
    }

    await prisma.category.delete({
      where: { id: id }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete category:', error);
    return NextResponse.json({ error: 'Gagal menghapus kategori' }, { status: 500 });
  }
}
