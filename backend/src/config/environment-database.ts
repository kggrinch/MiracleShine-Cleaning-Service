const DATABASE_TARGETS = {
  development: {
    database: 'miracleshine_development',
    hosts: new Set([
      'localhost',
      '127.0.0.1',
      '::1',
      'host.docker.internal',
    ]),
    port: '5432',
  },
  demonstration: {
    database: 'miracleshine_demonstration',
    hosts: new Set([
      'localhost',
      '127.0.0.1',
      '::1',
      'host.docker.internal',
    ]),
    port: '5432',
  },
  production: {
    database: 'miracleshine_production',
    hosts: new Set(['localhost', '127.0.0.1', '::1']),
    port: '5432',
  },
} as const;

type Environment = keyof typeof DATABASE_TARGETS;

function isValidNeonHostname(hostname: string): boolean {
  const labels = hostname.split('.');
  const projectLabel = labels[0];
  const regionLabels = labels.slice(1, -3);
  const validDnsLabel = (label: string) =>
    label.length <= 63 &&
    /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label);

  return (
    hostname.length <= 253 &&
    labels.length >= 5 &&
    labels.slice(-3).join('.') === 'aws.neon.tech' &&
    projectLabel.length <= 63 &&
    /^ep-[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(projectLabel) &&
    regionLabels.length > 0 &&
    regionLabels.every(validDnsLabel)
  );
}

function isEnvironment(value: string | undefined): value is Environment {
  return (
    value === 'development' ||
    value === 'demonstration' ||
    value === 'production'
  );
}

export function assertEnvironmentDatabaseUrl(
  value: string | undefined,
  environment: string | undefined,
): asserts value is string {
  if (!isEnvironment(environment)) {
    throw new Error(
      'MIRACLESHINE_ENV must explicitly select development, demonstration, or production.',
    );
  }

  if (!value) {
    throw new Error(`DATABASE_URL is required for ${environment}.`);
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL.');
  }

  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    throw new Error('DATABASE_URL must use PostgreSQL.');
  }

  const target = DATABASE_TARGETS[environment];
  let databaseName: string;
  try {
    databaseName = decodeURIComponent(url.pathname.slice(1));
  } catch {
    throw new Error('DATABASE_URL must contain a valid database name.');
  }

  if (databaseName !== target.database) {
    throw new Error(
      `Refusing database connection: ${environment} must target ${target.database}.`,
    );
  }

  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const configuredNeonHosts = process.env.NEON_ALLOWED_HOST;
  const approvedNeonHosts =
    environment === 'production' && configuredNeonHosts !== undefined
      ? configuredNeonHosts.split(',').map((host) => host.trim().toLowerCase())
      : [];

  if (
    environment === 'production' &&
    approvedNeonHosts.some((host) => !isValidNeonHostname(host))
  ) {
    throw new Error(
      'NEON_ALLOWED_HOST must contain valid Neon PostgreSQL hostnames.',
    );
  }

  if (environment === 'production' && hostname.endsWith('.neon.tech')) {
    if (!isValidNeonHostname(hostname)) {
      throw new Error('DATABASE_URL must use a valid Neon PostgreSQL hostname.');
    }
    if (approvedNeonHosts.length === 0) {
      throw new Error(
        'NEON_ALLOWED_HOST must explicitly approve the production Neon hostname.',
      );
    }
    if (!approvedNeonHosts.includes(hostname)) {
      throw new Error(
        'DATABASE_URL hostname does not match an approved production Neon host.',
      );
    }
    if (url.port !== target.port) {
      throw new Error(
        'DATABASE_URL must use the configured production PostgreSQL port.',
      );
    }
    if (url.searchParams.get('sslmode') !== 'require') {
      throw new Error(
        'Neon production DATABASE_URL must require SSL with sslmode=require.',
      );
    }
  } else if (!target.hosts.has(hostname) || url.port !== target.port) {
    throw new Error(
      `DATABASE_URL must use the configured ${environment} PostgreSQL host and port.`,
    );
  }
}
