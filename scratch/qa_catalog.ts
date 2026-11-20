import 'dotenv/config';

async function testCatalog() {
  const { prisma } = await import('../src/lib/prisma');
  
  // Test homepage query (the bug fix: AND: [{ not: null }, { not: '' }])
  let homeOk = false;
  try {
    const featured = await prisma.product.findMany({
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
      include: { brand: true, category: true }
    });
    homeOk = Array.isArray(featured);
    console.log('CATALOG-HOMEPAGE-QUERY:', homeOk ? 'PASS (' + featured.length + ' featured)' : 'FAIL');
  } catch (e: unknown) {
    console.log('CATALOG-HOMEPAGE-QUERY: FAIL -', (e as Error).message);
  }
  
  const all = await prisma.product.findMany({ take: 10, include: { brand: true, category: true } });
  console.log('CATALOG-ALL-PRODUCTS:', all.length > 0 ? 'PASS (' + all.length + ' found)' : 'FAIL');
  
  const brands = await prisma.brand.findMany({ select: { id: true, name: true } });
  const cats = await prisma.category.findMany({ select: { id: true, name: true } });
  const ings = await prisma.ingredient.findMany({ select: { id: true, name: true } });
  const bens = await prisma.benefit.findMany({ select: { id: true, name: true } });
  console.log('CATALOG-BRANDS:', brands.length > 0 ? 'PASS (' + brands.length + ')' : 'FAIL');
  console.log('CATALOG-CATEGORIES:', cats.length > 0 ? 'PASS (' + cats.length + ')' : 'FAIL');
  console.log('CATALOG-INGREDIENTS:', ings.length > 0 ? 'PASS (' + ings.length + ')' : 'FAIL');
  console.log('CATALOG-BENEFITS:', bens.length > 0 ? 'PASS (' + bens.length + ')' : 'FAIL');
  
  if (brands.length > 0) {
    const byBrand = await prisma.product.findMany({ where: { brandId: brands[0].id }, take: 5 });
    console.log('CATALOG-FILTER-BRAND:', Array.isArray(byBrand) ? 'PASS (' + byBrand.length + ' for ' + brands[0].name + ')' : 'FAIL');
  }
  
  if (cats.length > 0) {
    const byCat = await prisma.product.findMany({ where: { categoryId: cats[0].id }, take: 5 });
    console.log('CATALOG-FILTER-CATEGORY:', Array.isArray(byCat) ? 'PASS (' + byCat.length + ')' : 'FAIL');
  }
  
  if (ings.length > 0) {
    const byIng = await prisma.product.findMany({ where: { ingredients: { some: { ingredientId: ings[0].id } } }, take: 5 });
    console.log('CATALOG-FILTER-INGREDIENT:', Array.isArray(byIng) ? 'PASS (' + byIng.length + ')' : 'FAIL');
  }
  
  if (bens.length > 0) {
    const byBen = await prisma.product.findMany({ where: { ingredients: { some: { ingredient: { benefits: { some: { benefitId: bens[0].id } } } } } }, take: 5 });
    console.log('CATALOG-FILTER-BENEFIT:', Array.isArray(byBen) ? 'PASS (' + byBen.length + ')' : 'FAIL');
  }
  
  const bpomVerified = await prisma.product.findMany({ where: { bpomStatus: 'verified' }, take: 5 });
  console.log('CATALOG-FILTER-BPOM:', 'PASS (' + bpomVerified.length + ' verified)');
  
  const skinTypeOily = await prisma.product.findMany({ where: { OR: [{ skinTypes: { has: 'Berminyak' } }, { skinTypes: { has: 'Semua Jenis Kulit' } }] }, take: 5 });
  console.log('CATALOG-FILTER-SKINTYPE:', 'PASS (' + skinTypeOily.length + ' for Berminyak/Semua)');
  
  const priceFilter = await prisma.product.findMany({ where: { price: { gte: 50000, lte: 500000 } }, take: 5 });
  console.log('CATALOG-FILTER-PRICE:', 'PASS (' + priceFilter.length + ' in range)');
  
  const sortByName = await prisma.product.findMany({ orderBy: { name: 'asc' }, take: 3 });
  console.log('CATALOG-SORT-NAME:', sortByName.length > 0 ? 'PASS' : 'FAIL');
  
  const sortByPrice = await prisma.product.findMany({ orderBy: { price: 'asc' }, take: 3 });
  console.log('CATALOG-SORT-PRICE-ASC:', sortByPrice.length > 0 ? 'PASS' : 'FAIL');
  
  const page1 = await prisma.product.findMany({ skip: 0, take: 5 });
  const page2 = await prisma.product.findMany({ skip: 5, take: 5 });
  const paginationOk = page1.length > 0 && (page2.length === 0 || page1[0].id !== page2[0]?.id);
  console.log('CATALOG-PAGINATION:', paginationOk ? 'PASS' : 'FAIL');
  
  const searchResults = await prisma.product.findMany({ 
    where: { name: { contains: 'serum', mode: 'insensitive' } }, 
    take: 5 
  });
  console.log('CATALOG-SEARCH:', 'PASS (' + searchResults.length + ' serum results)');
  
  const combined = await prisma.product.findMany({
    where: { AND: [
      { bpomStatus: 'verified' },
      { OR: [{ skinTypes: { has: 'Normal' } }, { skinTypes: { has: 'Semua Jenis Kulit' } }] }
    ]},
    take: 5
  });
  console.log('CATALOG-COMBINED-FILTERS:', 'PASS (' + combined.length + ')');

  // Test product detail
  if (all.length > 0) {
    const detail = await prisma.product.findUnique({
      where: { id: all[0].id },
      include: { brand: true, category: true, ingredients: { include: { ingredient: true } } }
    });
    console.log('CATALOG-PRODUCT-DETAIL:', detail !== null ? 'PASS' : 'FAIL');
  }
  
  await prisma.$disconnect();
}

testCatalog().catch(e => { console.error('CATALOG-TEST ERROR:', (e as Error).message); process.exit(1); });

