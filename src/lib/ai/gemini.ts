import { GoogleGenAI } from '@google/genai';

// Pengamanan ekstra: Modul ini TIDAK BOLEH di-import di sisi Client (React Component).
if (typeof window !== 'undefined') {
  throw new Error('KEBOCORAN KEAMANAN: gemini.ts hanya boleh dipanggil di lingkungan server!');
}

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  // Hanya melakukan log peringatan ke console server
  console.error('[Gemini AI] PERINGATAN KRITIS: GEMINI_API_KEY tidak ditemukan di environment variables!');
}

// SDK secara otomatis akan mencoba membaca process.env.GEMINI_API_KEY.
// Kita berikan secara eksplisit jika ada.
export const geminiClient = new GoogleGenAI({
  apiKey: apiKey || 'API_KEY_TIDAK_DITEMUKAN'
});

export const GEMINI_DEFAULT_MODEL = 'gemini-2.5-flash';
