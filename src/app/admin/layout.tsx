'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

const menuItems = [
  { name: 'Dashboard', href: '/admin/dashboard' },
  { name: 'Produk', href: '/admin/products' },
  { name: 'Brand', href: '/admin/brands' },
  { name: 'Kategori', href: '/admin/categories' },
  { name: 'Komposisi', href: '/admin/ingredients' },
  { name: 'Manfaat', href: '/admin/benefits' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === '/admin/login';

  if (isLoginPage) {
    return <div className="min-h-screen bg-[#FAF8F4] text-[#171816]">{children}</div>;
  }

  const handleLogout = async () => {
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) throw new Error('Gagal menghapus sesi admin.');
      router.replace('/');
      router.refresh();
    } catch (error) {
      console.error('Failed to logout', error);
    }
  };

  return (
    <div className="-mt-16 -mb-20 min-h-screen bg-[#FAF8F4] text-[#171816] sm:-mt-20 lg:mb-0 lg:flex">
      <aside className="border-b border-[#E7DFD2] bg-[#F4F0E8] lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[272px] lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
        <div className="px-4 py-4 sm:px-6 lg:pb-5 lg:pt-7">
          <Link href="/admin/dashboard" className="flex w-fit items-center gap-2.5 group">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#171816] text-[#FAF8F4] transition-colors group-hover:bg-[#4A5D4B]">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
              </svg>
            </span>
            <span className="font-editorial text-xl font-semibold tracking-[0.08em]">SkinCheck</span>
          </Link>
          <div className="mt-4 hidden lg:block">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#4A5D4B]">Catalog workspace</p>
            <h1 className="mt-1 text-lg font-semibold">Admin</h1>
          </div>
        </div>

        <nav aria-label="Navigasi admin" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:mt-4 lg:flex-1 lg:flex-col lg:overflow-visible lg:px-4">
          {menuItems.map(item => {
            const isActive = pathname === item.href || (item.href !== '/admin/dashboard' && pathname.startsWith(item.href));
            return (
              <Link
                key={item.name}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={`shrink-0 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors lg:rounded-xl ${
                  isActive
                    ? 'bg-[#4A5D4B] text-white shadow-sm'
                    : 'text-[#5E5C56] hover:bg-white/80 hover:text-[#171816]'
                }`}
              >
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="hidden border-t border-[#E7DFD2] p-4 lg:block">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-[#8B4A42] transition-colors hover:bg-[#F8EAE6]"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
            Keluar dari admin
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:min-h-screen lg:p-9 xl:p-10">
        {children}
        <button
          type="button"
          onClick={handleLogout}
          className="mt-8 rounded-full border border-[#E7DFD2] px-4 py-2 text-xs font-semibold text-[#8B4A42] lg:hidden"
        >
          Keluar dari admin
        </button>
      </main>
    </div>
  );
}
