'use client';

import { useState } from 'react';
import Link from 'next/link';

export default function VerifyPage() {
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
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
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ query })
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(data.error || 'Terjadi masalah saat menghubungi server BPOM. Silakan coba lagi.');
      } else {
        setResult(data);
      }
    } catch (err) {
      setErrorMsg('Gagal memeriksa BPOM. Terjadi masalah saat menghubungi server. Silakan coba lagi.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-gray-50/30 min-h-screen pt-12 pb-24">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="text-center mb-12">
          <h1 className="text-3xl md:text-4xl font-extrabold text-gray-900 tracking-tight mb-4">
            Verify a Skincare Product
          </h1>
          <p className="text-gray-500 text-lg max-w-2xl mx-auto">
            Check whether a product has registered BPOM information. Enter the BPOM registration number or Product Name.
          </p>
        </div>

        {/* Search Form */}
        <div className="bg-white p-6 md:p-8 rounded-3xl shadow-sm border border-gray-100 mb-10">
          <form onSubmit={handleVerify} className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-grow">
              <div className="absolute inset-y-0 left-0 pl-5 flex items-center pointer-events-none">
                <svg className="h-6 w-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
              </div>
              <input 
                type="text" 
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. NA18210100000 or Product Name" 
                className="w-full pl-14 pr-6 py-4 bg-gray-50 border-2 border-gray-100 rounded-2xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-4 focus:ring-emerald-50 focus:border-emerald-500 focus:bg-white text-base transition-all"
                required
                disabled={isLoading}
              />
            </div>
            <button 
              type="submit" 
              disabled={isLoading}
              className={`px-8 py-4 bg-gray-900 text-white font-bold rounded-2xl transition-all shadow-md whitespace-nowrap flex items-center justify-center gap-2 ${isLoading ? 'opacity-70 cursor-not-allowed' : 'hover:bg-gray-800 hover:shadow-lg'}`}
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                  Memeriksa...
                </>
              ) : (
                'Verifikasi'
              )}
            </button>
          </form>

          {/* Barcode Scanner Placeholder */}
          <div className="mt-6 pt-6 border-t border-gray-100 flex items-center justify-center">
             <button disabled className="flex items-center gap-2 text-gray-400 hover:text-gray-500 transition-colors cursor-not-allowed group">
                <div className="w-10 h-10 rounded-full bg-gray-50 border border-gray-100 flex items-center justify-center group-hover:bg-gray-100 transition-colors">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm14 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" /></svg>
                </div>
                <span className="font-medium text-sm">Barcode scanning — Coming Soon</span>
             </button>
          </div>
        </div>

        {/* Loading State Overlay / Underneath */}
        {isLoading && !result && !errorMsg && (
          <div className="animate-in fade-in duration-500 text-center py-12">
            <div className="inline-flex items-center gap-3 bg-white px-6 py-4 rounded-2xl shadow-sm border border-gray-100 text-gray-600 font-medium">
              <svg className="animate-spin h-5 w-5 text-emerald-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
              Memeriksa database BPOM...
            </div>
          </div>
        )}

        {/* Error State */}
        {errorMsg && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 bg-red-50 border border-red-100 rounded-3xl p-8 text-center shadow-sm mb-10">
            <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm text-red-500">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
            </div>
            <h4 className="text-xl font-bold text-red-900 mb-2">Gagal Memeriksa BPOM</h4>
            <p className="text-red-700 max-w-md mx-auto">{errorMsg}</p>
          </div>
        )}

        {/* Results */}
        {result && !isLoading && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            {result.found ? (
              <div className="bg-white border border-gray-100 rounded-3xl p-8 overflow-hidden relative shadow-sm">
                <div className="absolute top-0 left-0 w-full h-1 bg-emerald-500"></div>
                <div className="flex flex-col md:flex-row md:items-start gap-6 md:gap-10">
                  <div className="flex-shrink-0 flex flex-col items-center">
                    <div className="w-20 h-20 bg-emerald-50 rounded-full flex items-center justify-center shadow-sm text-emerald-600 mb-4 border border-emerald-100">
                       <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
                    </div>
                    <span className="bg-emerald-100 text-emerald-800 text-xs font-extrabold px-3 py-1 rounded-full uppercase tracking-wider">
                      Terdaftar
                    </span>
                  </div>
                  
                  <div className="flex-grow">
                    <h2 className="text-2xl font-extrabold text-gray-900 mb-1">{result.productName}</h2>
                    <p className="text-lg text-gray-500 font-medium mb-6">{result.brandName}</p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-6 gap-x-8 mb-8">
                      <div>
                        <h5 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Nomor BPOM</h5>
                        <p className="text-gray-900 font-semibold">{result.bpomNumber}</p>
                      </div>
                      <div>
                        <h5 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Pendaftar</h5>
                        <p className="text-gray-900 font-medium">{result.registrantName}</p>
                      </div>
                      <div>
                        <h5 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Tanggal Terbit</h5>
                        <p className="text-gray-900 font-medium">{result.registrationDate}</p>
                      </div>
                      <div>
                        <h5 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Bentuk & Kemasan</h5>
                        <p className="text-gray-900 font-medium">{result.dosageForm} - {result.packaging}</p>
                      </div>
                    </div>

                    <div className="bg-gray-50 rounded-2xl p-5 border border-gray-100 mb-6">
                      <h5 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Komposisi</h5>
                      <p className="text-sm text-gray-600 leading-relaxed italic">
                        {result.composition || 'Informasi komposisi spesifik tidak ditampilkan di ringkasan pencarian.'}
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-gray-100 pt-6">
                      <p className="text-xs text-gray-400 font-medium">
                        Sumber: {result.source} Indonesia <br/>
                        Terakhir dicek: {new Date(result.checkedAt).toLocaleString('id-ID')}
                      </p>
                      <a href={`https://cekbpom.pom.go.id/all-produk?query=${query}`} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-emerald-600 hover:text-emerald-700 transition-colors flex items-center gap-1">
                        Lihat di Cek BPOM
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-white border border-gray-200 rounded-3xl p-8 md:p-12 text-center shadow-sm">
                <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-6">
                  <svg className="w-10 h-10 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
                </div>
                <h4 className="text-xl font-bold text-gray-900 mb-3">Produk Tidak Ditemukan</h4>
                <p className="text-gray-500 max-w-md mx-auto text-base leading-relaxed mb-2">
                  Nomor BPOM: <span className="font-semibold text-gray-900">{result.bpomNumber}</span>
                </p>
                <p className="text-gray-500 max-w-md mx-auto text-base leading-relaxed">
                  Data produk tidak ditemukan pada pencarian BPOM. Pastikan nomor atau nama produk dimasukkan dengan benar.
                </p>
                <div className="mt-8 pt-8 border-t border-gray-100 flex flex-col items-center gap-4">
                  <p className="text-xs text-gray-400 text-center">
                    Hasil ini berdasarkan pencarian pada {result.source} pada waktu {new Date(result.checkedAt).toLocaleString('id-ID')}. <br/>
                  </p>
                  <Link href="/products" className="text-sm font-semibold text-gray-900 hover:text-gray-600 transition-colors">
                    Kembali ke Katalog Produk →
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
