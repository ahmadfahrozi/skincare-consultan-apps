import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limitParam = searchParams.get('limit');
    
    if (limitParam === 'all') {
      const ingredients = await prisma.ingredient.findMany({
        orderBy: { name: 'asc' },
        include: {
          benefits: { include: { benefit: true } },
          _count: { select: { products: true } }
        }
      });
      const formatted = ingredients.map(ing => ({
        ...ing,
        benefits: ing.benefits.map(b => b.benefit)
      }));
      return NextResponse.json({ data: formatted });
    }

    const page = parseInt(searchParams.get('page') || '1');
    const limit = 10;
    const skip = (page - 1) * limit;

    const [ingredients, total] = await Promise.all([
      prisma.ingredient.findMany({
        skip,
        take: limit,
        include: {
          benefits: {
            include: {
              benefit: true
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
      benefits: ing.benefits.map(b => b.benefit)
    }));
    
    return NextResponse.json({
      data: formatted,
      total,
      page,
      totalPages: Math.ceil(total / limit)
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch ingredients' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { name, description, benefitIds } = await request.json();

    if (!name || typeof name !== 'string') {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 });
    }

    const exists = await prisma.ingredient.findUnique({
      where: { name: name.trim() }
    });

    if (exists) {
      return NextResponse.json({ error: 'Ingredient with this name already exists' }, { status: 400 });
    }

    // Create ingredient with nested benefits
    const ingredient = await prisma.ingredient.create({
      data: {
        name: name.trim(),
        description: description || null,
        benefits: {
          create: (benefitIds || []).map((id: string) => ({
            benefit: { connect: { id } }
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
    return NextResponse.json({ error: 'Failed to create ingredient' }, { status: 500 });
  }
}
