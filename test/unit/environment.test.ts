import { describe, expect, it } from 'vitest';
import { ENVIRONMENTS, buildUrl, resolveBaseUrl } from '../../src/api';

describe('resolveBaseUrl', () => {
  it('defaults to production', () => {
    expect(resolveBaseUrl({})).toBe('https://api.hitechcloud.vn');
    expect(resolveBaseUrl({ environment: 'unknown' })).toBe(ENVIRONMENTS.production);
  });

  it('maps named environments', () => {
    expect(resolveBaseUrl({ environment: 'ote' })).toBe('https://ote.hitechcloud.vn');
    expect(resolveBaseUrl({ environment: 'legacy' })).toBe('https://my.hitechcloud.vn/api');
  });

  it('prefers override, then HITECHCLOUD_API_URL, and trims trailing slashes', () => {
    expect(resolveBaseUrl({ override: 'https://example.test/api/', envVar: 'https://other.test', environment: 'ote' })).toBe(
      'https://example.test/api',
    );
    expect(resolveBaseUrl({ override: '  ', envVar: 'https://my.hitechcloud.vn/api/', environment: 'ote' })).toBe(
      'https://my.hitechcloud.vn/api',
    );
  });

  it('rejects non-http protocols', () => {
    expect(() => resolveBaseUrl({ override: 'file:///etc/passwd' })).toThrow(/protocol/);
  });
});

describe('buildUrl', () => {
  it('adds a leading slash and keeps nested paths', () => {
    expect(buildUrl('https://api.hitechcloud.vn', 'service/1/dns')).toBe('https://api.hitechcloud.vn/service/1/dns');
  });

  it('does not strip paths that merely start with "api"', () => {
    expect(buildUrl('https://api.hitechcloud.vn', '/apikeys')).toBe('https://api.hitechcloud.vn/apikeys');
  });
});
