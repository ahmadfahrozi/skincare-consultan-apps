import { prisma } from '@/lib/prisma';
import Image from 'next/image';

export const dynamic = 'force-dynamic';

export default async function AdminDashboard() {
  const [
    totalProducts, 
    totalBrands, 
    totalCategories,
    bpomVerified,
    bpomUnverified,
    bpomNeedsReview,
    bpomNotFound,
    recentProducts
  ] = await Promise.all([
    prisma.product.count(),
    prisma.brand.count(),
    prisma.category.count(),
    prisma.product.count({ where: { bpomStatus: 'verified' } }),
    prisma.product.count({ where: { bpomStatus: 'unverified' } }),
    prisma.product.count({ where: { bpomStatus: 'needs_review' } }),
    prisma.product.count({ where: { bpomStatus: 'not_found' } }),
    prisma.product.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: { brand: true }
    })
  ]);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div>
        <h2 className="text-3xl font-extrabold text-gray-900 tracking-tight">Dashboard</h2>
        <p className="text-gray-500 mt-1">Ringkasan data katalog skincare.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-[#ECF1EC] flex items-center justify-center text-[#4A5D4B]">
             <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>
          </div>
          <div>
            <p className="text-sm font-bold text-gray-400 uppercase tracking-wider">Total Produk</p>
            <p className="text-3xl font-extrabold text-gray-900">{totalProducts}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-[#F0ECE4] flex items-center justify-center text-[#77736B]">
             <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
          </div>
          <div>
            <p className="text-sm font-bold text-gray-400 uppercase tracking-wider">Total Brand</p>
            <p className="text-3xl font-extrabold text-gray-900">{totalBrands}</p>
          </div>
        </div>
        <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-[#F8EEE6] flex items-center justify-center text-[#9A6545]">
             <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" /></svg>
          </div>
          <div>
            <p className="text-sm font-bold text-gray-400 uppercase tracking-wider">Total Kategori</p>
            <p className="text-3xl font-extrabold text-gray-900">{totalCategories}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* BPOM Stats */}
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-gray-50">
            <h3 className="text-lg font-bold text-gray-900">Status BPOM</h3>
          </div>
          <div className="p-6 grid grid-cols-2 gap-4">
            <div className="bg-emerald-50 rounded-2xl p-4 flex flex-col items-center text-center">
              <span className="text-emerald-600 mb-1"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg></span>
              <p className="text-2xl font-extrabold text-emerald-900">{bpomVerified}</p>
              <p className="text-xs font-bold text-emerald-700 uppercase mt-1">Terverifikasi</p>
            </div>
            <div className="bg-gray-100 rounded-2xl p-4 flex flex-col items-center text-center">
              <span className="text-gray-500 mb-1"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg></span>
              <p className="text-2xl font-extrabold text-gray-900">{bpomUnverified}</p>
              <p className="text-xs font-bold text-gray-600 uppercase mt-1">Belum Diverifikasi</p>
            </div>
            <div className="bg-yellow-50 rounded-2xl p-4 flex flex-col items-center text-center">
              <span className="text-yellow-600 mb-1"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg></span>
              <p className="text-2xl font-extrabold text-yellow-900">{bpomNeedsReview}</p>
              <p className="text-xs font-bold text-yellow-700 uppercase mt-1">Perlu Ditinjau</p>
            </div>
            <div className="bg-red-50 rounded-2xl p-4 flex flex-col items-center text-center">
              <span className="text-red-600 mb-1"><svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg></span>
              <p className="text-2xl font-extrabold text-red-900">{bpomNotFound}</p>
              <p className="text-xs font-bold text-red-700 uppercase mt-1">Tidak Ditemukan</p>
            </div>
          </div>
        </div>

        {/* Recent Products */}
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden flex flex-col">
          <div className="px-6 py-5 border-b border-gray-50 flex justify-between items-center">
            <h3 className="text-lg font-bold text-gray-900">Produk Terbaru</h3>
          </div>
          <div className="flex-1 p-0 overflow-auto">
            {recentProducts.length > 0 ? (
              <table className="w-full text-left">
                <thead className="bg-gray-50/50">
                  <tr>
                    <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Nama Produk</th>
                    <th className="px-6 py-3 text-xs font-bold text-gray-500 uppercase tracking-wider text-right">Brand</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {recentProducts.map(product => (
                    <tr key={product.id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <p className="text-sm font-semibold text-gray-900 line-clamp-1">{product.name}</p>
                        <p className="text-xs text-gray-500">{product.barcode}</p>
                      </td>
                      <td className="px-6 py-4 text-right">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#ECF1EC] text-[#354536] border border-[#CED9CF]">
                          {product.brand.name}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="h-full flex flex-col items-center justify-center p-8 text-center text-gray-500">
                <svg className="w-12 h-12 mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" /></svg>
                <p>Belum ada produk yang ditambahkan.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
