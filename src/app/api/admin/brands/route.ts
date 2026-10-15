import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limitParam = searchParams.get('limit');
    
    if (limitParam === 'all') {
      const brands = await prisma.brand.findMany({
        orderBy: { name: 'asc' },
        include: { _count: { select: { products: true } } }
      });
      return NextResponse.json({ data: brands });
    }

    const page = parseInt(searchParams.get('page') || '1');
    const limit = 10;
    const skip = (page - 1) * limit;
    
    const [brands, total] = await Promise.all([
      prisma.brand.findMany({
        skip,
        take: limit,
        orderBy: { products: { _count: 'desc' } },
        include: { _count: { select: { products: true } } }
      }),
      prisma.brand.count()
    ]);
    
    return NextResponse.json({
      data: brands,
      total,
      page,
      totalPages: Math.ceil(total / limit)
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch brands' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { name, logoUrl } = await request.json();

    if (!name || typeof name !== 'string') {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    // Check if exists
    const exists = await prisma.brand.findUnique({
      where: { name: name.trim() }
    });

    if (exists) {
      return NextResponse.json({ error: 'Brand with this name already exists' }, { status: 400 });
    }

    const brand = await prisma.brand.create({
      data: {
        name: name.trim(),
        logoUrl: logoUrl || null
      }
    });

    return NextResponse.json(brand, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to create brand' }, { status: 500 });
  }
}
