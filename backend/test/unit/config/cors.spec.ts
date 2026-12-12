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
    expect(() => resolveCorsOrigins('production', ' , ')).toThrow(
      'CORS_ORIGIN is required',
    );
  });

  it.each([
    '*',
    'https://*.example.com',
    'https://example.com/path',
    'https://example.com?next=/',
    'https://example.com#fragment',
    'not a url',
    '/relative/path',
    'ftp://example.com',
    ' https://example.com',
    'https://example.com ',
    'https://example.com, https://other.example.com',
  ])('rejects invalid production origin configuration: %s', (value) => {
    expect(() => resolveCorsOrigins('production', value)).toThrow();
  });

  it('allows valid HTTPS and HTTP production origins', () => {
    expect(
      resolveCorsOrigins(
        'production',
        'https://example.com,https://www.example.com/,http://localhost:4173',
      ),
    ).toEqual([
      'https://example.com',
      'https://www.example.com',
      'http://localhost:4173',
    ]);
  });
});
