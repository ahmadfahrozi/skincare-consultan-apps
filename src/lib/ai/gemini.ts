import { GoogleGenAI } from '@google/genai';

// Pengamanan ekstra: Modul ini hanya boleh dipanggil di lingkungan server.
if (typeof window !== 'undefined') {
  throw new Error('KEBOCORAN KEAMANAN: gemini.ts hanya boleh dipanggil di lingkungan server!');
}

const apiKeys = [...new Set([
  process.env.GEMINI_API_KEY,
  process.env.GEMINI_API_KEY_FALLBACK,
].map(key => key?.trim()).filter((key): key is string => Boolean(key)))];

if (!apiKeys.length) {
  console.error('[Gemini AI] Tidak ada API key Gemini yang dikonfigurasi.');
}

const clients = apiKeys.map(apiKey => new GoogleGenAI({ apiKey }));
const unavailableClient = new GoogleGenAI({ apiKey: 'API_KEY_TIDAK_DITEMUKAN' });

export const hasGeminiApiKey = apiKeys.length > 0;
export const GEMINI_DEFAULT_MODEL = 'gemini-3.5-flash';

function isQuotaError(error: unknown) {
  if (!error || typeof error !== 'object') return false;
  const value = error as { status?: unknown; code?: unknown; message?: unknown; error?: { status?: unknown; code?: unknown; message?: unknown } };
  const status = value.status ?? value.code ?? value.error?.status ?? value.error?.code;
  const details = `${String(value.message || '')} ${String(value.error?.message || '')} ${String(value.error?.status || '')}`;
  return Number(status) === 429 || /RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(details);
}

/**
 * Pakai key utama terlebih dahulu. Key kedua hanya dipakai jika Gemini
 * menolak key utama karena rate limit/kuota; error lain tetap diteruskan.
 */
export const geminiClient = {
  models: {
    generateContent: async (...args: Parameters<GoogleGenAI['models']['generateContent']>) => {
      const primary = clients[0] || unavailableClient;
      try {
        return await primary.models.generateContent(...args);
      } catch (primaryError) {
        if (clients.length < 2 || !isQuotaError(primaryError)) throw primaryError;
        console.warn('[Gemini AI] Kuota key utama habis; mencoba key fallback.');
        try {
          return await clients[1].models.generateContent(...args);
        } catch (fallbackError) {
          const detail = fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
          throw new Error(`Key utama mencapai kuota dan key fallback gagal: ${detail}`, { cause: fallbackError });
        }
      }
    },
  },
};
