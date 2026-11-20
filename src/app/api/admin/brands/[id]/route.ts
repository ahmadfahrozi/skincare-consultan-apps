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
    const { name, logoUrl } = await request.json();

    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Nama brand wajib diisi' }, { status: 400 });
    }

    const trimmedName = name.trim();

    // Check unique constraint excluding self
    const existing = await prisma.brand.findFirst({
      where: {
        name: trimmedName,
        NOT: { id: id }
      }
    });

    if (existing) {
      return NextResponse.json({ error: 'Brand dengan nama ini sudah terdaftar' }, { status: 400 });
    }

    const brand = await prisma.brand.update({
      where: { id: id },
      data: {
        name: trimmedName,
        logoUrl: logoUrl ? String(logoUrl).trim() : null
      }
    });

    return NextResponse.json(brand);
  } catch (error) {
    console.error('Failed to update brand:', error);
    return NextResponse.json({ error: 'Gagal memperbarui brand' }, { status: 500 });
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
    
    // Check if used by any product
    const usageCount = await prisma.product.count({
      where: { brandId: id }
    });

    if (usageCount > 0) {
      return NextResponse.json(
        { error: 'Brand tidak dapat dihapus karena masih digunakan oleh produk.' }, 
        { status: 400 }
      );
    }

    await prisma.brand.delete({
      where: { id: id }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete brand:', error);
    return NextResponse.json({ error: 'Gagal menghapus brand' }, { status: 500 });
  }
}
