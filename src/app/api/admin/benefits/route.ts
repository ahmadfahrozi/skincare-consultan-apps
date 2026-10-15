import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limitParam = searchParams.get('limit');
    const limit = limitParam === 'all' ? -1 : parseInt(limitParam || '10');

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
      totalPages: Math.ceil(total / limit)
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch benefits' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { name, description } = await request.json();

    if (!name || typeof name !== 'string') {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    const exists = await prisma.benefit.findUnique({
      where: { name: name.trim() }
    });

    if (exists) {
      return NextResponse.json({ error: 'Benefit with this name already exists' }, { status: 400 });
    }

    const benefit = await prisma.benefit.create({
      data: {
        name: name.trim(),
        description: description || null
      }
    });

    return NextResponse.json(benefit, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to create benefit' }, { status: 500 });
  }
}
