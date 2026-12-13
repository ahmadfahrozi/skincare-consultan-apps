'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BrandLogoMark } from './ui/Icons';

export default function Footer() {
  const pathname = usePathname();
  if (pathname?.startsWith('/admin')) {
    return null;
  }

  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-[#F2ECE2] border-t border-[#E7DFD2] pt-12 sm:pt-14 pb-24 lg:pb-10 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-8 mb-10">
          {/* Brand */}
          <div className="min-w-0">
            <Link href="/" className="inline-flex items-center gap-2.5 mb-3.5 group">
              <div className="w-8 h-8 bg-[#171816] text-[#FAF8F4] rounded-full flex items-center justify-center group-hover:bg-[#4A5D4B] transition-colors shrink-0">
                <BrandLogoMark className="w-4 h-4" />
              </div>
              <span className="font-editorial text-xl font-semibold text-[#171816] tracking-[0.14em] uppercase">
                SkinCheck
              </span>
            </Link>
            <p className="text-[#5E5C56] text-xs sm:text-sm leading-relaxed max-w-xs">
              Kurasi produk skincare, analisis visual wajah berbasis AI, dan transparansi registrasi BPOM dalam satu platform.
            </p>
          </div>

          {/* Shop */}
          <div>
            <h3 className="text-[11px] font-bold text-[#171816] uppercase tracking-[0.16em] mb-3.5">
              Shop &amp; Kurasi
            </h3>
            <ul className="flex flex-col gap-2.5">
              <li>
                <Link href="/products" className="text-sm text-[#5E5C56] hover:text-[#171816] transition-colors">
                  Semua Produk
                </Link>
              </li>
              <li>
                <Link href="/products?bpom=verified" className="text-sm text-[#5E5C56] hover:text-[#171816] transition-colors">
                  Terverifikasi BPOM
                </Link>
              </li>
              <li>
                <Link href="/consultant" className="text-sm text-[#5E5C56] hover:text-[#171816] transition-colors">
                  AI Skincare Consultant
                </Link>
              </li>
            </ul>
          </div>

          {/* Skin Tech */}
          <div>
            <h3 className="text-[11px] font-bold text-[#171816] uppercase tracking-[0.16em] mb-3.5">
              Skin Technology
            </h3>
            <ul className="flex flex-col gap-2.5">
              <li>
                <Link href="/skin-analysis" className="text-sm text-[#5E5C56] hover:text-[#171816] transition-colors">
                  Face Skin Analysis
                </Link>
              </li>
              <li>
                <Link href="/routine" className="text-sm text-[#5E5C56] hover:text-[#171816] transition-colors">
                  My Routine Timeline
                </Link>
              </li>
              <li>
                <Link href="/skin-progress" className="text-sm text-[#5E5C56] hover:text-[#171816] transition-colors">
                  Skin Progress
                </Link>
              </li>
            </ul>
          </div>

          {/* Verification */}
          <div>
            <h3 className="text-[11px] font-bold text-[#171816] uppercase tracking-[0.16em] mb-3.5">
              Keamanan &amp; Akun
            </h3>
            <ul className="flex flex-col gap-2.5">
              <li>
                <Link href="/verify" className="text-sm text-[#5E5C56] hover:text-[#171816] transition-colors">
                  Cek Nomor BPOM
                </Link>
              </li>
              <li>
                <Link href="/skin-analysis/history" className="text-sm text-[#5E5C56] hover:text-[#171816] transition-colors">
                  Riwayat Analisis
                </Link>
              </li>
              <li>
                <Link href="/profile" className="text-sm text-[#5E5C56] hover:text-[#171816] transition-colors">
                  Profil Saya
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom */}
        <div className="pt-6 border-t border-[#DED5C7] flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <p className="text-[#5E5C56] text-xs font-medium">
            © {currentYear} SKINCHECK. All rights reserved.
          </p>
          <p className="text-[#8A877F] text-xs max-w-xl leading-relaxed">
            Informasi produk, kandungan, status BPOM, dan analisis visual disediakan sebagai referensi informatif. Tidak menggantikan konsultasi atau diagnosis medis.
          </p>
        </div>
      </div>
    </footer>
  );
}
