import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  ArrowRightIcon,
  CatalogGridIcon,
  ChartTrendIcon,
  ChatBubbleIcon,
  RoutineClockIcon,
  ScanFaceIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from '@/components/ui/Icons';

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
          skinProgress: true,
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

  const initials = (user.name || user.username).slice(0, 1).toUpperCase();

  return (
    <div className="min-h-[85vh] bg-[#FAF8F5] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-[#5C5E58]">
          <Link href="/" className="hover:text-[#1C1D1B] transition-colors">
            Dashboard
          </Link>
          <span>/</span>
          <span className="text-[#1C1D1B] font-semibold">Profil Saya</span>
        </div>

        {/* Profile Header Card */}
        <div className="bg-white rounded-[32px] border border-[#E8E3D9] shadow-xs p-7 sm:p-9 relative overflow-hidden">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#1C1D1B] text-[#FAF8F5] font-display font-bold text-2xl sm:text-3xl flex items-center justify-center shadow-xs shrink-0">
                {initials}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2.5 mb-1">
                  <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1B1B19] tracking-tight">
                    {user.name || user.username}
                  </h1>
                  <span
                    className={`px-3 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border ${
                      user.role === 'admin'
                        ? 'bg-[#1C1D1B] text-[#FAF8F5] border-[#1C1D1B]'
                        : 'bg-[#EAF0E9] text-[#3E5040] border-[#CFDCD0]'
                    }`}
                  >
                    {user.role}
                  </span>
                </div>
                <p className="text-[#5C5E58] text-sm">
                  @{user.username} {user.email && `· ${user.email}`}
                </p>
                <p className="text-xs text-[#868881] mt-1">Bergabung sejak {formattedDate}</p>
              </div>
            </div>

            {user.role === 'admin' && (
              <Link
                href="/admin/dashboard"
                className="px-5 py-2.5 bg-[#556B57] text-white text-xs font-semibold rounded-full hover:bg-[#3E5040] transition-colors shadow-xs"
              >
                Buka Admin Panel
              </Link>
            )}
          </div>
        </div>

        {/* Stats Bento */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link
            href="/consultant"
            className="bg-white p-6 rounded-[24px] border border-[#E8E3D9] shadow-xs editorial-card-hover flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#EAF0E9] border border-[#CFDCD0] text-[#3E5040] flex items-center justify-center shrink-0">
              <ChatBubbleIcon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-[#868881] uppercase tracking-[0.14em]">
                Konsultasi AI
              </p>
              <p className="font-display text-xl font-bold text-[#1C1D1B] tabular-nums">
                {user._count.chatSessions} Sesi
              </p>
            </div>
          </Link>

          <Link
            href="/skin-analysis/history"
            className="bg-white p-6 rounded-[24px] border border-[#E8E3D9] shadow-xs editorial-card-hover flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#F3EFE8] border border-[#E8E3D9] text-[#1C1D1B] flex items-center justify-center shrink-0">
              <ScanFaceIcon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-[#868881] uppercase tracking-[0.14em]">
                Skin Analysis
              </p>
              <p className="font-display text-xl font-bold text-[#1C1D1B] tabular-nums">
                {user._count.skinAnalyses} Riwayat
              </p>
            </div>
          </Link>

          <Link
            href="/skin-progress"
            className="bg-white p-6 rounded-[24px] border border-[#E8E3D9] shadow-xs editorial-card-hover flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#EAF0E9] border border-[#CFDCD0] text-[#3E5040] flex items-center justify-center shrink-0">
              <ChartTrendIcon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-[#868881] uppercase tracking-[0.14em]">
                Skin Progress
              </p>
              <p className="font-display text-xl font-bold text-[#1C1D1B] tabular-nums">
                {user._count.skinProgress} Sesi
              </p>
            </div>
          </Link>
        </div>

        {/* Quick Navigation */}
        <div className="bg-white rounded-[28px] border border-[#E8E3D9] shadow-xs p-6 sm:p-8">
          <h2 className="font-display text-lg font-bold text-[#1C1D1B] mb-4">
            Akses Cepat Ekosistem SkinCheck
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {[
              {
                title: 'Skin Analysis AI',
                desc: 'Pindai wajah & validasi temuan',
                href: '/skin-analysis',
                icon: ScanFaceIcon,
              },
              {
                title: 'My Routine',
                desc: 'Timeline pagi, siang & malam',
                href: '/routine',
                icon: RoutineClockIcon,
              },
              {
                title: 'AI Consultant',
                desc: 'Diskusi kandungan & kecocokan',
                href: '/consultant',
                icon: SparklesIcon,
              },
              {
                title: 'Product Catalog',
                desc: 'Jelajahi produk berdasarkan filter',
                href: '/products',
                icon: CatalogGridIcon,
              },
              {
                title: 'Skin Progress',
                desc: 'Pantau tren perkembangan berkala',
                href: '/skin-progress',
                icon: ChartTrendIcon,
              },
              {
                title: 'Verifikasi BPOM',
                desc: 'Cek nomor registrasi resmi',
                href: '/verify',
                icon: ShieldCheckIcon,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  href={item.href}
                  className="group p-4 rounded-2xl border border-[#E8E3D9] bg-[#FAF8F5] hover:border-[#556B57] hover:bg-[#EAF0E9]/45 transition-all flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-white border border-[#E8E3D9] text-[#3E5040] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display font-bold text-[#1C1D1B] text-sm truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#5C5E58] truncate">{item.desc}</p>
                    </div>
                  </div>
                  <ArrowRightIcon className="w-4 h-4 text-[#868881] group-hover:text-[#3E5040] shrink-0" />
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
