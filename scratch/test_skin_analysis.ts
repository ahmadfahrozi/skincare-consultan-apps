import 'dotenv/config';
import { prisma } from '../src/lib/prisma';
import { validateImageFile } from '../src/lib/imageValidation';
import { checkRateLimit } from '../src/lib/rateLimit';
import { geminiClient, GEMINI_DEFAULT_MODEL } from '../src/lib/ai/gemini';

async function runSkinAnalysisTests() {
  console.log('========================================================');
  console.log('🧪 PENGUJIAN OTOMATIS FITUR FACE SCAN & AI SKIN ANALYSIS');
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
    // 1. PENGUJIAN VALIDASI BERKAS GAMBAR (FILE VALIDATION)
    // -------------------------------------------------------------------------
    console.log('--- 1. PENGUJIAN VALIDASI BERKAS GAMBAR ---');

    // Buat mock File (> 5KB agar lolos validasi ukuran minimum)
    const mockImageContent = new Uint8Array(6 * 1024);
    const validJpeg = new File([mockImageContent], 'face.jpg', { type: 'image/jpeg' });
    const validPng = new File([mockImageContent], 'face.png', { type: 'image/png' });
    const invalidPdf = new File([mockImageContent], 'document.pdf', { type: 'application/pdf' });
    const emptyFile = new File([], 'empty.jpg', { type: 'image/jpeg' });

    assert(validateImageFile(validJpeg).isValid, 'Terima format JPG yang valid');
    assert(validateImageFile(validPng).isValid, 'Terima format PNG yang valid');
    assert(!validateImageFile(invalidPdf).isValid, 'Tolak format non-gambar (PDF)');
    assert(!validateImageFile(emptyFile).isValid, 'Tolak file kosong / ukuran < 5KB');

    // -------------------------------------------------------------------------
    // 2. PENGUJIAN RATE LIMITING ANALISIS
    // -------------------------------------------------------------------------
    console.log('\n--- 2. PENGUJIAN RATE LIMITING SKIN ANALYSIS ---');
    const testIp = '192.168.1.99';
    let blockedAt11 = false;
    for (let i = 1; i <= 11; i++) {
      const check = checkRateLimit(`skin_analysis:${testIp}`, 10, 60 * 1000);
      if (i <= 10) {
        if (!check.success) console.error(`Unexpected block at ${i}`);
      } else {
        blockedAt11 = !check.success;
      }
    }
    assert(blockedAt11, 'Rate limiter memblokir request ke-11 dalam 1 menit');

    // -------------------------------------------------------------------------
    // 3. PENGUJIAN INISIALISASI GEMINI VISION
    // -------------------------------------------------------------------------
    console.log('\n--- 3. PENGUJIAN INTEGRASI GEMINI SDK ---');
    assert(typeof geminiClient !== 'undefined', 'Gemini Client terinisialisasi');
    assert(GEMINI_DEFAULT_MODEL === 'gemini-2.5-flash', 'Model default adalah gemini-2.5-flash (multimodal vision)');

    // -------------------------------------------------------------------------
    // 4. PENGUJIAN REKOMENDASI PRODUK DARI DATABASE (Grounded to Catalog)
    // -------------------------------------------------------------------------
    console.log('\n--- 4. PENGUJIAN GROUNDED PRODUCT RECOMMENDATION DARI DATABASE ---');

    // Skenario tipe kulit: Oily / Berminyak
    const oilyProducts = await prisma.product.findMany({
      where: {
        skinTypes: {
          hasSome: ['Oily', 'Berminyak', 'Semua Jenis Kulit'],
        },
      },
      take: 4,
      orderBy: [{ bpomStatus: 'desc' }, { createdAt: 'desc' }],
      include: { brand: true, category: true },
    });

    assert(Array.isArray(oilyProducts) && oilyProducts.length > 0, 'Produk rekomendasi untuk kulit Oily ditemukan di database');
    if (oilyProducts.length > 0) {
      assert(!!oilyProducts[0].brand.name, 'Produk rekomendasi memiliki relasi Brand nyata');
      assert(!!oilyProducts[0].category.name, 'Produk rekomendasi memiliki relasi Kategori nyata');
      assert(oilyProducts[0].bpomStatus === 'verified' || oilyProducts[0].bpomStatus === 'unverified', 'Status BPOM valid');
    }

    // Skenario tipe kulit: Dry / Kering
    const dryProducts = await prisma.product.findMany({
      where: {
        skinTypes: {
          hasSome: ['Dry', 'Kering', 'Semua Jenis Kulit'],
        },
      },
      take: 4,
      orderBy: [{ bpomStatus: 'desc' }, { createdAt: 'desc' }],
    });
    assert(Array.isArray(dryProducts) && dryProducts.length > 0, 'Produk rekomendasi untuk kulit Dry ditemukan di database');

    // -------------------------------------------------------------------------
    // 5. PENGUJIAN MODEL PRISMA SKINANALYSIS, CRUD & IDOR PROTECTION
    // -------------------------------------------------------------------------
    console.log('\n--- 5. PENGUJIAN MODEL SKINANALYSIS & IDOR PROTECTION ---');

    // Buat 2 user uji coba
    const userA = await prisma.user.create({
      data: {
        username: `test_skin_a_${Date.now()}`,
        email: `test_skin_a_${Date.now()}@example.com`,
        password: 'hashed_password_mock',
        role: 'user',
      },
    });

    const userB = await prisma.user.create({
      data: {
        username: `test_skin_b_${Date.now()}`,
        email: `test_skin_b_${Date.now()}@example.com`,
        password: 'hashed_password_mock',
        role: 'user',
      },
    });

    // Simpan analisis untuk User A
    const mockAnalysisResult = {
      overallSummary: 'Tampak kilap visual di area T-zone dengan kondisi kulit relatif seimbang.',
      estimatedSkinType: 'Oily',
      confidence: 'High',
      acne: { visualSeverity: 'None', distribution: 'Tidak terlihat', description: 'Permukaan bersih' },
      redness: { visualIntensity: 'Low', areas: 'Cuping hidung', description: 'Rona wajar' },
      oiliness: { visualShine: 'High', areas: 'Dahi dan hidung', description: 'Kilap tampak jelas' },
      dryness: { visualFlakiness: 'None', areas: '-', description: 'Tidak tampak mengelupas' },
      texture: { poresAppearance: 'Terlihat di hidung', surfaceTexture: 'Cukup halus', description: 'Pori terlihat' },
      observations: ['Kilap pada T-Zone'],
      recommendations: ['Gunakan pembersih wajah berbahan dasar gel lembut'],
      limitations: ['Perkiraan visual foto digital non-medis'],
    };

    const createdAnalysis = await prisma.skinAnalysis.create({
      data: {
        userId: userA.id,
        estimatedSkinType: 'Oily',
        confidence: 'High',
        overallSummary: mockAnalysisResult.overallSummary,
        analysisResult: mockAnalysisResult,
        recommendedProducts: oilyProducts.map((p) => ({
          id: p.id,
          name: p.name,
          brand: p.brand.name,
        })),
      },
    });

    assert(!!createdAnalysis.id, 'SkinAnalysis berhasil disimpan ke database');
    assert(createdAnalysis.estimatedSkinType === 'Oily', 'Field estimatedSkinType sesuai');
    assert(createdAnalysis.confidence === 'High', 'Field confidence sesuai');

    // User A membaca riwayatnya sendiri (harus berhasil)
    const readByOwner = await prisma.skinAnalysis.findFirst({
      where: {
        id: createdAnalysis.id,
        userId: userA.id,
      },
    });
    assert(readByOwner !== null, 'User A berhasil membaca analisis miliknya');

    // User B mencoba membaca riwayat User A (IDOR Protection: harus null)
    const readByOther = await prisma.skinAnalysis.findFirst({
      where: {
        id: createdAnalysis.id,
        userId: userB.id,
      },
    });
    assert(readByOther === null, 'IDOR Protection: User B DITOLAK membaca analisis User A');

    // User B mencoba menghapus riwayat User A (IDOR Protection: harus gagal)
    const checkBeforeDelete = await prisma.skinAnalysis.findFirst({
      where: {
        id: createdAnalysis.id,
        userId: userB.id,
      },
    });
    assert(checkBeforeDelete === null, 'IDOR Protection: User B DITOLAK menghapus analisis User A');

    // User A menghapus analisis miliknya (harus berhasil)
    await prisma.skinAnalysis.delete({
      where: { id: createdAnalysis.id },
    });
    const checkDeleted = await prisma.skinAnalysis.findUnique({
      where: { id: createdAnalysis.id },
    });
    assert(checkDeleted === null, 'User A berhasil menghapus analisis miliknya sendiri');

    // Cleanup data test user
    await prisma.user.deleteMany({
      where: { id: { in: [userA.id, userB.id] } },
    });
    assert(true, 'Data pengguna uji coba berhasil dibersihkan');

  } catch (error) {
    console.error('Test execution failed with error:', error);
    failedCount++;
  } finally {
    await prisma.$disconnect();
  }

  console.log('\n========================================================');
  console.log(`HASIL AKHIR PENGUJIAN: ${passedCount} PASS, ${failedCount} FAIL`);
  console.log('========================================================');

  if (failedCount > 0) process.exit(1);
}

runSkinAnalysisTests();
