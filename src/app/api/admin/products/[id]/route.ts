import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const id = (await params).id;
    const data = await request.json();
    const {
      name, brandId, categoryId, description, size, imageUrl, purchaseUrl, price,
      skinTypes, ingredientIds, bpomStatus, bpomNumber, bpomUrl, barcode
    } = data;

    if (!name || !brandId || !categoryId || !skinTypes || !bpomStatus) {
      return NextResponse.json({ error: 'Field mandatory belum lengkap' }, { status: 400 });
    }

    if (bpomStatus === 'verified' && (!bpomNumber || !bpomUrl)) {
      return NextResponse.json({ error: 'Nomor BPOM dan URL BPOM wajib diisi jika status Verified' }, { status: 400 });
    }

    // Use transaction to update product and replace nested relations
    const product = await prisma.$transaction(async (tx) => {
      // Clear old relations
      await tx.productIngredient.deleteMany({ where: { productId: id } });

      return await tx.product.update({
        where: { id },
        data: {
          barcode: barcode || null,
          name,
          description: description || null,
          size: size || null,
          price: price ? Number(price) : null,
          imageUrl: imageUrl || null,
          purchaseUrl: purchaseUrl || null,
          skinTypes: skinTypes || [],
          bpomStatus,
          bpomNumber: bpomStatus === 'verified' ? bpomNumber : null,
          bpomUrl: bpomStatus === 'verified' ? bpomUrl : null,
          bpomVerifiedAt: bpomStatus === 'verified' ? new Date() : null,
          brandId,
          categoryId,
          ingredients: {
            create: (ingredientIds || []).map((iId: string) => ({
              ingredient: { connect: { id: iId } }
            }))
          }
        }
      });
    });

    return NextResponse.json(product);
  } catch (error: any) {
    console.error("Product update error:", error.message || error);
    return NextResponse.json({ error: 'Failed to update product' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const id = (await params).id;
    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete product' }, { status: 500 });
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const id = (await params).id;
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        brand: true,
        category: true,
        ingredients: { include: { ingredient: { include: { benefits: { include: { benefit: true } } } } } }
      }
    });
    
    if (!product) return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    
    const benefitMap = new Map();
    product.ingredients.forEach((pi: any) => {
      if (pi.ingredient && pi.ingredient.benefits) {
        pi.ingredient.benefits.forEach((ib: any) => {
          benefitMap.set(ib.benefit.id, { benefitId: ib.benefit.id, benefit: ib.benefit });
        });
      }
    });

    const mappedProduct = { ...product, benefits: Array.from(benefitMap.values()) };

    return NextResponse.json(mappedProduct);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch product' }, { status: 500 });
  }
}
