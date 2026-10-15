import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const id = (await params).id;
    const { name, logoUrl } = await request.json();

    if (!name || typeof name !== 'string') {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    // Check unique constraint excluding self
    const existing = await prisma.brand.findFirst({
      where: {
        name: name.trim(),
        NOT: { id: id }
      }
    });

    if (existing) {
      return NextResponse.json({ error: 'Brand with this name already exists' }, { status: 400 });
    }

    const brand = await prisma.brand.update({
      where: { id: id },
      data: {
        name: name.trim(),
        logoUrl: logoUrl || null
      }
    });

    return NextResponse.json(brand);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update brand' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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
    return NextResponse.json({ error: 'Failed to delete brand' }, { status: 500 });
  }
}
