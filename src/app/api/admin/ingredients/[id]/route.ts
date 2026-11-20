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
    const { name, description, benefitIds } = await request.json();

    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Nama ingredient wajib diisi' }, { status: 400 });
    }

    const trimmedName = name.trim();

    const existing = await prisma.ingredient.findFirst({
      where: {
        name: trimmedName,
        NOT: { id: id }
      }
    });

    if (existing) {
      return NextResponse.json({ error: 'Ingredient dengan nama ini sudah terdaftar' }, { status: 400 });
    }

    // Update ingredient and replace benefits
    const ingredient = await prisma.$transaction(async (tx) => {
      // Delete existing relations
      await tx.ingredientBenefit.deleteMany({
        where: { ingredientId: id }
      });
      
      // Update data and create new relations
      return await tx.ingredient.update({
        where: { id: id },
        data: {
          name: trimmedName,
          description: description ? String(description).trim() : null,
          benefits: {
            create: (benefitIds || []).map((bId: string) => ({
              benefit: { connect: { id: bId } }
            }))
          }
        },
        include: {
          benefits: {
            include: { benefit: true }
          }
        }
      });
    });

    const formatted = {
      ...ingredient,
      benefits: ingredient.benefits.map(b => b.benefit)
    };

    return NextResponse.json(formatted);
  } catch (error) {
    console.error('Failed to update ingredient:', error);
    return NextResponse.json({ error: 'Gagal memperbarui ingredient' }, { status: 500 });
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
    const usageCount = await prisma.productIngredient.count({
      where: { ingredientId: id }
    });

    if (usageCount > 0) {
      return NextResponse.json(
        { error: 'Ingredient tidak dapat dihapus karena masih digunakan oleh produk.' }, 
        { status: 400 }
      );
    }

    await prisma.ingredient.delete({
      where: { id: id }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete ingredient:', error);
    return NextResponse.json({ error: 'Gagal menghapus ingredient' }, { status: 500 });
  }
}
