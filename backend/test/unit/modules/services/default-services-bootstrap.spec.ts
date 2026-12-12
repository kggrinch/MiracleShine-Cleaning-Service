import type { Prisma, PrismaClient } from '../../../../generated/prisma/client.js';
import {
  assertProductionServicesBootstrapTarget,
  bootstrapDefaultServices,
} from '../../../../src/modules/services/default-services-bootstrap.js';

describe('bootstrapDefaultServices', () => {
  const originalApprovedHost = process.env.NEON_ALLOWED_HOST;

  afterEach(() => {
    if (originalApprovedHost === undefined) {
      delete process.env.NEON_ALLOWED_HOST;
    } else {
      process.env.NEON_ALLOWED_HOST = originalApprovedHost;
    }
  });

  function createDatabase(
    initialServices: Prisma.ServiceCreateManyInput[] = [],
    failAfter?: number,
  ) {
    let services = [...initialServices];
    const createMany = jest.fn(
      async ({
        data,
        skipDuplicates,
      }: {
        data: Prisma.ServiceCreateManyInput[];
        skipDuplicates?: boolean;
      }) => {
        let count = 0;
        for (const service of data) {
          if (services.some((existing) => existing.name === service.name)) {
            if (skipDuplicates) {
              continue;
            }
            throw new Error('Duplicate service name');
          }
          services.push(service);
          count += 1;
          if (failAfter === count) {
            throw new Error('Simulated create failure');
          }
        }
        return { count };
      },
    );
    const database = {
      $transaction: async <T>(
        callback: (transaction: {
          service: { createMany: typeof createMany };
        }) => Promise<T>,
      ): Promise<T> => {
        const snapshot = [...services];
        try {
          return await callback({ service: { createMany } });
        } catch (error) {
          services = snapshot;
          throw error;
        }
      },
    } as unknown as Pick<PrismaClient, '$transaction'>;

    return {
      database,
      createMany,
      getServices: () => services,
    };
  }

  it('creates all nine default services with exact catalog values', async () => {
    const { database, createMany, getServices } = createDatabase();

    await expect(bootstrapDefaultServices(database)).resolves.toBe(9);

    expect(createMany).toHaveBeenCalledWith(
      expect.objectContaining({ skipDuplicates: true }),
    );
    expect(getServices()).toEqual([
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
    ]);
  });

  it('does not create duplicates when run repeatedly', async () => {
    const { database, getServices } = createDatabase();

    await expect(bootstrapDefaultServices(database)).resolves.toBe(9);
    await expect(bootstrapDefaultServices(database)).resolves.toBe(0);

    expect(getServices()).toHaveLength(9);
  });

  it('does not overwrite existing services and adds missing defaults', async () => {
    const existing = {
      name: 'Residential Cleaning',
      description: 'Administrator-customized description',
      category: 'SPECIALTY',
      startingPrice: '999.99',
      estimatedDurationMinutes: 999,
    } satisfies Prisma.ServiceCreateManyInput;
    const { database, getServices } = createDatabase([existing]);

    await expect(bootstrapDefaultServices(database)).resolves.toBe(8);

    expect(getServices()).toHaveLength(9);
    expect(getServices()[0]).toEqual(existing);
  });

  it('rolls back all inserted defaults if an operation fails', async () => {
    const initial = [
      {
        name: 'Existing Custom Service',
        description: 'Keep this service',
        category: 'SPECIALTY',
        startingPrice: null,
        estimatedDurationMinutes: 60,
      } satisfies Prisma.ServiceCreateManyInput,
    ];
    const { database, getServices } = createDatabase(initial, 3);

    await expect(bootstrapDefaultServices(database)).rejects.toThrow(
      'Simulated create failure',
    );

    expect(getServices()).toEqual(initial);
  });
});

describe('assertProductionServicesBootstrapTarget', () => {
  const originalApprovedHost = process.env.NEON_ALLOWED_HOST;

  beforeEach(() => {
    delete process.env.NEON_ALLOWED_HOST;
  });

  afterEach(() => {
    if (originalApprovedHost === undefined) {
      delete process.env.NEON_ALLOWED_HOST;
    } else {
      process.env.NEON_ALLOWED_HOST = originalApprovedHost;
    }
  });

  it('requires production mode and the approved production database', () => {
    expect(() =>
      assertProductionServicesBootstrapTarget(
        'production',
        'postgresql://user:password@localhost:5432/miracleshine_production',
      ),
    ).not.toThrow();

    expect(() =>
      assertProductionServicesBootstrapTarget(
        'development',
        'postgresql://user:password@localhost:5432/miracleshine_development',
      ),
    ).toThrow('MIRACLESHINE_ENV=production');
  });

  it.each([
    'miracleshine_development',
    'miracleshine_demonstration',
  ])('rejects the %s database when production is selected', (database) => {
    expect(() =>
      assertProductionServicesBootstrapTarget(
        'production',
        `postgresql://user:password@localhost:5432/${database}`,
      ),
    ).toThrow('miracleshine_production');
  });
});
