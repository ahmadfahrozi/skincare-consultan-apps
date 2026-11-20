import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import ProductCard from '@/components/ProductCard';

export const dynamic = 'force-dynamic';

export default async function Home() {
  // Fetch some categories and featured products for the landing page
  const [categories, featuredProducts] = await Promise.all([
    prisma.category.findMany({ 
      take: 8,
      orderBy: { name: 'asc' }
    }),
    prisma.product.findMany({
      take: 4,
      where: {
        bpomStatus: 'verified',
        price: { not: null },
        AND: [
          { imageUrl: { not: null } },
          { imageUrl: { not: '' } },
          { description: { not: null } },
          { description: { not: '' } }
        ]
      },
      orderBy: { createdAt: 'desc' },
      include: {
        brand: true,
        category: true,
      }
    })
  ]);

  return (
    <div className="flex flex-col bg-white">
      {/* Hero Section */}
      <section className="relative px-4 pt-20 pb-28 md:pt-32 md:pb-40 overflow-hidden">
        {/* Abstract Background Shapes */}
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden -z-10 pointer-events-none">
          <div className="absolute top-[-10%] right-[-5%] w-[50%] md:w-[30%] aspect-square rounded-full bg-emerald-50/50 blur-3xl opacity-70"></div>
          <div className="absolute bottom-[-10%] left-[-10%] w-[60%] md:w-[40%] aspect-square rounded-full bg-blue-50/50 blur-3xl opacity-70"></div>
        </div>

        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl md:text-6xl font-extrabold text-gray-900 tracking-tight leading-tight mb-6">
            Find Skincare <br className="hidden md:block" /> That Fits You
          </h1>
          <p className="text-lg md:text-xl text-gray-500 mb-10 max-w-2xl mx-auto leading-relaxed">
            Discover skincare products based on ingredients, benefits, skin concerns, budget, and verified product information.
          </p>

          {/* Search Bar / CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 max-w-2xl mx-auto w-full">
             <Link 
               href="/products" 
               className="w-full sm:w-auto px-8 py-4 bg-gray-900 text-white font-bold rounded-2xl hover:bg-gray-800 transition-all shadow-lg hover:shadow-xl text-center flex items-center justify-center gap-2 group"
             >
               Explore Products
               <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
             </Link>
             <Link 
               href="/verify" 
               className="w-full sm:w-auto px-8 py-4 bg-white text-gray-900 font-bold rounded-2xl border-2 border-gray-100 hover:border-gray-200 hover:bg-gray-50 transition-all text-center flex items-center justify-center gap-2"
             >
               Verify a Product
               <svg className="w-5 h-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
             </Link>
          </div>

          {/* Global Search Bar Placeholder/Entry point to catalog */}
          <form action="/products" method="GET" className="mt-12 max-w-2xl mx-auto relative group">
             <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
                <svg className="h-6 w-6 text-gray-400 group-focus-within:text-gray-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
             </div>
             <input 
                type="text" 
                name="q"
                placeholder="Search products, brands, ingredients..." 
                className="w-full pl-14 pr-6 py-5 bg-white border-2 border-gray-100 rounded-3xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-4 focus:ring-gray-50 focus:border-gray-300 shadow-sm text-lg transition-all"
             />
          </form>
        </div>
      </section>

      {/* Category Section */}
      <section className="py-20 bg-gray-50/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">Browse by Category</h2>
            <p className="text-gray-500">Find exactly what you need for your skincare step.</p>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
            {categories.length > 0 ? categories.map((cat) => (
              <Link key={cat.id} href={`/products?category=${cat.id}`} className="bg-white border border-gray-100 p-6 rounded-3xl hover:border-emerald-200 hover:shadow-md transition-all group flex flex-col items-center text-center">
                <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mb-4 group-hover:bg-emerald-50 transition-colors">
                  <svg className="w-6 h-6 text-gray-400 group-hover:text-emerald-600 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" /></svg>
                </div>
                <span className="font-semibold text-gray-900">{cat.name}</span>
              </Link>
            )) : (
              // Fallback if no categories
              ['Facial Wash', 'Toner', 'Serum', 'Moisturizer'].map((name) => (
                <div key={name} className="bg-white border border-gray-100 p-6 rounded-3xl flex flex-col items-center text-center opacity-50 cursor-not-allowed">
                  <div className="w-12 h-12 bg-gray-50 rounded-full mb-4"></div>
                  <span className="font-semibold text-gray-900">{name}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Featured Products */}
      <section className="py-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-12">
            <div>
              <h2 className="text-3xl font-bold text-gray-900 mb-4">Featured Products</h2>
              <p className="text-gray-500">Discover popular skincare curated for you.</p>
            </div>
            <Link href="/products" className="hidden md:flex items-center gap-2 text-gray-900 font-semibold hover:text-gray-600 transition-colors">
              View all products
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
            </Link>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 md:gap-8">
            {featuredProducts.map((product) => (
              <ProductCard
                key={product.id}
                id={product.id}
                name={product.name}
                brand={product.brand.name}
                category={product.category.name}
                price={Number(product.price)}
                imageUrl={product.imageUrl}
                bpomStatus={product.bpomStatus}
              />
            ))}
          </div>
          <div className="mt-10 text-center md:hidden">
            <Link href="/products" className="inline-flex items-center gap-2 px-6 py-3 bg-gray-50 text-gray-900 font-semibold rounded-xl hover:bg-gray-100 transition-colors">
              View all products
            </Link>
          </div>
        </div>
      </section>

      {/* Value Proposition */}
      <section className="py-24 bg-gray-900 text-white rounded-3xl mx-4 sm:mx-6 lg:mx-8 mb-24 overflow-hidden relative">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/20 blur-[100px] rounded-full"></div>
        <div className="max-w-4xl mx-auto px-6 text-center relative z-10">
          <h2 className="text-3xl md:text-4xl font-bold mb-16">Why use this platform?</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            <div className="flex flex-col items-center">
              <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center mb-6">
                 <svg className="w-8 h-8 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              </div>
              <h3 className="text-lg font-bold mb-3">Discover products easily</h3>
              <p className="text-gray-400 text-sm leading-relaxed">Search through thousands of products to find exactly what fits your needs.</p>
            </div>
            <div className="flex flex-col items-center">
              <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center mb-6">
                 <svg className="w-8 h-8 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" /></svg>
              </div>
              <h3 className="text-lg font-bold mb-3">Explore ingredients</h3>
              <p className="text-gray-400 text-sm leading-relaxed">Understand the ingredients and benefits inside each product you apply.</p>
            </div>
            <div className="flex flex-col items-center">
              <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center mb-6">
                 <svg className="w-8 h-8 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>
              </div>
              <h3 className="text-lg font-bold mb-3">Check BPOM information</h3>
              <p className="text-gray-400 text-sm leading-relaxed">Verify BPOM registration status to ensure the safety and legality of your products.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Future Features / Teaser */}
      <section className="py-20 mb-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="p-10 rounded-3xl border border-gray-100 bg-white shadow-sm flex flex-col items-center">
              <h3 className="text-xl font-bold text-gray-900 mb-4">Not sure what your skin needs?</h3>
              <button disabled className="px-6 py-3 bg-gray-50 text-gray-400 font-semibold rounded-xl border border-gray-100 cursor-not-allowed">
                Skin Check — Coming Soon
              </button>
            </div>
            <div className="p-10 rounded-3xl border border-gray-100 bg-white shadow-sm flex flex-col items-center">
              <h3 className="text-xl font-bold text-gray-900 mb-4">Need help choosing skincare?</h3>
              <button disabled className="px-6 py-3 bg-gray-50 text-gray-400 font-semibold rounded-xl border border-gray-100 cursor-not-allowed">
                AI Consultant — Coming Soon
              </button>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
