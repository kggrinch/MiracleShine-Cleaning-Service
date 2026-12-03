import {
  assertConnectedDatabaseIdentity,
  resolveSeedPassword,
  resolveSeedTarget,
  SeedSafetyError,
  type ConnectedDatabaseIdentity,
  type SeedEnvironment,
} from '../../../prisma/seed-safety.js';

const developmentEnvironment: NodeJS.ProcessEnv = {
  NODE_ENV: 'development',
  APP_ENV: 'development',
  SEED_TARGET: 'development',
  DATABASE_URL:
    'postgresql://devuser:unit-test-only-password@db:5432/miracleshine',
  SEED_EXPECTED_DATABASE_HOST: 'db',
  SEED_EXPECTED_DATABASE_NAME: 'miracleshine',
  SEED_EXPECTED_DATABASE_USER: 'devuser',
  DEV_SEED_PASSWORD: 'unit-test-only-seed-password',
};

const demoEnvironment: NodeJS.ProcessEnv = {
  NODE_ENV: 'development',
  APP_ENV: 'demo',
  SEED_TARGET: 'demo',
  DATABASE_URL:
    'postgresql://demouser:unit-test-only-password@ep-demo.us-east-1.aws.neon.tech:5432/miracleshine_demo?sslmode=require',
  SEED_EXPECTED_DATABASE_HOST: 'ep-demo.us-east-1.aws.neon.tech',
  SEED_EXPECTED_DATABASE_NAME: 'miracleshine_demo',
  SEED_EXPECTED_DATABASE_USER: 'demouser',
  DEMO_SEED_PASSWORD: 'unit-test-only-seed-password',
};

describe('seed safety', () => {
  it('accepts a fully specified local Compose development target', () => {
    expect(
      resolveSeedTarget('development', developmentEnvironment),
    ).toMatchObject({
      databaseHost: 'db',
      databaseName: 'miracleshine',
      databaseUser: 'devuser',
      databasePort: 5432,
    });
  });

  it('rejects production or missing environment markers', () => {
    expect(() =>
      resolveSeedTarget('development', {
        ...developmentEnvironment,
        NODE_ENV: 'production',
      }),
    ).toThrow(SeedSafetyError);

    expect(() =>
      resolveSeedTarget('development', {
        ...developmentEnvironment,
        SEED_TARGET: undefined,
      }),
    ).toThrow(SeedSafetyError);
  });

  it('rejects a development URL that does not target the Compose database', () => {
    expect(() =>
      resolveSeedTarget('development', {
        ...developmentEnvironment,
        DATABASE_URL:
          'postgresql://devuser:unit-test-only-password@remote.example:5432/miracleshine',
      }),
    ).toThrow('does not match the explicitly expected database');
  });

  it('requires the separate Neon demo host and fixed demo database name', () => {
    expect(resolveSeedTarget('demo', demoEnvironment)).toMatchObject({
      databaseHost: 'ep-demo.us-east-1.aws.neon.tech',
      databaseName: 'miracleshine_demo',
    });

    expect(() =>
      resolveSeedTarget('demo', {
        ...demoEnvironment,
        DATABASE_URL:
          'postgresql://demouser:unit-test-only-password@ep-production.us-east-1.aws.neon.tech:5432/miracleshine_demo',
      }),
    ).toThrow('does not match the explicitly expected database');

    expect(() =>
      resolveSeedTarget('demo', {
        ...demoEnvironment,
        SEED_EXPECTED_DATABASE_NAME: 'miracleshine_production',
        DATABASE_URL:
          'postgresql://demouser:unit-test-only-password@ep-demo.us-east-1.aws.neon.tech:5432/miracleshine_production',
      }),
    ).toThrow('requires the explicitly configured Neon demo host');

    expect(() =>
      resolveSeedTarget('demo', {
        ...demoEnvironment,
        APP_ENV: 'production',
      }),
    ).toThrow(SeedSafetyError);
  });

  it('rejects an unconfirmed connected database identity', () => {
    const target = resolveSeedTarget('development', developmentEnvironment);
    const matchingIdentity: ConnectedDatabaseIdentity = {
      databaseName: 'miracleshine',
      databaseUser: 'devuser',
      serverPort: 5432,
    };

    expect(() =>
      assertConnectedDatabaseIdentity(target, matchingIdentity),
    ).not.toThrow();
    for (const mismatch of [
      { ...matchingIdentity, databaseName: 'other_database' },
      { ...matchingIdentity, databaseUser: 'other_user' },
      { ...matchingIdentity, serverPort: 6432 },
    ]) {
      expect(() => assertConnectedDatabaseIdentity(target, mismatch)).toThrow(
        'connected PostgreSQL database identity',
      );
    }
  });

  it.each<SeedEnvironment>(['development', 'demo'])(
    'requires a separately configured %s seed password',
    (seedEnvironment) => {
      const environment =
        seedEnvironment === 'development'
          ? developmentEnvironment
          : demoEnvironment;

      expect(resolveSeedPassword(seedEnvironment, environment)).toBe(
        'unit-test-only-seed-password',
      );
      expect(() =>
        resolveSeedPassword(seedEnvironment, {
          ...environment,
          [seedEnvironment === 'development'
            ? 'DEV_SEED_PASSWORD'
            : 'DEMO_SEED_PASSWORD']: '',
        }),
      ).toThrow(SeedSafetyError);
    },
  );
});
