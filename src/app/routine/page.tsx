import Link from 'next/link';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { normalizeRoutine, PROGRESS_TIME_PERIODS } from '@/lib/skinProgress';
import RoutineTimelineClient, {
  type RoutineRecommendationItem,
  type RoutineTimelineItem,
} from '@/components/routine/RoutineTimelineClient';
import { ArrowRightIcon, RoutineClockIcon, ScanFaceIcon } from '@/components/ui/Icons';

export const dynamic = 'force-dynamic';

export default async function MyRoutinePage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="min-h-[80vh] bg-[#FAF8F4] px-4 py-12 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto bg-white border border-[#E8E3D9] rounded-[32px] p-8 sm:p-12 text-center shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-[#EAF0E9] border border-[#CFDCD0] text-[#3E5040] flex items-center justify-center mx-auto mb-5">
            <RoutineClockIcon className="w-7 h-7" />
          </div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#556B57]">
            Personal Skincare Timeline
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1D1B] mt-2">
            My Routine
          </h1>
          <p className="text-sm sm:text-base text-[#5C5E58] max-w-lg mx-auto mt-3 leading-relaxed">
            Masuk ke akun SkinCheck Anda untuk menyusun timeline rutinitas pagi, siang, dan malam berdasarkan produk pilihan serta hasil Skin Progress.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login?redirect=/routine"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#1C1D1B] text-[#FAF8F5] text-sm font-semibold hover:bg-[#3E5040] transition-colors"
            >
              <span>Masuk ke Akun</span>
              <ArrowRightIcon className="w-4 h-4" />
            </Link>
            <Link
              href="/register?redirect=/routine"
              className="inline-flex items-center px-6 py-3.5 rounded-full bg-[#F3EFE8] text-[#1C1D1B] text-sm font-semibold hover:bg-[#EBE5DA] transition-colors"
            >
              Daftar Akun Baru
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const [latestProgress, latestAnalysis] = await Promise.all([
    prisma.skinProgress.findFirst({
      where: { userId: user.id },
      orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
      include: {
        logs: {
          orderBy: { checkedAt: 'desc' },
          take: 1,
          include: {
            productsUsed: {
              orderBy: [{ timeOfDay: 'asc' }, { position: 'asc' }],
              include: {
                product: {
                  select: {
                    id: true,
                    imageUrl: true,
                    bpomStatus: true,
                    price: true,
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.skinAnalysis.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const latestLog = latestProgress?.logs?.[0] || null;

  const activeItems: RoutineTimelineItem[] = (latestLog?.productsUsed || []).map((item) => ({
    id: item.id,
    productId: item.productId,
    name: item.name,
    brand: item.brand,
    category: item.category,
    timeOfDay:
      item.timeOfDay === 'morning' || item.timeOfDay === 'daytime' || item.timeOfDay === 'evening'
        ? item.timeOfDay
        : 'morning',
    position: item.position,
    isCustom: item.isCustom,
    imageUrl: item.product?.imageUrl ?? null,
    bpomStatus: item.product?.bpomStatus ?? null,
    price: item.product?.price ? Number(item.product.price) : null,
  }));

  const normalizedNext = latestLog?.nextRoutine ? normalizeRoutine(latestLog.nextRoutine) : null;
  const recommendedNext: RoutineRecommendationItem[] = normalizedNext
    ? PROGRESS_TIME_PERIODS.flatMap((period) =>
        normalizedNext[period].map((p) => ({
          productId: p.productId,
          name: p.name,
          brand: p.brand,
          category: p.category,
          timeOfDay: period,
          position: p.position,
          isCustom: p.isCustom,
        }))
      )
    : [];

  const workflow = (
    latestAnalysis?.analysisResult as {
      workflow?: { plan?: { morning?: string; evening?: string } };
    } | null
  )?.workflow;
  const analysisPlan =
    workflow?.plan && (workflow.plan.morning || workflow.plan.evening)
      ? {
          morning: workflow.plan.morning || '',
          evening: workflow.plan.evening || '',
        }
      : null;

  return (
    <div className="min-h-screen bg-[#FAF8F4] px-4 py-8 sm:px-6 lg:px-8 pb-24">
      <div className="max-w-7xl mx-auto">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#4A5D4B]">
              Daily Skincare Schedule
            </p>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1B1B19] tracking-tight mt-1">
              My Routine Timeline
            </h1>
            <p className="text-sm text-[#5E5C56] mt-1.5 max-w-2xl">
              Urutan pemakaian produk pagi, siang, dan malam hari untuk menjaga konsistensi perawatan kulit Anda.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {latestProgress && (
              <Link
                href={`/skin-progress/${latestProgress.id}#update`}
                className="inline-flex items-center gap-2 rounded-full bg-[#1C1D1B] px-5 py-2.5 text-xs font-semibold text-[#FAF8F5] hover:bg-[#3E5040] transition-colors"
              >
                <span>Edit Rutinitas di Progress</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </Link>
            )}
            <Link
              href="/skin-analysis"
              className="inline-flex items-center gap-2 rounded-full bg-white border border-[#E8E3D9] px-5 py-2.5 text-xs font-semibold text-[#1C1D1B] hover:bg-[#F3EFE8] transition-colors"
            >
              <ScanFaceIcon className="w-4 h-4 text-[#556B57]" />
              <span>Face Scan</span>
            </Link>
          </div>
        </header>

        <RoutineTimelineClient
          activeItems={activeItems}
          recommendedNext={recommendedNext}
          analysisPlan={analysisPlan}
          progressId={latestProgress?.id ?? null}
          progressStatus={latestProgress?.status ?? null}
          lastCheckedAt={latestLog ? latestLog.checkedAt.toISOString() : null}
          estimatedSkinType={
            latestLog?.estimatedSkinType ?? latestAnalysis?.estimatedSkinType ?? null
          }
        />
      </div>
    </div>
  );
}
