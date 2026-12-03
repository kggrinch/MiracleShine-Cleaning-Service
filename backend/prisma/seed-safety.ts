export type SeedEnvironment = 'development' | 'demo';

export type SeedTarget = {
  connectionString: string;
  databaseHost: string;
  databaseName: string;
  databaseUser: string;
  databasePort: number;
};

export type ConnectedDatabaseIdentity = {
  databaseName: string;
  databaseUser: string;
  serverPort: number | null;
};

export class SeedSafetyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SeedSafetyError';
  }
}

function requiredValue(environment: NodeJS.ProcessEnv, name: string): string {
  const value = environment[name]?.trim();
  if (!value) {
    throw new SeedSafetyError(
      `Seed refused: required setting ${name} is missing.`,
    );
  }

  return value;
}

export function resolveSeedTarget(
  seedEnvironment: SeedEnvironment,
  environment: NodeJS.ProcessEnv = process.env,
): SeedTarget {
  if (
    environment.NODE_ENV !== 'development' ||
    environment.APP_ENV !== seedEnvironment ||
    environment.SEED_TARGET !== seedEnvironment
  ) {
    throw new SeedSafetyError(
      `Seed refused: NODE_ENV, APP_ENV, and SEED_TARGET must explicitly identify ${seedEnvironment}.`,
    );
  }

  const connectionString = requiredValue(environment, 'DATABASE_URL');
  const expectedHost = requiredValue(
    environment,
    'SEED_EXPECTED_DATABASE_HOST',
  ).toLowerCase();
  const expectedName = requiredValue(
    environment,
    'SEED_EXPECTED_DATABASE_NAME',
  );
  const expectedUser = requiredValue(
    environment,
    'SEED_EXPECTED_DATABASE_USER',
  );

  let connection: URL;
  let databaseName: string;
  let databaseUser: string;
  let hasPassword: boolean;
  try {
    connection = new URL(connectionString);
    databaseName = decodeURIComponent(connection.pathname.replace(/^\/+/, ''));
    databaseUser = decodeURIComponent(connection.username);
    hasPassword = Boolean(decodeURIComponent(connection.password));
  } catch {
    throw new SeedSafetyError(
      'Seed refused: DATABASE_URL is not a valid PostgreSQL connection URL.',
    );
  }

  if (
    connection.protocol !== 'postgres:' &&
    connection.protocol !== 'postgresql:'
  ) {
    throw new SeedSafetyError(
      'Seed refused: DATABASE_URL must use PostgreSQL.',
    );
  }

  const databaseHost = connection.hostname.toLowerCase();
  const databasePort = Number(connection.port || '5432');
  if (!databaseUser || !hasPassword) {
    throw new SeedSafetyError(
      'Seed refused: DATABASE_URL must include a database user and password.',
    );
  }

  if (
    databaseHost !== expectedHost ||
    databaseName !== expectedName ||
    databaseUser !== expectedUser
  ) {
    throw new SeedSafetyError(
      'Seed refused: DATABASE_URL does not match the explicitly expected database host, name, and user.',
    );
  }

  if (databasePort !== 5432) {
    throw new SeedSafetyError(
      'Seed refused: the database port does not match the expected PostgreSQL port.',
    );
  }

  if (seedEnvironment === 'development' && expectedHost !== 'db') {
    throw new SeedSafetyError(
      'Seed refused: development seeding is permitted only for the local Compose database host db.',
    );
  }

  if (
    seedEnvironment === 'demo' &&
    (!expectedHost.endsWith('.neon.tech') ||
      expectedHost === 'db' ||
      expectedName !== 'miracleshine_demo')
  ) {
    throw new SeedSafetyError(
      'Seed refused: demo seeding requires the explicitly configured Neon demo host and database name miracleshine_demo.',
    );
  }

  return {
    connectionString,
    databaseHost,
    databaseName,
    databaseUser,
    databasePort,
  };
}

export function resolveSeedPassword(
  seedEnvironment: SeedEnvironment,
  environment: NodeJS.ProcessEnv = process.env,
): string {
  const variable =
    seedEnvironment === 'development'
      ? 'DEV_SEED_PASSWORD'
      : 'DEMO_SEED_PASSWORD';
  const password = requiredValue(environment, variable);
  const byteLength = Buffer.byteLength(password, 'utf8');

  if (byteLength < 12 || byteLength > 72) {
    throw new SeedSafetyError(
      `Seed refused: ${variable} must be between 12 and 72 UTF-8 bytes.`,
    );
  }

  return password;
}

export function assertConnectedDatabaseIdentity(
  target: SeedTarget,
  identity: ConnectedDatabaseIdentity,
): void {
  if (
    identity.databaseName !== target.databaseName ||
    identity.databaseUser !== target.databaseUser ||
    identity.serverPort !== target.databasePort
  ) {
    throw new SeedSafetyError(
      'Seed refused: the connected PostgreSQL database identity does not match the expected target.',
    );
  }
}
