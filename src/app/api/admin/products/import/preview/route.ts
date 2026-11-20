import { NextResponse } from 'next/server';
import { Buffer } from 'buffer';
import { prisma } from '@/lib/prisma';
import * as xlsx from 'xlsx';
import { requireAdmin } from '@/lib/auth';

// Helper untuk fuzzy matching sederhana (Levenshtein distance)
function getLevenshteinDistance(a: string, b: string): number {
  const matrix = [];
  let i, j;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  for (i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }
  for (j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }
  for (i = 1; i <= b.length; i++) {
    for (j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(matrix[i - 1][j - 1] + 1, Math.min(matrix[i][j - 1] + 1, matrix[i - 1][j] + 1));
      }
    }
  }
  return matrix[b.length][a.length];
}

function getSimilarityPercent(a: string, b: string): number {
  const distance = getLevenshteinDistance(a, b);
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 100;
  return ((maxLen - distance) / maxLen) * 100;
}

function normalizeStr(str: any): string {
  if (str === null || str === undefined) return '';
  return String(str).toLowerCase().trim().replace(/_/g, ' ').replace(/\s+/g, ' ');
}

// Normalisasi header agar lebih fleksibel
function normalizeHeader(header: string): string {
  const normalized = normalizeStr(header);
  if (['name', 'product name', 'nama produk', 'nama_produk'].includes(normalized)) return 'name';
  if (['brand', 'brand name', 'nama brand', 'nama_brand'].includes(normalized)) return 'brand';
  if (['category', 'kategori', 'category name', 'nama kategori'].includes(normalized)) return 'category';
  if (['ingredients', 'ingredient', 'kandungan', 'kandungan produk', 'komposisi'].includes(normalized)) return 'ingredients';
  if (['skin types', 'skin type', 'tipe kulit', 'jenis kulit'].includes(normalized)) return 'skin_types';
  if (['size', 'ukuran', 'berat', 'volume'].includes(normalized)) return 'size';
  if (['price', 'harga'].includes(normalized)) return 'price';
  if (['description', 'deskripsi'].includes(normalized)) return 'description';
  if (['image url', 'image_url', 'gambar', 'foto'].includes(normalized)) return 'image_url';
  if (['purchase url', 'purchase_url', 'link beli', 'link', 'url'].includes(normalized)) return 'purchase_url';
  if (['barcode'].includes(normalized)) return 'barcode';
  if (['bpom status', 'bpom_status', 'status bpom'].includes(normalized)) return 'bpom_status';
  if (['bpom number', 'bpom_number', 'nomor bpom', 'no bpom'].includes(normalized)) return 'bpom_number';
  if (['bpom url', 'bpom_url', 'link bpom'].includes(normalized)) return 'bpom_url';
  return normalized; // biarkan as is untuk yang tidak dikenali
}

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    
    if (!file) {
      return NextResponse.json({ error: 'Tidak ada file yang diunggah' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    
    let workbook;
    try {
      workbook = xlsx.read(buffer, { type: 'buffer' });
    } catch (e) {
      return NextResponse.json({ error: 'Format file tidak didukung atau corrupt' }, { status: 400 });
    }

    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    
    // Baca raw JSON dari sheet
    const rawData: any[] = xlsx.utils.sheet_to_json(worksheet, { defval: '' });

    if (rawData.length === 0) {
      return NextResponse.json({ error: 'File Excel kosong' }, { status: 400 });
    }

    // Ambil master data untuk validasi
    const [allBrands, allCategories, allIngredients, allProducts] = await Promise.all([
      prisma.brand.findMany(),
      prisma.category.findMany(),
      prisma.ingredient.findMany(),
      prisma.product.findMany({
        select: { id: true, name: true, brandId: true, barcode: true, bpomNumber: true, size: true }
      })
    ]);

    const validSkinTypes = ['Normal', 'Kering', 'Berminyak', 'Kombinasi', 'Sensitif', 'Berjerawat', 'Semua Jenis Kulit'];

    const previewResults = rawData.map((row, index) => {
      let mappedRow: any = {};
      let originalData: any = {};
      let errors: string[] = [];
      let warnings: string[] = [];
      
      // Mapping keys via normalisasi
      Object.keys(row).forEach(key => {
        const normKey = normalizeHeader(key);
        mappedRow[normKey] = row[key];
        originalData[key] = row[key];
      });

      // 1. Name Check
      const name = String(mappedRow.name || '').trim();
      if (!name) {
        errors.push('Nama produk wajib diisi.');
      }

      // 2. Brand Check
      const brandStr = String(mappedRow.brand || '').trim();
      let matchedBrand = null;
      if (!brandStr) {
        errors.push('Brand wajib diisi.');
      } else {
        matchedBrand = allBrands.find(b => b.name.toLowerCase() === brandStr.toLowerCase());
        if (!matchedBrand) {
          errors.push(`Brand "${brandStr}" tidak ditemukan di database.`);
        }
      }

      // 3. Category Check
      const catStr = String(mappedRow.category || '').trim();
      let matchedCategory = null;
      if (!catStr) {
        errors.push('Category wajib diisi.');
      } else {
        matchedCategory = allCategories.find(c => c.name.toLowerCase() === catStr.toLowerCase());
        if (!matchedCategory) {
          errors.push(`Category "${catStr}" tidak ditemukan di database.`);
        }
      }

      // 4. Ingredients Check
      const ingStr = String(mappedRow.ingredients || '').trim();
      let parsedIngredients: { name: string; found: boolean; id?: string }[] = [];
      
      if (!ingStr) {
        errors.push('Ingredients wajib diisi.');
      } else {
        // Normalisasi separator ; atau , dan hapus duplicate
        const ingArrayRaw = ingStr.split(/[,;]+/).map(i => i.trim().replace(/\s+/g, ' ')).filter(i => i.length > 0);
        const ingArray = Array.from(new Set(ingArrayRaw)); // hapus duplicate
        
        ingArray.forEach(ingName => {
          const matched = allIngredients.find(i => i.name.toLowerCase() === ingName.toLowerCase());
          if (matched) {
            parsedIngredients.push({ name: matched.name, found: true, id: matched.id });
          } else {
            parsedIngredients.push({ name: ingName, found: false });
            warnings.push(`Ingredient belum terdaftar: "${ingName}"`);
          }
        });
      }

      // 5. Skin Types Check
      const stStr = String(mappedRow.skin_types || '').trim();
      let parsedSkinTypes: string[] = [];
      if (stStr) {
        // Normalisasi separator ; atau , dan hapus duplicate
        const stArrayRaw = stStr.split(/[,;]+/).map(s => s.trim().replace(/\s+/g, ' ')).filter(s => s.length > 0);
        const stArray = Array.from(new Set(stArrayRaw));
        
        let hasAllSkinTypes = false;
        let tempParsed: string[] = [];
        
        stArray.forEach(st => {
          const match = validSkinTypes.find(v => v.toLowerCase() === st.toLowerCase());
          if (match) {
            if (match === 'Semua Jenis Kulit') hasAllSkinTypes = true;
            tempParsed.push(match);
          } else {
            errors.push(`Skin Type "${st}" tidak valid.`);
          }
        });

        if (hasAllSkinTypes) {
          parsedSkinTypes = ['Semua Jenis Kulit']; // Prioritaskan dan hapus yang lain
          // Hapus error jika error tersebut berhubungan dengan 'Semua Jenis Kulit tidak boleh digabung'
        } else {
          // Hapus duplicate hasil normalisasi
          parsedSkinTypes = Array.from(new Set(tempParsed));
        }
      }

      // Data normalization for BPOM, Barcode, etc.
      const barcode = String(mappedRow.barcode || '').trim() || null;
      const bpomNumber = String(mappedRow.bpom_number || '').trim() || null;
      let bpomStatus = String(mappedRow.bpom_status || '').toLowerCase().trim();
      if (!['verified', 'unverified', 'not_found'].includes(bpomStatus)) {
        bpomStatus = 'unverified'; // default
      }
      
      let price = null;
      if (mappedRow.price) {
        price = parseFloat(String(mappedRow.price).replace(/[^0-9.-]+/g,""));
        if (isNaN(price)) price = null;
      }

      // 6. Duplicate Detection
      let status: 'NEW' | 'DUPLICATE' | 'POSSIBLE_DUPLICATE' | 'ERROR' = 'NEW';
      let duplicateReason = '';
      let existingProductId = null;
      let matchScore = 0;

      if (errors.length > 0) {
        status = 'ERROR';
      } else {
        // Level 1: Barcode
        let dup = barcode ? allProducts.find(p => p.barcode === barcode) : null;
        if (dup) {
          status = 'DUPLICATE';
          duplicateReason = `Barcode sama (${barcode})`;
          existingProductId = dup.id;
        } 
        // Level 2: BPOM Number
        else if (bpomNumber) {
          dup = allProducts.find(p => p.bpomNumber === bpomNumber);
          if (dup) {
            status = 'DUPLICATE';
            duplicateReason = `Nomor BPOM sama (${bpomNumber})`;
            existingProductId = dup.id;
          }
        }
        
        // Level 3 & Fuzzy: Brand + Name + Size
        if (!dup && matchedBrand) {
          const myNormName = normalizeStr(name);
          const mySize = normalizeStr(mappedRow.size);
          
          const brandProducts = allProducts.filter(p => p.brandId === matchedBrand.id);
          
          let bestMatch: any = null;
          let highestSim = 0;
          
          brandProducts.forEach(p => {
            const pNormName = normalizeStr(p.name);
            const pSize = normalizeStr(p.size);
            
            // Jika persis sama
            if (pNormName === myNormName && pSize === mySize) {
              status = 'DUPLICATE';
              duplicateReason = 'Brand, Nama, dan Size persis sama';
              existingProductId = p.id;
            } else if (status !== 'DUPLICATE') {
              // Fuzzy check
              const sim = getSimilarityPercent(pNormName, myNormName);
              if (sim > highestSim && sim > 85) { // threshold 85% kemiripan nama
                highestSim = sim;
                bestMatch = p;
              }
            }
          });
          
          if (status !== 'DUPLICATE' && bestMatch) {
            status = 'POSSIBLE_DUPLICATE';
            duplicateReason = `Nama sangat mirip (Kemiripan: ${highestSim.toFixed(0)}%) dengan produk ID: ${bestMatch.name}`;
            matchScore = highestSim;
            existingProductId = bestMatch.id;
          }
        }
      }

      return {
        _rowIndex: index + 1,
        status,
        errors,
        warnings,
        duplicateReason,
        existingProductId,
        matchScore,
        parsedData: {
          name,
          brandId: matchedBrand?.id,
          brandName: matchedBrand?.name || brandStr,
          categoryId: matchedCategory?.id,
          categoryName: matchedCategory?.name || catStr,
          parsedIngredients,
          skinTypes: parsedSkinTypes,
          size: mappedRow.size || null,
          price,
          description: mappedRow.description || null,
          imageUrl: mappedRow.image_url || null,
          purchaseUrl: mappedRow.purchase_url || null,
          barcode,
          bpomStatus,
          bpomNumber,
          bpomUrl: mappedRow.bpom_url || null
        },
        originalData
      };
    });

    // Hitung ingredient baru unik yang tidak ditemukan
    const allParsedIngredients = previewResults.flatMap(r => r.parsedData.parsedIngredients || []);
    const uniqueNewIngredientsMap = new Map();
    allParsedIngredients.forEach((ing: any) => {
      if (!ing.found) {
        uniqueNewIngredientsMap.set(ing.name.toLowerCase(), ing.name);
      }
    });

    return NextResponse.json({
      success: true,
      data: previewResults,
      summary: {
        total: previewResults.length,
        new: previewResults.filter(r => r.status === 'NEW').length,
        duplicate: previewResults.filter(r => r.status === 'DUPLICATE').length,
        possible: previewResults.filter(r => r.status === 'POSSIBLE_DUPLICATE').length,
        error: previewResults.filter(r => r.status === 'ERROR').length,
        newIngredientsCount: uniqueNewIngredientsMap.size,
        newIngredientsList: Array.from(uniqueNewIngredientsMap.values())
      }
    });

  } catch (error: any) {
    console.error('Import Preview Error:', error);
    return NextResponse.json({ error: error.message || 'Gagal memproses file' }, { status: 500 });
  }
}
