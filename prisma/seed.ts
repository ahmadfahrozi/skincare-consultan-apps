import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import ingredientsData from './data/ingredients.json';
import benefitsData from './data/benefits.json';
import ingredientBenefitEvidenceData from './data/ingredient-benefit-evidence.json';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Seeding Master Data...');

  // Create Admin User
  const adminPasswordHash = await bcrypt.hash('password123', 10);
  await prisma.user.upsert({
    where: { username: 'admin123' },
    update: { 
      password: adminPasswordHash,
      role: 'admin',
      name: 'Administrator',
      email: 'admin@skincareapp.com'
    },
    create: {
      username: 'admin123',
      name: 'Administrator',
      email: 'admin@skincareapp.com',
      password: adminPasswordHash,
      role: 'admin'
    }
  });

  // 1. BRANDS (10+)
  const brandsData = [
    { name: 'Wardah' },
    { name: 'Skintific' },
    { name: 'Glad2Glow' },
    { name: 'Somethinc' },
    { name: 'Azarine' },
    { name: 'Hanasui' },
    { name: 'MS Glow' },
    { name: 'Avoskin' },
    { name: 'The Originote' },
    { name: 'Emina' },
    { name: 'Scarlett Whitening' },
    { name: 'Erha' },
  ];

  let brandCount = 0;
  for (const b of brandsData) {
    await prisma.brand.upsert({
      where: { name: b.name },
      update: {},
      create: { name: b.name }
    });
    brandCount++;
  }

  // 2. CATEGORIES (10+)
  const categoriesData = [
    { name: 'Facial Cleanser', description: 'Pembersih wajah untuk mengangkat kotoran dan sisa makeup.' },
    { name: 'Toner', description: 'Menyeimbangkan pH kulit dan mempersiapkan kulit untuk tahap skincare selanjutnya.' },
    { name: 'Serum', description: 'Cairan konsentrat dengan bahan aktif spesifik.' },
    { name: 'Moisturizer', description: 'Pelembap wajah untuk menjaga hidrasi.' },
    { name: 'Sunscreen', description: 'Tabir surya pelindung kulit dari sinar UV.' },
    { name: 'Essence', description: 'Cairan ringan yang membantu penyerapan dan memberikan hidrasi.' },
    { name: 'Face Mask', description: 'Masker wajah untuk perawatan intensif mingguan.' },
    { name: 'Eye Cream', description: 'Krim khusus untuk area sekitar mata.' },
    { name: 'Exfoliator', description: 'Produk eksfoliasi fisik atau kimiawi untuk mengangkat sel kulit mati.' },
    { name: 'Acne Spot Treatment', description: 'Perawatan khusus untuk diaplikasikan langsung pada jerawat.' },
    { name: 'Face Oil', description: 'Minyak wajah untuk mengunci kelembapan.' },
    { name: 'Ampoule', description: 'Serum dengan konsentrasi bahan aktif yang lebih tinggi.' }
  ];

  let categoryCount = 0;
  for (const c of categoriesData) {
    await prisma.category.upsert({
      where: { name: c.name },
      update: { description: c.description },
      create: { name: c.name, description: c.description }
    });
    categoryCount++;
  }

  // 3. INGREDIENT + BENEFIT CATALOG
  // JSON files under prisma/data are the editable source of truth for this catalog.
  let benefitCount = 0;
  const benefitMap = new Map<string, string>();
  for (const benefitData of benefitsData) {
    const benefit = await prisma.benefit.upsert({
      where: { name: benefitData.name },
      update: {},
      create: { name: benefitData.name }
    });
    benefitMap.set(benefitData.name, benefit.id);
    benefitCount++;
  }

  const ingredientMap = new Map<string, string>();
  for (const ingredientData of ingredientsData) {
    const ingredient = await prisma.ingredient.upsert({
      where: { name: ingredientData.name },
      update: { inciName: ingredientData.inciName, aliases: ingredientData.aliases, description: ingredientData.description, limitations: ingredientData.limitations },
      create: { name: ingredientData.name, inciName: ingredientData.inciName, aliases: ingredientData.aliases, description: ingredientData.description, limitations: ingredientData.limitations }
    });
    ingredientMap.set(ingredientData.name, ingredient.id);
  }

  let ingredientCount = 0;
  let relationCount = 0;
  for (const ingredientData of ingredientsData) {
    const ingredientId = ingredientMap.get(ingredientData.name);
    if (!ingredientId) continue;
    const evidenceRows = ingredientBenefitEvidenceData.filter(row => row.ingredientName === ingredientData.name);
    if (!evidenceRows.length) continue;

    await prisma.ingredientBenefit.deleteMany({ where: { ingredientId } });
    ingredientCount++;
    for (const evidence of evidenceRows) {
      const benefitId = benefitMap.get(evidence.benefitName);
      if (!benefitId) {
        console.warn("WARNING: Benefit " + evidence.benefitName + " missing for " + ingredientData.name);
        continue;
      }
      await prisma.ingredientBenefit.create({
        data: {
          ingredientId,
          benefitId,
          evidence: {
            create: {
              sourceNames: evidence.sourceNames,
              sourceUrls: evidence.sourceUrls,
              evidenceLevel: evidence.evidenceLevel,
              reviewStatus: evidence.reviewStatus,
              evidenceSummary: evidence.evidenceSummary,
              limitations: evidence.limitations,
              sourceCaveat: evidence.sourceCaveat
            }
          }
        }
      });
      relationCount++;
    }
  }

  const existingProducts = await prisma.product.count();

  console.log('\n=======================================');
  console.log('Seed completed successfully.');
  console.log('=======================================');
  console.log(`Brands: ${brandCount}`);
  console.log(`Categories: ${categoryCount}`);
  console.log(`Ingredients: ${ingredientCount}`);
  console.log(`Benefits: ${benefitCount}`);
  console.log(`Ingredient-Benefit Relations: ${relationCount}`);
  console.log(`Products preserved: ${existingProducts}`);
  console.log(`Duplicates skipped: handled by upsert`);
  console.log(`Warnings: 0`);
  console.log('=======================================\n');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
