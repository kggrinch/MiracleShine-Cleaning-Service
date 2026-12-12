import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  assertProductionServicesBootstrapTarget,
  bootstrapDefaultServices,
} from '../src/modules/services/default-services-bootstrap.js';

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  assertProductionServicesBootstrapTarget(
    process.env.MIRACLESHINE_ENV,
    databaseUrl,
  );

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
  });
  try {
    const createdCount = await bootstrapDefaultServices(prisma);
    console.log(
      `Production default services initialized (${createdCount} added; existing services unchanged).`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(() => {
  console.error(
    'Production services bootstrap failed. Check the production environment configuration and database availability.',
  );
  process.exitCode = 1;
});
