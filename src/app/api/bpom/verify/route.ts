import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    let searchQuery = body.query || body.bpom_number || body.number;

    if (!searchQuery || typeof searchQuery !== 'string') {
      return NextResponse.json({ error: 'Input tidak valid.' }, { status: 400 });
    }

    searchQuery = searchQuery.trim().toUpperCase();

    if (searchQuery.length === 0) {
      return NextResponse.json({ error: 'Input tidak boleh kosong.' }, { status: 400 });
    }

    // 1. Fetch CSRF token and Cookies from BPOM
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000); // 15s timeout

    let bpomRes, html, cookies;
    try {
      bpomRes = await fetch('https://cekbpom.pom.go.id/produk-kosmetika', {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        },
        signal: controller.signal
      });
      html = await bpomRes.text();
      // Combine all cookies (if multiple)
      const setCookieHeader = bpomRes.headers.get('set-cookie');
      if (setCookieHeader) {
         // getSetCookie() is available in Node 18+ (Next.js 13+)
         if (typeof bpomRes.headers.getSetCookie === 'function') {
           cookies = bpomRes.headers.getSetCookie().join('; ');
         } else {
           cookies = setCookieHeader;
         }
      }
      clearTimeout(timeoutId);
    } catch (error) {
      clearTimeout(timeoutId);
      console.error('Failed to connect to BPOM:', error);
      return NextResponse.json({ error: 'Gagal terhubung ke server BPOM.' }, { status: 502 });
    }

    const csrfMatch = html.match(/<meta name="csrf-token" content="([^"]+)">/);
    const csrfToken = csrfMatch ? csrfMatch[1] : null;

    if (!csrfToken || !cookies) {
      return NextResponse.json({ error: 'Gagal mendapatkan token keamanan dari BPOM.' }, { status: 502 });
    }

    // 2. Fetch Data from DataTables endpoint
    const searchBody = new URLSearchParams({
      draw: '1',
      start: '0',
      length: '10',
      'search[value]': searchQuery
    });

    const controller2 = new AbortController();
    const timeoutId2 = setTimeout(() => controller2.abort(), 15000);

    let searchRes, searchData;
    try {
      searchRes = await fetch('https://cekbpom.pom.go.id/produk-dt/12', {
        method: 'POST',
        headers: {
          'Cookie': cookies,
          'X-CSRF-TOKEN': csrfToken,
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'X-Requested-With': 'XMLHttpRequest',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Referer': 'https://cekbpom.pom.go.id/produk-kosmetika'
        },
        body: searchBody.toString(),
        signal: controller2.signal
      });
      
      searchData = await searchRes.json();
      clearTimeout(timeoutId2);
    } catch (error) {
      clearTimeout(timeoutId2);
      console.error('Failed to search BPOM API:', error);
      return NextResponse.json({ error: 'Terjadi masalah saat memeriksa database BPOM.' }, { status: 502 });
    }

    // 3. Normalize Data
    if (!searchData || !searchData.data || searchData.data.length === 0) {
      // Not found
      return NextResponse.json({
        found: false,
        bpomNumber: searchQuery,
        productName: null,
        brandName: null,
        registrantName: null,
        status: 'not_found',
        registrationDate: null,
        expiryDate: null,
        dosageForm: null,
        packaging: null,
        composition: null,
        source: 'BPOM',
        sourceUrl: 'https://cekbpom.pom.go.id/produk-kosmetika',
        checkedAt: new Date().toISOString()
      }, { status: 200 });
    }

    // Find the exact match in the array if possible, otherwise just use the first item
    const exactMatch = searchData.data.find((item: any) => item.PRODUCT_REGISTER === searchQuery || item.PRODUCT_NAME?.toUpperCase() === searchQuery);
    const productData = exactMatch || searchData.data[0];

    const normalizedData = {
      found: true,
      bpomNumber: productData.PRODUCT_REGISTER,
      productName: productData.PRODUCT_NAME,
      brandName: productData.PRODUCT_BRANDS,
      registrantName: productData.REGISTRAR,
      status: 'verified', // we consider it verified if found
      registrationDate: productData.PRODUCT_DATE,
      expiryDate: productData.PRODUCT_EXPIRED,
      dosageForm: productData.PRODUCT_FORM,
      packaging: productData.PRODUCT_PACKAGE,
      composition: null,
      source: 'BPOM',
      sourceUrl: 'https://cekbpom.pom.go.id/produk-kosmetika',
      checkedAt: new Date().toISOString()
    };

    // 4. Internal Database Integration (Update Product if exists)
    try {
      const internalProduct = await prisma.product.findFirst({
        where: { bpomNumber: productData.PRODUCT_REGISTER }
      });

      if (internalProduct) {
        await prisma.product.update({
          where: { id: internalProduct.id },
          data: {
            bpomStatus: 'verified',
            bpomVerifiedAt: new Date()
          }
        });
      }
    } catch (dbError) {
      console.error('Failed to update internal database:', dbError);
      // We don't fail the verification if internal DB update fails
    }

    return NextResponse.json(normalizedData, { status: 200 });

  } catch (error) {
    console.error('Unexpected error in BPOM Verify Route:', error);
    return NextResponse.json({ error: 'Terjadi kesalahan pada server.' }, { status: 500 });
  }
}
