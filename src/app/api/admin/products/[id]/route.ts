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
    const data = await request.json();
    const {
      name, brandId, categoryId, description, size, imageUrl, purchaseUrl, price,
      skinTypes, ingredientIds, bpomStatus, bpomNumber, bpomUrl, barcode
    } = data;
    const effectiveBpomStatus = bpomStatus || 'verified';
    const effectiveSkinTypes = Array.isArray(skinTypes) && skinTypes.length > 0 ? skinTypes : ['Normal'];

    if (!name || !brandId || !categoryId) {
      return NextResponse.json({ error: 'Field mandatory belum lengkap' }, { status: 400 });
    }

    if (typeof bpomNumber !== 'string' || !bpomNumber.trim()) {
      return NextResponse.json({ error: 'Nomor BPOM/NIE wajib diisi.' }, { status: 400 });
    }

    if (effectiveBpomStatus === 'verified' && (!bpomUrl || typeof bpomUrl !== 'string')) {
      return NextResponse.json({ error: 'Link BPOM wajib diisi jika status Terverifikasi.' }, { status: 400 });
    }

    // Gunakan transaction untuk update produk dan relasi
    const product = await prisma.$transaction(async (tx) => {
      // Clear old relations
      await tx.productIngredient.deleteMany({ where: { productId: id } });

      return await tx.product.update({
        where: { id },
        data: {
          barcode: barcode ? String(barcode).trim() : null,
          name: String(name).trim(),
          description: description || null,
          size: size || null,
          price: price ? Number(price) : null,
          imageUrl: imageUrl || null,
          purchaseUrl: purchaseUrl || null,
          skinTypes: effectiveSkinTypes,
          bpomStatus: effectiveBpomStatus,
          bpomNumber: bpomNumber.trim(),
          bpomUrl: effectiveBpomStatus === 'verified' ? bpomUrl : null,
          bpomVerifiedAt: effectiveBpomStatus === 'verified' ? new Date() : null,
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
  } catch (error: unknown) {
    console.error("Product update error:", error);
    return NextResponse.json({ error: 'Gagal memperbarui produk' }, { status: 500 });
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
    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Product delete error:", error);
    return NextResponse.json({ error: 'Gagal menghapus produk' }, { status: 500 });
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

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
    
    if (!product) return NextResponse.json({ error: 'Produk tidak ditemukan' }, { status: 404 });
    
    const benefitMap = new Map();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    product.ingredients.forEach((pi: any) => {
      if (pi.ingredient && pi.ingredient.benefits) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        pi.ingredient.benefits.forEach((ib: any) => {
          benefitMap.set(ib.benefit.id, { benefitId: ib.benefit.id, benefit: ib.benefit });
        });
      }
    });

    return NextResponse.json({
      ...product,
      benefits: Array.from(benefitMap.values())
    });
  } catch (error) {
    console.error("Product fetch error:", error);
    return NextResponse.json({ error: 'Gagal mengambil data produk' }, { status: 500 });
  }
}
