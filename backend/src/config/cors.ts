export function resolveCorsOrigins(
  environment: string | undefined,
  configuredOrigins: string | undefined,
): string | string[] {
  if (environment === 'production') {
    if (
      !configuredOrigins?.trim() ||
      configuredOrigins.split(',').every((origin) => !origin.trim())
    ) {
      throw new Error(
        'CORS_ORIGIN is required in production and must contain explicit frontend origins.',
      );
    }

    return configuredOrigins.split(',').map((configuredOrigin) => {
      if (
        !configuredOrigin ||
        configuredOrigin !== configuredOrigin.trim() ||
        configuredOrigin.includes('*') ||
        configuredOrigin.includes('\\') ||
        !/^https?:\/\//i.test(configuredOrigin)
      ) {
        throw new Error(
          'CORS_ORIGIN entries must be explicit origins without whitespace or wildcards.',
        );
      }

      let origin: URL;
      try {
        origin = new URL(configuredOrigin);
      } catch {
        throw new Error('CORS_ORIGIN entries must be valid HTTP or HTTPS origins.');
      }

      if (origin.protocol !== 'http:' && origin.protocol !== 'https:') {
        throw new Error('CORS_ORIGIN entries must use HTTP or HTTPS.');
      }
      if (
        !origin.hostname ||
        origin.username ||
        origin.password ||
        origin.pathname !== '/' ||
        origin.search ||
        origin.hash ||
        configuredOrigin.includes('?') ||
        configuredOrigin.includes('#')
      ) {
        throw new Error(
          'CORS_ORIGIN entries must contain only an origin, without credentials, paths, queries, or fragments.',
        );
      }

      return origin.origin;
    });
  }

  const origins = configuredOrigins
    ?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  return origins?.length ? origins : '*';
}
