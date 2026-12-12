import type { Prisma, PrismaClient } from '../../../generated/prisma/client.js';
import { assertEnvironmentDatabaseUrl } from '../../config/environment-database.js';

const DEFAULT_SERVICES: Prisma.ServiceCreateManyInput[] = [
  {
    name: 'Residential Cleaning',
    description: 'Routine cleaning for houses and apartments.',
    category: 'RESIDENTIAL',
    startingPrice: '120.00',
    estimatedDurationMinutes: 120,
  },
  {
    name: 'Commercial Cleaning',
    description: 'Cleaning services for commercial properties.',
    category: 'COMMERCIAL',
    startingPrice: '200.00',
    estimatedDurationMinutes: 180,
  },
  {
    name: 'Deep Cleaning',
    description: 'Detailed cleaning of hard-to-reach areas.',
    category: 'RESIDENTIAL',
    startingPrice: '180.00',
    estimatedDurationMinutes: 240,
  },
  {
    name: 'Move In / Move Out Cleaning',
    description: 'Cleaning for properties before or after a move.',
    category: 'RESIDENTIAL',
    startingPrice: '220.00',
    estimatedDurationMinutes: 240,
  },
  {
    name: 'Disinfecting and Sanitizing',
    description: 'Cleaning focused on frequently touched surfaces.',
    category: 'SPECIALTY',
    startingPrice: '150.00',
    estimatedDurationMinutes: 120,
  },
  {
    name: 'Post Construction Cleaning',
    description: 'Removal of dust and debris after construction.',
    category: 'SPECIALTY',
    startingPrice: '300.00',
    estimatedDurationMinutes: 300,
  },
  {
    name: 'Carpet Cleaning',
    description: 'Cleaning service for carpets and rugs.',
    category: 'SPECIALTY',
    startingPrice: '100.00',
    estimatedDurationMinutes: 90,
  },
  {
    name: 'Office Cleaning',
    description: 'Cleaning for offices and workspaces.',
    category: 'COMMERCIAL',
    startingPrice: '175.00',
    estimatedDurationMinutes: 150,
  },
  {
    name: 'Specialty Cleaning',
    description: 'Custom cleaning for specific customer needs.',
    category: 'SPECIALTY',
    startingPrice: null,
    estimatedDurationMinutes: 120,
  },
];

export function assertProductionServicesBootstrapTarget(
  environment: string | undefined,
  databaseUrl: string | undefined,
): asserts databaseUrl is string {
  if (environment !== 'production') {
    throw new Error(
      'Production services bootstrap requires MIRACLESHINE_ENV=production.',
    );
  }

  assertEnvironmentDatabaseUrl(databaseUrl, environment);
}

export async function bootstrapDefaultServices(
  prisma: Pick<PrismaClient, '$transaction'>,
): Promise<number> {
  const result = await prisma.$transaction((transaction) =>
    transaction.service.createMany({
      data: DEFAULT_SERVICES,
      skipDuplicates: true,
    }),
  );

  return result.count;
}
