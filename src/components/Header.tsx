'use client';

import Link from 'next/link';
import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';

export default function Header({ isLoggedIn = false }: { isLoggedIn?: boolean }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const navLinks = [
    { name: 'Home', href: '/' },
    { name: 'Products', href: '/products' },
    { name: 'Verify Product', href: '/verify' },
  ];

  const comingSoonLinks = [
    { name: 'Skin Check', href: '#' },
    { name: 'AI Consultant', href: '#' },
  ];

  const handleLogout = async () => {
    if (!confirm('Yakin ingin logout dari Admin Panel?')) return;
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/');
      router.refresh();
    } catch (error) {
      console.error('Failed to logout', error);
    }
  };

  if (pathname.startsWith('/admin')) {
    return null;
  }

  return (
    <header className="fixed w-full bg-white/80 backdrop-blur-md border-b border-gray-100 top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between">
        
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 group">
          <div className="w-9 h-9 sm:w-10 sm:h-10 bg-gray-900 rounded-xl flex items-center justify-center shadow-sm group-hover:bg-gray-800 transition-colors">
            <svg className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" /></svg>
          </div>
          <span className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">SkinCheck</span>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-1">
          {navLinks.map((link) => {
            const isActive = pathname.startsWith(link.href) && (link.href !== '/' || pathname === '/');
            return (
              <Link 
                key={link.name} 
                href={link.href}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                  isActive ? 'bg-gray-900 text-white' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                }`}
              >
                {link.name}
              </Link>
            );
          })}
          
          {comingSoonLinks.map((link) => (
            <div key={link.name} className="relative group/soon px-4 py-2 flex items-center cursor-not-allowed">
              <span className="text-sm font-medium text-gray-400 group-hover/soon:text-gray-500 transition-colors">
                {link.name}
              </span>
              <div className="absolute -top-1 -right-2 bg-gray-100 text-[10px] font-bold text-gray-500 px-1.5 py-0.5 rounded-full opacity-0 group-hover/soon:opacity-100 transition-opacity">
                Soon
              </div>
            </div>
          ))}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden md:flex items-center gap-3">
          {isLoggedIn ? (
            <>
              <Link href="/admin/dashboard" className="text-sm font-semibold text-gray-700 hover:text-gray-900 transition-colors">
                Admin Panel
              </Link>
              <button onClick={handleLogout} className="text-sm font-semibold text-white bg-red-600 px-5 py-2.5 rounded-full hover:bg-red-700 transition-all shadow-sm">
                Logout
              </button>
            </>
          ) : (
            <Link href="/admin/login" className="text-sm font-semibold text-gray-700 bg-white border border-gray-200 px-5 py-2.5 rounded-full hover:bg-gray-50 hover:border-gray-300 transition-all shadow-sm">
              Login
            </Link>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button 
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="md:hidden p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-50 rounded-lg transition-colors focus:outline-none"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {isMobileMenuOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile Menu */}
      {isMobileMenuOpen && (
        <div className="md:hidden absolute top-full left-0 w-full bg-white border-b border-gray-100 shadow-xl py-4 px-4 flex flex-col gap-2">
          {navLinks.map((link) => {
            const isActive = pathname.startsWith(link.href) && (link.href !== '/' || pathname === '/');
            return (
              <Link 
                key={link.name} 
                href={link.href}
                onClick={() => setIsMobileMenuOpen(false)}
                className={`px-4 py-3 rounded-xl text-base font-medium transition-colors flex items-center ${
                  isActive ? 'bg-gray-50 text-gray-900 font-semibold' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                }`}
              >
                {link.name}
              </Link>
            );
          })}
          
          <div className="my-2 border-t border-gray-100"></div>
          
          {comingSoonLinks.map((link) => (
            <div key={link.name} className="px-4 py-3 flex items-center justify-between opacity-60">
              <span className="text-base font-medium text-gray-500">
                {link.name}
              </span>
              <span className="bg-gray-100 text-gray-500 text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wider">
                Coming Soon
              </span>
            </div>
          ))}

          <div className="my-2 border-t border-gray-100"></div>

          {isLoggedIn ? (
            <div className="flex flex-col gap-2 mt-2">
              <Link href="/admin/dashboard" onClick={() => setIsMobileMenuOpen(false)} className="w-full text-center text-base font-semibold text-gray-700 bg-gray-100 px-5 py-3 rounded-xl hover:bg-gray-200 transition-all">
                Admin Panel
              </Link>
              <button onClick={() => { setIsMobileMenuOpen(false); handleLogout(); }} className="w-full text-center text-base font-semibold text-white bg-red-600 px-5 py-3 rounded-xl hover:bg-red-700 transition-all">
                Logout
              </button>
            </div>
          ) : (
            <Link href="/admin/login" onClick={() => setIsMobileMenuOpen(false)} className="mt-2 w-full text-center text-base font-semibold text-gray-700 bg-white border border-gray-200 px-5 py-3 rounded-xl hover:bg-gray-50 transition-all shadow-sm block">
              Login
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
