import type { PrismaClient } from '../generated/prisma/client.js';
import { seedSampleData } from './seed-data.js';

export async function resetDevelopmentData(
  prisma: PrismaClient,
  password: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.review.deleteMany();
    await tx.contactMessage.deleteMany();
    await tx.quoteRequest.deleteMany();
    await tx.service.deleteMany();
    await tx.user.deleteMany();

    await seedSampleData(tx, password);
  });
}

export async function seedDemoData(
  prisma: PrismaClient,
  password: string,
): Promise<void> {
  await prisma.$transaction((tx) => seedSampleData(tx, password));
}
