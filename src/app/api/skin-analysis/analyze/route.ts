import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { geminiClient, GEMINI_DEFAULT_MODEL } from '@/lib/ai/gemini';
import { requireUser } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

export interface SkinAnalysisResponse {
  isValidFace: boolean;
  faceDetectionError?: string;
  overallSummary: string;
  estimatedSkinType: 'Normal' | 'Dry' | 'Oily' | 'Combination' | 'Sensitive' | 'Unknown';
  confidence: 'High' | 'Medium' | 'Low';
  acne: {
    visualSeverity: 'None' | 'Mild' | 'Moderate' | 'Severe' | 'Unknown';
    distribution: string;
    description: string;
  };
  redness: {
    visualIntensity: 'None' | 'Low' | 'Moderate' | 'High' | 'Unknown';
    areas: string;
    description: string;
  };
  oiliness: {
    visualShine: 'Low' | 'Moderate' | 'High' | 'Unknown';
    areas: string;
    description: string;
  };
  dryness: {
    visualFlakiness: 'None' | 'Low' | 'Moderate' | 'High' | 'Unknown';
    areas: string;
    description: string;
  };
  texture: {
    poresAppearance: string;
    surfaceTexture: string;
    description: string;
  };
  observations: string[];
  recommendations: string[];
  limitations: string[];
}

export async function POST(request: Request) {
  let phase = 'autentikasi';
  try {
    // 0. Wajib Login (Defense-in-depth selain middleware)
    const auth = await requireUser(request);
    if (auth.errorResponse) return auth.errorResponse;
    const currentUser = auth.user;

    phase = 'rate limit';
    // 1. Rate Limiting (Maks 10 request analisis per menit per IP)
    const ip = getClientIp(request);
    const rateCheck = checkRateLimit(`skin_analysis:${ip}`, 10, 60 * 1000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: 'Terlalu banyak permintaan analisis. Mohon tunggu 1 menit sebelum mencoba kembali.' },
        { status: 429 }
      );
    }

    phase = 'validasi foto';
    const body = await request.json().catch(() => null);
    if (!body || !body.imageBase64 || typeof body.imageBase64 !== 'string') {
      return NextResponse.json(
        { error: 'Foto wajah wajib disertakan dalam format gambar yang valid.' },
        { status: 400 }
      );
    }

    const { imageBase64, profile } = body;

    // 2. Ekstraksi mimeType dan base64 clean data
    const matches = imageBase64.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
    let mimeType = 'image/jpeg';
    let cleanBase64 = imageBase64;

    if (matches && matches.length === 3) {
      mimeType = matches[1].toLowerCase();
      cleanBase64 = matches[2];
    }

    const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowedMimeTypes.includes(mimeType)) {
      return NextResponse.json(
        { error: 'Format gambar tidak didukung. Harap gunakan format JPG, JPEG, PNG, atau WebP.' },
        { status: 400 }
      );
    }

    // Periksa ukuran base64 (maks ~7MB string base64 untuk file ~5MB)
    if (cleanBase64.length > 7 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'Ukuran foto terlalu besar. Maksimal 5 MB.' },
        { status: 400 }
      );
    }

    if (cleanBase64.length < 100) {
      return NextResponse.json(
        { error: 'Data foto tidak valid atau kosong.' },
        { status: 400 }
      );
    }

    phase = `analisis Gemini (${GEMINI_DEFAULT_MODEL})`;
    const profileContext = profile && typeof profile === 'object'
      ? `\nUSER REPORTED CONTEXT (use as context, never as visual evidence): ${JSON.stringify({ skinType: profile.skinType, tone: profile.tone, concerns: profile.concerns, condition: profile.condition, allergies: profile.allergies }).slice(0, 2000)}\n`
      : '';
    const visionPrompt = `
You are an expert, certified dermatological AI assistant specialized in visual non-clinical skin assessment.
Examine this human face image carefully and produce a comprehensive, structured visual skin analysis in Indonesian.
${profileContext}

CRITICAL SAFETY & VALIDATION RULES:
1. FACE VALIDATION:
   - Check if the image clearly contains an identifiable human face (front or semi-front portrait) with skin visible.
   - If the image is NOT a human face (e.g. animals, objects, drawings, scenery, completely covered by mask/sunglasses, or extreme blur where facial features are invisible), set "isValidFace": false, explain why in "faceDetectionError" in polite Indonesian, and leave other fields empty.

2. NON-MEDICAL DISCLAIMER & BOUNDARIES:
   - Do NOT provide medical diagnoses (e.g., do NOT diagnose rosacea, cystic acne disease, eczema, psoriasis, skin cancer, melasma).
   - Use non-clinical visual observation terms: "tampak kemerahan", "tampilan kilap visual", "indikasi pori-pori terlihat", "tampilan noda/bintik".
   - Do NOT invent clinical percentages or lab measurements (e.g. NEVER say "hidrasi 42%" or "minyak 78%"). Use qualitative levels: None, Low, Mild, Moderate, High, Severe.
   - If severe inflamed conditions are visible, gently suggest consulting a licensed dermatologist.

3. STRUCTURED JSON OUTPUT:
Return ONLY valid JSON matching this exact schema:
{
  "isValidFace": true,
  "faceDetectionError": null,
  "overallSummary": "Ringkasan komprehensif kondisi visual kulit wajah dalam 2-3 kalimat ramah bahasa Indonesia.",
  "estimatedSkinType": "Normal" | "Dry" | "Oily" | "Combination" | "Sensitive" | "Unknown",
  "confidence": "High" | "Medium" | "Low",
  "acne": {
    "visualSeverity": "None" | "Mild" | "Moderate" | "Severe",
    "distribution": "Deskripsi area (misal: area pipi, dahi, dagu, atau merata)",
    "description": "Deskripsi singkat tampilan bintik/jerawat yang terlihat"
  },
  "redness": {
    "visualIntensity": "None" | "Low" | "Moderate" | "High",
    "areas": "Area kemerahan yang tampak (misal: sekitar hidung, pipi bagian tengah)",
    "description": "Deskripsi tampilan rona kemerahan visual"
  },
  "oiliness": {
    "visualShine": "Low" | "Moderate" | "High",
    "areas": "Area kilap (misal: T-zone dahi & hidung, pipi, atau merata)",
    "description": "Deskripsi tampilan kilap alami pada permukaan kulit"
  },
  "dryness": {
    "visualFlakiness": "None" | "Low" | "Moderate" | "High",
    "areas": "Area yang tampak kering atau bersisik (misal: sekitar mulut, rahang)",
    "description": "Deskripsi tanda-tanda dehidrasi atau kekeringan visual"
  },
  "texture": {
    "poresAppearance": "Tampilan pori-pori (misal: tampak rapat, tampak jelas di area hidung/pipi)",
    "surfaceTexture": "Tekstur permukaan (misal: tampak halus, sedikit bertekstur, tidak merata)",
    "description": "Ulasan visual tekstur kulit secara umum"
  },
  "observations": [
    "Poin temuan visual 1",
    "Poin temuan visual 2",
    "Poin temuan visual 3"
  ],
  "recommendations": [
    "Saran perawatan umum 1 (misal: pemilihan pembersih lembut)",
    "Saran perawatan umum 2 (misal: pelembap sesuai jenis kulit)",
    "Saran perawatan umum 3 (misal: perlindungan tabir surya harian)"
  ],
  "limitations": [
    "Hasil ini adalah perkiraan visual berbasis foto digital dan bukan pengganti diagnosis medis klinis.",
    "Faktor pencahayaan kamera, bayangan, resolusi, dan riasan wajah dapat memengaruhi ketepatan estimasi visual."
  ]
}
`;

    let rawResponseText = '';
    try {
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Analisis AI melebihi batas waktu (timeout).')), 35000)
      );

      const response = await Promise.race([
        geminiClient.models.generateContent({
          model: GEMINI_DEFAULT_MODEL,
          contents: [
            visionPrompt,
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
          ],
          config: {
            responseMimeType: 'application/json',
            temperature: 0.2,
          },
        }),
        timeoutPromise,
      ]);

      rawResponseText = response.text || '';
    } catch (apiError: unknown) {
      const detail = apiError instanceof Error ? apiError.message : String(apiError);
      console.error(`[SkinAnalysis] ${phase} gagal: ${detail}`);
      return NextResponse.json(
        {
          error: process.env.NODE_ENV === 'development'
            ? `Gemini gagal memproses foto: ${detail}`
            : 'Gagal memproses analisis foto dengan AI. Pastikan foto memiliki pencahayaan cukup atau coba kembali beberapa saat lagi.',
        },
        { status: 502 }
      );
    }

    if (!rawResponseText) {
      return NextResponse.json(
        { error: 'AI tidak menghasilkan keluaran analisis yang dapat dibaca.' },
        { status: 500 }
      );
    }

    const sanitizedJsonText = rawResponseText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    let analysisData: SkinAnalysisResponse;
    try {
      const parsed: unknown = JSON.parse(sanitizedJsonText);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Respons AI bukan objek JSON.');
      const raw = parsed as Record<string, unknown>;
      if (typeof raw.isValidFace !== 'boolean') throw new Error('Respons AI tidak menyertakan validasi wajah.');
      const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
      const text = (value: unknown, fallback = 'Tidak cukup terlihat untuk dinilai.') => typeof value === 'string' && value.trim() ? value.trim().slice(0, 1000) : fallback;
      const enumValue = (value: unknown, allowed: string[], fallback: string) => typeof value === 'string' && allowed.includes(value) ? value : fallback;
      const acne = record(raw.acne);
      const redness = record(raw.redness);
      const oiliness = record(raw.oiliness);
      const dryness = record(raw.dryness);
      const texture = record(raw.texture);
      const stringArray = (value: unknown) => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string').slice(0, 8).map(item => item.slice(0, 500)) : [];
      analysisData = {
        isValidFace: raw.isValidFace,
        faceDetectionError: typeof raw.faceDetectionError === 'string' ? raw.faceDetectionError.slice(0, 300) : undefined,
        overallSummary: text(raw.overallSummary),
        estimatedSkinType: enumValue(raw.estimatedSkinType, ['Normal','Dry','Oily','Combination','Sensitive','Unknown'], 'Unknown') as SkinAnalysisResponse['estimatedSkinType'],
        confidence: enumValue(raw.confidence, ['High','Medium','Low'], 'Low') as SkinAnalysisResponse['confidence'],
        acne: { visualSeverity: enumValue(acne.visualSeverity, ['None','Mild','Moderate','Severe','Unknown'], 'Unknown') as SkinAnalysisResponse['acne']['visualSeverity'], distribution: text(acne.distribution), description: text(acne.description) },
        redness: { visualIntensity: enumValue(redness.visualIntensity, ['None','Low','Moderate','High','Unknown'], 'Unknown') as SkinAnalysisResponse['redness']['visualIntensity'], areas: text(redness.areas), description: text(redness.description) },
        oiliness: { visualShine: enumValue(oiliness.visualShine, ['Low','Moderate','High','Unknown'], 'Unknown') as SkinAnalysisResponse['oiliness']['visualShine'], areas: text(oiliness.areas), description: text(oiliness.description) },
        dryness: { visualFlakiness: enumValue(dryness.visualFlakiness, ['None','Low','Moderate','High','Unknown'], 'Unknown') as SkinAnalysisResponse['dryness']['visualFlakiness'], areas: text(dryness.areas), description: text(dryness.description) },
        texture: { poresAppearance: text(texture.poresAppearance), surfaceTexture: text(texture.surfaceTexture), description: text(texture.description) },
        observations: stringArray(raw.observations), recommendations: stringArray(raw.recommendations), limitations: stringArray(raw.limitations),
      };
    } catch (parseError) {
      const detail = parseError instanceof Error ? parseError.message : String(parseError);
      console.error(`[SkinAnalysis] JSON Gemini tidak valid: ${detail}`);
      return NextResponse.json(
        { error: process.env.NODE_ENV === 'development' ? `Format hasil Gemini tidak valid: ${detail}` : 'Terjadi kesalahan dalam memformat hasil analisis AI.' },
        { status: 500 }
      );
    }

    // 4. Periksa apakah wajah terdeteksi valid
    if (analysisData.isValidFace === false) {
      return NextResponse.json(
        {
          success: false,
          isValidFace: false,
          error:
            analysisData.faceDetectionError ||
            'Wajah tidak terdeteksi dengan jelas pada foto. Harap ambil foto potret wajah dari depan dengan pencahayaan yang memadai.',
        },
        { status: 422 }
      );
    }

    // Normalize Gemini's observations into explicit, uncertainty-aware findings for review.
    const finding = (key: string, label: string, observation: string, area: string, severity: string) => ({
      key, label, observation: observation || 'Tidak cukup terlihat untuk dinilai.', area: area || 'Tidak dapat dipastikan dari foto.',
      severity: severity || 'Unknown', confidence: analysisData.confidence || 'Low',
    });
    const enriched = analysisData as SkinAnalysisResponse & { findings?: ReturnType<typeof finding>[] };
    enriched.findings = [
      finding('acne', 'Jerawat / bintik', analysisData.acne?.description, analysisData.acne?.distribution, analysisData.acne?.visualSeverity),
      finding('blackheads', 'Komedo / pori', analysisData.texture?.poresAppearance, 'Area pori yang terlihat', 'Unknown'),
      finding('redness', 'Kemerahan', analysisData.redness?.description, analysisData.redness?.areas, analysisData.redness?.visualIntensity),
      finding('oiliness', 'Kilap minyak', analysisData.oiliness?.description, analysisData.oiliness?.areas, analysisData.oiliness?.visualShine),
      finding('dryness', 'Kekeringan', analysisData.dryness?.description, analysisData.dryness?.areas, analysisData.dryness?.visualFlakiness),
      finding('texture', 'Tekstur kulit', analysisData.texture?.description, analysisData.texture?.surfaceTexture, 'Unknown'),
      finding('unevenTone', 'Warna kulit tidak merata', analysisData.observations?.join('. ') || 'Tidak dapat dinilai secara pasti.', 'Area wajah yang tampak', 'Unknown'),
    ];

    phase = 'memuat rekomendasi katalog';
    // 5. REKOMENDASI PRODUK REAL DARI DATABASE POSTGRESQL (Grounded to Catalog)
    const skinType = analysisData.estimatedSkinType || 'Normal';
    const hasAcne = ['Mild', 'Moderate', 'Severe'].includes(analysisData.acne?.visualSeverity || '');
    const isOily = analysisData.oiliness?.visualShine === 'High';
    const isDry = ['Low', 'Moderate', 'High'].includes(analysisData.dryness?.visualFlakiness || '');
    const hasRedness = ['Low', 'Moderate', 'High'].includes(analysisData.redness?.visualIntensity || '');

    // Cari produk di DB yang cocok dengan skinType atau "Semua Jenis Kulit"
    const skinTypeQuery: string[] = [skinType, 'Semua Jenis Kulit'];
    if (skinType === 'Oily' || skinType === 'Combination') {
      skinTypeQuery.push('Berminyak', 'Kombinasi');
    }
    if (skinType === 'Dry') {
      skinTypeQuery.push('Kering');
    }
    if (skinType === 'Sensitive') {
      skinTypeQuery.push('Sensitif');
    }

    // Query kandidat produk, utamakan BPOM verified
    const dbProducts = await prisma.product.findMany({
      where: {
        skinTypes: {
          hasSome: skinTypeQuery,
        },
      },
      take: 8,
      orderBy: [
        { bpomStatus: 'desc' }, // 'verified' di atas
        { createdAt: 'desc' },
      ],
      include: {
        brand: true,
        category: true,
      },
    });

    // Petakan alasan rekomendasi berdasarkan temuan spesifik
    const recommendedProducts = dbProducts.slice(0, 4).map((p) => {
      let reason = `Diformulasikan cocok untuk kulit bertipe ${skinType} dan terdaftar resmi di katalog.`;

      if (hasAcne && (p.category.name.toLowerCase().includes('serum') || p.category.name.toLowerCase().includes('cleanser'))) {
        reason = `Membantu merawat kulit yang memiliki tampilan noda dan bintik dengan formula pembersih/serum lembut.`;
      } else if (isOily && p.category.name.toLowerCase().includes('moisturizer')) {
        reason = `Memberikan kelembapan yang seimbang tanpa menambah rasa berat atau kilap berlebih pada wajah.`;
      } else if (isDry) {
        reason = `Membantu menghidrasi area kulit yang tampak kering agar terasa lebih kenyal dan lembut.`;
      } else if (hasRedness) {
        reason = `Membantu menenangkan tampilan rona kemerahan serta menjaga kenyamanan kulit.`;
      }

      return {
        id: p.id,
        name: p.name,
        brand: p.brand.name,
        category: p.category.name,
        price: p.price ? Number(p.price) : null,
        imageUrl: p.imageUrl,
        bpomStatus: p.bpomStatus,
        bpomNumber: p.bpomNumber,
        recommendationReason: reason,
      };
    });

    phase = 'menyimpan hasil analisis';
    // 6. PENYIMPANAN DATA (User Terautentikasi)
    let savedAnalysisId: string | null = null;

    if (body.draftOnly !== true) try {
      const saved = await prisma.skinAnalysis.create({
        data: {
          userId: currentUser.id,
          estimatedSkinType: analysisData.estimatedSkinType,
          confidence: analysisData.confidence || 'Medium',
          overallSummary: analysisData.overallSummary,
          analysisResult: { ...analysisData, workflow: { profile: profile && typeof profile === 'object' ? profile : {} } } as unknown as object,
          recommendedProducts: recommendedProducts as unknown as object,
          imageUrl: null,
        },
      });
      savedAnalysisId = saved.id;
    } catch (saveError) {
      const detail = saveError instanceof Error ? saveError.message : String(saveError);
      console.error(`[SkinAnalysis] Gagal menyimpan hasil: ${detail}`);
      return NextResponse.json({ error: process.env.NODE_ENV === 'development' ? `Hasil analisis gagal disimpan: ${detail}` : 'Analisis berhasil diproses, tetapi tidak dapat disimpan ke riwayat. Silakan coba lagi.' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      id: savedAnalysisId,
      isGuest: false,
      analysis: analysisData,
      recommendedProducts,
      analyzedAt: new Date().toISOString(),
    });
  } catch (error: unknown) {
    const detail = error instanceof Error ? error.message : String(error);
    console.error(`[SkinAnalysis] Gagal pada tahap ${phase}: ${detail}`);
    return NextResponse.json(
      { error: process.env.NODE_ENV === 'development' ? `Gagal pada tahap ${phase}: ${detail}` : 'Terjadi kesalahan pada server saat memproses analisis kulit.' },
      { status: 500 }
    );
  }
}
