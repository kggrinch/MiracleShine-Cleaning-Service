import { resolveCorsOrigins } from '../../../src/config/cors.js';

describe('resolveCorsOrigins', () => {
  it('allows development without an explicit origin', () => {
    expect(resolveCorsOrigins('development', undefined)).toBe('*');
  });

  it('supports a comma-separated origin list in demonstration', () => {
    expect(
      resolveCorsOrigins(
        'demonstration',
        'https://demo.example.com, https://www.demo.example.com',
      ),
    ).toEqual([
      'https://demo.example.com',
      'https://www.demo.example.com',
    ]);
  });

  it('requires explicit origins in production', () => {
    expect(() => resolveCorsOrigins('production', undefined)).toThrow(
      'CORS_ORIGIN is required',
    );
  });

  it('rejects wildcard CORS in production', () => {
    expect(() => resolveCorsOrigins('production', '*')).toThrow(
      'CORS_ORIGIN must not contain a wildcard',
    );
  });

  it('allows explicit production origins', () => {
    expect(
      resolveCorsOrigins(
        'production',
        'https://example.com,https://www.example.com',
      ),
    ).toEqual(['https://example.com', 'https://www.example.com']);
  });
});
