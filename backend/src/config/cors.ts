export function resolveCorsOrigins(
  environment: string | undefined,
  configuredOrigins: string | undefined,
): string | string[] {
  const origins = configuredOrigins
    ?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (environment === 'production') {
    if (!origins?.length) {
      throw new Error(
        'CORS_ORIGIN is required in production and must contain explicit frontend origins.',
      );
    }
    if (origins.includes('*')) {
      throw new Error('CORS_ORIGIN must not contain a wildcard in production.');
    }
  }

  return environment === 'production'
    ? origins!
    : origins?.length
      ? origins
      : '*';
}
