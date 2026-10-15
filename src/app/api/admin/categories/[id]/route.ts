import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const id = (await params).id;
    const { name, description } = await request.json();

    if (!name || typeof name !== 'string') {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    const existing = await prisma.category.findFirst({
      where: {
        name: name.trim(),
        NOT: { id: id }
      }
    });

    if (existing) {
      return NextResponse.json({ error: 'Category with this name already exists' }, { status: 400 });
    }

    const category = await prisma.category.update({
      where: { id: id },
      data: {
        name: name.trim(),
        description: description || null
      }
    });

    return NextResponse.json(category);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update category' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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
    return NextResponse.json({ error: 'Failed to delete category' }, { status: 500 });
  }
}
