import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const brandId = searchParams.get('brand');
    const categoryId = searchParams.get('category');
    const ingredientId = searchParams.get('ingredient');
    const benefitId = searchParams.get('benefit');
    const sort = searchParams.get('sort') || 'desc';
    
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
    if (benefitId) whereClause.ingredients = { ...whereClause.ingredients, some: { ...whereClause.ingredients?.some, ingredient: { benefits: { some: { benefitId } } } } };
    
    const page = parseInt(searchParams.get('page') || '1');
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

    const mappedProducts = products.map((p: any) => {
      const benefitMap = new Map();
      p.ingredients.forEach((pi: any) => {
        if (pi.ingredient && pi.ingredient.benefits) {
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
    return NextResponse.json({ error: 'Failed to fetch products' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const data = await request.json();
    const {
      name, brandId, categoryId, description, size, imageUrl, purchaseUrl, price,
      skinTypes, ingredientIds, bpomStatus, bpomNumber, bpomUrl
    } = data;

    if (!name || !brandId || !categoryId || !skinTypes || !bpomStatus) {
      return NextResponse.json({ error: 'Field mandatory belum lengkap' }, { status: 400 });
    }

    if (bpomStatus === 'verified' && (!bpomNumber || !bpomUrl)) {
      return NextResponse.json({ error: 'Nomor BPOM dan URL BPOM wajib diisi jika status Verified' }, { status: 400 });
    }

    // Use provided barcode or null
    const barcode = data.barcode || null;

    // Create product
    const product = await prisma.product.create({
      data: {
        barcode,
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
  } catch (error: any) {
    console.error("Product creation error:", error.message || error);
    return NextResponse.json({ error: 'Failed to create product' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { ids } = await request.json();

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: 'No IDs provided' }, { status: 400 });
    }

    await prisma.product.deleteMany({
      where: {
        id: { in: ids }
      }
    });

    return NextResponse.json({ success: true, count: ids.length });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete products' }, { status: 500 });
  }
}
