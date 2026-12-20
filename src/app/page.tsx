import { prisma } from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import ProductCard from '@/components/ProductCard';
import {
  ArrowRightIcon,
  BottlePlaceholderIcon,
  ScanFaceIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from '@/components/ui/Icons';

export const dynamic = 'force-dynamic';

type StoredRecommendedProduct = {
  id: string;
  name: string;
  brand: string;
  category: string;
  price: number | null;
  imageUrl: string | null;
  bpomStatus?: string | null;
};

export default async function Home() {
  const user = await getCurrentUser();
  if (user?.role === 'admin') redirect('/admin/dashboard');

  const [categories, featuredBrands, featuredProducts, latestAnalysis] = await Promise.all([
    prisma.category.findMany({
      take: 8,
      orderBy: { name: 'asc' },
      include: {
        products: {
          where: {
            AND: [{ imageUrl: { not: null } }, { imageUrl: { not: '' } }],
          },
          take: 1,
          orderBy: { createdAt: 'desc' },
          select: { imageUrl: true },
        },
      },
    }),
    prisma.brand.findMany({
      where: { products: { some: {} } },
      take: 10,
      orderBy: { name: 'asc' },
      select: { id: true, name: true, logoUrl: true },
    }),
    prisma.product.findMany({
      take: 8,
      where: {
        bpomStatus: 'verified',
        price: { not: null },
        AND: [{ imageUrl: { not: null } }, { imageUrl: { not: '' } }],
      },
      orderBy: { createdAt: 'desc' },
      include: {
        brand: true,
        category: true,
        ingredients: {
          take: 2,
          include: { ingredient: { select: { name: true } } },
        },
      },
    }),
    user
      ? prisma.skinAnalysis.findFirst({
          where: { userId: user.id },
          orderBy: { createdAt: 'desc' },
        })
      : Promise.resolve(null),
  ]);

  const personalRecommendations = Array.isArray(latestAnalysis?.recommendedProducts)
    ? (latestAnalysis.recommendedProducts as unknown as StoredRecommendedProduct[]).slice(0, 4)
    : [];

  return (
    <div className="flex flex-col">
      {/* 1. Full-Bleed Editorial Hero (Futuristic Luxury Beauty-Tech) */}
      <section className="relative px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-8">
        <div className="max-w-7xl mx-auto">
          <div className="relative rounded-[24px] sm:rounded-[34px] overflow-hidden border border-[#E7DFD2] bg-[#EDE5D8] min-h-[380px] sm:min-h-[480px] lg:min-h-[540px] flex items-center">
            <img
              src="/images/campaign-hero-wide.jpg"
              alt="SKINCHECK Curated Skincare Editorial"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#FAF8F4]/95 via-[#FAF8F4]/85 to-[#FAF8F4]/30 sm:via-[#FAF8F4]/58 sm:to-transparent" />

            <div className="relative z-10 max-w-xl px-5 sm:px-10 lg:px-14 py-10 sm:py-12 space-y-4 sm:space-y-5 animate-fade-up">
              <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.2em] text-[#4A5D4B]">
                Beauty Intelligence &amp; Curated Skincare
              </p>

              <h1 className="font-editorial text-[34px] sm:text-5xl lg:text-[58px] font-semibold text-[#171816] leading-[1.04] tracking-tight">
                Skincare, Curated With Precision.
              </h1>

              <p className="text-sm sm:text-base text-[#4A4944] max-w-md leading-relaxed">
                Temukan formulasi yang selaras dengan kondisi kulitmu melalui kurasi produk BPOM dan analisis visual AI.
              </p>

              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
                <Link
                  href="/products"
                  className="inline-flex items-center justify-center gap-2 px-6 sm:px-7 py-3 sm:py-3.5 rounded-full bg-[#171816] text-[#FAF8F4] text-xs sm:text-sm font-semibold hover:bg-[#4A5D4B] transition-colors"
                >
                  <span>Shop Skincare</span>
                  <ArrowRightIcon className="w-4 h-4" />
                </Link>
                <Link
                  href="/skin-analysis"
                  className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 sm:py-3.5 rounded-full glass-overlay text-[#171816] text-xs sm:text-sm font-semibold hover:bg-white transition-colors"
                >
                  <ScanFaceIcon className="w-4 h-4 text-[#4A5D4B]" />
                  <span>Try Skin Analysis</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Visual Skincare Categories (2-col 375px, 4-col tablet, 8-col desktop) */}
      <section className="py-7 sm:py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4 mb-5 sm:mb-6">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#4A5D4B]">
                Browse By Step
              </p>
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#171816] mt-0.5">
                Kategori Skincare
              </h2>
            </div>
            <Link
              href="/products"
              className="text-xs font-semibold text-[#354536] hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <span>Semua</span>
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 sm:gap-4">
            {categories.map((cat) => {
              const sampleImg = cat.products[0]?.imageUrl;
              return (
                <Link
                  key={cat.id}
                  href={`/products?category=${cat.id}`}
                  className="group flex flex-col items-center text-center gap-2 min-w-0"
                >
                  <div className="w-full aspect-square rounded-2xl bg-[#F2ECE2] border border-[#E7DFD2] p-3.5 sm:p-3 flex items-center justify-center overflow-hidden group-hover:border-[#4A5D4B]/50 group-hover:bg-white transition-all">
                    {sampleImg ? (
                      <img
                        src={sampleImg}
                        alt={cat.name}
                        className="w-full h-full object-contain mix-blend-multiply group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <BottlePlaceholderIcon className="w-8 h-8 text-[#9E9585] group-hover:text-[#4A5D4B] transition-colors" />
                    )}
                  </div>
                  <span className="text-xs font-semibold text-[#171816] group-hover:text-[#4A5D4B] transition-colors truncate w-full px-1">
                    {cat.name}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Featured Collection & Promo Split Banners */}
      <section className="py-5 sm:py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
            <Link
              href="/products?bpom=verified"
              className="lg:col-span-7 group relative rounded-[24px] sm:rounded-[28px] overflow-hidden border border-[#E7DFD2] bg-[#EAE2D4] min-h-[250px] sm:min-h-[320px] flex items-end p-4 sm:p-6"
            >
              <img
                src="/images/hero-editorial.jpg"
                alt="BPOM Verified Skincare Collection"
                className="absolute inset-0 w-full h-full object-cover group-hover:scale-103 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#171816]/55 via-transparent to-transparent" />

              <div className="relative z-10 glass-overlay rounded-2xl p-4 sm:p-5 w-full sm:max-w-md flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#354536]">
                    <ShieldCheckIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>Verified Shelf</span>
                  </span>
                  <h3 className="font-editorial text-xl sm:text-2xl font-semibold text-[#171816] mt-0.5 truncate">
                    Koleksi Terdaftar BPOM
                  </h3>
                  <p className="text-xs text-[#5E5C56] mt-0.5 line-clamp-2">
                    Rangkaian skincare dengan status verifikasi resmi.
                  </p>
                </div>
                <span className="w-9 h-9 rounded-full bg-[#171816] text-[#FAF8F4] flex items-center justify-center shrink-0 group-hover:bg-[#4A5D4B] transition-colors">
                  <ArrowRightIcon className="w-4 h-4" />
                </span>
              </div>
            </Link>

            <Link
              href="/consultant"
              className="lg:col-span-5 group relative rounded-[24px] sm:rounded-[28px] overflow-hidden border border-[#E7DFD2] bg-[#E8E2D8] min-h-[250px] sm:min-h-[320px] flex items-end p-4 sm:p-6"
            >
              <img
                src="/images/scan-editorial.jpg"
                alt="AI Skincare Consultation"
                className="absolute inset-0 w-full h-full object-cover group-hover:scale-103 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#171816]/65 via-transparent to-transparent" />

              <div className="relative z-10 glass-dark text-[#FAF8F4] rounded-2xl p-4 sm:p-5 w-full flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#CED9CF]">
                    <SparklesIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>Personal Advisor</span>
                  </span>
                  <h3 className="font-editorial text-xl sm:text-2xl font-semibold mt-0.5 truncate">
                    AI Skincare Consultant
                  </h3>
                  <p className="text-xs text-[#DED9CE] mt-0.5 line-clamp-2">
                    Konsultasi kandungan aktif &amp; kecocokan produk katalog.
                  </p>
                </div>
                <span className="w-9 h-9 rounded-full bg-[#FAF8F4] text-[#171816] flex items-center justify-center shrink-0 group-hover:bg-[#ECF1EC] transition-colors">
                  <ArrowRightIcon className="w-4 h-4" />
                </span>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* 4. Personalized Shelf (Only if user has real recommendations from latest scan) */}
      {personalRecommendations.length > 0 && (
        <section className="py-8 sm:py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#4A5D4B]">
                  Tailored To Your Latest Scan · {latestAnalysis?.estimatedSkinType}
                </p>
                <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#171816] mt-0.5">
                  Rekomendasi Untukmu
                </h2>
              </div>
              <Link
                href="/skin-analysis/history"
                className="text-xs font-semibold text-[#354536] hover:underline inline-flex items-center gap-1 shrink-0"
              >
                <span>Detail</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
              {personalRecommendations.map((product) => (
                <ProductCard
                  key={product.id}
                  id={product.id}
                  name={product.name}
                  brand={product.brand}
                  category={product.category}
                  price={product.price}
                  imageUrl={product.imageUrl}
                  bpomStatus={product.bpomStatus}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 5. Curated Product Showcase (Sociolla 4-Col Grid) */}
      <section className="py-8 sm:py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#4A5D4B]">
                Curated Selection
              </p>
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#171816] mt-0.5">
                Produk Pilihan
              </h2>
            </div>
            <Link
              href="/products"
              className="text-xs font-semibold text-[#171816] hover:text-[#4A5D4B] transition-colors inline-flex items-center gap-1.5 shrink-0"
            >
              <span>Lihat Semua</span>
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
            {featuredProducts.map((product) => (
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
                keyIngredients={product.ingredients.map((pi) => pi.ingredient.name)}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 6. Featured Brands Showcase */}
      {featuredBrands.length > 0 && (
        <section className="py-10 sm:py-12 bg-[#F2ECE2]/75 border-y border-[#E7DFD2]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#4A5D4B]">
                  Official Directory
                </p>
                <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#171816] mt-0.5">
                  Featured Brands
                </h2>
              </div>
              <Link
                href="/products"
                className="text-xs font-semibold text-[#354536] hover:underline inline-flex items-center gap-1 shrink-0"
              >
                <span>Jelajahi</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4">
              {featuredBrands.map((brand) => (
                <Link
                  key={brand.id}
                  href={`/products?brand=${brand.id}`}
                  className="group luxury-card rounded-2xl h-16 sm:h-20 px-3 sm:px-4 flex items-center justify-center text-center editorial-card-hover min-w-0"
                >
                  {brand.logoUrl ? (
                    <img
                      src={brand.logoUrl}
                      alt={brand.name}
                      className="max-h-8 max-w-[110px] object-contain opacity-85 group-hover:opacity-100 transition-opacity"
                    />
                  ) : (
                    <span className="font-editorial text-sm sm:text-base lg:text-lg font-semibold tracking-[0.1em] uppercase text-[#171816] group-hover:text-[#4A5D4B] transition-colors truncate w-full">
                      {brand.name}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 7. Futuristic Skin Analysis Campaign Section */}
      <section className="py-10 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative rounded-[28px] sm:rounded-[34px] overflow-hidden border border-[#E7DFD2] bg-[#171816] text-[#FAF8F4]">
            {/* Subtle ambient olive radial glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[radial-gradient(circle,rgba(74,93,75,0.35)_0%,transparent_70%)]"
            />
            <div className="grid grid-cols-1 lg:grid-cols-12 items-center relative z-10">
              <div className="lg:col-span-7 p-6 sm:p-10 lg:p-14 space-y-5 sm:space-y-6">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.18em] text-[#CED9CF]">
                  <ScanFaceIcon className="w-3.5 h-3.5" />
                  <span>Visual Skin Diagnostic</span>
                </div>

                <h2 className="font-editorial text-3xl sm:text-4xl lg:text-[44px] font-semibold leading-[1.08] tracking-tight">
                  Kenali Kondisi Kulitmu dalam Hitungan Detik.
                </h2>

                <p className="text-xs sm:text-sm text-[#CFC9BE] max-w-lg leading-relaxed">
                  Unggah foto wajah atau gunakan kamera untuk meninjau indikator visual kulit, memilih prioritas perawatan, dan menyusun rutinitas pagi–malam.
                </p>

                <div className="grid grid-cols-3 gap-2 sm:gap-3 max-w-md pt-1">
                  {[
                    { num: '01', label: 'Face Scan' },
                    { num: '02', label: 'Visual Chart' },
                    { num: '03', label: 'My Routine' },
                  ].map((item) => (
                    <div
                      key={item.num}
                      className="rounded-xl sm:rounded-2xl bg-white/8 border border-white/14 px-3 py-2.5 sm:px-3.5 sm:py-3"
                    >
                      <span className="font-mono text-[10px] text-[#CED9CF] block">{item.num}</span>
                      <span className="font-display text-[11px] sm:text-xs font-semibold text-white mt-0.5 block truncate">
                        {item.label}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
                  <Link
                    href="/skin-analysis"
                    className="inline-flex items-center gap-2 px-6 sm:px-7 py-3 sm:py-3.5 rounded-full bg-[#FAF8F4] text-[#171816] text-xs sm:text-sm font-semibold hover:bg-[#ECF1EC] transition-colors"
                  >
                    <span>Mulai Skin Analysis</span>
                    <ArrowRightIcon className="w-4 h-4" />
                  </Link>
                  <Link
                    href="/routine"
                    className="inline-flex items-center px-5 sm:px-6 py-3 sm:py-3.5 rounded-full bg-white/10 border border-white/15 text-[#FAF8F4] text-xs sm:text-sm font-semibold hover:bg-white/15 transition-colors"
                  >
                    Buka My Routine
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5 relative min-h-[240px] sm:min-h-[300px] lg:min-h-[430px] h-full">
                <img
                  src="/images/scan-editorial.jpg"
                  alt="Visual Skin Analysis Experience"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t lg:bg-gradient-to-r from-[#171816] via-[#171816]/30 to-transparent" />
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
