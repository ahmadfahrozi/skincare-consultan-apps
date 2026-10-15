import { prisma } from '../src/lib/prisma';
import bcrypt from 'bcryptjs';

async function main() {
  try {
    const user = await prisma.user.findUnique({ where: { username: "admin123" } });
    console.log(user);
    if (!user) {
      console.log("Seeding user...");
      const hash = await bcrypt.hash("password123", 10);
      await prisma.user.create({ data: { username: "admin123", password: hash, role: "admin" } });
      console.log("User seeded.");
    }
  } catch (e) {
    console.error(e);
  } finally {
    await prisma.$disconnect();
  }
}
main();
