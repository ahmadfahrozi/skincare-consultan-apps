import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { geminiClient, GEMINI_DEFAULT_MODEL } from '@/lib/ai/gemini';

export async function POST(request: Request) {
  try {
    const { message, currentProductId } = await request.json();

    if (!message || typeof message !== 'string') {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    // TAHAP 1: EKSTRAKSI INTENT
    const intentPrompt = `
You are a skincare search intent extractor. 
Analyze the user's message: "${message}"

Extract the search intent into this JSON format:
{
  "is_skincare_related": boolean, // false if asking about weather, programming, politics, etc.
  "skin_types": string[], // e.g. ["Berminyak", "Kering", "Sensitif", "Kombinasi", "Berjerawat", "Normal"]
  "categories": string[], // e.g. ["Serum", "Moisturizer", "Toner", "Sunscreen", "Cleanser"]
  "ingredients": string[], // e.g. ["Niacinamide", "Retinol", "Salicylic Acid"]
  "benefits": string[], // e.g. ["Mencerahkan", "Melembapkan", "Anti-aging", "Jerawat"]
  "brands": string[] // e.g. ["Erha", "Scarlett", "Glad2Glow"]
}

Return ONLY valid JSON.
`;

    const intentResult = await geminiClient.models.generateContent({
      model: GEMINI_DEFAULT_MODEL,
      contents: intentPrompt,
      config: {
        responseMimeType: 'application/json',
      }
    });

    const intentText = intentResult.text;
    if (!intentText) throw new Error("Gagal mengekstrak intent");

    const intent = JSON.parse(intentText);

    if (intent.is_skincare_related === false) {
      return NextResponse.json({
        success: true,
        answer: "Saya dibuat khusus untuk membantu mencari dan menjelaskan produk skincare yang tersedia di katalog ini.",
        products: []
      });
    }

    // TAHAP 2: DATABASE QUERY
    const whereClause: any = { AND: [] };
    const orConditions: any[] = [];

    if (intent.skin_types?.length > 0) {
      orConditions.push({ skinTypes: { hasSome: intent.skin_types } });
      orConditions.push({ skinTypes: { has: "Semua Jenis Kulit" } });
    }

    if (intent.categories?.length > 0) {
      orConditions.push({ category: { name: { in: intent.categories, mode: 'insensitive' } } });
    }

    if (intent.brands?.length > 0) {
      orConditions.push({ brand: { name: { in: intent.brands, mode: 'insensitive' } } });
    }

    if (intent.ingredients?.length > 0) {
      orConditions.push({
        ingredients: {
          some: {
            ingredient: { name: { in: intent.ingredients, mode: 'insensitive' } }
          }
        }
      });
    }
    
    if (intent.benefits?.length > 0) {
      orConditions.push({
        ingredients: {
          some: {
            ingredient: {
              benefits: {
                some: { benefit: { name: { in: intent.benefits, mode: 'insensitive' } } }
              }
            }
          }
        }
      });
    }

    // If no specific filters were extracted, search broadly
    if (orConditions.length === 0) {
       const keywords = message.split(' ').filter((w: string) => w.length > 3);
       keywords.forEach((kw: string) => {
         orConditions.push({ name: { contains: kw, mode: 'insensitive' } });
       });
    }

    if (orConditions.length > 0) {
      whereClause.AND.push({ OR: orConditions });
    }

    let currentProduct = null;
    if (currentProductId) {
      currentProduct = await prisma.product.findUnique({
        where: { id: currentProductId },
        include: {
          brand: true,
          category: true,
          ingredients: { include: { ingredient: { include: { benefits: { include: { benefit: true } } } } } }
        }
      });
    }

    const dbCandidates = await prisma.product.findMany({
      where: Object.keys(whereClause.AND).length > 0 ? whereClause : {},
      take: 8,
      orderBy: { createdAt: 'desc' },
      include: {
        brand: true,
        category: true,
        ingredients: { include: { ingredient: { include: { benefits: { include: { benefit: true } } } } } }
      }
    });

    const candidates = [...dbCandidates];
    if (currentProduct && !candidates.find(p => p.id === currentProduct.id)) {
      candidates.push(currentProduct);
    }

    if (candidates.length === 0) {
      return NextResponse.json({
        success: true,
        answer: "Saya belum menemukan produk yang sesuai di katalog saat ini.",
        products: []
      });
    }

    const formattedCandidates = candidates.map(p => {
      const allBenefits = new Set();
      p.ingredients.forEach(pi => {
        pi.ingredient.benefits.forEach(ib => allBenefits.add(ib.benefit.name));
      });
      return {
        id: p.id,
        name: p.name,
        brand: p.brand.name,
        category: p.category.name,
        price: p.price,
        skinTypes: p.skinTypes.join(', '),
        bpomStatus: p.bpomStatus,
        bpomNumber: p.bpomNumber,
        ingredients: p.ingredients.map(pi => pi.ingredient.name).join(', '),
        benefits: Array.from(allBenefits).join(', '),
        imageUrl: p.imageUrl
      };
    });

    // TAHAP 3: RESPONSE GENERATION
    const systemPrompt = `
You are a professional, helpful AI Skincare Consultant for our website catalog.

USER MESSAGE: "${message}"

CANDIDATE PRODUCTS FROM DATABASE:
${JSON.stringify(formattedCandidates, null, 2)}

CONTEXT:
${currentProduct ? `The user is currently viewing this product ID: ${currentProduct.id} (${currentProduct.name}).` : 'No specific product context.'}

STRICT RULES:
1. You must ONLY recommend or mention products that are explicitly listed in the CANDIDATE PRODUCTS above.
2. NEVER invent, hallucinate, or guess product names, ingredients, prices, BPOM numbers, or brands.
3. If the user asks for a specific brand/product not in the candidates, say: "Produk tersebut belum tersedia dalam katalog kami."
4. If no candidate matches their exact need, say: "Saya belum menemukan produk yang sepenuhnya sesuai di katalog saat ini, namun..." and suggest the closest candidate if appropriate.
5. Do NOT make medical diagnoses or claim to cure diseases. Use phrases like "membantu", "dapat merawat", "diformulasikan untuk".
6. BPOM RULES:
   - If bpomStatus is "verified", you can mention it is "Terverifikasi BPOM" and state the number if relevant.
   - If bpomStatus is "unverified", say "Status BPOM produk ini belum terverifikasi pada sistem."
   - If bpomStatus is "not_found", say "Data verifikasi BPOM untuk produk ini belum ditemukan pada database." NEVER say it is illegal.
7. Return your response in this EXACT JSON format:
{
  "answer": "Your friendly conversational response comparing or explaining the recommendations based on the user's message. Format with paragraphs.",
  "recommendedProductIds": [
    { "id": "product_id_here", "reason": "1 short sentence why this is recommended for them" }
  ]
}
Return ONLY valid JSON.
`;

    const responseResult = await geminiClient.models.generateContent({
      model: GEMINI_DEFAULT_MODEL,
      contents: systemPrompt,
      config: {
        responseMimeType: 'application/json',
      }
    });

    const responseText = responseResult.text;
    if (!responseText) throw new Error("Gagal menyusun rekomendasi");

    const responseJson = JSON.parse(responseText);

    const recommendedProducts = (responseJson.recommendedProductIds || [])
      .map((rec: any) => {
        const fullProd = formattedCandidates.find(c => c.id === rec.id);
        if (!fullProd) return null;
        return {
          id: fullProd.id,
          name: fullProd.name,
          brand: fullProd.brand,
          imageUrl: fullProd.imageUrl,
          price: fullProd.price,
          reason: rec.reason
        };
      })
      .filter(Boolean);

    return NextResponse.json({
      success: true,
      answer: responseJson.answer,
      products: recommendedProducts
    });

  } catch (error: any) {
    console.error("AI Consultant API Error:", error);
    return NextResponse.json({ 
      error: 'Terjadi kesalahan internal server saat memproses AI.' 
    }, { status: 500 });
  }
}
