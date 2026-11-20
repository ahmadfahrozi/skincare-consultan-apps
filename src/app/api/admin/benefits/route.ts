import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limitParam = searchParams.get('limit');
    const limit = limitParam === 'all' ? -1 : parseInt(limitParam || '10', 10);

    const allBenefits = await prisma.benefit.findMany({
      orderBy: { createdAt: 'desc' }
    });

    // Calculate product count for all benefits
    const benefitsWithCount = await Promise.all(allBenefits.map(async (b) => {
      const productCount = await prisma.product.count({
        where: { ingredients: { some: { ingredient: { benefits: { some: { benefitId: b.id } } } } } }
      });
      return { ...b, _count: { products: productCount } };
    }));

    // Sort by product count desc
    benefitsWithCount.sort((a, b) => b._count.products - a._count.products);

    const total = benefitsWithCount.length;
    let data = benefitsWithCount;
    if (limit !== -1) {
      const skip = (page - 1) * limit;
      data = benefitsWithCount.slice(skip, skip + limit);
    }

    return NextResponse.json({
      data,
      total,
      page,
      totalPages: limit === -1 ? 1 : Math.ceil(total / limit)
    });
  } catch (error) {
    console.error('Failed to fetch benefits:', error);
    return NextResponse.json({ error: 'Gagal mengambil data benefit' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { name, description } = await request.json();

    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Nama benefit wajib diisi' }, { status: 400 });
    }

    const trimmedName = name.trim();

    const exists = await prisma.benefit.findUnique({
      where: { name: trimmedName }
    });

    if (exists) {
      return NextResponse.json({ error: 'Benefit dengan nama ini sudah terdaftar' }, { status: 400 });
    }

    const benefit = await prisma.benefit.create({
      data: {
        name: trimmedName,
        description: description ? String(description).trim() : null
      }
    });

    return NextResponse.json(benefit, { status: 201 });
  } catch (error) {
    console.error('Failed to create benefit:', error);
    return NextResponse.json({ error: 'Gagal menambahkan benefit baru' }, { status: 500 });
  }
}
