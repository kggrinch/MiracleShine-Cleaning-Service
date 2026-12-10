import { assertEnvironmentDatabaseUrl } from '../../../src/config/environment-database.js';

describe('assertEnvironmentDatabaseUrl', () => {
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
    [
      'production',
      'postgresql://demo:secret@ep-example.us-east-2.aws.neon.tech:5432/miracleshine_production?sslmode=require',
    ],
    [
      'production',
      'postgresql://demo:secret@ep-example-pooler.us-east-2.aws.neon.tech:5432/miracleshine_production?sslmode=require',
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
});
