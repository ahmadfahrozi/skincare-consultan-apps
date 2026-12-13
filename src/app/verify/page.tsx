'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRightIcon,
  ExternalLinkIcon,
  SearchIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
} from '@/components/ui/Icons';

export default function VerifyPage() {
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [result, setResult] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setIsLoading(true);
    setResult(null);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/bpom/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data.error || 'Terjadi masalah saat menghubungi server BPOM. Silakan coba lagi.'
        );
      } else {
        setResult(data);
      }
    } catch {
      setErrorMsg(
        'Gagal memeriksa BPOM. Terjadi masalah saat menghubungi server. Silakan coba lagi.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-[#FAF8F5] min-h-screen pt-10 pb-24">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-10">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#4A5D4B] mb-2">
            Regulatory Transparency
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1B1B19] tracking-tight mb-3">
            Verifikasi Registrasi BPOM
          </h1>
          <p className="text-[#5E5C56] text-sm sm:text-base max-w-2xl mx-auto">
            Periksa keabsahan izin edar produk skincare menggunakan nomor registrasi BPOM (contoh: NA18210100000) atau nama produk.
          </p>
        </div>

        {/* Search Card */}
        <div className="bg-white p-5 sm:p-8 rounded-[28px] shadow-xs border border-[#E8E3D9] mb-8">
          <form onSubmit={handleVerify} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-grow">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#868881]">
                <SearchIcon className="h-5 w-5" />
              </div>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Contoh: NA18210100000 atau Nama Produk"
                className="w-full pl-12 pr-5 py-3.5 bg-[#FAF8F5] border border-[#E8E3D9] rounded-2xl text-[#1C1D1B] placeholder-[#868881] focus:outline-none focus:ring-2 focus:ring-[#556B57]/25 focus:border-[#556B57] focus:bg-white text-sm sm:text-base transition-all"
                required
                disabled={isLoading}
              />
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="px-7 py-3.5 bg-[#1C1D1B] text-[#FAF8F5] text-sm font-semibold rounded-2xl transition-colors hover:bg-[#3E5040] disabled:opacity-60 whitespace-nowrap flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLoading ? (
                <span>Memeriksa…</span>
              ) : (
                <>
                  <span>Verifikasi</span>
                  <ArrowRightIcon className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-[#EFECE4] flex flex-wrap items-center justify-between gap-2 text-xs text-[#868881]">
            <span>Pencarian langsung terhubung ke referensi CekBPOM RI.</span>
            <Link
              href="/products?bpom=verified"
              className="font-semibold text-[#3E5040] hover:underline"
            >
              Lihat katalog terverifikasi BPOM
            </Link>
          </div>
        </div>

        {/* Loading State */}
        {isLoading && !result && !errorMsg && (
          <div className="text-center py-10">
            <div className="inline-flex items-center gap-3 bg-white px-6 py-4 rounded-full shadow-xs border border-[#E8E3D9] text-xs font-semibold text-[#5C5E58]">
              <span className="w-2 h-2 rounded-full bg-[#556B57] animate-ping" />
              <span>Memeriksa database BPOM…</span>
            </div>
          </div>
        )}

        {/* Error State */}
        {errorMsg && (
          <div className="bg-[#FDF2F0] border border-[#F3D4CF] rounded-[28px] p-8 text-center shadow-xs mb-8">
            <div className="w-14 h-14 bg-white border border-[#F3D4CF] rounded-2xl flex items-center justify-center mx-auto mb-4 text-[#A3483F]">
              <ShieldAlertIcon className="w-7 h-7" />
            </div>
            <h2 className="font-display text-lg font-bold text-[#1C1D1B] mb-2">
              Gagal Memeriksa BPOM
            </h2>
            <p className="text-sm text-[#A3483F] max-w-md mx-auto">{errorMsg}</p>
          </div>
        )}

        {/* Result Card */}
        {result && !isLoading && (
          <div>
            {result.found ? (
              <div className="bg-white border border-[#CFDCD0] rounded-[32px] p-6 sm:p-9 overflow-hidden relative shadow-xs">
                <div className="flex flex-col md:flex-row md:items-start gap-6 md:gap-9">
                  <div className="shrink-0 flex flex-col items-center">
                    <div className="w-16 h-16 bg-[#EAF0E9] border border-[#CFDCD0] rounded-2xl flex items-center justify-center text-[#3E5040] mb-3">
                      <ShieldCheckIcon className="w-8 h-8" />
                    </div>
                    <span className="bg-[#EAF0E9] text-[#3E5040] border border-[#CFDCD0] text-[11px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                      Terdaftar
                    </span>
                  </div>

                  <div className="flex-grow min-w-0">
                    <h2 className="font-display text-2xl font-bold text-[#1C1D1B] mb-1">
                      {result.productName}
                    </h2>
                    <p className="text-base text-[#5C5E58] font-medium mb-6">
                      {result.brandName}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                      <div className="rounded-2xl bg-[#FAF8F5] border border-[#E8E3D9] p-4">
                        <h3 className="text-[10px] font-bold text-[#868881] uppercase tracking-[0.16em] mb-1">
                          Nomor BPOM
                        </h3>
                        <p className="font-mono text-sm font-bold text-[#3E5040]">
                          {result.bpomNumber}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#FAF8F5] border border-[#E8E3D9] p-4">
                        <h3 className="text-[10px] font-bold text-[#868881] uppercase tracking-[0.16em] mb-1">
                          Pendaftar
                        </h3>
                        <p className="text-sm font-semibold text-[#1C1D1B]">
                          {result.registrantName}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#FAF8F5] border border-[#E8E3D9] p-4">
                        <h3 className="text-[10px] font-bold text-[#868881] uppercase tracking-[0.16em] mb-1">
                          Tanggal Terbit
                        </h3>
                        <p className="text-sm font-medium text-[#1C1D1B]">
                          {result.registrationDate}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-[#FAF8F5] border border-[#E8E3D9] p-4">
                        <h3 className="text-[10px] font-bold text-[#868881] uppercase tracking-[0.16em] mb-1">
                          Bentuk & Kemasan
                        </h3>
                        <p className="text-sm font-medium text-[#1C1D1B]">
                          {result.dosageForm} – {result.packaging}
                        </p>
                      </div>
                    </div>

                    <div className="bg-[#FAF8F5] rounded-2xl p-5 border border-[#E8E3D9] mb-6">
                      <h3 className="text-[10px] font-bold text-[#868881] uppercase tracking-[0.16em] mb-2">
                        Komposisi
                      </h3>
                      <p className="text-sm text-[#5C5E58] leading-relaxed">
                        {result.composition ||
                          'Informasi komposisi spesifik tidak ditampilkan di ringkasan pencarian.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#EFECE4] pt-5">
                      <p className="text-xs text-[#868881]">
                        Sumber: {result.source} Indonesia · Dicek{' '}
                        {new Date(result.checkedAt).toLocaleString('id-ID')}
                      </p>
                      <a
                        href={`https://cekbpom.pom.go.id/all-produk?query=${encodeURIComponent(query)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EAF0E9] border border-[#CFDCD0] text-xs font-semibold text-[#3E5040] hover:bg-[#DFEBDE] transition-colors"
                      >
                        <span>Lihat di CekBPOM</span>
                        <ExternalLinkIcon className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white border border-[#E8E3D9] rounded-[32px] p-8 md:p-12 text-center shadow-xs">
                <div className="w-16 h-16 bg-[#F3EFE8] border border-[#E8E3D9] rounded-2xl flex items-center justify-center mx-auto mb-5 text-[#868881]">
                  <ShieldAlertIcon className="w-8 h-8" />
                </div>
                <h2 className="font-display text-xl font-bold text-[#1C1D1B] mb-2">
                  Produk Tidak Ditemukan
                </h2>
                <p className="text-sm text-[#5C5E58] max-w-md mx-auto mb-2">
                  Pencarian: <span className="font-mono font-semibold text-[#1C1D1B]">{result.bpomNumber}</span>
                </p>
                <p className="text-sm text-[#5C5E58] max-w-md mx-auto leading-relaxed">
                  Data produk tidak ditemukan pada pencarian BPOM. Pastikan nomor registrasi atau nama produk dimasukkan dengan tepat.
                </p>
                <div className="mt-7 pt-6 border-t border-[#EFECE4] flex flex-col items-center gap-3">
                  <p className="text-xs text-[#868881]">
                    Hasil berdasarkan pencarian pada {result.source} pada{' '}
                    {new Date(result.checkedAt).toLocaleString('id-ID')}.
                  </p>
                  <Link
                    href="/products"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3E5040] hover:underline"
                  >
                    <span>Kembali ke Katalog Produk</span>
                    <ArrowRightIcon className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
