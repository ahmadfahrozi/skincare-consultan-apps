import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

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

    const page = parseInt(searchParams.get('page') || '1', 10);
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
    console.error('Failed to fetch brands:', error);
    return NextResponse.json({ error: 'Gagal mengambil data brand' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { name, logoUrl } = await request.json();

    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Nama brand wajib diisi' }, { status: 400 });
    }

    const trimmedName = name.trim();

    // Check if exists
    const exists = await prisma.brand.findUnique({
      where: { name: trimmedName }
    });

    if (exists) {
      return NextResponse.json({ error: 'Brand dengan nama ini sudah terdaftar' }, { status: 400 });
    }

    const brand = await prisma.brand.create({
      data: {
        name: trimmedName,
        logoUrl: logoUrl ? String(logoUrl).trim() : null
      }
    });

    return NextResponse.json(brand, { status: 201 });
  } catch (error) {
    console.error('Failed to create brand:', error);
    return NextResponse.json({ error: 'Gagal menambahkan brand baru' }, { status: 500 });
  }
}
