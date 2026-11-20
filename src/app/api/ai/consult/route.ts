import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { geminiClient, GEMINI_DEFAULT_MODEL } from '@/lib/ai/gemini';
import { getCurrentUser } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

export async function POST(request: Request) {
  try {
    // 1. Rate Limiting (Maks 15 request konsultasi per menit per IP)
    const ip = getClientIp(request);
    const rateCheck = checkRateLimit(`ai_consult:${ip}`, 15, 60 * 1000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: 'Terlalu banyak permintaan konsultasi. Mohon tunggu beberapa saat sebelum mengirim pesan lagi.' },
        { status: 429 }
      );
    }

    const { message, currentProductId, sessionId } = await request.json();

    if (!message || typeof message !== 'string' || !message.trim()) {
      return NextResponse.json({ error: 'Pesan konsultasi tidak boleh kosong.' }, { status: 400 });
    }

    const cleanMessage = message.trim();
    if (cleanMessage.length > 1000) {
      return NextResponse.json({ error: 'Pesan terlalu panjang. Maksimal 1000 karakter.' }, { status: 400 });
    }

    // 2. Deteksi Akun Pengguna & Manajemen Sesi
    const currentUser = await getCurrentUser(request);
    let activeSessionId: string | null = null;
    let conversationHistory: { role: string; content: string }[] = [];

    if (currentUser) {
      if (sessionId) {
        // Verifikasi kepemilikan sesi (Pencegahan IDOR)
        const existingSession = await prisma.chatSession.findFirst({
          where: {
            id: sessionId,
            userId: currentUser.id,
          },
          include: {
            messages: {
              take: 6,
              orderBy: { createdAt: 'desc' },
            }
          }
        });

        if (existingSession) {
          activeSessionId = existingSession.id;
          // Ambil riwayat percakapan secara kronologis (asc)
          conversationHistory = existingSession.messages.reverse().map(m => ({
            role: m.role,
            content: m.content
          }));
        }
      }

      // Jika user belum memiliki sesi aktif untuk percakapan ini, buat sesi baru
      if (!activeSessionId) {
        const shortTitle = cleanMessage.length > 35 
          ? cleanMessage.substring(0, 35) + '...' 
          : cleanMessage;

        const newSession = await prisma.chatSession.create({
          data: {
            userId: currentUser.id,
            title: shortTitle || 'Konsultasi Skincare',
          }
        });
        activeSessionId = newSession.id;
      }

      // Simpan pesan user ke database
      await prisma.chatMessage.create({
        data: {
          sessionId: activeSessionId,
          role: 'user',
          content: cleanMessage,
        }
      });
    }

    // 3. TAHAP 1: EKSTRAKSI INTENT MENGGUNAKAN GEMINI
    const intentPrompt = `
You are a skincare search intent extractor. 
Analyze the user's message: "${cleanMessage}"

Extract the search intent into this JSON format:
{
  "is_skincare_related": boolean, // false if asking about weather, code, general facts, politics, etc.
  "skin_types": string[], // e.g. ["Berminyak", "Kering", "Sensitif", "Kombinasi", "Berjerawat", "Normal"]
  "categories": string[], // e.g. ["Serum", "Moisturizer", "Toner", "Sunscreen", "Cleanser"]
  "ingredients": string[], // e.g. ["Niacinamide", "Retinol", "Salicylic Acid", "Ceramide"]
  "benefits": string[], // e.g. ["Mencerahkan", "Melembapkan", "Anti-aging", "Jerawat"]
  "brands": string[] // e.g. ["Wardah", "Skintific", "Glad2Glow", "Somethinc"]
}

Return ONLY valid JSON.
`;

    let intent = {
      is_skincare_related: true,
      skin_types: [] as string[],
      categories: [] as string[],
      ingredients: [] as string[],
      benefits: [] as string[],
      brands: [] as string[]
    };

    try {
      const intentResult = await geminiClient.models.generateContent({
        model: GEMINI_DEFAULT_MODEL,
        contents: intentPrompt,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.1,
        }
      });

      const intentText = intentResult.text;
      if (intentText) {
        intent = JSON.parse(intentText);
      }
    } catch (extractErr) {
      console.warn("Intent extraction fallback:", extractErr);
    }

    if (intent.is_skincare_related === false) {
      const offTopicAnswer = "Saya adalah AI Skincare Consultant yang dirancang khusus untuk membantu Anda seputar perawatan kulit, memahami kandungan bahan, serta merekomendasikan produk skincare yang tersedia di katalog kami. Apakah ada hal terkait kondisi kulit atau produk skincare yang ingin Anda tanyakan?";

      if (activeSessionId) {
        await prisma.chatMessage.create({
          data: {
            sessionId: activeSessionId,
            role: 'assistant',
            content: offTopicAnswer,
          }
        });
      }

      return NextResponse.json({
        success: true,
        answer: offTopicAnswer,
        products: [],
        sessionId: activeSessionId,
        isGuest: !currentUser,
      });
    }

    // 4. TAHAP 2: DATABASE QUERY KANDIDAT PRODUK
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const whereClause: any = { AND: [] };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const orConditions: any[] = [];

    if (intent.skin_types && intent.skin_types.length > 0) {
      orConditions.push({ skinTypes: { hasSome: intent.skin_types } });
      orConditions.push({ skinTypes: { has: "Semua Jenis Kulit" } });
    }

    if (intent.categories && intent.categories.length > 0) {
      orConditions.push({ category: { name: { in: intent.categories, mode: 'insensitive' } } });
    }

    if (intent.brands && intent.brands.length > 0) {
      orConditions.push({ brand: { name: { in: intent.brands, mode: 'insensitive' } } });
    }

    if (intent.ingredients && intent.ingredients.length > 0) {
      orConditions.push({
        ingredients: {
          some: {
            ingredient: { name: { in: intent.ingredients, mode: 'insensitive' } }
          }
        }
      });
    }
    
    if (intent.benefits && intent.benefits.length > 0) {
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

    // Jika filter spesifik tidak terdeteksi, cari berdasarkan kata kunci teks
    if (orConditions.length === 0) {
       const keywords = cleanMessage.split(/\s+/).filter((w: string) => w.length > 3);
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

    // Ambil maksimal 8 kandidat produk dari database, prioritaskan produk BPOM verified
    const dbCandidates = await prisma.product.findMany({
      where: Object.keys(whereClause.AND).length > 0 ? whereClause : {},
      take: 8,
      orderBy: [
        { bpomStatus: 'desc' }, // 'verified' diurutkan di atas
        { createdAt: 'desc' }
      ],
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
      const emptyAnswer = "Maaf, saat ini saya belum menemukan produk yang sepenuhnya sesuai dengan kriteria yang Anda cari di katalog kami. Coba sebutkan jenis produk lain (misalnya toner, serum, moisturizer) atau kandungan yang Anda minati.";

      if (activeSessionId) {
        await prisma.chatMessage.create({
          data: {
            sessionId: activeSessionId,
            role: 'assistant',
            content: emptyAnswer,
          }
        });
      }

      return NextResponse.json({
        success: true,
        answer: emptyAnswer,
        products: [],
        sessionId: activeSessionId,
        isGuest: !currentUser,
      });
    }

    const formattedCandidates = candidates.map(p => {
      const allBenefits = new Set<string>();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      p.ingredients.forEach((pi: any) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        pi.ingredient?.benefits?.forEach((ib: any) => {
          if (ib.benefit?.name) allBenefits.add(ib.benefit.name);
        });
      });

      return {
        id: p.id,
        name: p.name,
        brand: p.brand.name,
        category: p.category.name,
        price: p.price ? Number(p.price) : null,
        skinTypes: p.skinTypes.join(', '),
        bpomStatus: p.bpomStatus,
        bpomNumber: p.bpomNumber,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ingredients: p.ingredients.map((pi: any) => pi.ingredient.name).join(', '),
        benefits: Array.from(allBenefits).join(', '),
        imageUrl: p.imageUrl
      };
    });

    // 5. TAHAP 3: SINTESIS REKOMENDASI TERSTRUKTUR
    const conversationContextText = conversationHistory.length > 0
      ? `\nPREVIOUS CONVERSATION CONTEXT:\n` + conversationHistory.map(h => `${h.role.toUpperCase()}: ${h.content}`).join('\n')
      : '';

    const systemPrompt = `
You are a certified professional AI Skincare Consultant for our Indonesian skincare catalog website.
Your goal is to provide warm, scientific, and helpful consultation to users.

USER MESSAGE: "${cleanMessage}"
${conversationContextText}

CANDIDATE PRODUCTS FROM DATABASE:
${JSON.stringify(formattedCandidates, null, 2)}

CONTEXT:
${currentProduct ? `The user is currently viewing product ID: ${currentProduct.id} (${currentProduct.name}).` : 'No specific product detail context.'}

STRICT SAFETY AND GROUNDING RULES:
1. You must ONLY recommend products that are present in the CANDIDATE PRODUCTS above. NEVER invent products, prices, brands, or ingredients.
2. Prioritize products with bpomStatus === "verified" for safety and assurance.
3. If bpomStatus is "verified", you may mention it is "Terverifikasi BPOM".
4. If bpomStatus is "unverified", say "Status BPOM produk ini belum terverifikasi di sistem." Never accuse any product of being illegal.
5. MEDICAL DISCLAIMER: Do NOT diagnose skin diseases or claim to cure medical conditions. Use safe dermatological wording like "membantu merawat", "diformulasikan untuk membantu", "mendukung hidrasi kulit".
6. If the user mentions severe irritation, inflamed cystic acne, or allergic reactions, advise them kindly to consult a dermatologist or medical professional.
7. Return your response in this EXACT JSON format:
{
  "answer": "Your comprehensive, friendly consultation answer explaining why the recommended products match their skin type and goals. Use Indonesian. Break into clear paragraphs.",
  "recommendedProductIds": [
    { "id": "product_id_here", "reason": "1 short sentence explaining why this specific product fits their needs" }
  ]
}
Return ONLY valid JSON.
`;

    const responseResult = await geminiClient.models.generateContent({
      model: GEMINI_DEFAULT_MODEL,
      contents: systemPrompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.3,
      }
    });

    const responseText = responseResult.text;
    if (!responseText) throw new Error("Gagal menyusun jawaban rekomendasi dari Gemini");

    let responseJson = { answer: '', recommendedProductIds: [] };
    try {
      responseJson = JSON.parse(responseText);
    } catch {
      responseJson = {
        answer: responseText,
        recommendedProductIds: []
      };
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const recommendedProducts = (responseJson.recommendedProductIds || [])
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((rec: any) => {
        const fullProd = formattedCandidates.find(c => c.id === rec.id);
        if (!fullProd) return null;
        return {
          id: fullProd.id,
          name: fullProd.name,
          brand: fullProd.brand,
          imageUrl: fullProd.imageUrl,
          price: fullProd.price,
          bpomStatus: fullProd.bpomStatus,
          reason: rec.reason
        };
      })
      .filter(Boolean);

    // 6. Simpan Pesan Asisten ke Database jika User Login
    if (activeSessionId) {
      await prisma.chatMessage.create({
        data: {
          sessionId: activeSessionId,
          role: 'assistant',
          content: responseJson.answer,
          metadata: recommendedProducts.length > 0 ? (recommendedProducts as unknown as object) : undefined,
        }
      });

      // Update timestamp sesi
      await prisma.chatSession.update({
        where: { id: activeSessionId },
        data: { updatedAt: new Date() }
      });
    }

    return NextResponse.json({
      success: true,
      answer: responseJson.answer,
      products: recommendedProducts,
      sessionId: activeSessionId,
      isGuest: !currentUser,
    });

  } catch (error: unknown) {
    console.error("AI Consultant API Error:", error);
    return NextResponse.json({ 
      error: 'Maaf, terjadi kendala saat menghubungi AI Skincare Consultant. Silakan coba beberapa saat lagi.' 
    }, { status: 500 });
  }
}
