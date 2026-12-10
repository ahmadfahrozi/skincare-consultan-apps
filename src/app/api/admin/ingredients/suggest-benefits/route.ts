import { NextResponse } from 'next/server';
import { geminiClient, GEMINI_DEFAULT_MODEL, hasGeminiApiKey } from '@/lib/ai/gemini';
import { requireAdmin } from '@/lib/auth';

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await request.json();
    const { ingredients } = body;

    // Validasi input
    if (!ingredients || !Array.isArray(ingredients) || ingredients.length === 0) {
      return NextResponse.json({ error: 'Daftar ingredients wajib diisi' }, { status: 400 });
    }

    if (ingredients.length > 10) {
      return NextResponse.json({ error: 'Maksimal 10 ingredient per request untuk mencegah limitasi.' }, { status: 400 });
    }

    // Pastikan API key tersedia di server.
    if (!hasGeminiApiKey) {
      return NextResponse.json(
        { error: 'AI tidak tersedia saat ini. Ingredient tetap dapat digunakan dan benefit dapat dikonfigurasi secara manual.' }, 
        { status: 503 }
      );
    }

    const systemInstruction = `Anda adalah asisten ahli skincare dermatologis.
Tugas Anda adalah menganalisis daftar ingredient skincare dan memberikan saran benefit/manfaatnya secara berkelompok (batch).

ATURAN PENTING:
1. Wording wajib aman (contoh: "Membantu menjaga...", "Membantu merawat...", "Secara umum dikaitkan dengan...").
2. DILARANG KERAS menggunakan klaim medis absolut (contoh: "Menyembuhkan...", "Memastikan...", "Pasti...", "100%").
3. Untuk setiap ingredient, berikan HANYA 3-4 saran benefit yang paling utama/relevan. Urutkan mulai dari manfaat yang paling utama.
4. Anda HANYA boleh merespon dengan format JSON murni yang terstruktur seperti yang diminta. JANGAN bungkus dengan blockquote markdown (seperti \`\`\`json).
5. Jangan mengubah ID yang diberikan, kembalikan persis ID yang diminta untuk setiap ingredient.`;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ingredientsTextList = ingredients.map(
      (ing: any) => `- ID: ${ing.id}\n  Nama: ${ing.name}\n  Deskripsi: ${ing.description || 'Tidak ada spesifik'}`
    ).join('\n\n');

    const prompt = `Analisis daftar ingredient berikut:
${ingredientsTextList}

Berikan output JSON dengan struktur (pastikan key ini sama persis):
{
  "results": [
    {
      "ingredientId": "ID internal yang diberikan",
      "suggestedBenefits": [
        {
          "name": "Membantu ..."
        }
      ]
    }
  ]
}`;

    // Lakukan request ke Gemini API
    const response = await geminiClient.models.generateContent({
      model: GEMINI_DEFAULT_MODEL,
      contents: prompt,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        maxOutputTokens: 8000,
        temperature: 0.2,
      }
    });

    const textResponse = response.text;
    if (!textResponse) {
      throw new Error('Response kosong dari Gemini');
    }

    let parsedResult;
    try {
      parsedResult = JSON.parse(textResponse);
    } catch {
      throw new Error('Gagal melakukan parsing JSON dari Gemini');
    }

    return NextResponse.json({
      success: true,
      data: parsedResult,
      message: 'AI berhasil memberikan rekomendasi'
    });
    
  } catch (error: unknown) {
    console.error("[AI Suggestion Bulk Error]:", error);
    
    return NextResponse.json(
      { 
        success: false, 
        error: 'AI tidak tersedia saat ini. Ingredient tetap dapat digunakan dan benefit dapat dikonfigurasi secara manual.' 
      }, 
      { status: 503 }
    );
  }
}
