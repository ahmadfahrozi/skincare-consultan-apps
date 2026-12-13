import { prisma } from '@/lib/prisma';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import ProductImage from '@/components/ProductImage';
import ProductCard from '@/components/ProductCard';
import OpenAiButton from '@/components/ui/OpenAiButton';
import {
  ArrowLeftIcon,
  ExternalLinkIcon,
  FlaskIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from '@/components/ui/Icons';

export default async function ProductDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = await params;
  const product = await prisma.product.findUnique({
    where: { id: resolvedParams.id },
    include: {
      brand: true,
      category: true,
      ingredients: {
        include: {
          ingredient: {
            include: {
              benefits: { include: { benefit: true } },
            },
          },
        },
      },
    },
  });

  if (!product) {
    notFound();
  }

  const relatedProducts = await prisma.product.findMany({
    where: {
      categoryId: product.categoryId,
      id: { not: product.id },
    },
    take: 4,
    orderBy: [{ bpomStatus: 'desc' }, { createdAt: 'desc' }],
    include: {
      brand: true,
      category: true,
    },
  });

  const benefitMap = new Map<string, { id: string; name: string; description: string | null }>();
  product.ingredients.forEach((pi) => {
    if (pi.ingredient?.benefits) {
      pi.ingredient.benefits.forEach((ib) => {
        benefitMap.set(ib.benefit.id, ib.benefit);
      });
    }
  });
  const productBenefits = Array.from(benefitMap.values());

  const numericPrice = product.price ? Number(product.price) : null;
  const formattedPrice =
    numericPrice !== null && !Number.isNaN(numericPrice) && numericPrice > 0
      ? new Intl.NumberFormat('id-ID', {
          style: 'currency',
          currency: 'IDR',
          minimumFractionDigits: 0,
        }).format(numericPrice)
      : 'Harga belum tersedia';

  const isBpomVerified = product.bpomStatus === 'verified';

  return (
    <div className="min-h-screen pb-24">
      {/* Breadcrumb Bar */}
      <div className="border-b border-[#E7DFD2] bg-[#FAF8F4]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-12 sm:h-14 flex items-center justify-between gap-4">
          <Link
            href="/products"
            className="inline-flex items-center gap-2 text-[#5E5C56] hover:text-[#171816] transition-colors text-xs sm:text-sm font-medium shrink-0"
          >
            <ArrowLeftIcon className="w-4 h-4" />
            <span>Kembali ke Katalog</span>
          </Link>
          <div className="hidden sm:flex items-center gap-2 text-xs text-[#8A877F] min-w-0 truncate">
            <Link href={`/products?brand=${product.brandId}`} className="hover:text-[#171816] truncate">
              {product.brand.name}
            </Link>
            <span>/</span>
            <Link href={`/products?category=${product.categoryId}`} className="hover:text-[#171816] truncate">
              {product.category.name}
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10">
        {/* Balanced Responsive Layout: 1-col mobile, 2-col tablet (md: 5/7) & desktop (lg: 5/7) */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-7 lg:gap-12 items-start">
          {/* Left Column: Controlled Studio Product Frame (Never cropped, never oversized) */}
          <div className="md:col-span-5 md:sticky md:top-24 min-w-0">
            <div className="relative bg-[#F5F1E9] rounded-[24px] sm:rounded-[28px] aspect-[4/3.2] md:aspect-square max-h-[300px] sm:max-h-[360px] md:max-h-[390px] lg:max-h-[460px] w-full flex items-center justify-center p-7 sm:p-10 lg:p-12 border border-[#E7DFD2] overflow-hidden shadow-xs">
              {/* Subtle futuristic studio ambient highlight behind bottle */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-6 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.85)_0%,rgba(206,217,207,0.18)_55%,transparent_75%)]"
              />

              <div className="relative z-10 w-full h-full flex items-center justify-center">
                <ProductImage imageUrl={product.imageUrl} alt={product.name} />
              </div>

              <div className="absolute top-3.5 left-3.5 right-3.5 sm:top-4 sm:left-4 sm:right-4 flex items-center justify-between gap-2 z-20">
                <span className="glass-overlay text-[#171816] px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.12em] truncate max-w-[140px]">
                  {product.category.name}
                </span>
                {isBpomVerified && (
                  <span className="bg-[#ECF1EC]/95 backdrop-blur-md border border-[#CED9CF] text-[#354536] px-3 py-1 rounded-full font-bold text-[10px] sm:text-[11px] uppercase tracking-[0.1em] flex items-center gap-1.5 shrink-0">
                    <ShieldCheckIcon className="w-3.5 h-3.5" strokeWidth={2} />
                    <span>BPOM</span>
                  </span>
                )}
              </div>

              {product.size && (
                <div className="absolute bottom-3.5 right-3.5 sm:bottom-4 sm:right-4 z-20 glass-overlay px-3 py-1 rounded-full font-mono text-[11px] font-medium text-[#171816]">
                  {product.size}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Structured Product Specifications & Ingredient Highlights */}
          <div className="md:col-span-7 flex flex-col gap-6 min-w-0">
            {/* Primary Info Card */}
            <div className="luxury-card rounded-[24px] p-5 sm:p-7 space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/products?brand=${product.brandId}`}
                  className="text-xs font-bold tracking-[0.18em] text-[#4A5D4B] uppercase hover:text-[#354536] transition-colors"
                >
                  {product.brand.name}
                </Link>
                <span className="w-1 h-1 rounded-full bg-[#C9BEA9]" />
                <Link
                  href={`/products?category=${product.categoryId}`}
                  className="text-xs font-medium text-[#5E5C56] hover:text-[#171816] transition-colors"
                >
                  {product.category.name}
                </Link>
              </div>

              <div>
                <h1 className="font-editorial text-2xl sm:text-3xl lg:text-[36px] font-semibold text-[#171816] tracking-tight leading-[1.14]">
                  {product.name}
                </h1>

                <div className="mt-3 flex flex-wrap items-baseline gap-2.5">
                  <span className="font-display text-2xl sm:text-3xl font-bold text-[#171816] tabular-nums">
                    {formattedPrice}
                  </span>
                  {product.size && (
                    <span className="font-mono text-xs sm:text-sm text-[#8A877F]">
                      / {product.size}
                    </span>
                  )}
                </div>
              </div>

              {product.skinTypes && product.skinTypes.length > 0 && (
                <div className="pt-1">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#8A877F] mb-2">
                    Cocok Untuk Tipe Kulit
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {product.skinTypes.map((type) => (
                      <Link
                        key={type}
                        href={`/products?skinType=${encodeURIComponent(type)}`}
                        className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[#ECF1EC] text-[#354536] border border-[#CED9CF] hover:bg-[#DFEBDF] transition-colors"
                      >
                        {type}
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {product.purchaseUrl ? (
                  <a
                    href={product.purchaseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 bg-[#171816] text-[#FAF8F4] px-6 py-3.5 rounded-full text-xs sm:text-sm font-semibold hover:bg-[#4A5D4B] transition-colors"
                  >
                    <span>Kunjungi Toko Resmi</span>
                    <ExternalLinkIcon className="w-4 h-4" />
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="inline-flex items-center justify-center bg-[#EFEAE0] text-[#8A877F] px-6 py-3.5 rounded-full text-xs sm:text-sm font-semibold cursor-not-allowed"
                  >
                    Tautan Toko Belum Tersedia
                  </button>
                )}

                <OpenAiButton
                  prompt={`Apakah produk ${product.name} dari ${product.brand.name} cocok untuk kondisi kulit saya, dan bagaimana urutan pakainya?`}
                  label="Tanya AI Consultant"
                  className="rounded-full w-full"
                />
              </div>
            </div>

            {/* BPOM Status Card */}
            <section>
              <h2 className="text-[11px] font-bold text-[#5E5C56] uppercase tracking-[0.18em] mb-2.5">
                Status Registrasi BPOM
              </h2>
              <div
                className={`rounded-2xl p-5 border ${
                  isBpomVerified
                    ? 'bg-[#ECF1EC]/85 border-[#CED9CF] ambient-olive-glow'
                    : 'bg-white border-[#E7DFD2]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                        isBpomVerified
                          ? 'bg-[#4A5D4B] text-white'
                          : 'bg-[#F2ECE2] text-[#8A877F] border border-[#E7DFD2]'
                      }`}
                    >
                      {isBpomVerified ? (
                        <ShieldCheckIcon className="w-5 h-5" />
                      ) : (
                        <ShieldAlertIcon className="w-5 h-5" />
                      )}
                    </div>

                    <div className="min-w-0">
                      {product.bpomStatus === 'verified' ? (
                        <>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-sm font-bold text-[#171816]">
                              Terverifikasi BPOM
                            </h3>
                            <span className="text-[10px] font-bold uppercase tracking-wider bg-white text-[#354536] border border-[#CED9CF] px-2 py-0.5 rounded-full">
                              Terdaftar
                            </span>
                          </div>
                          {product.bpomNumber && (
                            <p className="font-mono text-sm font-semibold text-[#354536] mt-1 break-all">
                              {product.bpomNumber}
                            </p>
                          )}
                          {product.bpomVerifiedAt && (
                            <p className="text-[11px] text-[#5E5C56] mt-0.5">
                              Dicek{' '}
                              {new Date(product.bpomVerifiedAt).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'long',
                                year: 'numeric',
                              })}
                            </p>
                          )}
                        </>
                      ) : product.bpomStatus === 'not_found' ? (
                        <>
                          <h3 className="font-display text-sm font-bold text-[#171816]">
                            Tidak Ditemukan pada Data BPOM
                          </h3>
                          <p className="text-xs text-[#5E5C56] mt-0.5">
                            Nomor registrasi tidak ditemukan saat pemeriksaan terakhir.
                          </p>
                        </>
                      ) : (
                        <>
                          <h3 className="font-display text-sm font-bold text-[#171816]">
                            Belum Terverifikasi BPOM
                          </h3>
                          <p className="text-xs text-[#5E5C56] mt-0.5">
                            Data registrasi BPOM untuk produk ini belum diperiksa.
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  {product.bpomUrl ? (
                    <a
                      href={product.bpomUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-white border border-[#CED9CF] text-xs font-semibold text-[#354536] hover:bg-[#FAF8F4] transition-colors shrink-0"
                    >
                      <span>CekBPOM</span>
                      <ExternalLinkIcon className="w-3.5 h-3.5" />
                    </a>
                  ) : !isBpomVerified ? (
                    <Link
                      href="/verify"
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[#171816] text-xs font-semibold text-[#FAF8F4] hover:bg-[#4A5D4B] transition-colors shrink-0"
                    >
                      <span>Cek Manual</span>
                    </Link>
                  ) : null}
                </div>
              </div>
            </section>

            {/* Ingredient Highlights */}
            <section>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-[11px] font-bold text-[#5E5C56] uppercase tracking-[0.18em]">
                  Ingredient Highlights
                </h2>
                <span className="font-mono text-[11px] text-[#8A877F]">
                  {product.ingredients.length} bahan aktif
                </span>
              </div>
              {product.ingredients.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {product.ingredients.map((pi) => (
                    <Link
                      key={pi.ingredientId}
                      href={`/products?ingredient=${pi.ingredientId}`}
                      className="group luxury-card rounded-2xl p-4 editorial-card-hover flex flex-col gap-2 min-w-0"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-xl bg-[#ECF1EC] border border-[#CED9CF] text-[#354536] flex items-center justify-center shrink-0 group-hover:bg-[#4A5D4B] group-hover:text-white transition-colors">
                          <FlaskIcon className="w-3.5 h-3.5" />
                        </span>
                        <span className="font-display font-bold text-sm text-[#171816] group-hover:text-[#354536] truncate">
                          {pi.ingredient.name}
                        </span>
                      </div>
                      {pi.ingredient.description && (
                        <p className="text-xs text-[#5E5C56] line-clamp-2 leading-relaxed">
                          {pi.ingredient.description}
                        </p>
                      )}
                      {pi.ingredient.benefits.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {pi.ingredient.benefits.slice(0, 2).map((ib) => (
                            <span
                              key={ib.benefitId}
                              className="text-[10px] font-medium bg-[#FAF8F4] text-[#5E5C56] border border-[#E7DFD2] px-2 py-0.5 rounded-full truncate max-w-full"
                            >
                              {ib.benefit.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="bg-white rounded-2xl p-5 border border-[#E7DFD2] text-sm text-[#8A877F]">
                  Daftar kandungan aktif untuk produk ini belum tercatat di katalog.
                </div>
              )}
            </section>

            {/* Main Benefits */}
            <section>
              <h2 className="text-[11px] font-bold text-[#5E5C56] uppercase tracking-[0.18em] mb-2.5">
                Manfaat Utama
              </h2>
              {productBenefits.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {productBenefits.map((benefit) => (
                    <Link
                      key={benefit.id}
                      href={`/products?benefit=${benefit.id}`}
                      className="inline-flex items-center gap-2 text-xs sm:text-sm bg-white text-[#171816] px-3.5 py-2 rounded-full border border-[#E7DFD2] hover:border-[#4A5D4B] hover:bg-[#ECF1EC]/50 transition-all font-medium"
                    >
                      <SparklesIcon className="w-3.5 h-3.5 text-[#4A5D4B] shrink-0" />
                      <span>{benefit.name}</span>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="bg-white rounded-2xl p-4 border border-[#E7DFD2] text-xs text-[#8A877F]">
                  Informasi manfaat spesifik belum tersedia.
                </div>
              )}
            </section>

            {/* Overview */}
            {product.description && (
              <section className="luxury-card rounded-2xl p-5">
                <h2 className="text-[11px] font-bold text-[#5E5C56] uppercase tracking-[0.18em] mb-2">
                  Tentang Produk
                </h2>
                <p className="text-[#4A4944] leading-relaxed text-sm">{product.description}</p>
              </section>
            )}
          </div>
        </div>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section className="mt-14 sm:mt-16 pt-10 sm:pt-12 border-t border-[#E7DFD2]">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#4A5D4B] mb-1">
                  You May Also Like
                </p>
                <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#171816]">
                  Serupa dalam {product.category.name}
                </h2>
              </div>
              <Link
                href={`/products?category=${product.categoryId}`}
                className="text-xs font-semibold text-[#354536] hover:underline shrink-0"
              >
                Lihat Semua
              </Link>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
              {relatedProducts.map((rel) => (
                <ProductCard
                  key={rel.id}
                  id={rel.id}
                  name={rel.name}
                  brand={rel.brand.name}
                  category={rel.category.name}
                  price={rel.price ? Number(rel.price) : null}
                  imageUrl={rel.imageUrl}
                  bpomStatus={rel.bpomStatus}
                  size={rel.size}
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
