import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';

export async function GET(request: Request) {
  const auth = await requireUser(request);
  if (auth.errorResponse) return auth.errorResponse;
  const params = new URL(request.url).searchParams;
  const q = (params.get('q') || '').trim().slice(0, 80);
  const category = (params.get('category') || '').trim();
  if (q.length < 2) return NextResponse.json({ products: [] });
  try {
    const products = await prisma.product.findMany({
      where: {
        AND: [
          { OR: [{ name: { contains: q, mode: 'insensitive' } }, { brand: { name: { contains: q, mode: 'insensitive' } } }] },
          ...(category && category !== 'Lainnya' ? [{ category: { name: { contains: category, mode: 'insensitive' as const } } }] : []),
        ],
      },
      take: 12,
      orderBy: [{ bpomStatus: 'asc' }, { name: 'asc' }],
      include: { brand: true, category: true },
    });
    return NextResponse.json({ products: products.map(p => ({ id: p.id, name: p.name, brand: p.brand.name, category: p.category.name, imageUrl: p.imageUrl, price: p.price == null ? null : Number(p.price), bpomStatus: p.bpomStatus })) });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error(`[SkinAnalysis] Pencarian produk gagal: ${detail}`);
    return NextResponse.json({ error: process.env.NODE_ENV === 'development' ? `Pencarian produk gagal: ${detail}` : 'Pencarian produk gagal.' }, { status: 500 });
  }
}
