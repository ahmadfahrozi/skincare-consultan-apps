import 'dotenv/config';
import fs from 'fs';
import { signToken } from '../src/lib/jwt';
import { prisma } from '../src/lib/prisma';
import { geminiClient } from '../src/lib/ai/gemini';

async function run() {
  const u = await prisma.user.findFirst();
  const tok = await signToken({
    id: u!.id,
    username: u!.username,
    role: u!.role === 'admin' ? 'admin' : 'user',
  });
  const b64Raw = fs
    .readFileSync(
      'C:/Users/ahmad/.gemini/antigravity/brain/80fab37b-f2cf-42b7-974e-bb86fda46195/.user_uploaded/media_1796908402959_474a58e6.jpg'
    )
    .toString('base64');
  const b64 = 'data:image/jpeg;base64,' + b64Raw;

  console.log('--- 1. Probe running localhost:3001 ---');
  try {
    const rTest = await fetch('http://localhost:3001/api/ai/test');
    console.log('/api/ai/test:', rTest.status, await rTest.text());
    const r = await fetch('http://localhost:3001/api/skin-analysis/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: 'session_token=' + tok,
      },
      body: JSON.stringify({ imageBase64: b64, consentSavePhoto: true }),
    });
    console.log('HTTP STATUS:', r.status);
    console.log('HTTP HEADERS content-type:', r.headers.get('content-type'));
    const txt = await r.text();
    console.log('HTTP TEXT:', txt.slice(0, 500));
  } catch (e) {
    console.error('Fetch localhost failed:', e);
  }

  console.log('\n--- 2. Test Gemini Vision with gemini-3.5-flash-lite & gemini-3.5-flash ---');
  for (const model of ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-flash-latest']) {
    try {
      const resp = await geminiClient.models.generateContent({
        model,
        contents: [
          'Respond strictly in JSON: {"ok": true, "hasFace": true}',
          { inlineData: { mimeType: 'image/jpeg', data: b64Raw } },
        ],
        config: { responseMimeType: 'application/json', maxOutputTokens: 60 },
      });
      console.log(model, '=> OK:', resp.text);
    } catch (err: unknown) {
      console.log(model, '=> ERR:', err instanceof Error ? err.message : String(err));
    }
  }

  await prisma.$disconnect();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
