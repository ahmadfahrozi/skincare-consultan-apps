import { NextResponse } from 'next/server';
import * as xlsx from 'xlsx';
import { requireAdmin } from '@/lib/auth';

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    // Definisi header dan baris contoh
    const data = [
      {
        name: 'Contoh Serum C',
        brand: 'Wardah',
        category: 'Serum',
        ingredients: 'Niacinamide;Glycerin;Panthenol',
        skin_types: 'Semua Jenis Kulit',
        size: '30ml',
        price: 50000,
        barcode: '8991234567890',
        bpom_status: 'verified',
        bpom_number: 'NA18210123456',
        bpom_url: 'https://cekbpom.pom.go.id/',
        description: 'Serum pencerah wajah dengan 10% Niacinamide',
        image_url: 'https://example.com/image.jpg',
        purchase_url: 'https://shopee.co.id/product'
      },
      {
        name: 'Contoh Toner',
        brand: 'Skintific',
        category: 'Toner',
        ingredients: 'Ceramide;Hyaluronic Acid',
        skin_types: 'Kering;Sensitif',
        size: '100ml',
        price: 99000,
        barcode: '',
        bpom_status: 'unverified',
        bpom_number: '',
        bpom_url: '',
        description: '',
        image_url: '',
        purchase_url: ''
      }
    ];

    // Buat worksheet dan workbook
    const worksheet = xlsx.utils.json_to_sheet(data);
    const workbook = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(workbook, worksheet, 'Template_Produk');

    // Hasilkan buffer
    const buffer = xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    // Set headers untuk download file
    const headers = new Headers();
    headers.set('Content-Disposition', 'attachment; filename="Template_Import_Produk.xlsx"');
    headers.set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

    return new NextResponse(buffer, {
      status: 200,
      headers
    });
  } catch (error) {
    console.error('Error generating template:', error);
    return NextResponse.json({ error: 'Gagal menghasilkan template import' }, { status: 500 });
  }
}
