import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ barcode: string }> }
) {
  try {
    const { barcode } = await params;

    if (!barcode) {
      return NextResponse.json(
        { error: 'Barcode parameter is required' },
        { status: 400 }
      );
    }

    const product = await prisma.product.findUnique({
      where: {
        barcode: barcode,
      },
      include: {
        brand: true,
        category: true,
        ingredients: {
          include: {
            ingredient: true,
          },
        },
        benefits: {
          include: {
            benefit: true,
          },
        },
      },
    });

    if (!product) {
      return NextResponse.json(
        { error: 'Product not found' },
        { status: 404 }
      );
    }

    // Format the response to be cleaner
    const formattedProduct = {
      ...product,
      ingredients: product.ingredients.map((pi) => pi.ingredient),
      benefits: product.benefits.map((pb) => pb.benefit),
    };

    return NextResponse.json({
      success: true,
      data: formattedProduct,
    });
  } catch (error) {
    console.error('Error fetching product by barcode:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
