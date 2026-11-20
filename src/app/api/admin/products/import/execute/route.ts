import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth';

export async function POST(request: Request) {
  const auth = await requireAdmin(request);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { rows, newIngredientsConfig = {} } = await request.json();

    if (!rows || !Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ error: 'Tidak ada data untuk di-import' }, { status: 400 });
    }

    let importedCount = 0;
    let updatedCount = 0;
    let errorCount = 0;
    let errors: any[] = [];

    // Kita menggunakan interactive transaction ($transaction dengan callback)
    // agar bisa melakukan logika kompleks (seperti mencari/membuat ingredient baru)
    // di dalam satu transaksi yang konsisten.
    await prisma.$transaction(async (tx) => {
      // Map untuk menyimpan ID ingredient yang baru dibuat selama batch ini
      // agar tidak mencoba membuat ingredient yang sama dua kali jika ada di baris berbeda
      const newIngredientsMap = new Map<string, string>();

      for (const row of rows) {
        const { action, parsedData, existingProductId, _rowIndex } = row;

        if (action === 'skip') continue;

        try {
          // 1. Resolve Ingredients
          const finalIngredientIds: string[] = [];
          for (const ing of parsedData.parsedIngredients) {
            if (ing.id) {
              finalIngredientIds.push(ing.id);
            } else {
                const normName = ing.name.toLowerCase().trim();
                
                // Cek apakah ingredient disetujui admin
                const config = newIngredientsConfig[normName];
                if (!config || config.action !== 'add') {
                  // Diabaikan, jangan masukkan ke finalIngredientIds
                  continue;
                }

                if (newIngredientsMap.has(normName)) {
                  finalIngredientIds.push(newIngredientsMap.get(normName)!);
                } else {
                  // Upsert ingredient baru
                  const created = await tx.ingredient.upsert({
                    where: { name: ing.name },
                    update: {},
                    create: {
                      name: ing.name,
                      description: 'Diimpor otomatis dari Excel'
                    }
                  });
                  
                  // Handle benefits jika ada
                  if (config.benefits && config.benefits.length > 0) {
                    for (const ben of config.benefits) {
                      // Pastikan benefit ada atau buat baru
                      const benefitRecord = await tx.benefit.upsert({
                        where: { name: ben },
                        update: {},
                        create: { name: ben }
                      });
                      
                      await tx.ingredientBenefit.create({
                        data: {
                          ingredientId: created.id,
                          benefitId: benefitRecord.id
                        }
                      });
                    }
                  }

                  newIngredientsMap.set(normName, created.id);
                  finalIngredientIds.push(created.id);
                }
            }
          }

          const productData = {
            name: parsedData.name,
            brandId: parsedData.brandId,
            categoryId: parsedData.categoryId,
            skinTypes: parsedData.skinTypes,
            size: parsedData.size,
            price: parsedData.price,
            description: parsedData.description,
            imageUrl: parsedData.imageUrl,
            purchaseUrl: parsedData.purchaseUrl,
            barcode: parsedData.barcode,
            bpomStatus: parsedData.bpomStatus,
            bpomNumber: parsedData.bpomNumber,
            bpomUrl: parsedData.bpomUrl,
          };

          if (action === 'import_new' || (!existingProductId && action === 'update')) {
            // CREATE NEW
            await tx.product.create({
              data: {
                ...productData,
                ingredients: {
                  create: finalIngredientIds.map(id => ({
                    ingredient: { connect: { id } }
                  }))
                }
              }
            });
            importedCount++;
          } else if (action === 'update' && existingProductId) {
            // UPDATE EXISTING
            // 1. Delete relasi lama
            await tx.productIngredient.deleteMany({
              where: { productId: existingProductId }
            });
            
            // 2. Update data & insert relasi baru
            await tx.product.update({
              where: { id: existingProductId },
              data: {
                ...productData,
                ingredients: {
                  create: finalIngredientIds.map(id => ({
                    ingredient: { connect: { id } }
                  }))
                }
              }
            });
            updatedCount++;
          }
        } catch (e: any) {
          errorCount++;
          errors.push({
            row: _rowIndex,
            product: parsedData.name,
            error: e.message
          });
          // Throw error jika ingin menggagalkan seluruh transaksi
          // throw new Error(`Baris ${_rowIndex} gagal: ${e.message}`);
          
          // Note: Sesuai spesifikasi, kita membiarkan throw agar transaction rollback seluruhnya.
          throw new Error(`Transaksi dibatalkan karena Error pada Baris ${_rowIndex} (${parsedData.name}): ${e.message}`);
        }
      }
    });

    return NextResponse.json({
      success: true,
      summary: {
        imported: importedCount,
        updated: updatedCount,
        errors: errorCount,
        errorDetails: errors
      }
    });

  } catch (error: any) {
    console.error('Execute Import Error:', error);
    return NextResponse.json({ error: error.message || 'Gagal menjalankan import. Transaksi dibatalkan.' }, { status: 500 });
  }
}
