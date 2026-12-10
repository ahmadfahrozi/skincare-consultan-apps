import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';

export async function GET(request: Request, { params }: { params: Promise<{ id: string; logId: string }> }) {
  const auth = await requireUser(request);
  if (auth.errorResponse) return auth.errorResponse;
  const { id, logId } = await params;
  const photo = await prisma.skinProgressPhoto.findFirst({
    where: { logId, log: { progressId: id, progress: { userId: auth.user.id } } },
    select: { data: true, mimeType: true },
  });
  if (!photo) return Response.json({ error: 'Foto tidak ditemukan.' }, { status: 404 });
  return new Response(new Uint8Array(photo.data), {
    headers: { 'Content-Type': photo.mimeType, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}
