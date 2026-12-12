import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import { assertEnvironmentDatabaseUrl } from '../src/config/environment-database.js';
import { CreateAdminDto } from '../src/modules/users/users.service.js';
import { bootstrapFirstAdmin } from '../src/modules/users/admin-bootstrap.js';

async function main() {
  const environment = process.env.MIRACLESHINE_ENV;
  if (environment !== 'production') {
    throw new Error(
      'Production administrator bootstrap requires MIRACLESHINE_ENV=production.',
    );
  }

  const databaseUrl = process.env.DATABASE_URL;
  const firstName = process.env.ADMIN_FIRST_NAME;
  const lastName = process.env.ADMIN_LAST_NAME;
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!databaseUrl || !firstName || !lastName || !email || !password) {
    throw new Error(
      'DATABASE_URL and all ADMIN_* bootstrap values are required.',
    );
  }
  assertEnvironmentDatabaseUrl(databaseUrl, environment);

  const dto = plainToInstance(CreateAdminDto, {
    firstName,
    lastName,
    email,
    password,
  });
  const validationErrors = await validate(dto);
  if (validationErrors.length > 0) {
    throw new Error(
      'Administrator details do not satisfy the account requirements.',
    );
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
  });
  try {
    await bootstrapFirstAdmin(prisma, dto);
    console.log('Initial production administrator created.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  const errorName = error instanceof Error ? error.name : '';
  const category =
    errorName === 'ConflictException'
      ? 'administrator conflict'
      : errorName === 'PrismaClientInitializationError'
        ? 'database connection failure'
        : errorName === 'PrismaClientKnownRequestError'
          ? 'database operation failure'
          : 'configuration or validation failure';
  console.error(
    `Production administrator bootstrap failed (${category}). Check the local production configuration and administrator requirements.`,
  );
  process.exitCode = 1;
});
