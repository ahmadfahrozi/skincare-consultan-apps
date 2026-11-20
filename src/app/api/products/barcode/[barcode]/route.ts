import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ barcode: string }> }
) {
  try {
    const { barcode } = await params;

    if (!barcode || !barcode.trim()) {
      return NextResponse.json(
        { error: 'Barcode parameter is required' },
        { status: 400 }
      );
    }

    const product = await prisma.product.findUnique({
      where: {
        barcode: barcode.trim(),
      },
      include: {
        brand: true,
        category: true,
        ingredients: {
          include: {
            ingredient: {
              include: {
                benefits: {
                  include: {
                    benefit: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!product) {
      return NextResponse.json(
        { error: 'Produk tidak ditemukan' },
        { status: 404 }
      );
    }

    // Derivasi benefit dari ingredients secara unik
    const benefitMap = new Map<string, { id: string; name: string; description: string | null }>();
    product.ingredients.forEach((pi) => {
      pi.ingredient?.benefits?.forEach((ib) => {
        if (ib.benefit) {
          benefitMap.set(ib.benefit.id, ib.benefit);
        }
      });
    });

    // Format response agar bersih dan konsisten
    const formattedProduct = {
      id: product.id,
      name: product.name,
      barcode: product.barcode,
      description: product.description,
      size: product.size,
      price: product.price,
      imageUrl: product.imageUrl,
      purchaseUrl: product.purchaseUrl,
      skinTypes: product.skinTypes,
      bpomStatus: product.bpomStatus,
      bpomNumber: product.bpomNumber,
      bpomUrl: product.bpomUrl,
      bpomVerifiedAt: product.bpomVerifiedAt,
      brand: product.brand,
      category: product.category,
      ingredients: product.ingredients.map((pi) => pi.ingredient),
      benefits: Array.from(benefitMap.values()),
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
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
