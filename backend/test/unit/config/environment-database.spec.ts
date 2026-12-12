import { assertEnvironmentDatabaseUrl } from '../../../src/config/environment-database.js';

describe('assertEnvironmentDatabaseUrl', () => {
  const originalApprovedHost = process.env.NEON_ALLOWED_HOST;

  afterEach(() => {
    if (originalApprovedHost === undefined) {
      delete process.env.NEON_ALLOWED_HOST;
    } else {
      process.env.NEON_ALLOWED_HOST = originalApprovedHost;
    }
  });

  it.each([
    [
      'development',
      'postgresql://demo:secret@localhost:5432/miracleshine_development?schema=public',
    ],
    [
      'development',
      'postgresql://demo:secret@host.docker.internal:5432/miracleshine_development?schema=public',
    ],
    [
      'demonstration',
      'postgresql://demo:secret@localhost:5432/miracleshine_demonstration?schema=public',
    ],
    [
      'demonstration',
      'postgresql://demo:secret@host.docker.internal:5432/miracleshine_demonstration?schema=public',
    ],
    [
      'production',
      'postgresql://demo:secret@localhost:5432/miracleshine_production?schema=public',
    ],
  ])('accepts the configured %s database', (environment, url) => {
    expect(() =>
      assertEnvironmentDatabaseUrl(url, environment),
    ).not.toThrow();
  });

  it.each([
    [undefined, 'postgresql://demo:secret@localhost:5432/miracleshine_development'],
    ['unknown', 'postgresql://demo:secret@localhost:5432/miracleshine_development'],
    ['development', undefined],
    ['development', 'not-a-database-url'],
    ['development', 'mysql://demo:secret@localhost:5432/miracleshine_development'],
    ['development', 'postgresql://demo:secret@localhost:5432/miracleshine_demonstration'],
    ['demonstration', 'postgresql://demo:secret@other-host:5432/miracleshine_demonstration'],
    ['demonstration', 'postgresql://demo:secret@localhost:5433/miracleshine_demonstration'],
    ['production', 'postgresql://demo:secret@localhost:5433/miracleshine_production'],
    ['production', 'postgresql://demo:secret@ep-example.us-east-2.aws.neon.tech:5432/miracleshine_development?sslmode=require'],
    ['production', 'postgresql://demo:secret@ep-example.us-east-2.aws.neon.tech:5432/miracleshine_demonstration?sslmode=require'],
    ['production', 'postgresql://demo:secret@example.com:5432/miracleshine_production?sslmode=require'],
    ['production', 'postgresql://demo:secret@ep-example.us-east-2.aws.neon.tech:5432/miracleshine_production'],
  ])('rejects an unsafe or invalid connection', (environment, url) => {
    expect(() =>
      assertEnvironmentDatabaseUrl(url, environment),
    ).toThrow();
  });

  it.each([
    [
      'ep-example-pooler.us-east-2.aws.neon.tech',
      'ep-example-pooler.us-east-2.aws.neon.tech',
    ],
    [
      'ep-example.us-east-2.aws.neon.tech',
      'ep-example-pooler.us-east-2.aws.neon.tech,ep-example.us-east-2.aws.neon.tech',
    ],
  ])('accepts explicitly approved Neon hosts', (hostname, approvedHosts) => {
    process.env.NEON_ALLOWED_HOST = approvedHosts;
    expect(() =>
      assertEnvironmentDatabaseUrl(
        `postgresql://demo:secret@${hostname}:5432/miracleshine_production?sslmode=require`,
        'production',
      ),
    ).not.toThrow();
  });

  it('rejects a Neon host when NEON_ALLOWED_HOST is missing', () => {
    delete process.env.NEON_ALLOWED_HOST;
    expect(() =>
      assertEnvironmentDatabaseUrl(
        'postgresql://demo:secret@ep-example.us-east-2.aws.neon.tech:5432/miracleshine_production?sslmode=require',
        'production',
      ),
    ).toThrow('NEON_ALLOWED_HOST');
  });

  it.each([
    'https://ep-example.us-east-2.aws.neon.tech',
    'ep-example.us-east-2.aws.neon.tech.evil',
    'not-a-neon-host',
    `ep-${'a'.repeat(70)}.us-east-2.aws.neon.tech`,
  ])('rejects malformed approved Neon host configuration: %s', (approvedHost) => {
    process.env.NEON_ALLOWED_HOST = approvedHost;
    expect(() =>
      assertEnvironmentDatabaseUrl(
        'postgresql://demo:secret@ep-example.us-east-2.aws.neon.tech:5432/miracleshine_production?sslmode=require',
        'production',
      ),
    ).toThrow('NEON_ALLOWED_HOST');
  });

  it('rejects an otherwise valid but unapproved Neon hostname', () => {
    process.env.NEON_ALLOWED_HOST =
      'ep-other.us-east-2.aws.neon.tech';
    expect(() =>
      assertEnvironmentDatabaseUrl(
        'postgresql://demo:secret@ep-example.us-east-2.aws.neon.tech:5432/miracleshine_production?sslmode=require',
        'production',
      ),
    ).toThrow('does not match an approved');
  });

  it.each(['miracleshine_development', 'miracleshine_demonstration'])(
    'rejects the %s database in production even on the approved host',
    (database) => {
      process.env.NEON_ALLOWED_HOST =
        'ep-example.us-east-2.aws.neon.tech';
      expect(() =>
        assertEnvironmentDatabaseUrl(
          `postgresql://demo:secret@ep-example.us-east-2.aws.neon.tech:5432/${database}?sslmode=require`,
          'production',
        ),
      ).toThrow('miracleshine_production');
    },
  );
});
