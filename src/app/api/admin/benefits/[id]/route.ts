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

    const existing = await prisma.benefit.findFirst({
      where: {
        name: name.trim(),
        NOT: { id: id }
      }
    });

    if (existing) {
      return NextResponse.json({ error: 'Benefit with this name already exists' }, { status: 400 });
    }

    const benefit = await prisma.benefit.update({
      where: { id: id },
      data: {
        name: name.trim(),
        description: description || null
      }
    });

    return NextResponse.json(benefit);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update benefit' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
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
    return NextResponse.json({ error: 'Failed to delete benefit' }, { status: 500 });
  }
}
