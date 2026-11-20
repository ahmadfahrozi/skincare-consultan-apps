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
      const categories = await prisma.category.findMany({
        orderBy: { name: 'asc' },
        include: { _count: { select: { products: true } } }
      });
      return NextResponse.json({ data: categories });
    }

    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = 10;
    const skip = (page - 1) * limit;

    const [categories, total] = await Promise.all([
      prisma.category.findMany({
        skip,
        take: limit,
        orderBy: { products: { _count: 'desc' } },
        include: { _count: { select: { products: true } } }
      }),
      prisma.category.count()
    ]);
    
    return NextResponse.json({
      data: categories,
      total,
      page,
      totalPages: Math.ceil(total / limit)
    });
  } catch (error) {
    console.error('Failed to fetch categories:', error);
    return NextResponse.json({ error: 'Gagal mengambil data kategori' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { name, description } = await request.json();

    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Nama kategori wajib diisi' }, { status: 400 });
    }

    const trimmedName = name.trim();

    const exists = await prisma.category.findUnique({
      where: { name: trimmedName }
    });

    if (exists) {
      return NextResponse.json({ error: 'Kategori dengan nama ini sudah terdaftar' }, { status: 400 });
    }

    const category = await prisma.category.create({
      data: {
        name: trimmedName,
        description: description ? String(description).trim() : null
      }
    });

    return NextResponse.json(category, { status: 201 });
  } catch (error) {
    console.error('Failed to create category:', error);
    return NextResponse.json({ error: 'Gagal menambahkan kategori baru' }, { status: 500 });
  }
}
