import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import CatalogFilter from '@/components/CatalogFilter';
import ProductCard from '@/components/ProductCard';
import { ArrowLeftIcon, ArrowRightIcon, CloseIcon, SearchIcon } from '@/components/ui/Icons';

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
  const minPrice =
    typeof params.minPrice === 'string' && params.minPrice !== ''
      ? Number(params.minPrice)
      : undefined;
  const maxPrice =
    typeof params.maxPrice === 'string' && params.maxPrice !== ''
      ? Number(params.maxPrice)
      : undefined;
  const bpom = typeof params.bpom === 'string' ? params.bpom : undefined;
  const skinType = typeof params.skinType === 'string' ? params.skinType : undefined;
  const sort = typeof params.sort === 'string' ? params.sort : 'relevance';
  const page = typeof params.page === 'string' ? Math.max(1, parseInt(params.page) || 1) : 1;
  const itemsPerPage = 12;

  const [brands, categories, ingredients, benefits] = await Promise.all([
    prisma.brand.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.category.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.ingredient.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.benefit.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
  ]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const whereClause: any = { AND: [] };

  if (brandId) whereClause.AND.push({ brandId });
  if (categoryId) whereClause.AND.push({ categoryId });
  if (ingredientId) whereClause.AND.push({ ingredients: { some: { ingredientId } } });
  if (benefitId) {
    whereClause.AND.push({
      ingredients: { some: { ingredient: { benefits: { some: { benefitId } } } } },
    });
  }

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
      OR: [{ skinTypes: { has: skinType } }, { skinTypes: { has: 'Semua Jenis Kulit' } }],
    });
  }

  if (q) {
    let remainingQ = q.toLowerCase();
    const sortByLengthDesc = (a: { name: string }, b: { name: string }) =>
      b.name.length - a.name.length;

    const checkEntity = (
      entities: { id: string; name: string }[],
      type: 'brand' | 'category' | 'ingredient' | 'benefit'
    ) => {
      const sortedEntities = [...entities].sort(sortByLengthDesc);
      for (const entity of sortedEntities) {
        const entityName = entity.name.toLowerCase();
        if (remainingQ.includes(entityName)) {
          if (type === 'brand') whereClause.AND.push({ brandId: entity.id });
          if (type === 'category') whereClause.AND.push({ categoryId: entity.id });
          if (type === 'ingredient')
            whereClause.AND.push({ ingredients: { some: { ingredientId: entity.id } } });
          if (type === 'benefit') {
            whereClause.AND.push({
              ingredients: { some: { ingredient: { benefits: { some: { benefitId: entity.id } } } } },
            });
          }
          remainingQ = remainingQ.replace(entityName, ' ');
        }
      }
    };

    checkEntity(brands, 'brand');
    checkEntity(categories, 'category');
    checkEntity(ingredients, 'ingredient');
    checkEntity(benefits, 'benefit');

    const leftoverTokens = remainingQ
      .trim()
      .split(/\s+/)
      .filter((t) => t.length > 0);
    for (const token of leftoverTokens) {
      whereClause.AND.push({ name: { contains: token, mode: 'insensitive' } });
    }
  }

  const finalWhere = whereClause.AND.length > 0 ? whereClause : {};

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let orderByClause: any = { createdAt: 'desc' };
  if (sort === 'price_asc') orderByClause = { price: 'asc' };
  else if (sort === 'price_desc') orderByClause = { price: 'desc' };
  else if (sort === 'name_asc') orderByClause = { name: 'asc' };

  const [totalProducts, products] = await Promise.all([
    prisma.product.count({ where: finalWhere }),
    prisma.product.findMany({
      where: finalWhere,
      include: {
        brand: true,
        category: true,
        ingredients: {
          take: 2,
          include: { ingredient: { select: { name: true } } },
        },
      },
      orderBy: orderByClause,
      skip: (page - 1) * itemsPerPage,
      take: itemsPerPage,
    }),
  ]);

  const totalPages = Math.ceil(totalProducts / itemsPerPage);

  const buildUrl = (overrides: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const base: Record<string, string | undefined> = {
      q,
      brand: brandId,
      category: categoryId,
      ingredient: ingredientId,
      benefit: benefitId,
      minPrice: minPrice !== undefined && !isNaN(minPrice) ? String(minPrice) : undefined,
      maxPrice: maxPrice !== undefined && !isNaN(maxPrice) ? String(maxPrice) : undefined,
      bpom,
      skinType,
      sort: sort !== 'relevance' ? sort : undefined,
    };
    const merged = { ...base, ...overrides };
    for (const [key, val] of Object.entries(merged)) {
      if (val !== undefined && val !== '') p.set(key, val);
    }
    const qs = p.toString();
    return qs ? `/products?${qs}` : '/products';
  };

  const activeChips: { label: string; removeHref: string }[] = [];
  if (q) activeChips.push({ label: `Cari: "${q}"`, removeHref: buildUrl({ q: undefined, page: '1' }) });
  if (bpom === 'verified')
    activeChips.push({ label: 'BPOM Verified', removeHref: buildUrl({ bpom: undefined, page: '1' }) });
  if (skinType)
    activeChips.push({ label: `Kulit: ${skinType}`, removeHref: buildUrl({ skinType: undefined, page: '1' }) });
  if (categoryId) {
    const cat = categories.find((c) => c.id === categoryId);
    if (cat) activeChips.push({ label: cat.name, removeHref: buildUrl({ category: undefined, page: '1' }) });
  }
  if (brandId) {
    const br = brands.find((b) => b.id === brandId);
    if (br) activeChips.push({ label: br.name, removeHref: buildUrl({ brand: undefined, page: '1' }) });
  }
  if (ingredientId) {
    const ing = ingredients.find((i) => i.id === ingredientId);
    if (ing) activeChips.push({ label: ing.name, removeHref: buildUrl({ ingredient: undefined, page: '1' }) });
  }
  if (benefitId) {
    const ben = benefits.find((b) => b.id === benefitId);
    if (ben) activeChips.push({ label: ben.name, removeHref: buildUrl({ benefit: undefined, page: '1' }) });
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    activeChips.push({
      label: `Rp${minPrice ? minPrice.toLocaleString('id-ID') : '0'} – ${maxPrice ? `Rp${maxPrice.toLocaleString('id-ID')}` : '∞'}`,
      removeHref: buildUrl({ minPrice: undefined, maxPrice: undefined, page: '1' }),
    });
  }

  return (
    <div className="bg-[#FAF8F4] min-h-screen pt-6 pb-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Commercial Catalog Header */}
        <div className="mb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-[#E7DFD2]">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#4A5D4B] mb-1">
              Curated Beauty Shelf
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1B1B19] tracking-tight">
              Skincare Collection
            </h1>
          </div>

          <form action="/products" method="GET" className="relative w-full lg:w-[380px] shrink-0">
            {Object.entries({
              brand: brandId,
              category: categoryId,
              ingredient: ingredientId,
              benefit: benefitId,
              minPrice,
              maxPrice,
              bpom,
              sort: sort !== 'relevance' ? sort : undefined,
              skinType,
            }).map(
              ([key, value]) =>
                value !== undefined && <input key={key} type="hidden" name={key} value={value} />
            )}
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#8A877F]">
              <SearchIcon className="w-4 h-4" />
            </div>
            <input
              type="text"
              name="q"
              defaultValue={q || ''}
              placeholder="Cari produk, brand, atau ingredients…"
              className="w-full pl-11 pr-20 sm:pr-24 py-3 bg-white border border-[#E7DFD2] rounded-full text-xs sm:text-sm text-[#171816] placeholder-[#8A877F] focus:outline-none focus:ring-2 focus:ring-[#4A5D4B]/20 focus:border-[#4A5D4B] transition-all"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1.5 bottom-1.5 px-4 sm:px-5 rounded-full bg-[#171816] text-[#FAF8F4] text-xs font-semibold hover:bg-[#4A5D4B] transition-colors cursor-pointer"
            >
              Cari
            </button>
          </form>
        </div>

        {/* Category Pill Bar */}
        <div className="mb-6 flex items-center gap-2 overflow-x-auto pb-2">
          <Link
            href={buildUrl({ category: undefined, page: '1' })}
            className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold border transition-colors ${
              !categoryId
                ? 'bg-[#1B1B19] text-[#FAF8F4] border-[#1B1B19]'
                : 'bg-white text-[#5E5C56] border-[#E7DFD2] hover:border-[#C2B7A3] hover:text-[#1B1B19]'
            }`}
          >
            Semua
          </Link>
          {categories.slice(0, 12).map((cat) => {
            const active = categoryId === cat.id;
            return (
              <Link
                key={cat.id}
                href={buildUrl({ category: active ? undefined : cat.id, page: '1' })}
                className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[#4A5D4B] text-white border-[#4A5D4B]'
                    : 'bg-white text-[#5E5C56] border-[#E7DFD2] hover:border-[#C2B7A3] hover:text-[#1B1B19]'
                }`}
              >
                {cat.name}
              </Link>
            );
          })}
        </div>

        <div className="flex flex-col lg:flex-row gap-7">
          {/* Facet Sidebar */}
          <aside className="w-full lg:w-64 shrink-0">
            <CatalogFilter
              brands={brands}
              categories={categories}
              ingredients={ingredients}
              benefits={benefits}
              currentParams={{
                q,
                brandId,
                categoryId,
                ingredientId,
                benefitId,
                minPrice,
                maxPrice,
                bpom,
                sort,
                skinType,
              }}
            />
          </aside>

          {/* Sociolla-Style 4-Column Product Grid */}
          <div className="flex-1 min-w-0 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-medium text-[#5E5C56]">
                Menampilkan <span className="font-mono font-bold text-[#1B1B19]">{totalProducts}</span> produk
              </p>

              {activeChips.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeChips.map((chip) => (
                    <Link
                      key={chip.label}
                      href={chip.removeHref}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ECF1EC] border border-[#CED9CF] text-[#364637] text-xs font-medium hover:bg-[#DFEBDF] transition-colors"
                    >
                      <span>{chip.label}</span>
                      <CloseIcon className="w-3 h-3" />
                    </Link>
                  ))}
                  <Link
                    href="/products"
                    className="text-xs font-semibold text-[#A3483F] hover:underline ml-1"
                  >
                    Reset
                  </Link>
                </div>
              )}
            </div>

            {products.length > 0 ? (
              <div className="space-y-10">
                <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
                  {products.map((product) => (
                    <ProductCard
                      key={product.id}
                      id={product.id}
                      name={product.name}
                      brand={product.brand.name}
                      category={product.category.name}
                      price={product.price ? Number(product.price) : null}
                      imageUrl={product.imageUrl}
                      bpomStatus={product.bpomStatus}
                      size={product.size}
                      skinTypes={product.skinTypes}
                      keyIngredients={product.ingredients.map((pi) => pi.ingredient.name)}
                    />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-between gap-4 pt-6 border-t border-[#E7DFD2]">
                    <Link
                      href={page > 1 ? buildUrl({ page: String(page - 1) }) : '#'}
                      aria-disabled={page <= 1}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold border transition-colors ${
                        page > 1
                          ? 'bg-white border-[#E7DFD2] text-[#1B1B19] hover:bg-[#F2ECE2]'
                          : 'bg-[#F2ECE2]/60 border-transparent text-[#8A877F] pointer-events-none'
                      }`}
                    >
                      <ArrowLeftIcon className="w-3.5 h-3.5" />
                      <span>Sebelumnya</span>
                    </Link>

                    <span className="text-xs font-medium text-[#5E5C56]">
                      Halaman <span className="font-mono font-bold text-[#1B1B19]">{page}</span> dari{' '}
                      <span className="font-mono font-bold text-[#1B1B19]">{totalPages}</span>
                    </span>

                    <Link
                      href={page < totalPages ? buildUrl({ page: String(page + 1) }) : '#'}
                      aria-disabled={page >= totalPages}
                      className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold border transition-colors ${
                        page < totalPages
                          ? 'bg-white border-[#E7DFD2] text-[#1B1B19] hover:bg-[#F2ECE2]'
                          : 'bg-[#F2ECE2]/60 border-transparent text-[#8A877F] pointer-events-none'
                      }`}
                    >
                      <span>Selanjutnya</span>
                      <ArrowRightIcon className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-20 px-6 bg-white rounded-[28px] border border-[#E7DFD2]">
                <div className="w-12 h-12 bg-[#F2ECE2] text-[#5E5C56] rounded-full flex items-center justify-center mx-auto mb-4">
                  <SearchIcon className="w-5 h-5" />
                </div>
                <h3 className="font-display text-lg font-bold text-[#1B1B19] mb-1.5">
                  Produk tidak ditemukan
                </h3>
                <p className="text-[#5E5C56] text-sm max-w-sm mx-auto mb-6">
                  Coba sesuaikan filter atau kata kunci pencarian Anda.
                </p>
                <Link
                  href="/products"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1B1B19] text-[#FAF8F4] text-xs font-semibold hover:bg-[#4A5D4B] transition-colors"
                >
                  Tampilkan Semua Produk
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
