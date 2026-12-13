import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifyToken, AUTH_COOKIE_NAME, LEGACY_ADMIN_COOKIE } from './lib/jwt';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Proteksi endpoint API Admin: /api/admin/:path*
  if (pathname.startsWith('/api/admin')) {
    const token =
      request.cookies.get(AUTH_COOKIE_NAME)?.value ||
      request.cookies.get(LEGACY_ADMIN_COOKIE)?.value ||
      request.headers.get('authorization')?.replace('Bearer ', '');

    if (!token) {
      return NextResponse.json(
        { error: 'Autentikasi diperlukan. Silakan masuk terlebih dahulu.' },
        { status: 401 }
      );
    }

    const payload = await verifyToken(token);
    if (!payload) {
      return NextResponse.json(
        { error: 'Sesi tidak valid atau telah kedaluwarsa. Silakan masuk kembali.' },
        { status: 401 }
      );
    }

    if (payload.role !== 'admin') {
      return NextResponse.json(
        { error: 'Akses ditolak. Fitur ini memerlukan hak akses administrator.' },
        { status: 403 }
      );
    }

    return NextResponse.next();
  }

  // 2. Proteksi endpoint API Face Scan: /api/skin-analysis/:path*
  if (pathname.startsWith('/api/skin-analysis')) {
    const token =
      request.cookies.get(AUTH_COOKIE_NAME)?.value ||
      request.cookies.get(LEGACY_ADMIN_COOKIE)?.value ||
      request.headers.get('authorization')?.replace('Bearer ', '');

    if (!token) {
      return NextResponse.json(
        { error: 'Silakan masuk terlebih dahulu untuk menggunakan fitur Face Scan.' },
        { status: 401 }
      );
    }

    const payload = await verifyToken(token);
    if (!payload) {
      return NextResponse.json(
        { error: 'Sesi tidak valid atau telah kedaluwarsa. Silakan masuk kembali.' },
        { status: 401 }
      );
    }

    return NextResponse.next();
  }

  // 3. Proteksi API Skin Progress
  if (pathname.startsWith('/api/skin-progress')) {
    const token =
      request.cookies.get(AUTH_COOKIE_NAME)?.value ||
      request.cookies.get(LEGACY_ADMIN_COOKIE)?.value ||
      request.headers.get('authorization')?.replace('Bearer ', '');

    if (!token) {
      return NextResponse.json({ error: 'Silakan masuk terlebih dahulu untuk mengakses Skin Progress.' }, { status: 401 });
    }
    if (!(await verifyToken(token))) {
      return NextResponse.json({ error: 'Sesi tidak valid atau telah kedaluwarsa. Silakan masuk kembali.' }, { status: 401 });
    }
    return NextResponse.next();
  }

  // 4. Proteksi Halaman Skin Progress
  if (pathname.startsWith('/skin-progress')) {
    const token =
      request.cookies.get(AUTH_COOKIE_NAME)?.value ||
      request.cookies.get(LEGACY_ADMIN_COOKIE)?.value;
    if (!token || !(await verifyToken(token))) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // 5. Proteksi Halaman Frontend Face Scan: /skin-analysis dan /skin-analysis/:path*
  if (pathname.startsWith('/skin-analysis')) {
    const token =
      request.cookies.get(AUTH_COOKIE_NAME)?.value ||
      request.cookies.get(LEGACY_ADMIN_COOKIE)?.value;

    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);

    if (!token) {
      return NextResponse.redirect(loginUrl);
    }

    const payload = await verifyToken(token);
    if (!payload) {
      return NextResponse.redirect(loginUrl);
    }

    return NextResponse.next();
  }

  // 6. Proteksi Halaman Frontend Admin: /admin/:path*
  if (pathname.startsWith('/admin')) {
    // Lewatkan halaman login admin
    if (pathname === '/admin/login') {
      // Jika user sudah login sebagai admin, redirect ke dashboard
      const token =
        request.cookies.get(AUTH_COOKIE_NAME)?.value ||
        request.cookies.get(LEGACY_ADMIN_COOKIE)?.value;
      if (token) {
        const payload = await verifyToken(token);
        if (payload && payload.role === 'admin') {
          return NextResponse.redirect(new URL('/admin/dashboard', request.url));
        }
      }
      return NextResponse.next();
    }

    const token =
      request.cookies.get(AUTH_COOKIE_NAME)?.value ||
      request.cookies.get(LEGACY_ADMIN_COOKIE)?.value;

    if (!token) {
      return NextResponse.redirect(new URL('/admin/login', request.url));
    }

    const payload = await verifyToken(token);
    if (!payload || payload.role !== 'admin') {
      return NextResponse.redirect(new URL('/admin/login', request.url));
    }

    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/api/admin/:path*',
    '/skin-analysis',
    '/skin-analysis/:path*',
    '/api/skin-analysis',
    '/api/skin-analysis/:path*',
    '/skin-progress',
    '/skin-progress/:path*',
    '/api/skin-progress',
    '/api/skin-progress/:path*',
  ],
};
