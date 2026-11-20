import { jwtVerify, SignJWT } from 'jose';

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-skincare-key-change-me-in-production';
const key = new TextEncoder().encode(JWT_SECRET);

export const AUTH_COOKIE_NAME = 'session_token';
export const LEGACY_ADMIN_COOKIE = 'admin_session';

export interface JWTPayload {
  id: string;
  username: string;
  role: 'admin' | 'user';
  email?: string | null;
  name?: string | null;
  [key: string]: unknown;
}

export async function signToken(payload: JWTPayload): Promise<string> {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(key);
}

export async function verifyToken(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, key);
    return payload as unknown as JWTPayload;
  } catch {
    return null;
  }
}

