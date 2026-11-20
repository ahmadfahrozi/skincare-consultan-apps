import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { signToken, setAuthCookie } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    // Rate limit: 10 attempts per minute per IP
    const rateCheck = checkRateLimit(`login:${ip}`, 10, 60 * 1000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: 'Terlalu banyak percobaan masuk. Silakan tunggu 1 menit lalu coba lagi.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const identifier = (body.identifier || body.username || body.email || '').trim().toLowerCase();
    const password = body.password;

    if (!identifier || !password) {
      return NextResponse.json(
        { error: 'Username/email dan password wajib diisi.' },
        { status: 400 }
      );
    }

    // Cari user berdasarkan username ATAU email
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { username: identifier },
          { email: identifier },
        ]
      }
    });

    if (!user) {
      return NextResponse.json(
        { error: 'Username/email atau password tidak sesuai.' },
        { status: 401 }
      );
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return NextResponse.json(
        { error: 'Username/email atau password tidak sesuai.' },
        { status: 401 }
      );
    }

    const role = user.role === 'admin' ? 'admin' : 'user';

    // Buat JWT Token
    const token = await signToken({
      id: user.id,
      username: user.username,
      email: user.email,
      name: user.name,
      role: role,
    });

    const response = NextResponse.json(
      {
        success: true,
        message: 'Login berhasil!',
        role: role,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          name: user.name,
          role: role,
        }
      },
      { status: 200 }
    );

    // Set cookie session terpusat
    setAuthCookie(response, token, role);

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server saat memproses login.' },
      { status: 500 }
    );
  }
}
