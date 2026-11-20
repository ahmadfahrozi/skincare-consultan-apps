import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { signToken, setAuthCookie } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';

export async function POST(request: Request) {
  try {
    // 1. Rate Limiting (Maks 10 percobaan per 5 menit per IP)
    const ip = getClientIp(request);
    const rateCheck = checkRateLimit(`register:${ip}`, 10, 5 * 60 * 1000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: 'Terlalu banyak permintaan registrasi. Silakan coba lagi beberapa menit kemudian.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { name, username, email, password, confirmPassword } = body;

    // 2. Validasi Kelengkapan Field
    if (!username || !email || !password || !confirmPassword) {
      return NextResponse.json(
        { error: 'Username, email, password, dan konfirmasi password wajib diisi.' },
        { status: 400 }
      );
    }

    // 3. Validasi Format Username
    const trimmedUsername = String(username).trim().toLowerCase();
    const usernameRegex = /^[a-z0-9_-]{3,30}$/;
    if (!usernameRegex.test(trimmedUsername)) {
      return NextResponse.json(
        { error: 'Username hanya boleh terdiri dari 3-30 karakter alfanumerik, garis bawah (_), atau strip (-).' },
        { status: 400 }
      );
    }

    // 4. Validasi Format Email
    const trimmedEmail = String(email).trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      return NextResponse.json(
        { error: 'Format email tidak valid. Masukkan alamat email yang benar.' },
        { status: 400 }
      );
    }

    // 5. Validasi Panjang & Kekuatan Password
    if (typeof password !== 'string' || password.length < 6) {
      return NextResponse.json(
        { error: 'Password harus memiliki panjang minimal 6 karakter.' },
        { status: 400 }
      );
    }

    // 6. Validasi Konfirmasi Password
    if (password !== confirmPassword) {
      return NextResponse.json(
        { error: 'Konfirmasi password tidak cocok dengan password yang dimasukkan.' },
        { status: 400 }
      );
    }

    // 7. Periksa Username & Email Sudah Terdaftar
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { username: trimmedUsername },
          { email: trimmedEmail }
        ]
      }
    });

    if (existingUser) {
      if (existingUser.username === trimmedUsername) {
        return NextResponse.json(
          { error: 'Username tersebut sudah digunakan oleh akun lain.' },
          { status: 409 }
        );
      }
      if (existingUser.email === trimmedEmail) {
        return NextResponse.json(
          { error: 'Alamat email tersebut sudah terdaftar pada sistem.' },
          { status: 409 }
        );
      }
    }

    // 8. Hash Password menggunakan bcrypt
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // 9. Simpan User Baru (Role selalu 'user', tidak boleh dari input client)
    const newUser = await prisma.user.create({
      data: {
        username: trimmedUsername,
        email: trimmedEmail,
        name: name ? String(name).trim() : null,
        password: hashedPassword,
        role: 'user', // strictly 'user'
      },
      select: {
        id: true,
        username: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      }
    });

    // 10. Generate Session Token & Set Cookie
    const token = await signToken({
      id: newUser.id,
      username: newUser.username,
      email: newUser.email,
      name: newUser.name,
      role: 'user',
    });

    const response = NextResponse.json(
      {
        success: true,
        message: 'Registrasi berhasil! Selamat datang di SkinCheck.',
        user: newUser,
      },
      { status: 201 }
    );

    setAuthCookie(response, token, 'user');

    return response;
  } catch (error) {
    console.error('Registration error:', error);
    return NextResponse.json(
      { error: 'Terjadi kesalahan pada server saat memproses pendaftaran.' },
      { status: 500 }
    );
  }
}

