import { prisma } from '@/lib/prisma';
import CatalogFilter from '@/components/CatalogFilter';
import ProductCard from '@/components/ProductCard';

export const dynamic = 'force-dynamic';

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const q = typeof params.q === 'string' ? params.q : undefined;
  const brandId = typeof params.brand === 'string' ? params.brand : undefined;
  const categoryId = typeof params.category === 'string' ? params.category : undefined;
  const ingredientId = typeof params.ingredient === 'string' ? params.ingredient : undefined;
  const benefitId = typeof params.benefit === 'string' ? params.benefit : undefined;
  const minPrice = typeof params.minPrice === 'string' ? Number(params.minPrice) : undefined;
  const maxPrice = typeof params.maxPrice === 'string' ? Number(params.maxPrice) : undefined;
  const bpom = typeof params.bpom === 'string' ? params.bpom : undefined; // "verified"
  const skinType = typeof params.skinType === 'string' ? params.skinType : undefined;
  const sort = typeof params.sort === 'string' ? params.sort : 'relevance';
  const page = typeof params.page === 'string' ? parseInt(params.page) || 1 : 1;
  const itemsPerPage = 10;

  // Fetch filter options
  const [brands, categories, ingredients, benefits] = await Promise.all([
    prisma.brand.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.category.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.ingredient.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.benefit.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
  ]);

  // Construct query
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const whereClause: any = { AND: [] };

  // Manual Filters
  if (brandId) whereClause.AND.push({ brandId });
  if (categoryId) whereClause.AND.push({ categoryId });
  if (ingredientId) whereClause.AND.push({ ingredients: { some: { ingredientId } } });
  if (benefitId) whereClause.AND.push({ ingredients: { some: { ingredient: { benefits: { some: { benefitId } } } } } });
  
  if (minPrice !== undefined || maxPrice !== undefined) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const priceFilter: any = {};
    if (minPrice !== undefined && !isNaN(minPrice)) priceFilter.gte = minPrice;
    if (maxPrice !== undefined && !isNaN(maxPrice)) priceFilter.lte = maxPrice;
    if (Object.keys(priceFilter).length > 0) {
      whereClause.AND.push({ price: priceFilter });
    }
  }

  if (bpom === 'verified') {
    whereClause.AND.push({ bpomStatus: 'verified' });
  }

  if (skinType) {
    whereClause.AND.push({
      OR: [
        { skinTypes: { has: skinType } },
        { skinTypes: { has: 'Semua Jenis Kulit' } },
      ],
    });
  }

  // Smart Search Logic
  if (q) {
    let remainingQ = q.toLowerCase();
    const sortByLengthDesc = (a: {name: string}, b: {name: string}) => b.name.length - a.name.length;
    
    const checkEntity = (entities: {id: string, name: string}[], type: 'brand' | 'category' | 'ingredient' | 'benefit') => {
      const sortedEntities = [...entities].sort(sortByLengthDesc);
      for (const entity of sortedEntities) {
        const entityName = entity.name.toLowerCase();
        if (remainingQ.includes(entityName)) {
           if (type === 'brand') whereClause.AND.push({ brandId: entity.id });
           if (type === 'category') whereClause.AND.push({ categoryId: entity.id });
           if (type === 'ingredient') whereClause.AND.push({ ingredients: { some: { ingredientId: entity.id } } });
           if (type === 'benefit') whereClause.AND.push({ ingredients: { some: { ingredient: { benefits: { some: { benefitId: entity.id } } } } } });
           remainingQ = remainingQ.replace(entityName, ' ');
        }
      }
    };

    checkEntity(brands, 'brand');
    checkEntity(categories, 'category');
    checkEntity(ingredients, 'ingredient');
    checkEntity(benefits, 'benefit');

    const leftoverTokens = remainingQ.trim().split(/\s+/).filter(t => t.length > 0);
    for (const token of leftoverTokens) {
        whereClause.AND.push({ name: { contains: token, mode: 'insensitive' } });
    }
  }

  const finalWhere = whereClause.AND.length > 0 ? whereClause : {};

  // Sorting
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let orderByClause: any = { createdAt: 'desc' }; // default relevance/newest
  if (sort === 'price_asc') orderByClause = { price: 'asc' };
  else if (sort === 'price_desc') orderByClause = { price: 'desc' };
  else if (sort === 'name_asc') orderByClause = { name: 'asc' };

  // Fetch total count for pagination
  const totalProducts = await prisma.product.count({ where: finalWhere });
  const totalPages = Math.ceil(totalProducts / itemsPerPage);

  // Fetch filtered products
  const products = await prisma.product.findMany({
    where: finalWhere,
    include: {
      brand: true,
      category: true,
    },
    orderBy: orderByClause,
    skip: (page - 1) * itemsPerPage,
    take: itemsPerPage
  });

  // Helper for pagination links
  const createPageUrl = (pageNum: number) => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (brandId) p.set('brand', brandId);
    if (categoryId) p.set('category', categoryId);
    if (ingredientId) p.set('ingredient', ingredientId);
    if (benefitId) p.set('benefit', benefitId);
    if (minPrice !== undefined) p.set('minPrice', minPrice.toString());
    if (maxPrice !== undefined) p.set('maxPrice', maxPrice.toString());
    if (bpom) p.set('bpom', bpom);
    if (skinType) p.set('skinType', skinType);
    if (sort !== 'relevance') p.set('sort', sort);
    p.set('page', pageNum.toString());
    return `/products?${p.toString()}`;
  };

  return (
    <div className="bg-gray-50/30 min-h-screen pt-8 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight mb-2">Skincare Products</h1>
          <p className="text-gray-500 text-lg">Explore skincare products by brand, category, ingredients, benefits, and price.</p>
        </div>

        <div className="flex flex-col lg:flex-row gap-6">
          {/* Sidebar / Mobile Filters */}
          <div className="w-full lg:w-56 flex-shrink-0">
            <CatalogFilter 
              brands={brands}
              categories={categories}
              ingredients={ingredients}
              benefits={benefits}
              currentParams={{ q, brandId, categoryId, ingredientId, benefitId, minPrice, maxPrice, bpom, sort, skinType }}
            />
          </div>

          {/* Main Content Area */}
          <div className="flex-1 flex flex-col gap-6">
            
            {/* Desktop Search Bar (Full Width of Content Area) */}
            <div className="w-full">
              <form action="/products" method="GET" className="relative w-full">
                {Object.entries({ brand: brandId, category: categoryId, ingredient: ingredientId, benefit: benefitId, minPrice, maxPrice, bpom, sort, skinType }).map(([key, value]) => (
                  value !== undefined && <input key={key} type="hidden" name={key} value={value} />
                ))}
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                </div>
                <input
                  type="text"
                  name="q"
                  defaultValue={q || ''}
                  placeholder="Cari produk..."
                  className="w-full pl-12 pr-4 py-3.5 bg-white border border-gray-200 rounded-2xl text-base focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all shadow-sm"
                />
              </form>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <span className="text-sm font-semibold text-gray-500 uppercase tracking-wider">
                {totalProducts} Products Found
              </span>
            </div>

            {/* Product Grid */}
            {products.length > 0 ? (
              <div className="space-y-10">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
                  {products.map((product) => (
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

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-4 pt-4 border-t border-gray-100">
                    <a 
                      href={page > 1 ? createPageUrl(page - 1) : '#'} 
                      className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors ${page > 1 ? 'bg-gray-100 hover:bg-gray-200 text-gray-900' : 'bg-gray-50 text-gray-400 cursor-not-allowed pointer-events-none'}`}
                    >
                      Sebelumnya
                    </a>
                    <span className="text-sm font-medium text-gray-500">
                      Halaman <span className="font-bold text-gray-900">{page}</span> dari <span className="font-bold text-gray-900">{totalPages}</span>
                    </span>
                    <a 
                      href={page < totalPages ? createPageUrl(page + 1) : '#'} 
                      className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors ${page < totalPages ? 'bg-gray-100 hover:bg-gray-200 text-gray-900' : 'bg-gray-50 text-gray-400 cursor-not-allowed pointer-events-none'}`}
                    >
                      Selanjutnya
                    </a>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-20 bg-white rounded-3xl border border-gray-100 shadow-sm">
                <div className="w-16 h-16 bg-gray-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                </div>
                <h3 className="text-lg font-bold text-gray-900 mb-2">No products found</h3>
                <p className="text-gray-500 text-sm max-w-sm mx-auto">Try adjusting your search or filter to find what you&apos;re looking for.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
