'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowRightIcon,
  BrandLogoMark,
  CatalogGridIcon,
  CloseIcon,
  LogoutIcon,
  MenuIcon,
  RoutineClockIcon,
  ScanFaceIcon,
  SearchIcon,
  SparklesIcon,
} from './ui/Icons';

export interface HeaderUser {
  id: string;
  username: string;
  role: 'admin' | 'user';
  email?: string | null;
  name?: string | null;
}

interface HeaderProps {
  user?: HeaderUser | null;
  isLoggedIn?: boolean;
}

const QUICK_SEARCH_CHIPS = [
  { label: 'Serum', href: '/products?q=Serum' },
  { label: 'Moisturizer', href: '/products?q=Moisturizer' },
  { label: 'Sunscreen', href: '/products?q=Sunscreen' },
  { label: 'Niacinamide', href: '/products?q=Niacinamide' },
  { label: 'Ceramide', href: '/products?q=Ceramide' },
  { label: 'BPOM Verified', href: '/products?bpom=verified' },
];

export default function Header({ user, isLoggedIn: initialIsLoggedIn = false }: HeaderProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  const isLoggedIn = !!user || initialIsLoggedIn;
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    if (!isSearchOpen) return;
    const t = window.setTimeout(() => searchInputRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [isSearchOpen]);

  useEffect(() => {
    if (isAdmin && !pathname.startsWith('/admin')) {
      router.replace('/admin/dashboard');
    }
  }, [isAdmin, pathname, router]);

  const navLinks = [
    { name: 'Skincare', href: '/products' },
    { name: 'Skin Analysis', href: '/skin-analysis' },
    { name: 'Routine', href: '/routine' },
    { name: 'Progress', href: '/skin-progress' },
    { name: 'AI Chat', href: '/consultant' },
    { name: 'BPOM', href: '/verify' },
  ];

  const mobileTabs = [
    { name: 'Home', href: '/', icon: BrandLogoMark },
    { name: 'Shop', href: '/products', icon: CatalogGridIcon },
    { name: 'Scan', href: '/skin-analysis', icon: ScanFaceIcon },
    { name: 'Routine', href: '/routine', icon: RoutineClockIcon },
    { name: 'AI Chat', href: '/consultant', icon: SparklesIcon },
  ];

  const handleLogout = async () => {
    if (!confirm('Yakin ingin keluar dari akun Anda?')) return;
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/');
      router.refresh();
    } catch (error) {
      console.error('Failed to logout', error);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    setIsSearchOpen(false);
    if (trimmed) {
      router.push(`/products?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push('/products');
    }
  };

  if (pathname.startsWith('/admin') || isAdmin) {
    return null;
  }

  const isLinkActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  const initials = (user?.name || user?.username || 'U').slice(0, 1).toUpperCase();

  return (
    <>
      <header className="fixed top-0 inset-x-0 z-50 h-16 sm:h-20 glass-nav transition-colors">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-full flex items-center justify-between gap-2 sm:gap-4">
          {/* Editorial Wordmark */}
          <Link href="/" className="flex items-center gap-2 sm:gap-2.5 group shrink-0 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 bg-[#171816] text-[#FAF8F4] rounded-full flex items-center justify-center group-hover:bg-[#4A5D4B] transition-colors shrink-0">
              <BrandLogoMark className="w-4 h-4" />
            </div>
            <span className="font-editorial text-lg sm:text-2xl font-semibold text-[#171816] tracking-[0.1em] sm:tracking-[0.14em] uppercase truncate">
              SkinCheck
            </span>
          </Link>

          {/* Desktop Navigation (Fits cleanly from 1024px upwards) */}
          <nav
            aria-label="Navigasi utama"
            className="hidden lg:flex items-center gap-4 xl:gap-6 2xl:gap-7 min-w-0"
          >
            {navLinks.map((link) => {
              const active = isLinkActive(link.href);
              return (
                <Link
                  key={link.name}
                  href={link.href}
                  className={`relative py-2 text-xs xl:text-[13px] tracking-[0.03em] transition-colors whitespace-nowrap ${
                    active
                      ? 'text-[#171816] font-semibold'
                      : 'text-[#5E5C56] font-medium hover:text-[#171816]'
                  }`}
                >
                  <span>{link.name}</span>
                  <span
                    className={`absolute left-0 right-0 bottom-0 h-[1.5px] bg-[#4A5D4B] transition-transform duration-200 origin-left ${
                      active ? 'scale-x-100' : 'scale-x-0'
                    }`}
                  />
                </Link>
              );
            })}
          </nav>

          {/* Desktop Search & Account */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label="Cari produk skincare"
              className="inline-flex items-center gap-2 px-3 xl:px-4 py-2 rounded-full bg-white/80 border border-[#E7DFD2] text-xs font-medium text-[#5E5C56] hover:border-[#C9BEA9] hover:text-[#171816] transition-all cursor-pointer"
            >
              <SearchIcon className="w-3.5 h-3.5 text-[#4A5D4B]" />
              <span className="hidden xl:inline">Cari skincare…</span>
            </button>

            {isLoggedIn ? (
              <div className="flex items-center gap-1.5">
                {isAdmin && (
                  <Link
                    href="/admin/dashboard"
                    className="text-[11px] font-semibold text-[#354536] bg-[#ECF1EC] border border-[#CED9CF] px-3 py-1.5 rounded-full hover:bg-[#DFEBDF] transition-colors"
                  >
                    Admin
                  </Link>
                )}
                <Link
                  href="/profile"
                  className="text-xs font-semibold text-[#171816] flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full bg-white border border-[#E7DFD2] hover:border-[#C9BEA9] transition-colors"
                >
                  <span className="w-6 h-6 rounded-full bg-[#ECF1EC] text-[#354536] flex items-center justify-center font-display font-bold text-[11px]">
                    {initials}
                  </span>
                  <span className="max-w-[82px] xl:max-w-[100px] truncate">
                    {user?.name || user?.username || 'Akun'}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Keluar"
                  aria-label="Logout"
                  className="p-2 rounded-full text-[#5E5C56] hover:bg-[#FDF2F0] hover:text-[#A3483F] transition-colors cursor-pointer"
                >
                  <LogoutIcon className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link
                  href="/login"
                  className="text-xs font-semibold text-[#5E5C56] hover:text-[#171816] px-3 py-2 rounded-full transition-colors whitespace-nowrap"
                >
                  Masuk
                </Link>
                <Link
                  href="/register"
                  className="text-xs font-semibold text-[#FAF8F4] bg-[#171816] px-4 py-2 rounded-full hover:bg-[#4A5D4B] transition-colors whitespace-nowrap"
                >
                  Daftar
                </Link>
              </div>
            )}
          </div>

          {/* Mobile & Tablet Actions (< 1024px) */}
          <div className="flex lg:hidden items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label="Cari produk"
              className="inline-flex items-center gap-2 px-2.5 sm:px-3.5 py-2 rounded-full bg-white/85 border border-[#E7DFD2] text-[#171816] text-xs font-medium"
            >
              <SearchIcon className="w-4 h-4 text-[#4A5D4B]" />
              <span className="hidden sm:inline text-[#5E5C56]">Cari…</span>
            </button>
            {isLoggedIn && (
              <Link
                href="/profile"
                aria-label="Profil Saya"
                className="w-8 h-8 rounded-full bg-[#ECF1EC] border border-[#CED9CF] text-[#354536] flex items-center justify-center font-display font-bold text-xs"
              >
                {initials}
              </Link>
            )}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={isMobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
              className="p-2 text-[#171816] rounded-full border border-[#E7DFD2] bg-white/85 transition-colors"
            >
              {isMobileMenuOpen ? <CloseIcon className="w-4 h-4" /> : <MenuIcon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Glassmorphic Drawer */}
        {isMobileMenuOpen && (
          <div className="lg:hidden absolute top-full inset-x-0 glass-panel border-t-0 rounded-b-[28px] p-4 space-y-2 max-h-[calc(100dvh-5rem)] overflow-y-auto">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {[{ name: 'Home', href: '/' }, ...navLinks].map((link) => {
                const active = isLinkActive(link.href);
                return (
                  <Link
                    key={link.name}
                    href={link.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`px-4 py-3 rounded-2xl text-sm transition-colors flex items-center justify-between ${
                      active
                        ? 'bg-[#171816] text-[#FAF8F4] font-semibold'
                        : 'text-[#5E5C56] font-medium hover:text-[#171816] hover:bg-[#F2ECE2]'
                    }`}
                  >
                    <span>{link.name}</span>
                    <ArrowRightIcon className="w-3.5 h-3.5 opacity-60" />
                  </Link>
                );
              })}
            </div>

            <div className="my-2.5 border-t border-[#E7DFD2]" />

            {isLoggedIn ? (
              <div className="flex flex-col sm:flex-row gap-2">
                <Link
                  href="/profile"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="flex-1 text-center text-sm font-semibold text-[#171816] bg-white border border-[#E7DFD2] px-5 py-3 rounded-2xl"
                >
                  Profil ({user?.username})
                </Link>
                {isAdmin && (
                  <Link
                    href="/admin/dashboard"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="flex-1 text-center text-sm font-semibold text-[#354536] bg-[#ECF1EC] border border-[#CED9CF] px-5 py-3 rounded-2xl"
                  >
                    Admin Panel
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="flex-1 text-center text-sm font-semibold text-[#A3483F] bg-[#FDF2F0] border border-[#F3D4CF] px-5 py-3 rounded-2xl"
                >
                  Keluar
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="text-center text-sm font-semibold text-[#171816] bg-white border border-[#E7DFD2] px-4 py-3 rounded-2xl"
                >
                  Masuk
                </Link>
                <Link
                  href="/register"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="text-center text-sm font-semibold text-[#FAF8F4] bg-[#171816] px-4 py-3 rounded-2xl"
                >
                  Daftar
                </Link>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Futuristic Glassmorphic Search Overlay */}
      {isSearchOpen && (
        <div
          className="fixed inset-0 z-[60] bg-[#171816]/40 backdrop-blur-md flex items-start justify-center pt-16 sm:pt-28 px-4"
          onClick={() => setIsSearchOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pencarian produk skincare"
            className="w-full max-w-2xl glass-panel rounded-[28px] p-5 sm:p-7 animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A5D4B]">
                Beauty Search
              </span>
              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                aria-label="Tutup pencarian"
                className="p-1.5 rounded-full bg-white/90 border border-[#E7DFD2] text-[#5E5C56] hover:text-[#171816] cursor-pointer"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSearchSubmit} className="relative">
              <SearchIcon className="w-5 h-5 text-[#8A877F] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari serum, cleanser, brand, atau ingredients…"
                className="w-full pl-11 pr-20 sm:pr-28 py-3.5 sm:py-4 rounded-2xl bg-white border border-[#E7DFD2] text-sm sm:text-base text-[#171816] placeholder-[#8A877F] focus:outline-none focus:border-[#4A5D4B] focus:ring-2 focus:ring-[#4A5D4B]/20"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1.5 bottom-1.5 px-4 sm:px-5 rounded-xl bg-[#171816] text-[#FAF8F4] text-xs font-semibold hover:bg-[#4A5D4B] transition-colors cursor-pointer"
              >
                Cari
              </button>
            </form>

            <div className="mt-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A877F] mb-2.5">
                Pencarian Populer
              </p>
              <div className="flex flex-wrap gap-2">
                {QUICK_SEARCH_CHIPS.map((chip) => (
                  <Link
                    key={chip.label}
                    href={chip.href}
                    onClick={() => setIsSearchOpen(false)}
                    className="px-3.5 py-1.5 rounded-full bg-white border border-[#E7DFD2] text-xs font-medium text-[#171816] hover:border-[#4A5D4B] hover:bg-[#ECF1EC] transition-colors"
                  >
                    {chip.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mobile & Tablet Floating Bottom Nav */}
      <nav
        aria-label="Navigasi cepat mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 glass-nav border-t border-[#E7DFD2] px-2 py-1.5"
      >
        <div className="grid grid-cols-5 gap-1 max-w-lg mx-auto">
          {mobileTabs.map((tab) => {
            const active = isLinkActive(tab.href);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.name}
                href={tab.href}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition-colors ${
                  active ? 'text-[#354536] bg-[#ECF1EC]' : 'text-[#5E5C56] hover:text-[#171816]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] font-semibold mt-1 tracking-tight truncate max-w-full">
                  {tab.name}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
