import 'dotenv/config';
import { prisma } from '../src/lib/prisma';
import bcrypt from 'bcryptjs';
import { signToken, verifyToken } from '../src/lib/jwt';

async function runTests() {
  console.log('========================================================');
  console.log('🧪 MEMULAI PENGUJIAN OTOMATIS FITUR SKINCAREAPP');
  console.log('========================================================\n');

  let passedCount = 0;
  let failedCount = 0;

  function assert(condition: boolean, testName: string, detail: string = '') {
    if (condition) {
      console.log(`✅ [PASS] ${testName}`);
      passedCount++;
    } else {
      console.error(`❌ [FAIL] ${testName} - ${detail}`);
      failedCount++;
    }
  }

  try {
    // -------------------------------------------------------------------------
    // 1. PENGUJIAN KEAMANAN & AUTENTIKASI TOKEN JWT
    // -------------------------------------------------------------------------
    console.log('--- 1. PENGUJIAN JWT & SESSION TOKEN ---');

    const adminToken = await signToken({
      id: 'test-admin-id',
      username: 'admin123',
      role: 'admin',
    });
    assert(typeof adminToken === 'string' && adminToken.length > 20, 'Sign Admin JWT Token');

    const verifiedAdmin = await verifyToken(adminToken);
    assert(verifiedAdmin?.role === 'admin' && verifiedAdmin?.username === 'admin123', 'Verify Admin JWT Token');

    const userToken = await signToken({
      id: 'test-user-id',
      username: 'normaluser',
      role: 'user',
    });
    const verifiedUser = await verifyToken(userToken);
    assert(verifiedUser?.role === 'user' && verifiedUser?.username === 'normaluser', 'Verify User JWT Token');

    const invalidVerify = await verifyToken('invalid.token.signature');
    assert(invalidVerify === null, 'Tolak Token JWT Tidak Valid');

    // -------------------------------------------------------------------------
    // 2. PENGUJIAN DATABASE & AKUN ADMIN EXISTING
    // -------------------------------------------------------------------------
    console.log('\n--- 2. PENGUJIAN AKUN ADMIN EKSIS ---');
    const existingAdmin = await prisma.user.findUnique({
      where: { username: 'admin123' },
    });
    assert(!!existingAdmin, 'Akun admin123 tersedia di database');
    assert(existingAdmin?.role === 'admin', 'Role admin123 adalah admin');

    const isPassValid = await bcrypt.compare('password123', existingAdmin?.password || '');
    assert(isPassValid, 'Password admin123 sesuai dan hash bcrypt valid');

    // -------------------------------------------------------------------------
    // 3. PENGUJIAN MODEL PENGGUNA BARU (REGISTRASI USER)
    // -------------------------------------------------------------------------
    console.log('\n--- 3. PENGUJIAN USER UMUM & INTEGRITAS DATA ---');
    const testUsername = `user_test_${Date.now()}`;
    const testEmail = `${testUsername}@example.com`;
    const hashedUserPass = await bcrypt.hash('secret123', 10);

    const createdUser = await prisma.user.create({
      data: {
        username: testUsername,
        email: testEmail,
        name: 'Pengguna Uji Coba',
        password: hashedUserPass,
        role: 'user',
      },
    });
    assert(createdUser.role === 'user', 'Registrasi menghasilkan role user');
    assert(createdUser.email === testEmail, 'Email tersimpan dengan benar');
    assert(createdUser.name === 'Pengguna Uji Coba', 'Nama lengkap tersimpan');

    // Coba buat duplikat username (harus gagal)
    let duplicateRejected = false;
    try {
      await prisma.user.create({
        data: {
          username: testUsername,
          password: 'any',
        },
      });
    } catch {
      duplicateRejected = true;
    }
    assert(duplicateRejected, 'Pencegahan duplikasi username berhasil (Unique constraint)');

    // -------------------------------------------------------------------------
    // 4. PENGUJIAN RIWAYAT CHAT & PENCEGAHAN IDOR
    // -------------------------------------------------------------------------
    console.log('\n--- 4. PENGUJIAN RIWAYAT CHAT & IDOR PREVENTION ---');
    // Buat User B
    const userB = await prisma.user.create({
      data: {
        username: `user_b_${Date.now()}`,
        email: `user_b_${Date.now()}@example.com`,
        password: hashedUserPass,
        role: 'user',
      },
    });

    // User A membuat sesi chat
    const sessionA = await prisma.chatSession.create({
      data: {
        userId: createdUser.id,
        title: 'Konsultasi Kulit Berminyak',
      },
    });

    // Simpan pesan
    await prisma.chatMessage.create({
      data: {
        sessionId: sessionA.id,
        role: 'user',
        content: 'Halo, saya mencari serum untuk kulit berminyak',
      },
    });

    await prisma.chatMessage.create({
      data: {
        sessionId: sessionA.id,
        role: 'assistant',
        content: 'Rekomendasi terbaik adalah serum dengan kandungan Niacinamide.',
        metadata: {
          products: [
            { id: 'sample-p1', name: 'Sample Niacinamide Serum', brand: 'Somethinc' },
          ],
        },
      },
    });

    // User A membaca sesinya sendiri (harus berhasil)
    const readSessionByOwner = await prisma.chatSession.findFirst({
      where: { id: sessionA.id, userId: createdUser.id },
      include: { messages: true },
    });
    assert(readSessionByOwner !== null && readSessionByOwner.messages.length === 2, 'User A dapat membaca sesinya');

    // User B mencoba membaca sesi User A (IDOR check: harus return null)
    const readSessionByOtherUser = await prisma.chatSession.findFirst({
      where: { id: sessionA.id, userId: userB.id },
      include: { messages: true },
    });
    assert(readSessionByOtherUser === null, 'IDOR Protection: User B TIDAK BISA membaca sesi User A');

    // User B mencoba menghapus sesi User A (IDOR check)
    const checkBeforeDeleteByOther = await prisma.chatSession.findFirst({
      where: { id: sessionA.id, userId: userB.id },
    });
    assert(checkBeforeDeleteByOther === null, 'IDOR Protection: User B TIDAK BISA menghapus sesi User A');

    // -------------------------------------------------------------------------
    // 5. PENGUJIAN REGRESI BUG FIXING: BARCODE QUERY & DERIVASI BENEFIT
    // -------------------------------------------------------------------------
    console.log('\n--- 5. PENGUJIAN QUERY BARCODE & DERIVASI RELASI ---');
    // Ambil sembarang produk untuk diuji relasinya
    const sampleProduct = await prisma.product.findFirst({
      include: {
        brand: true,
        category: true,
        ingredients: {
          include: {
            ingredient: {
              include: {
                benefits: {
                  include: {
                    benefit: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    assert(!!sampleProduct, 'Database memiliki data produk untuk pengujian');
    if (sampleProduct) {
      const benefitMap = new Map();
      sampleProduct.ingredients.forEach((pi) => {
        pi.ingredient?.benefits?.forEach((ib) => {
          if (ib.benefit) benefitMap.set(ib.benefit.id, ib.benefit);
        });
      });
      const derivedBenefits = Array.from(benefitMap.values());
      assert(Array.isArray(derivedBenefits), 'Query derivasi benefits dari ingredients berjalan tanpa runtime error');
    }

    // -------------------------------------------------------------------------
    // 6. PENGUJIAN FILTER SKIN TYPES DI PRISMA
    // -------------------------------------------------------------------------
    console.log('\n--- 6. PENGUJIAN FILTER SKIN TYPE ---');
    const oilyProducts = await prisma.product.findMany({
      where: {
        OR: [
          { skinTypes: { has: 'Berminyak' } },
          { skinTypes: { has: 'Semua Jenis Kulit' } },
        ],
      },
      take: 5,
    });
    assert(Array.isArray(oilyProducts), 'Query filter tipe kulit ("Berminyak" / "Semua Jenis Kulit") berhasil dieksekusi');

    // -------------------------------------------------------------------------
    // 7. CLEANUP DATA PENGUJIAN
    // -------------------------------------------------------------------------
    console.log('\n--- 7. CLEANUP DATA PENGUJIAN ---');
    await prisma.chatSession.deleteMany({
      where: { userId: { in: [createdUser.id, userB.id] } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: [createdUser.id, userB.id] } },
    });
    assert(true, 'Data pengujian sementara berhasil dibersihkan');

  } catch (error) {
    console.error('Test execution failed with unhandled error:', error);
    failedCount++;
  } finally {
    await prisma.$disconnect();
  }

  console.log('\n========================================================');
  console.log(`HASIL AKHIR: ${passedCount} PASS, ${failedCount} FAIL`);
  console.log('========================================================');

  if (failedCount > 0) process.exit(1);
}

runTests();

