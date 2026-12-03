import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import {
  assertConnectedDatabaseIdentity,
  resolveSeedPassword,
  resolveSeedTarget,
  SeedSafetyError,
  type ConnectedDatabaseIdentity,
  type SeedEnvironment,
} from './seed-safety.js';

export type SeedAction = (
  prisma: PrismaClient,
  password: string,
) => Promise<void>;

export async function runGuardedSeed(
  seedEnvironment: SeedEnvironment,
  seed: SeedAction,
): Promise<void> {
  let prisma: PrismaClient | undefined;

  try {
    const target = resolveSeedTarget(seedEnvironment);
    const password = resolveSeedPassword(seedEnvironment);

    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: target.connectionString }),
    });
    await prisma.$connect();

    const identities = await prisma.$queryRaw<ConnectedDatabaseIdentity[]>`
        SELECT
          current_database() AS "databaseName",
          current_user AS "databaseUser",
          inet_server_port() AS "serverPort"
      `;
    if (identities.length !== 1) {
      throw new SeedSafetyError(
        'Seed refused: PostgreSQL did not return exactly one database identity.',
      );
    }

    assertConnectedDatabaseIdentity(target, identities[0]);
    await seed(prisma, password);
    console.log(`Seed completed for ${seedEnvironment}.`);
  } catch (error) {
    if (error instanceof SeedSafetyError) {
      console.error(error.message);
    } else {
      const errorName = error instanceof Error ? error.name : 'UnknownError';
      console.error(
        `Seed failed (${errorName}). Database details and record values were omitted from logs.`,
      );
    }
    process.exitCode = 1;
  } finally {
    if (prisma) {
      try {
        await prisma.$disconnect();
      } catch (error) {
        const errorName = error instanceof Error ? error.name : 'UnknownError';
        console.error(`Seed cleanup failed (${errorName}).`);
        process.exitCode = 1;
      }
    }
  }
}
