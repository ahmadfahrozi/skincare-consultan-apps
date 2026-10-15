import { jwtVerify, SignJWT } from 'jose';

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-skincare-key-change-me-in-production';
const key = new TextEncoder().encode(JWT_SECRET);

export async function signToken(payload: { id: string; username: string; role: string }) {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(key);
}

export async function verifyToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, key);
    return payload as { id: string; username: string; role: string };
  } catch (error) {
    return null;
  }
}
