import { describe, expect, it } from 'vitest';
import { ENVIRONMENTS, buildUrl, parseRetryAfter, resolveBaseUrl } from '../../src/api';

describe('resolveBaseUrl', () => {
  it('defaults to production', () => {
    expect(resolveBaseUrl({})).toBe('https://api.hitechcloud.vn/api');
    expect(resolveBaseUrl({ environment: 'unknown' })).toBe(ENVIRONMENTS.production);
  });

  it('maps named environments', () => {
    expect(resolveBaseUrl({ environment: 'ote' })).toBe('https://ote.hitechcloud.vn/api');
    expect(resolveBaseUrl({ environment: 'legacy' })).toBe('https://api.hitechcloud.vn/api');
  });

  it('prefers override, then HITECHCLOUD_API_URL, and trims trailing slashes', () => {
    expect(resolveBaseUrl({ override: 'https://example.test/api/', envVar: 'https://other.test', environment: 'ote' })).toBe(
      'https://example.test/api',
    );
    expect(resolveBaseUrl({ override: '  ', envVar: 'https://api.hitechcloud.vn/api/', environment: 'ote' })).toBe(
      'https://api.hitechcloud.vn/api',
    );
  });

  it('rejects non-http protocols', () => {
    expect(() => resolveBaseUrl({ override: 'file:///etc/passwd' })).toThrow(/protocol/);
  });
});

describe('buildUrl', () => {
  it('adds a leading slash and keeps nested paths', () => {
    expect(buildUrl('https://api.hitechcloud.vn/api', 'service/1/dns')).toBe('https://api.hitechcloud.vn/api/service/1/dns');
  });

  it('does not strip paths that merely start with "api"', () => {
    expect(buildUrl('https://api.hitechcloud.vn/api', '/apikeys')).toBe('https://api.hitechcloud.vn/api/apikeys');
  });
});

describe('parseRetryAfter', () => {
  it('parses seconds and HTTP dates', () => {
    expect(parseRetryAfter('3')).toBe(3000);
    expect(parseRetryAfter('0.5')).toBe(500);
    const now = Date.parse('2026-12-27T00:00:00Z');
    expect(parseRetryAfter('Sun, 27 Dec 2026 00:00:10 GMT', now)).toBe(10_000);
  });

  it('ignores invalid values', () => {
    expect(parseRetryAfter(null)).toBeUndefined();
    expect(parseRetryAfter('soon')).toBeUndefined();
  });
});
