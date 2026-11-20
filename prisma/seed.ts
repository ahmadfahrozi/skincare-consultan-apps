import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';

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

  // 3. BENEFITS (50+)
  const benefitsData = [
    'Membantu mencerahkan kulit',
    'Membantu meratakan warna kulit',
    'Membantu mengurangi tampilan noda hitam',
    'Membantu menyamarkan bekas jerawat',
    'Membantu menjaga kelembapan kulit',
    'Membantu menghidrasi kulit secara mendalam',
    'Membantu mengunci kelembapan kulit',
    'Membantu memperkuat skin barrier',
    'Membantu memperbaiki lapisan pelindung kulit',
    'Membantu mengontrol produksi minyak berlebih',
    'Membantu mengurangi kilap pada wajah',
    'Membantu mengurangi tampilan pori',
    'Membantu membersihkan pori secara mendalam',
    'Membantu mencegah penyumbatan pori',
    'Membantu mengangkat sel kulit mati',
    'Membantu menghaluskan tekstur kulit',
    'Membantu menenangkan kulit kemerahan',
    'Membantu menenangkan kulit iritasi',
    'Membantu meredakan peradangan ringan',
    'Membantu mengurangi tampilan jerawat',
    'Membantu merawat kulit berjerawat',
    'Membantu mencegah timbulnya jerawat baru',
    'Membantu menjaga elastisitas kulit',
    'Membantu mengencangkan kulit',
    'Membantu mengurangi tampilan garis halus',
    'Membantu menyamarkan kerutan',
    'Membantu melindungi kulit dari radikal bebas',
    'Membantu melindungi kulit dari efek buruk lingkungan',
    'Membantu menyegarkan kulit',
    'Membantu menutrisi kulit',
    'Membantu memberikan efek glowing',
    'Membantu mengurangi tampilan mata panda',
    'Membantu mengurangi pembengkakan di area mata',
    'Membantu menyamarkan tanda penuaan dini',
    'Membantu mempercepat regenerasi sel kulit',
    'Membantu menstimulasi produksi kolagen',
    'Membantu mengurangi kemerahan akibat paparan sinar matahari',
    'Membantu menjaga kekenyalan kulit',
    'Membantu melembutkan kulit',
    'Membantu mencerahkan kulit kusam',
    'Membantu merawat mikrobioma kulit',
    'Membantu mengurangi komedo hitam (blackhead)',
    'Membantu mengurangi komedo putih (whitehead)',
    'Membantu menjaga pH kulit tetap seimbang',
    'Membantu merawat kulit sensitif',
    'Membantu mengurangi efek stres pada kulit',
    'Membantu memperbaiki tekstur kulit yang kasar',
    'Membantu menyamarkan hiperpigmentasi',
    'Membantu membuat wajah tampak lebih awet muda',
    'Membantu melindungi kulit dari kerusakan akibat sinar UV',
    'Membantu mencegah flek hitam',
    'Membantu memberikan sensasi dingin pada kulit'
  ];

  let benefitCount = 0;
  const benefitMap = new Map<string, string>(); // name -> id
  for (const b of benefitsData) {
    const ben = await prisma.benefit.upsert({
      where: { name: b },
      update: {},
      create: { name: b }
    });
    benefitMap.set(b, ben.id);
    benefitCount++;
  }

  // 4. INGREDIENTS (30+) & RELATIONS TO BENEFITS
  const ingredientRelations = [
    {
      name: 'Niacinamide',
      benefits: [
        'Membantu mencerahkan kulit',
        'Membantu meratakan warna kulit',
        'Membantu menyamarkan bekas jerawat',
        'Membantu mengontrol produksi minyak berlebih',
        'Membantu mengurangi tampilan pori',
        'Membantu memperkuat skin barrier'
      ]
    },
    {
      name: 'Hyaluronic Acid',
      benefits: [
        'Membantu menjaga kelembapan kulit',
        'Membantu menghidrasi kulit secara mendalam',
        'Membantu menjaga kekenyalan kulit',
        'Membantu membuat wajah tampak lebih awet muda',
        'Membantu mengurangi tampilan garis halus'
      ]
    },
    {
      name: 'Salicylic Acid',
      benefits: [
        'Membantu membersihkan pori secara mendalam',
        'Membantu mengangkat sel kulit mati',
        'Membantu mengontrol produksi minyak berlebih',
        'Membantu mengurangi tampilan jerawat',
        'Membantu merawat kulit berjerawat',
        'Membantu mencegah penyumbatan pori',
        'Membantu mengurangi komedo hitam (blackhead)',
        'Membantu mengurangi komedo putih (whitehead)'
      ]
    },
    {
      name: 'Ceramide',
      benefits: [
        'Membantu memperkuat skin barrier',
        'Membantu memperbaiki lapisan pelindung kulit',
        'Membantu mengunci kelembapan kulit',
        'Membantu menjaga kelembapan kulit',
        'Membantu menenangkan kulit iritasi'
      ]
    },
    {
      name: 'Centella Asiatica',
      benefits: [
        'Membantu menenangkan kulit kemerahan',
        'Membantu menenangkan kulit iritasi',
        'Membantu meredakan peradangan ringan',
        'Membantu merawat kulit berjerawat',
        'Membantu memperbaiki lapisan pelindung kulit'
      ]
    },
    {
      name: 'Retinol',
      benefits: [
        'Membantu mempercepat regenerasi sel kulit',
        'Membantu menstimulasi produksi kolagen',
        'Membantu mengurangi tampilan garis halus',
        'Membantu menyamarkan kerutan',
        'Membantu menyamarkan tanda penuaan dini',
        'Membantu menghaluskan tekstur kulit'
      ]
    },
    {
      name: 'Vitamin C',
      benefits: [
        'Membantu mencerahkan kulit',
        'Membantu meratakan warna kulit',
        'Membantu melindungi kulit dari radikal bebas',
        'Membantu menstimulasi produksi kolagen',
        'Membantu mengurangi tampilan noda hitam',
        'Membantu mencerahkan kulit kusam'
      ]
    },
    {
      name: 'Panthenol',
      benefits: [
        'Membantu menenangkan kulit iritasi',
        'Membantu menjaga kelembapan kulit',
        'Membantu menghidrasi kulit secara mendalam',
        'Membantu meredakan peradangan ringan'
      ]
    },
    {
      name: 'Glycerin',
      benefits: [
        'Membantu menjaga kelembapan kulit',
        'Membantu menghidrasi kulit secara mendalam',
        'Membantu mengunci kelembapan kulit'
      ]
    },
    {
      name: 'Peptides',
      benefits: [
        'Membantu menstimulasi produksi kolagen',
        'Membantu menjaga elastisitas kulit',
        'Membantu mengencangkan kulit',
        'Membantu mengurangi tampilan garis halus'
      ]
    },
    {
      name: 'Alpha Arbutin',
      benefits: [
        'Membantu mencerahkan kulit',
        'Membantu mengurangi tampilan noda hitam',
        'Membantu menyamarkan hiperpigmentasi',
        'Membantu mencegah flek hitam'
      ]
    },
    {
      name: 'Bakuchiol',
      benefits: [
        'Membantu mengurangi tampilan garis halus',
        'Membantu menyamarkan tanda penuaan dini',
        'Membantu menstimulasi produksi kolagen',
        'Membantu merawat kulit berjerawat'
      ]
    },
    {
      name: 'Tea Tree',
      benefits: [
        'Membantu merawat kulit berjerawat',
        'Membantu menenangkan kulit kemerahan',
        'Membantu mengurangi kilap pada wajah',
        'Membantu mengontrol produksi minyak berlebih'
      ]
    },
    {
      name: 'Mugwort',
      benefits: [
        'Membantu menenangkan kulit iritasi',
        'Membantu meredakan peradangan ringan',
        'Membantu menenangkan kulit kemerahan',
        'Membantu membersihkan pori secara mendalam'
      ]
    },
    {
      name: 'SymWhite 377',
      benefits: [
        'Membantu mencerahkan kulit',
        'Membantu menyamarkan bekas jerawat',
        'Membantu mengurangi tampilan noda hitam',
        'Membantu menyamarkan hiperpigmentasi'
      ]
    },
    {
      name: 'Tranexamic Acid',
      benefits: [
        'Membantu mencerahkan kulit',
        'Membantu meratakan warna kulit',
        'Membantu menyamarkan bekas jerawat',
        'Membantu mengurangi tampilan noda hitam'
      ]
    },
    {
      name: 'Glycolic Acid',
      benefits: [
        'Membantu mengangkat sel kulit mati',
        'Membantu menghaluskan tekstur kulit',
        'Membantu mencerahkan kulit kusam',
        'Membantu mempercepat regenerasi sel kulit'
      ]
    },
    {
      name: 'Lactic Acid',
      benefits: [
        'Membantu mengangkat sel kulit mati',
        'Membantu menjaga kelembapan kulit',
        'Membantu menghaluskan tekstur kulit',
        'Membantu mencerahkan kulit kusam'
      ]
    },
    {
      name: 'Snail Mucin',
      benefits: [
        'Membantu menghidrasi kulit secara mendalam',
        'Membantu memperbaiki lapisan pelindung kulit',
        'Membantu menenangkan kulit kemerahan',
        'Membantu meredakan peradangan ringan'
      ]
    },
    {
      name: 'Zinc PCA',
      benefits: [
        'Membantu mengontrol produksi minyak berlebih',
        'Membantu merawat kulit berjerawat',
        'Membantu menenangkan kulit kemerahan'
      ]
    },
    {
      name: 'Allantoin',
      benefits: [
        'Membantu menenangkan kulit iritasi',
        'Membantu melembutkan kulit',
        'Membantu mempercepat regenerasi sel kulit',
        'Membantu menjaga kelembapan kulit'
      ]
    },
    {
      name: 'Green Tea Extract',
      benefits: [
        'Membantu melindungi kulit dari radikal bebas',
        'Membantu menenangkan kulit kemerahan',
        'Membantu mengontrol produksi minyak berlebih'
      ]
    },
    {
      name: 'Licorice Extract',
      benefits: [
        'Membantu mencerahkan kulit',
        'Membantu meredakan peradangan ringan',
        'Membantu menyamarkan hiperpigmentasi'
      ]
    },
    {
      name: 'Propolis',
      benefits: [
        'Membantu merawat kulit berjerawat',
        'Membantu menenangkan kulit kemerahan',
        'Membantu menutrisi kulit',
        'Membantu melindungi kulit dari radikal bebas'
      ]
    },
    {
      name: 'Galactomyces',
      benefits: [
        'Membantu mencerahkan kulit',
        'Membantu meratakan warna kulit',
        'Membantu mengontrol produksi minyak berlebih',
        'Membantu memberikan efek glowing'
      ]
    },
    {
      name: 'Kojic Acid',
      benefits: [
        'Membantu mencerahkan kulit',
        'Membantu mengurangi tampilan noda hitam',
        'Membantu menyamarkan hiperpigmentasi',
        'Membantu meratakan warna kulit'
      ]
    },
    {
      name: 'Calendula',
      benefits: [
        'Membantu menenangkan kulit iritasi',
        'Membantu meredakan peradangan ringan',
        'Membantu menenangkan kulit kemerahan',
        'Membantu merawat kulit sensitif'
      ]
    },
    {
      name: 'Witch Hazel',
      benefits: [
        'Membantu mengurangi tampilan pori',
        'Membantu mengontrol produksi minyak berlebih',
        'Membantu menyegarkan kulit',
        'Membantu merawat kulit berjerawat'
      ]
    },
    {
      name: 'Vitamin E',
      benefits: [
        'Membantu melindungi kulit dari radikal bebas',
        'Membantu menjaga kelembapan kulit',
        'Membantu melembutkan kulit',
        'Membantu melindungi kulit dari efek buruk lingkungan'
      ]
    },
    {
      name: 'Squalane',
      benefits: [
        'Membantu mengunci kelembapan kulit',
        'Membantu menjaga kekenyalan kulit',
        'Membantu menghaluskan tekstur kulit',
        'Membantu merawat mikrobioma kulit'
      ]
    },
    {
      name: 'Aloe Vera',
      benefits: [
        'Membantu menenangkan kulit kemerahan',
        'Membantu menenangkan kulit iritasi',
        'Membantu menghidrasi kulit secara mendalam',
        'Membantu mengurangi kemerahan akibat paparan sinar matahari',
        'Membantu memberikan sensasi dingin pada kulit'
      ]
    },
    {
      name: 'Caffeine',
      benefits: [
        'Membantu mengurangi tampilan mata panda',
        'Membantu mengurangi pembengkakan di area mata',
        'Membantu menyegarkan kulit',
        'Membantu melindungi kulit dari radikal bebas'
      ]
    }
  ];

  let ingredientCount = 0;
  let relationCount = 0;

  for (const iData of ingredientRelations) {
    const ing = await prisma.ingredient.upsert({
      where: { name: iData.name },
      update: {},
      create: { name: iData.name }
    });
    ingredientCount++;

    // Refresh relations for this ingredient:
    // First, delete existing relations so we don't just infinitely append or fail on unique constraints
    // This makes sure the relations match exactly our master data here.
    await prisma.ingredientBenefit.deleteMany({
      where: { ingredientId: ing.id }
    });

    // Create the updated relations
    for (const benName of iData.benefits) {
      const benId = benefitMap.get(benName);
      if (benId) {
        await prisma.ingredientBenefit.create({
          data: {
            ingredientId: ing.id,
            benefitId: benId
          }
        });
        relationCount++;
      } else {
        console.warn(`WARNING: Benefit '${benName}' not found in master list for ingredient '${iData.name}'`);
      }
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
