import { NextResponse } from 'next/server';
import { geminiClient, GEMINI_DEFAULT_MODEL } from '@/lib/ai/gemini';

export async function POST(request: Request) {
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
    if (!process.env.GEMINI_API_KEY) {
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
        maxOutputTokens: 8000, // Maksimal untuk mencegah JSON terpotong
        temperature: 0.2, // agar konsisten dan tidak terlalu halusinasi
      }
    });

    const textResponse = response.text;
    if (!textResponse) {
      throw new Error('Response kosong dari Gemini');
    }

    let parsedResult;
    try {
      parsedResult = JSON.parse(textResponse);
    } catch (err) {
      throw new Error('Gagal melakukan parsing JSON dari Gemini');
    }

    return NextResponse.json({
      success: true,
      data: parsedResult, // { results: [...] }
      message: 'AI berhasil memberikan rekomendasi'
    });
    
  } catch (error: any) {
    // Gunakan error.message agar Next.js di Windows tidak crash saat mem-parsing objek Error
    console.error("[AI Suggestion Bulk Error]:", error?.message || 'Unknown error');
    
    // Kembalikan pesan ini agar frontend tidak gagal/panik.
    return NextResponse.json(
      { 
        success: false,
        error: 'AI tidak tersedia saat ini. Ingredient tetap dapat digunakan dan benefit dapat dikonfigurasi secara manual.' 
      }, 
      { status: 503 }
    );
  }
}
