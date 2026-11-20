import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export default async function ProfilePage() {
  const sessionUser = await getCurrentUser();

  if (!sessionUser) {
    redirect('/login');
  }

  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: {
      id: true,
      username: true,
      email: true,
      name: true,
      role: true,
      createdAt: true,
      _count: {
        select: {
          chatSessions: true,
          skinAnalyses: true,
        },
      },
    },
  });

  if (!user) {
    redirect('/login');
  }

  const formattedDate = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
  }).format(new Date(user.createdAt));

  return (
    <div className="min-h-[80vh] bg-gray-50/40 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-8 animate-in fade-in duration-500">
        
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <Link href="/" className="hover:text-gray-900 transition-colors">Beranda</Link>
          <span>/</span>
          <span className="text-gray-900 font-semibold">Profil Saya</span>
        </div>

        {/* Profile Card Header */}
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8 sm:p-10 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-50/50 rounded-full blur-3xl -z-0 pointer-events-none"></div>

          <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gray-900 text-white font-extrabold text-2xl sm:text-3xl flex items-center justify-center shadow-md">
                {(user.name || user.username)[0].toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2.5 mb-1">
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
                    {user.name || user.username}
                  </h1>
                  <span className={`px-3 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                    user.role === 'admin' 
                      ? 'bg-purple-50 text-purple-700 border border-purple-200' 
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}>
                    {user.role}
                  </span>
                </div>
                <p className="text-gray-500 text-sm">@{user.username} {user.email && `• ${user.email}`}</p>
              </div>
            </div>

            {user.role === 'admin' && (
              <Link
                href="/admin/dashboard"
                className="px-5 py-2.5 bg-emerald-600 text-white text-sm font-bold rounded-xl hover:bg-emerald-700 transition-all shadow-sm flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
                Admin Panel
              </Link>
            )}
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
              </svg>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Sesi Chat AI</p>
              <p className="text-xl font-extrabold text-gray-900">{user._count.chatSessions} Percakapan</p>
            </div>
          </div>

          <Link
            href="/skin-analysis/history"
            className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex items-center gap-4 hover:border-emerald-200 transition-colors group"
          >
            <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold group-hover:scale-105 transition-transform">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Skin Check AI</p>
              <p className="text-xl font-extrabold text-gray-900">{user._count.skinAnalyses} Riwayat</p>
            </div>
          </Link>

          <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Bergabung Sejak</p>
              <p className="text-sm font-extrabold text-gray-900">{formattedDate}</p>
            </div>
          </div>
        </div>

        {/* Quick Navigation Card */}
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 sm:p-8">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Aktivitas & Navigasi Cepat</h2>
          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Link
              href="/skin-analysis"
              className="p-4 rounded-2xl border border-emerald-100 bg-emerald-50/30 hover:border-emerald-300 hover:bg-emerald-50/60 transition-all flex items-center justify-between group"
            >
              <div>
                <p className="font-bold text-emerald-950 text-sm">Face Scan AI</p>
                <p className="text-xs text-emerald-700 mt-0.5">Pemeriksaan visual kulit wajah</p>
              </div>
              <svg className="w-5 h-5 text-emerald-600 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </Link>
            <Link
              href="/products"
              className="p-4 rounded-2xl border border-gray-100 hover:border-gray-300 hover:bg-gray-50 transition-all flex items-center justify-between group"
            >
              <div>
                <p className="font-bold text-gray-900 text-sm">Katalog Produk</p>
                <p className="text-xs text-gray-500 mt-0.5">Jelajahi ribuan produk skincare</p>
              </div>
              <svg className="w-5 h-5 text-gray-400 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </Link>

            <Link
              href="/verify"
              className="p-4 rounded-2xl border border-gray-100 hover:border-gray-300 hover:bg-gray-50 transition-all flex items-center justify-between group"
            >
              <div>
                <p className="font-bold text-gray-900 text-sm">Verifikasi BPOM</p>
                <p className="text-xs text-gray-500 mt-0.5">Periksa legalitas nomor registrasi</p>
              </div>
              <svg className="w-5 h-5 text-gray-400 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>
        </div>

      </div>
    </div>
  );
}

