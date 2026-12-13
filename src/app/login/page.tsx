'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowRightIcon, BrandLogoMark } from '@/components/ui/Icons';

function LoginForm() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get('redirect');
  const redirectTo =
    rawRedirect && rawRedirect.startsWith('/') && !rawRedirect.startsWith('//')
      ? rawRedirect
      : null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data.error || 'Username/email atau password tidak sesuai.');
      } else {
        if (redirectTo && (!redirectTo.startsWith('/admin') || data.role === 'admin')) {
          router.push(redirectTo);
        } else if (data.role === 'admin') {
          router.push('/admin/dashboard');
        } else {
          router.push('/profile');
        }
        router.refresh();
      }
    } catch {
      setErrorMsg('Gagal terhubung ke server. Silakan periksa koneksi internet Anda.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] bg-[#FAF8F5] flex items-center justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-white rounded-[32px] border border-[#E8E3D9] shadow-xs overflow-hidden">
        {/* Editorial Left Panel */}
        <div className="hidden lg:flex lg:col-span-5 relative bg-[#F3EFE8] flex-col justify-between p-8 border-r border-[#E8E3D9]">
          <img
            src="/images/scan-editorial.jpg"
            alt="SkinCheck Editorial"
            className="absolute inset-0 w-full h-full object-cover opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1C1D1B]/80 via-[#1C1D1B]/20 to-transparent" />

          <Link href="/" className="relative z-10 inline-flex items-center gap-2.5">
            <div className="w-9 h-9 bg-[#1C1D1B] text-[#FAF8F5] rounded-xl flex items-center justify-center">
              <BrandLogoMark className="w-5 h-5" />
            </div>
            <span className="font-display text-lg font-bold text-[#1C1D1B] bg-[#FAF8F5]/90 px-3 py-1 rounded-full">
              SkinCheck
            </span>
          </Link>

          <div className="relative z-10 text-[#FAF8F5] space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#A8C1AA]">
              Personal Skin Archive
            </p>
            <h2 className="font-display text-2xl font-bold leading-snug">
              Simpan riwayat scan wajah, rutinitas AM/PM, dan konsultasi AI Anda.
            </h2>
          </div>
        </div>

        {/* Form Column */}
        <div className="lg:col-span-7 p-7 sm:p-10">
          <div className="mb-7">
            <Link href="/" className="lg:hidden inline-flex items-center gap-2 mb-5">
              <div className="w-9 h-9 bg-[#1C1D1B] text-[#FAF8F5] rounded-xl flex items-center justify-center">
                <BrandLogoMark className="w-5 h-5" />
              </div>
              <span className="font-display text-xl font-bold text-[#1C1D1B]">SkinCheck</span>
            </Link>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1B1B19] tracking-tight">
              Masuk ke Akun
            </h1>
            <p className="text-[#5C5E58] mt-1.5 text-sm">
              Lanjutkan analisis kulit, rutinitas harian, dan sesi konsultasi Anda.
            </p>
          </div>

          {redirectTo?.startsWith('/skin-analysis') && !errorMsg && (
            <div className="mb-5 p-3.5 bg-[#EAF0E9] text-[#3E5040] text-xs sm:text-sm font-medium rounded-2xl border border-[#CFDCD0]">
              Silakan masuk terlebih dahulu untuk menggunakan fitur Face Scan & Analisis Kulit.
            </div>
          )}

          {errorMsg && (
            <div className="mb-5 p-3.5 bg-[#FDF2F0] text-[#A3483F] text-xs sm:text-sm font-medium rounded-2xl border border-[#F3D4CF]">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-[0.14em] text-[#5C5E58] mb-2">
                Username atau Email
              </label>
              <input
                type="text"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="nama@email.com atau username"
                className="w-full px-4 py-3.5 bg-[#FAF8F5] border border-[#E8E3D9] rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#556B57]/25 focus:border-[#556B57] focus:bg-white transition-all text-[#1C1D1B] text-sm"
                required
                disabled={isLoading}
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-[0.14em] text-[#5C5E58] mb-2">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-3.5 bg-[#FAF8F5] border border-[#E8E3D9] rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#556B57]/25 focus:border-[#556B57] focus:bg-white transition-all text-[#1C1D1B] text-sm"
                required
                disabled={isLoading}
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 mt-2 bg-[#1C1D1B] hover:bg-[#3E5040] text-[#FAF8F5] font-semibold rounded-full transition-colors shadow-xs flex justify-center items-center gap-2 text-sm disabled:opacity-60 cursor-pointer"
            >
              <span>{isLoading ? 'Memproses…' : 'Masuk'}</span>
              {!isLoading && <ArrowRightIcon className="w-4 h-4" />}
            </button>
          </form>

          <div className="mt-7 pt-6 border-t border-[#EFECE4] text-center text-sm text-[#5C5E58]">
            Belum memiliki akun?{' '}
            <Link
              href={redirectTo ? `/register?redirect=${encodeURIComponent(redirectTo)}` : '/register'}
              className="font-semibold text-[#3E5040] hover:underline"
            >
              Daftar sekarang
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[80vh] flex items-center justify-center text-sm text-[#5C5E58]">
          Memuat halaman masuk…
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
