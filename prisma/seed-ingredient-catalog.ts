import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import ingredientsData from './data/ingredients.json';
import benefitsData from './data/benefits.json';
import evidenceData from './data/ingredient-benefit-evidence.json';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  const benefitIds = new Map<string, string>();
  for (const row of benefitsData) {
    const benefit = await prisma.benefit.upsert({
      where: { name: row.name },
      update: {},
      create: { name: row.name },
    });
    benefitIds.set(row.name, benefit.id);
  }

  const ingredientIds = new Map<string, string>();
  for (const row of ingredientsData) {
    const ingredient = await prisma.ingredient.upsert({
      where: { name: row.name },
      update: {
        inciName: row.inciName,
        aliases: row.aliases,
        description: row.description,
        limitations: row.limitations,
      },
      create: {
        name: row.name,
        inciName: row.inciName,
        aliases: row.aliases,
        description: row.description,
        limitations: row.limitations,
      },
    });
    ingredientIds.set(row.name, ingredient.id);
  }

  for (const row of ingredientsData) {
    const ingredientId = ingredientIds.get(row.name);
    if (!ingredientId) continue;
    const relations = evidenceData.filter(item => item.ingredientName === row.name);
    await prisma.ingredientBenefit.deleteMany({ where: { ingredientId } });
    for (const item of relations) {
      const benefitId = benefitIds.get(item.benefitName);
      if (!benefitId) throw new Error(`Benefit not found: ${item.benefitName}`);
      await prisma.ingredientBenefit.create({
        data: {
          ingredientId,
          benefitId,
          evidence: {
            create: {
              sourceNames: item.sourceNames,
              sourceUrls: item.sourceUrls,
              evidenceLevel: item.evidenceLevel,
              reviewStatus: item.reviewStatus,
              evidenceSummary: item.evidenceSummary,
              limitations: item.limitations,
              sourceCaveat: item.sourceCaveat,
            },
          },
        },
      });
    }
  }

  console.log(`Seeded ${ingredientsData.length} ingredients, ${benefitsData.length} benefits, and ${evidenceData.length} ingredient-benefit evidence rows.`);
}

main()
  .catch(error => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
