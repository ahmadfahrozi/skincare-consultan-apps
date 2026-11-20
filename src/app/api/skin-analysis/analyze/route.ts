import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { geminiClient, GEMINI_DEFAULT_MODEL } from '@/lib/ai/gemini';
import { getCurrentUser } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

export interface SkinAnalysisResponse {
  isValidFace: boolean;
  faceDetectionError?: string;
  overallSummary: string;
  estimatedSkinType: 'Normal' | 'Dry' | 'Oily' | 'Combination' | 'Sensitive' | 'Unknown';
  confidence: 'High' | 'Medium' | 'Low';
  acne: {
    visualSeverity: 'None' | 'Mild' | 'Moderate' | 'Severe';
    distribution: string;
    description: string;
  };
  redness: {
    visualIntensity: 'None' | 'Low' | 'Moderate' | 'High';
    areas: string;
    description: string;
  };
  oiliness: {
    visualShine: 'Low' | 'Moderate' | 'High';
    areas: string;
    description: string;
  };
  dryness: {
    visualFlakiness: 'None' | 'Low' | 'Moderate' | 'High';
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
  try {
    // 1. Rate Limiting (Maks 10 request analisis per menit per IP)
    const ip = getClientIp(request);
    const rateCheck = checkRateLimit(`skin_analysis:${ip}`, 10, 60 * 1000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: 'Terlalu banyak permintaan analisis. Mohon tunggu 1 menit sebelum mencoba kembali.' },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || !body.imageBase64 || typeof body.imageBase64 !== 'string') {
      return NextResponse.json(
        { error: 'Foto wajah wajib disertakan dalam format gambar yang valid.' },
        { status: 400 }
      );
    }

    const { imageBase64, consentSavePhoto } = body;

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

    // 3. PANGGIL GEMINI 2.5 FLASH DENGAN MULTIMODAL VISION
    const visionPrompt = `
You are an expert, certified dermatological AI assistant specialized in visual non-clinical skin assessment.
Examine this human face image carefully and produce a comprehensive, structured visual skin analysis in Indonesian.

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

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 35000); // 35 detik timeout

    let rawResponseText = '';
    try {
      const response = await geminiClient.models.generateContent({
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
      });

      rawResponseText = response.text || '';
      clearTimeout(timeoutId);
    } catch (apiError: unknown) {
      clearTimeout(timeoutId);
      console.error('Gemini Vision API Error:', apiError);
      return NextResponse.json(
        {
          error:
            'Gagal memproses analisis foto dengan AI. Pastikan foto memiliki pencahayaan cukup atau coba kembali beberapa saat lagi.',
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

    let analysisData: SkinAnalysisResponse;
    try {
      analysisData = JSON.parse(rawResponseText);
    } catch (parseError) {
      console.error('Failed to parse Gemini Vision JSON:', parseError, rawResponseText);
      return NextResponse.json(
        { error: 'Terjadi kesalahan dalam memformat hasil analisis AI.' },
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

    // 5. REKOMENDASI PRODUK REAL DARI DATABASE POSTGRESQL (Grounded to Catalog)
    const skinType = analysisData.estimatedSkinType || 'Normal';
    const hasAcne = analysisData.acne?.visualSeverity && analysisData.acne.visualSeverity !== 'None';
    const isOily = analysisData.oiliness?.visualShine === 'High';
    const isDry = analysisData.dryness?.visualFlakiness && analysisData.dryness.visualFlakiness !== 'None';
    const hasRedness = analysisData.redness?.visualIntensity && analysisData.redness.visualIntensity !== 'None';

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

    // 6. PENYIMPANAN DATA (Jika User Login)
    const currentUser = await getCurrentUser(request);
    let savedAnalysisId: string | null = null;

    if (currentUser) {
      try {
        const saved = await prisma.skinAnalysis.create({
          data: {
            userId: currentUser.id,
            estimatedSkinType: analysisData.estimatedSkinType,
            confidence: analysisData.confidence || 'Medium',
            overallSummary: analysisData.overallSummary,
            analysisResult: analysisData as unknown as object,
            recommendedProducts: recommendedProducts as unknown as object,
            imageUrl: consentSavePhoto ? 'user_consented_image' : null,
          },
        });
        savedAnalysisId = saved.id;
      } catch (saveError) {
        console.error('Failed to save skin analysis to database:', saveError);
        // Jangan gagalkan response jika hanya penyimpanan histori bermasalah
      }
    }

    return NextResponse.json({
      success: true,
      id: savedAnalysisId,
      isGuest: !currentUser,
      analysis: analysisData,
      recommendedProducts,
      analyzedAt: new Date().toISOString(),
    });
  } catch (error: unknown) {
    console.error('Skin Analysis API Unexpected Error:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server saat memproses analisis kulit.' },
      { status: 500 }
    );
  }
}
