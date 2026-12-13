'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowRightIcon, BrandLogoMark } from '@/components/ui/Icons';

function RegisterForm() {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get('redirect');
  const redirectTo =
    rawRedirect &&
    rawRedirect.startsWith('/') &&
    !rawRedirect.startsWith('//') &&
    !rawRedirect.startsWith('/admin')
      ? rawRedirect
      : null;

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (password.length < 6) {
      setErrorMsg('Password harus terdiri dari minimal 6 karakter.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Konfirmasi password tidak cocok.');
      return;
    }

    setIsLoading(true);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim() || undefined,
          username: username.trim().toLowerCase(),
          email: email.trim().toLowerCase(),
          password,
          confirmPassword,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data.error || 'Terjadi kesalahan saat pendaftaran.');
      } else {
        router.push(redirectTo || '/profile');
        router.refresh();
      }
    } catch {
      setErrorMsg('Gagal terhubung ke server. Silakan coba beberapa saat lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  const inputClass =
    'w-full px-4 py-3 bg-[#FAF8F5] border border-[#E8E3D9] rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#556B57]/25 focus:border-[#556B57] focus:bg-white transition-all text-[#1C1D1B] text-sm';

  return (
    <div className="min-h-[85vh] bg-[#FAF8F5] flex items-center justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-white rounded-[32px] border border-[#E8E3D9] shadow-xs overflow-hidden">
        {/* Editorial Left Panel */}
        <div className="hidden lg:flex lg:col-span-5 relative bg-[#F3EFE8] flex-col justify-between p-8 border-r border-[#E8E3D9]">
          <img
            src="/images/campaign-hero-wide.jpg"
            alt="SkinCheck Skincare Ritual"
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
              Start Your Skin Journey
            </p>
            <h2 className="font-display text-2xl font-bold leading-snug">
              Pantau perkembangan kulit dengan rekomendasi yang terukur.
            </h2>
          </div>
        </div>

        {/* Form Column */}
        <div className="lg:col-span-7 p-7 sm:p-10">
          <div className="mb-6">
            <Link href="/" className="lg:hidden inline-flex items-center gap-2 mb-5">
              <div className="w-9 h-9 bg-[#1C1D1B] text-[#FAF8F5] rounded-xl flex items-center justify-center">
                <BrandLogoMark className="w-5 h-5" />
              </div>
              <span className="font-display text-xl font-bold text-[#1C1D1B]">SkinCheck</span>
            </Link>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1B1B19] tracking-tight">
              Daftar Akun Baru
            </h1>
            <p className="text-[#5C5E58] mt-1.5 text-sm">
              Bergabung untuk analisis kulit AI, rutinitas personal, dan riwayat konsultasi.
            </p>
          </div>

          {errorMsg && (
            <div className="mb-5 p-3.5 bg-[#FDF2F0] text-[#A3483F] text-xs sm:text-sm font-medium rounded-2xl border border-[#F3D4CF]">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-[0.14em] text-[#5C5E58] mb-1.5">
                Nama Lengkap <span className="font-normal text-[#868881]">(Opsional)</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Sarah Anindya"
                className={inputClass}
                disabled={isLoading}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-[0.14em] text-[#5C5E58] mb-1.5">
                  Username <span className="text-[#A3483F]">*</span>
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="sarahanin"
                  className={inputClass}
                  required
                  disabled={isLoading}
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-[0.14em] text-[#5C5E58] mb-1.5">
                  Email <span className="text-[#A3483F]">*</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="sarah@email.com"
                  className={inputClass}
                  required
                  disabled={isLoading}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-[0.14em] text-[#5C5E58] mb-1.5">
                  Password <span className="text-[#A3483F]">*</span>
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className={inputClass}
                  required
                  disabled={isLoading}
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-[0.14em] text-[#5C5E58] mb-1.5">
                  Konfirmasi Password <span className="text-[#A3483F]">*</span>
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi password"
                  className={inputClass}
                  required
                  disabled={isLoading}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 mt-2 bg-[#1C1D1B] hover:bg-[#3E5040] text-[#FAF8F5] font-semibold rounded-full transition-colors shadow-xs flex justify-center items-center gap-2 text-sm disabled:opacity-60 cursor-pointer"
            >
              <span>{isLoading ? 'Mendaftarkan Akun…' : 'Daftar Sekarang'}</span>
              {!isLoading && <ArrowRightIcon className="w-4 h-4" />}
            </button>
          </form>

          <div className="mt-7 pt-6 border-t border-[#EFECE4] text-center text-sm text-[#5C5E58]">
            Sudah memiliki akun?{' '}
            <Link
              href={redirectTo ? `/login?redirect=${encodeURIComponent(redirectTo)}` : '/login'}
              className="font-semibold text-[#3E5040] hover:underline"
            >
              Masuk di sini
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[80vh] flex items-center justify-center text-sm text-[#5C5E58]">
          Memuat halaman pendaftaran…
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
