import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import ProductImage from '@/components/ProductImage';

export default async function ProductDetail({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = await params;
  const product = await prisma.product.findUnique({
    where: { id: resolvedParams.id },
    include: {
      brand: true,
      category: true,
      ingredients: {
        include: { ingredient: { include: { benefits: { include: { benefit: true } } } } }
      }
    }
  });

  if (!product) {
    notFound();
  }

  // Derive benefits dynamically from ingredients
  const benefitMap = new Map();
  product.ingredients.forEach((pi) => {
    if (pi.ingredient && pi.ingredient.benefits) {
      pi.ingredient.benefits.forEach((ib) => {
        benefitMap.set(ib.benefit.id, ib.benefit);
      });
    }
  });
  const productBenefits = Array.from(benefitMap.values());

  const formattedPrice = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(Number(product.price));

  const isBpomVerified = product.bpomStatus === 'verified';

  return (
    <div className="min-h-screen bg-gray-50/30 pb-20">
      {/* Breadcrumb */}
      <div className="border-b border-gray-100 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center">
          <Link href="/products" className="flex items-center text-gray-500 hover:text-gray-900 transition-colors text-sm font-medium">
            <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
            Back to Products
          </Link>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20">
          
          {/* Left Column: Image & Brand/Category */}
          <div className="flex flex-col gap-6 sticky top-28 h-fit">
            {/* Image Section */}
            <div className="bg-white rounded-3xl aspect-[4/5] lg:aspect-square relative flex items-center justify-center p-8 lg:p-16 border border-gray-100 shadow-sm">
              <ProductImage imageUrl={product.imageUrl} alt={product.name} />
              {isBpomVerified && (
                <div className="absolute top-6 left-6 bg-emerald-50 border border-emerald-100 text-emerald-700 px-4 py-2 rounded-full font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-sm">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
                  BPOM Verified
                </div>
              )}
            </div>

            {/* General Information (Brand, Category, Name, Price) */}
            <div className="flex flex-col px-2">
              <div className="flex items-center gap-3 mb-3">
                 <Link href={`/products?brand=${product.brandId}`} className="text-sm font-bold tracking-wider text-gray-500 uppercase hover:text-gray-900 transition-colors">{product.brand.name}</Link>
                 <span className="w-1.5 h-1.5 rounded-full bg-gray-300"></span>
                 <Link href={`/products?category=${product.categoryId}`} className="text-sm font-medium text-gray-500 hover:text-gray-900 transition-colors">{product.category.name}</Link>
              </div>
              <h1 className="text-3xl lg:text-4xl font-extrabold text-gray-900 leading-tight mb-4">{product.name}</h1>
              <div className="text-3xl font-extrabold text-gray-900 flex items-end gap-3 mb-4">
                {formattedPrice} 
                {product.size && <span className="text-base text-gray-400 font-medium pb-1">{product.size}</span>}
              </div>
              
              {product.skinTypes && product.skinTypes.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {product.skinTypes.map((type, idx) => (
                    <span key={idx} className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-purple-50 text-purple-700 border border-purple-100">
                      {type}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Content Section (Details) */}
          <div className="flex flex-col pt-2 lg:pt-0">
            <div className="prose prose-gray max-w-none mb-10">
              <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-3">Product Information</h3>
                <p className="text-gray-600 leading-relaxed text-base">
                  {product.description || 'Detailed product description will be available soon.'}
                </p>
              </div>

            <div className="w-full h-px bg-gray-100 mb-10"></div>

            {/* Ingredients & Benefits */}
            <div className="mb-10">
              <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4">Key Ingredients</h3>
              <div className="flex flex-wrap gap-2 mb-8">
                {product.ingredients.length > 0 ? product.ingredients.map(pi => (
                  <Link key={pi.ingredientId} href={`/products?ingredient=${pi.ingredientId}`} className="text-sm bg-gray-50 text-gray-700 px-4 py-2 rounded-xl border border-gray-100 hover:border-gray-300 hover:bg-gray-100 transition-all font-medium">
                    {pi.ingredient.name}
                  </Link>
                )) : <span className="text-sm text-gray-400">Ingredient information not available.</span>}
              </div>

              <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4">Main Benefits</h3>
              <div className="flex flex-wrap gap-2">
                {productBenefits.length > 0 ? productBenefits.map(benefit => (
                  <Link key={benefit.id} href={`/products?benefit=${benefit.id}`} className="text-sm bg-blue-50/50 text-blue-700 px-4 py-2 rounded-xl border border-blue-100 hover:border-blue-200 hover:bg-blue-50 transition-all font-medium">
                    {benefit.name}
                  </Link>
                )) : <span className="text-sm text-gray-400">Benefit information not available.</span>}
              </div>
            </div>

            <div className="w-full h-px bg-gray-100 mb-10"></div>

            {/* BPOM Section */}
            <div className="mb-10">
              <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider mb-4">BPOM Verification</h3>
              <div className={`rounded-2xl p-6 border ${isBpomVerified ? 'bg-emerald-50/30 border-emerald-100' : 'bg-gray-50 border-gray-200'}`}>
                <div className="flex items-start gap-4">
                  <div className={`flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center ${isBpomVerified ? 'bg-emerald-100 text-emerald-600' : 'bg-white border border-gray-200 text-gray-400'}`}>
                    {isBpomVerified ? (
                      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                    ) : (
                      <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                    )}
                  </div>
                  <div>
                    {product.bpomStatus === 'verified' && (
                      <>
                        <h4 className="text-base font-bold mb-2 text-emerald-900">
                          ✓ Terverifikasi BPOM
                        </h4>
                        <p className="text-sm font-semibold text-gray-900 mb-2">{product.bpomNumber}</p>
                        {product.bpomUrl && (
                          <a href={product.bpomUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-blue-600 hover:text-blue-800 underline">
                            [Lihat di CekBPOM]
                          </a>
                        )}
                      </>
                    )}
                    {product.bpomStatus === 'not_found' && (
                      <h4 className="text-base font-bold text-gray-900">Sistem kami tidak menemukan produk tersebut pada data BPOM.</h4>
                    )}
                    {product.bpomStatus === 'unverified' && (
                      <h4 className="text-base font-bold text-gray-900">Sistem kami belum melakukan verifikasi produk tersebut pada data BPOM.</h4>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Purchase CTA */}
            <div className="mt-auto">
              {product.purchaseUrl ? (
                <a href={product.purchaseUrl} target="_blank" rel="noopener noreferrer" className="block w-full bg-gray-900 text-white text-center py-4 rounded-2xl font-bold hover:bg-gray-800 transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5">
                  View on Store
                </a>
              ) : (
                <button disabled className="block w-full bg-gray-100 text-gray-400 text-center py-4 rounded-2xl font-bold cursor-not-allowed">
                  Purchase Link Unavailable
                </button>
              )}
            </div>

          </div>
        </div>
      </main>
    </div>
  );
}
