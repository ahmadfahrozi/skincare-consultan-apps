import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireUser } from '@/lib/auth';
import { geminiClient, GEMINI_DEFAULT_MODEL } from '@/lib/ai/gemini';

const budgetCeilings: Record<string, number> = { '< Rp50 ribu': 50_000, 'Rp50–150 ribu': 150_000, 'Rp150–300 ribu': 300_000 };
type OwnedProduct = { id: string; manual?: boolean; name?: string; category?: string };

function benefitMatchesProblem(problem: string, benefit: string) {
  const issue = problem.toLocaleLowerCase();
  const text = benefit.toLocaleLowerCase();
  if (issue.includes('acne marks') || issue.includes('bekas jerawat')) return /bekas jerawat|noda hitam|hiperpigmentasi|flek/.test(text);
  if (issue.includes('acne') || issue.includes('jerawat')) return /jerawat|acne|komedo|pori/.test(text);
  if (issue.includes('blackhead') || issue.includes('komedo')) return /komedo|blackhead|whitehead|pori/.test(text);
  if (issue.includes('oiliness') || issue.includes('minyak')) return /minyak|kilap|sebum/.test(text);
  if (issue.includes('dryness') || issue.includes('kering')) return /kelembapan|menghidrasi|kering|skin barrier/.test(text);
  if (issue.includes('redness') || issue.includes('kemerahan')) return /kemerahan|iritasi|peradangan|menenangkan/.test(text);
  if (issue.includes('uneven tone') || issue.includes('warna kulit')) return /warna kulit|mencerahkan|noda hitam|hiperpigmentasi|flek/.test(text);
  if (issue.includes('texture') || issue.includes('tekstur')) return /tekstur|sel kulit mati|menghaluskan/.test(text);
  return text.includes(issue) || issue.includes(text);
}

export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (auth.errorResponse) return auth.errorResponse;
  const body = await request.json().catch(() => null) as ({ priorities: unknown[]; ownedProducts: OwnedProduct[]; analysisId?: unknown; skinType?: string; budget?: string; allergies?: string; selectedProductIds?: unknown[] } | null);
  if (!body || !Array.isArray(body.priorities) || !Array.isArray(body.ownedProducts)) return NextResponse.json({ error: 'Preferensi tidak valid.' }, { status: 400 });
  if (typeof body.analysisId !== 'string') return NextResponse.json({ error: 'Analisis tidak valid.' }, { status: 400 });
  const budget = typeof body.budget === 'string' ? body.budget : '';
  try {
    const analysis = await prisma.skinAnalysis.findFirst({ where: { id: body.analysisId, userId: auth.user.id }, select: { id: true } });
    if (!analysis) return NextResponse.json({ error: 'Analisis tidak ditemukan.' }, { status: 404 });
    const owned = body.ownedProducts.filter(x => typeof x?.id === 'string' && !x.manual).map(x => x.id);
    const products = await prisma.product.findMany({
      where: {
        ...(owned.length ? { id: { notIn: owned } } : {}),
        ...(typeof body.skinType === 'string' && !['Not Sure','Unknown'].includes(body.skinType) ? { skinTypes: { hasSome: [body.skinType, 'Semua Jenis Kulit'] } } : {}),
        ...(budgetCeilings[budget] ? { price: { lte: budgetCeilings[budget] } } : {}),
        ...(budget === '> Rp300 ribu' ? { price: { gt: 300_000 } } : {}),
        ingredients: { some: {} },
      },
      take: 80,
      orderBy: [{ bpomStatus: 'asc' }, { createdAt: 'desc' }],
      include: { brand: true, category: true, ingredients: { include: { ingredient: { include: { benefits: { include: { benefit: true } } } } } } },
    });
    const avoided = String(body.allergies || '').toLowerCase().split(/[,;\n]/).map((s: string) => s.trim()).filter(Boolean);
    const priorities: string[] = body.priorities.slice(0, 12).map((x: unknown) => String(x).slice(0, 80));
    const eligible = products.filter(p => !p.ingredients.some(pi => avoided.some((term: string) => pi.ingredient.name.toLowerCase().includes(term))));
    const ownedIngredients = new Set<string>();
    if (owned.length) {
      const ownedCatalogProducts = await prisma.product.findMany({ where: { id: { in: owned } }, select: { ingredients: { select: { ingredientId: true } } } });
      ownedCatalogProducts.forEach(product => product.ingredients.forEach(ingredient => ownedIngredients.add(ingredient.ingredientId)));
    }
    const catalogIngredients = await prisma.ingredient.findMany({ include: { benefits: { include: { benefit: true } } }, orderBy: { name: 'asc' } });
    const ingredientSet = new Map<string, { name: string; function: string; concerns: string[]; alreadyCovered: boolean }>();
    for (const ingredient of catalogIngredients) {
      if (avoided.some(term => ingredient.name.toLocaleLowerCase().includes(term))) continue;
      const benefitNames = ingredient.benefits.map(relation => relation.benefit.name);
      const matchedConcerns = priorities.filter(problem => benefitNames.some(name => benefitMatchesProblem(problem, name)));
      if (matchedConcerns.length || !priorities.length) ingredientSet.set(ingredient.id, { name: ingredient.name, function: benefitNames.join(', ') || ingredient.description || 'Fungsi belum tersedia di database', concerns: matchedConcerns, alreadyCovered: ownedIngredients.has(ingredient.id) });
    }
    const solutions = priorities.map(problem => {
      const matched = [...ingredientSet.values()].filter(i => i.concerns.includes(problem));
      return { problem, goal: `Mendukung perawatan ${problem.toLowerCase()} secara bertahap`, ingredients: matched.slice(0, 3).map(i => ({ name: i.name, function: i.function, reason: 'Manfaat merujuk pada data katalog ingredient', alreadyCovered: i.alreadyCovered })), sensitivityNote: avoided.length ? `Ingredient yang cocok dengan daftar hindaran (${avoided.join(', ')}) disaring dari kandidat katalog.` : 'Periksa kecocokan dan lakukan uji tempel, terutama bila kulit sensitif.', dataStatus: matched.length ? 'Database' : 'Unknown/Incomplete' };
    });
    const chosen = eligible.map(p => {
      const names = p.ingredients.map(pi => pi.ingredient.name);
      const score = p.ingredients.reduce((sum, pi) => sum + (pi.ingredient.benefits.some(b => priorities.some(problem => benefitMatchesProblem(problem, b.benefit.name))) ? 3 : 0), 0)
        + (p.bpomStatus.toLowerCase() === 'verified' ? 2 : 0) - (p.ingredients.some(pi => ownedIngredients.has(pi.ingredientId)) ? 1 : 0);
      return { p, names, score };
    }).sort((a,b)=>b.score-a.score || Number(b.p.bpomStatus.toLowerCase()==='verified')-Number(a.p.bpomStatus.toLowerCase()==='verified')).slice(0,8).map(({p,names})=>({id:p.id,name:p.name,brand:p.brand.name,category:p.category.name,imageUrl:p.imageUrl,price:p.price==null?null:Number(p.price),bpomStatus:p.bpomStatus,ingredients:names,recommendationReason:''}));
    let explanations: Record<string, string> = {};
    if (chosen.length) {
      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      try {
        const response = await Promise.race([
          geminiClient.models.generateContent({
            model: GEMINI_DEFAULT_MODEL,
            contents: `Jelaskan kecocokan tiap kandidat produk dengan fokus kulit secara singkat dalam bahasa Indonesia. Gunakan HANYA fakta nama kategori dan daftar ingredient di input; jangan klaim hasil medis atau manfaat ingredient yang tidak tercantum. Kembalikan JSON object id->alasan, tanpa properti lain. Fokus: ${JSON.stringify(priorities)}. Kandidat: ${JSON.stringify(chosen.map(p => ({ id:p.id, name:p.name, category:p.category, ingredients:p.ingredients, bpomStatus:p.bpomStatus })))}`,
            config: { responseMimeType: 'application/json', temperature: 0.2 },
          }),
          new Promise<never>((_, reject) => { timeoutId = setTimeout(() => reject(new Error('Gemini explanation timed out')), 8_000); }),
        ]);
        const parsed: unknown = JSON.parse(response.text || '{}');
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          explanations = Object.fromEntries(Object.entries(parsed).filter(([id, reason]) => chosen.some(p => p.id === id) && typeof reason === 'string').map(([id, reason]) => [id, String(reason).slice(0, 300)]));
        }
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        console.warn(`[SkinAnalysis] Penjelasan Gemini gagal; memakai fakta katalog: ${detail}`);
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
      }
    }
    for (const product of chosen) product.recommendationReason = explanations[product.id] || (product.ingredients.length ? `Kandidat ini memiliki ingredient tercatat: ${product.ingredients.join(', ')}.` : 'Kandidat dipilih dari kategori dan kecocokan profil katalog.');
    const ownedNames = body.ownedProducts.map(p => p.name).filter((name): name is string => typeof name === 'string');
    const morning = ['Facial Wash','Toner','Serum','Moisturizer','Sunscreen'];
    const evening = ['Facial Wash','Toner','Serum','Moisturizer'];
    const selectedIds = Array.isArray(body.selectedProductIds) ? new Set(body.selectedProductIds.filter((id): id is string => typeof id === 'string')) : null;
    const routineCandidates = selectedIds ? chosen.filter(product => selectedIds.has(product.id)) : chosen;
    const stepFor = (order: string[]) => order.map(cat => { const p=body.ownedProducts.find(x=>String(x.category||'').toLowerCase().includes(cat.toLowerCase())) || routineCandidates.find(x=>x.category.toLowerCase().includes(cat.toLowerCase())); return p ? `${cat}: ${p.name}` : null; }).filter(Boolean).join('\n') || 'Belum ada produk untuk langkah ini. Tambahkan produk milik Anda atau pilih rekomendasi yang ingin dipakai.';
    return NextResponse.json({ solutions, products: chosen, ingredientCoverage: { covered: [...ingredientSet.values()].filter(x=>x.alreadyCovered).map(x=>x.name), suggested: [...ingredientSet.values()].filter(x=>!x.alreadyCovered).map(x=>x.name), ownedProducts: ownedNames }, plan: { morning: stepFor(morning), evening: stepFor(evening), note: 'Frekuensi spesifik ikuti label produk; data katalog tidak menyediakan petunjuk penggunaan terverifikasi.' } });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error(`[SkinAnalysis] Gagal membangun rekomendasi: ${detail}`);
    return NextResponse.json({ error: process.env.NODE_ENV === 'development' ? `Gagal membangun rekomendasi: ${detail}` : 'Gagal membangun rekomendasi dari katalog.' }, { status: 500 });
  }
}
