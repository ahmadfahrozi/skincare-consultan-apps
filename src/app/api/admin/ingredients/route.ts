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
      const ingredients = await prisma.ingredient.findMany({
        orderBy: { name: 'asc' },
        include: {
          benefits: { include: { benefit: true, evidence: true } },
          _count: { select: { products: true } }
        }
      });
      const formatted = ingredients.map(ing => ({
        ...ing,
        benefits: ing.benefits.map(b => ({ ...b.benefit, ingredientName: ing.name, evidence: b.evidence }))
      }));
      return NextResponse.json({ data: formatted });
    }

    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = 10;
    const skip = (page - 1) * limit;

    const [ingredients, total] = await Promise.all([
      prisma.ingredient.findMany({
        skip,
        take: limit,
        include: {
          benefits: {
            include: {
              benefit: true,
              evidence: true
            }
          },
          _count: { select: { products: true } }
        },
        orderBy: { products: { _count: 'desc' } }
      }),
      prisma.ingredient.count()
    ]);
    
    // Format response to flat benefits array
    const formatted = ingredients.map(ing => ({
      ...ing,
      benefits: ing.benefits.map(b => ({ ...b.benefit, ingredientName: ing.name, evidence: b.evidence }))
    }));
    
    return NextResponse.json({
      data: formatted,
      total,
      page,
      totalPages: Math.ceil(total / limit)
    });
  } catch (error) {
    console.error('Failed to fetch ingredients:', error);
    return NextResponse.json({ error: 'Gagal mengambil data ingredient' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { name, description, benefitIds } = await request.json();

    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'Nama ingredient wajib diisi' }, { status: 400 });
    }

    const trimmedName = name.trim();

    const exists = await prisma.ingredient.findUnique({
      where: { name: trimmedName }
    });

    if (exists) {
      return NextResponse.json({ error: 'Ingredient dengan nama ini sudah terdaftar' }, { status: 400 });
    }

    // Buat ingredient beserta relasi benefits
    const ingredient = await prisma.ingredient.create({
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

    const formatted = {
      ...ingredient,
      benefits: ingredient.benefits.map(b => b.benefit)
    };

    return NextResponse.json(formatted, { status: 201 });
  } catch (error) {
    console.error('Failed to create ingredient:', error);
    return NextResponse.json({ error: 'Gagal menambahkan ingredient baru' }, { status: 500 });
  }
}
