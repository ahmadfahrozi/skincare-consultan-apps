import 'dotenv/config';
import fs from 'fs';
import { POST } from '../src/app/api/skin-analysis/analyze/route';
import { signToken } from '../src/lib/jwt';
import { prisma } from '../src/lib/prisma';

async function test() {
  const user = await prisma.user.findFirst();
  if (!user) {
    console.log('NO USER');
    process.exit(1);
  }
  const tok = await signToken({
    id: user.id,
    username: user.username,
    role: user.role === 'admin' ? 'admin' : 'user',
  });

  const imgBuf = fs.readFileSync(
    'C:/Users/ahmad/.gemini/antigravity/brain/80fab37b-f2cf-42b7-974e-bb86fda46195/.user_uploaded/media_1796908402959_474a58e6.jpg'
  );
  const b64 = 'data:image/jpeg;base64,' + imgBuf.toString('base64');
  console.log('Img b64 len:', b64.length);

  const req = new Request('http://localhost:3000/api/skin-analysis/analyze', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: 'session_token=' + tok,
    },
    body: JSON.stringify({ imageBase64: b64, consentSavePhoto: true }),
  });

  const res = await POST(req);
  console.log('STATUS:', res.status);
  const text = await res.text();
  console.log('BODY:', text.slice(0, 1200));

  // Cleanup created skinAnalysis if any
  try {
    const parsed = JSON.parse(text);
    if (parsed.id) {
      await prisma.skinAnalysis.delete({ where: { id: parsed.id } });
      console.log('Cleaned up test analysis:', parsed.id);
    }
  } catch {
    // ignore
  }

  await prisma.$disconnect();
}

test().catch((e) => {
  console.error(e);
  process.exit(1);
});
