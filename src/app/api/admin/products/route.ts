import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const brandId = searchParams.get('brand');
    const categoryId = searchParams.get('category');
    const ingredientId = searchParams.get('ingredient');
    const benefitId = searchParams.get('benefit');
    const sort = searchParams.get('sort') || 'desc';
    
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const whereClause: any = {};
    if (search) {
      whereClause.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { barcode: { contains: search, mode: 'insensitive' } },
        { brand: { name: { contains: search, mode: 'insensitive' } } }
      ];
    }
    if (brandId) whereClause.brandId = brandId;
    if (categoryId) whereClause.categoryId = categoryId;
    if (ingredientId) whereClause.ingredients = { some: { ingredientId } };
    if (benefitId) {
      whereClause.ingredients = {
        ...whereClause.ingredients,
        some: {
          ...whereClause.ingredients?.some,
          ingredient: { benefits: { some: { benefitId } } }
        }
      };
    }
    
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = 10;
    const skip = (page - 1) * limit;

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where: Object.keys(whereClause).length > 0 ? whereClause : undefined,
        skip,
        take: limit,
        include: {
          brand: true,
          category: true,
          ingredients: { include: { ingredient: { include: { benefits: { include: { benefit: true } } } } } }
        },
        orderBy: { createdAt: sort === 'asc' ? 'asc' : 'desc' }
      }),
      prisma.product.count({
        where: Object.keys(whereClause).length > 0 ? whereClause : undefined
      })
    ]);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mappedProducts = products.map((p: any) => {
      const benefitMap = new Map();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      p.ingredients.forEach((pi: any) => {
        if (pi.ingredient && pi.ingredient.benefits) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          pi.ingredient.benefits.forEach((ib: any) => {
            benefitMap.set(ib.benefit.id, { benefitId: ib.benefit.id, benefit: ib.benefit });
          });
        }
      });
      return { ...p, benefits: Array.from(benefitMap.values()) };
    });

    return NextResponse.json({
      data: mappedProducts,
      total,
      page,
      totalPages: Math.ceil(total / limit)
    });
  } catch (error) {
    console.error('Failed to fetch admin products:', error);
    return NextResponse.json({ error: 'Gagal mengambil data produk' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const data = await request.json();
    const {
      name, brandId, categoryId, description, size, imageUrl, purchaseUrl, price,
      skinTypes, ingredientIds, bpomStatus, bpomNumber, bpomUrl
    } = data;
    const effectiveBpomStatus = bpomStatus || 'verified';
    const effectiveSkinTypes = Array.isArray(skinTypes) && skinTypes.length > 0 ? skinTypes : ['Normal'];

    if (!name || typeof name !== 'string' || !brandId || !categoryId) {
      return NextResponse.json({ error: 'Field mandatory (nama, brand, kategori, skin types, status BPOM) belum lengkap' }, { status: 400 });
    }

    if (typeof bpomNumber !== 'string' || !bpomNumber.trim()) {
      return NextResponse.json({ error: 'Nomor BPOM/NIE wajib diisi.' }, { status: 400 });
    }

    if (effectiveBpomStatus === 'verified' && (!bpomUrl || typeof bpomUrl !== 'string')) {
      return NextResponse.json({ error: 'Link BPOM wajib diisi jika status Terverifikasi.' }, { status: 400 });
    }

    const barcode = data.barcode ? String(data.barcode).trim() : null;

    // Buat produk baru
    const product = await prisma.product.create({
      data: {
        barcode,
        name: name.trim(),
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
        brand: { connect: { id: brandId } },
        category: { connect: { id: categoryId } },
        ingredients: {
          create: (ingredientIds || []).map((id: string) => ({
            ingredient: { connect: { id } }
          }))
        }
      }
    });

    return NextResponse.json(product, { status: 201 });
  } catch (error: unknown) {
    console.error("Product creation error:", error);
    return NextResponse.json({ error: 'Gagal menambahkan produk baru' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { ids } = await request.json();

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: 'Daftar ID produk tidak diberikan' }, { status: 400 });
    }

    await prisma.product.deleteMany({
      where: {
        id: { in: ids }
      }
    });

    return NextResponse.json({ success: true, count: ids.length });
  } catch (error) {
    console.error('Failed to delete products:', error);
    return NextResponse.json({ error: 'Gagal menghapus produk' }, { status: 500 });
  }
}
