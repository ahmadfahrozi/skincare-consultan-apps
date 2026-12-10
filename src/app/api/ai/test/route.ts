import { NextResponse } from 'next/server';
import { geminiClient, GEMINI_DEFAULT_MODEL, hasGeminiApiKey } from '@/lib/ai/gemini';

export async function GET() {
  try {
    // 1. Cek ketersediaan API key
    if (!hasGeminiApiKey) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'GEMINI_API_KEY tidak ditemukan di environment. Silakan cek file .env.local Anda.' 
        },
        { status: 500 }
      );
    }

    const prompt = "Jelaskan secara singkat apa itu niacinamide.";

    // 2. Lakukan request ke Gemini API
    const response = await geminiClient.models.generateContent({
      model: GEMINI_DEFAULT_MODEL,
      contents: prompt,
      config: {
        maxOutputTokens: 150, // Batasi token karena hanya test singkat
      }
    });

    const textResponse = response.text;

    // 3. Tangani jika response kosong
    if (!textResponse) {
      return NextResponse.json(
        {
          success: false,
          error: 'Gemini merespon tanpa teks (response kosong).'
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Koneksi Gemini berhasil!',
      prompt: prompt,
      answer: textResponse,
      model: GEMINI_DEFAULT_MODEL
    });
    
  } catch (error: any) {
    console.error("[Gemini Test Error]:", error);
    
    // 4. Deteksi spesifik jenis error dari API (quota, invalid key, dll)
    // Error object dari genai bervariasi, kita periksa message/status-nya.
    const errorMsg = error.message?.toLowerCase() || '';
    
    let userFriendlyError = 'Terjadi kesalahan saat memanggil Gemini API.';
    let statusCode = 500;

    if (errorMsg.includes('api key not valid') || errorMsg.includes('invalid api key')) {
      userFriendlyError = 'API Key tidak valid. Mohon periksa kembali GEMINI_API_KEY Anda.';
      statusCode = 401;
    } else if (errorMsg.includes('quota') || errorMsg.includes('429')) {
      userFriendlyError = 'Limit quota (Rate Limit) tercapai. Silakan coba beberapa saat lagi.';
      statusCode = 429;
    } else if (errorMsg.includes('timeout')) {
      userFriendlyError = 'Koneksi ke Gemini API terputus (Timeout).';
      statusCode = 504;
    }

    return NextResponse.json(
      { 
        success: false, 
        error: userFriendlyError,
        // Jangan pernah membocorkan API key atau full raw object yang mungkin berisi sensitive info
        // ke client. Kita hanya beri detail error string yang aman.
        detail: error.message 
      },
      { status: statusCode }
    );
  }
}
