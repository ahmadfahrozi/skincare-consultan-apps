import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import {
  signToken,
  verifyToken,
  AUTH_COOKIE_NAME,
  LEGACY_ADMIN_COOKIE,
  type JWTPayload,
} from './jwt';

export * from './jwt';

/**
 * Mendapatkan token JWT dari Request atau cookie store Next.js
 */
export async function extractToken(request?: Request | NextRequest): Promise<string | null> {
  // 1. Coba dari request cookie jika request diberikan
  if (request) {
    if ('cookies' in request && typeof (request as NextRequest).cookies?.get === 'function') {
      const nextReq = request as NextRequest;
      const sessionToken = nextReq.cookies.get(AUTH_COOKIE_NAME)?.value;
      if (sessionToken) return sessionToken;
      const legacyToken = nextReq.cookies.get(LEGACY_ADMIN_COOKIE)?.value;
      if (legacyToken) return legacyToken;
    }

    const cookieHeader = request.headers.get('cookie');
    if (cookieHeader) {
      const parsed: Record<string, string> = {};
      cookieHeader.split(';').forEach((c) => {
        const [k, ...v] = c.trim().split('=');
        if (k && v.length) parsed[k] = decodeURIComponent(v.join('='));
      });
      if (parsed[AUTH_COOKIE_NAME]) return parsed[AUTH_COOKIE_NAME];
      if (parsed[LEGACY_ADMIN_COOKIE]) return parsed[LEGACY_ADMIN_COOKIE];
    }

    const authHeader = request.headers.get('authorization');
    if (authHeader?.startsWith('Bearer ')) {
      return authHeader.substring(7).trim();
    }
  }

  // 2. Fallback ke next/headers cookies() untuk Server Component & Route Handlers
  try {
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get(AUTH_COOKIE_NAME)?.value;
    if (sessionToken) return sessionToken;
    const legacyToken = cookieStore.get(LEGACY_ADMIN_COOKIE)?.value;
    if (legacyToken) return legacyToken;
  } catch {
    // Dipanggil di luar konteks server header Next.js
  }

  return null;
}

/**
 * Mengambil session user saat ini (null jika belum login / token kedaluwarsa)
 */
export async function getCurrentUser(request?: Request | NextRequest): Promise<JWTPayload | null> {
  const token = await extractToken(request);
  if (!token) return null;
  return await verifyToken(token);
}

/**
 * Validasi otentikasi user umum.
 * Mengembalikan objek user jika valid, atau NextResponse 401 jika gagal.
 */
export async function requireUser(request?: Request | NextRequest): Promise<
  | { user: JWTPayload; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const user = await getCurrentUser(request);
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: 'Autentikasi diperlukan. Silakan masuk terlebih dahulu.' },
        { status: 401 }
      ),
    };
  }
  return { user, errorResponse: null };
}

/**
 * Validasi otentikasi admin.
 * Mengembalikan user jika role === 'admin'.
 * 401 jika unauthenticated, 403 jika user biasa.
 */
export async function requireAdmin(request?: Request | NextRequest): Promise<
  | { user: JWTPayload; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const user = await getCurrentUser(request);
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: 'Autentikasi diperlukan. Silakan masuk terlebih dahulu.' },
        { status: 401 }
      ),
    };
  }

  if (user.role !== 'admin') {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: 'Akses ditolak. Fitur ini memerlukan hak akses administrator.' },
        { status: 403 }
      ),
    };
  }

  return { user, errorResponse: null };
}

/**
 * Helper untuk menyetel cookie session
 */
export function setAuthCookie(response: NextResponse, token: string, role: string) {
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 60 * 60 * 24, // 24 hours
  };

  // Set primary session cookie
  response.cookies.set({
    name: AUTH_COOKIE_NAME,
    value: token,
    ...cookieOptions,
  });

  // Jika admin, juga sediakan admin_session untuk kompatibilitas
  if (role === 'admin') {
    response.cookies.set({
      name: LEGACY_ADMIN_COOKIE,
      value: token,
      ...cookieOptions,
    });
  }
}

/**
 * Helper untuk menghapus seluruh cookie session saat logout
 */
export function clearAuthCookies(response: NextResponse) {
  const expireOptions = {
    path: '/',
    maxAge: 0,
    expires: new Date(0),
  };

  response.cookies.delete(AUTH_COOKIE_NAME);
  response.cookies.delete(LEGACY_ADMIN_COOKIE);

  response.cookies.set({
    name: AUTH_COOKIE_NAME,
    value: '',
    ...expireOptions,
  });
  response.cookies.set({
    name: LEGACY_ADMIN_COOKIE,
    value: '',
    ...expireOptions,
  });
}
