import { describe, expect, it, vi } from 'vitest';
import { ApiError, type FetchLike, HiTechCloudClient, NetworkError } from '../../src/api';

interface Call {
  readonly url: string;
  readonly init: RequestInit;
}

function jsonResponse(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
}

function mockFetch(...responses: (Response | Error)[]): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const queue = [...responses];
  const fetch: FetchLike = (url, init) => {
    calls.push({ url, init });
    const next = queue.shift();
    if (next === undefined) {
      return Promise.reject(new Error('unexpected request'));
    }
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
  };
  return { fetch, calls };
}

function header(call: Call | undefined, name: string): string | undefined {
  return (call?.init.headers as Record<string, string> | undefined)?.[name];
}

function makeClient(fetch: FetchLike, extra: Partial<ConstructorParameters<typeof HiTechCloudClient>[0]> = {}) {
  const sleep = vi.fn((ms: number) => (ms >= 0 ? Promise.resolve() : Promise.reject(new Error('negative delay'))));
  const client = new HiTechCloudClient({
    baseUrl: 'https://api.hitechcloud.vn/api/',
    credentials: { kind: 'pat', token: 'hbuat_test' },
    fetch,
    sleep,
    random: () => 0.5,
    ...extra,
  });
  return { client, sleep };
}

describe('HiTechCloudClient URLs and headers', () => {
  it('joins base URL and path, strips the OpenAPI /api prefix and adds query', async () => {
    const { fetch, calls } = mockFetch(jsonResponse(200, { ok: 1 }), jsonResponse(200, {}));
    const { client } = makeClient(fetch);
    await client.get('/details');
    await client.get('/api/tickets', { page: 2, per_page: undefined });
    expect(calls[0]?.url).toBe('https://api.hitechcloud.vn/api/details');
    expect(calls[1]?.url).toBe('https://api.hitechcloud.vn/api/tickets?page=2');
  });

  it('sends the bearer token, user agent and JSON body', async () => {
    const { fetch, calls } = mockFetch(jsonResponse(200, {}));
    const { client } = makeClient(fetch, { userAgent: 'hitechcloud-test/1' });
    await client.request('POST', '/service/1/dns/2/records', { body: { name: 'www' } });
    expect(header(calls[0], 'Authorization')).toBe('Bearer hbuat_test');
    expect(header(calls[0], 'User-Agent')).toBe('hitechcloud-test/1');
    expect(header(calls[0], 'Content-Type')).toBe('application/json');
    expect(calls[0]?.init.body).toBe('{"name":"www"}');
  });

  it('omits Authorization for anonymous requests', async () => {
    const { fetch, calls } = mockFetch(jsonResponse(200, { token: 't', refresh: 'r' }));
    const { client } = makeClient(fetch);
    await client.login('user@example.com', 'secret');
    expect(header(calls[0], 'Authorization')).toBeUndefined();
  });
});

describe('retry policy', () => {
  it('retries 429 using Retry-After seconds', async () => {
    const { fetch, calls } = mockFetch(jsonResponse(429, { error: 'slow down' }, { 'retry-after': '2' }), jsonResponse(200, { services: [] }));
    const { client, sleep } = makeClient(fetch);
    await expect(client.get('/service')).resolves.toEqual({ services: [] });
    expect(calls).toHaveLength(2);
    expect(sleep).toHaveBeenCalledWith(2000);
  });

  it('caps Retry-After at maxDelayMs', async () => {
    const { fetch } = mockFetch(jsonResponse(503, {}, { 'retry-after': '120' }), jsonResponse(200, {}));
    const { client, sleep } = makeClient(fetch, { maxDelayMs: 5000 });
    await client.get('/details');
    expect(sleep).toHaveBeenCalledWith(5000);
  });

  it('uses exponential backoff with jitter when Retry-After is absent', async () => {
    const { fetch } = mockFetch(jsonResponse(503, {}), jsonResponse(503, {}), jsonResponse(200, {}));
    const { client, sleep } = makeClient(fetch, { baseDelayMs: 100 });
    await client.get('/details');
    // random() = 0.5 → delay = d/2 + d/4
    expect(sleep.mock.calls.map((args) => args[0])).toEqual([75, 150]);
  });

  it('gives up after maxRetries and throws ApiError with retryAfter', async () => {
    const { fetch, calls } = mockFetch(
      jsonResponse(429, {}, { 'retry-after': '1' }),
      jsonResponse(429, {}, { 'retry-after': '1' }),
      jsonResponse(429, { error: ['Too many requests'] }, { 'retry-after': '1' }),
    );
    const { client } = makeClient(fetch, { maxRetries: 2 });
    const error = await client.get('/details').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(429);
    expect((error as ApiError).message).toBe('Too many requests');
    expect((error as ApiError).retryAfterMs).toBe(1000);
    expect(calls).toHaveLength(3);
  });

  it('does not retry 503 for POST', async () => {
    const { fetch, calls } = mockFetch(jsonResponse(503, { error: 'maintenance' }));
    const { client } = makeClient(fetch);
    await expect(client.request('POST', '/tickets', { body: {} })).rejects.toBeInstanceOf(ApiError);
    expect(calls).toHaveLength(1);
  });

  it('retries network errors for GET then raises NetworkError', async () => {
    const { fetch, calls } = mockFetch(new TypeError('fetch failed'), new TypeError('fetch failed'));
    const { client } = makeClient(fetch, { maxRetries: 1 });
    await expect(client.get('/details')).rejects.toBeInstanceOf(NetworkError);
    expect(calls).toHaveLength(2);
  });
});

describe('JWT login and refresh', () => {
  it('logs in and stores token + refresh', async () => {
    const { fetch, calls } = mockFetch(jsonResponse(200, { token: 'jwt-1', refresh: 'r-1' }), jsonResponse(200, { client: {} }));
    const { client } = makeClient(fetch, { credentials: undefined });
    const result = await client.login('user@example.com', 'secret');
    expect(result).toEqual({ status: 'ok', credentials: { kind: 'jwt', token: 'jwt-1', refresh: 'r-1' } });
    await client.get('/details');
    expect(JSON.parse(calls[0]?.init.body as string)).toEqual({ username: 'user@example.com', password: 'secret' });
    expect(header(calls[1], 'Authorization')).toBe('Bearer jwt-1');
  });

  it('reports mfa_required and sends the code on the second attempt', async () => {
    const { fetch, calls } = mockFetch(
      jsonResponse(401, { error: ['Two-factor authentication code required'] }),
      jsonResponse(200, { token: 'jwt-2', refresh_token: 'r-2' }),
    );
    const { client } = makeClient(fetch, { credentials: undefined });
    const first = await client.login('user@example.com', 'secret');
    expect(first.status).toBe('mfa_required');
    const second = await client.login('user@example.com', 'secret', '123456');
    expect(second).toEqual({ status: 'ok', credentials: { kind: 'jwt', token: 'jwt-2', refresh: 'r-2' } });
    expect(JSON.parse(calls[1]?.init.body as string)).toMatchObject({ code: '123456', mfa: '123456' });
  });

  it('does not retry a rate-limited login', async () => {
    const { fetch, calls } = mockFetch(jsonResponse(429, { error: ['to_many_requests'] }));
    const { client } = makeClient(fetch, { credentials: undefined });
    await expect(client.login('user@example.com', 'secret')).rejects.toMatchObject({ status: 429 });
    expect(calls).toHaveLength(1);
  });

  it('throws ApiError for wrong credentials (no MFA hint)', async () => {
    const { fetch } = mockFetch(jsonResponse(401, { error: ['Invalid login details'] }));
    const { client } = makeClient(fetch, { credentials: undefined });
    await expect(client.login('user@example.com', 'bad')).rejects.toMatchObject({ status: 401, message: 'Invalid login details' });
  });

  it('refreshes once on 401 and persists the new tokens', async () => {
    const { fetch, calls } = mockFetch(
      jsonResponse(401, { error: 'expired' }),
      jsonResponse(200, { token: 'jwt-new', refresh: 'r-new' }),
      jsonResponse(200, { services: [] }),
    );
    const onCredentialsChanged = vi.fn();
    const { client } = makeClient(fetch, { credentials: { kind: 'jwt', token: 'jwt-old', refresh: 'r-old' }, onCredentialsChanged });
    await expect(client.get('/service')).resolves.toEqual({ services: [] });
    expect(calls[1]?.url).toBe('https://api.hitechcloud.vn/api/token?refresh_token=r-old');
    expect(header(calls[1], 'Authorization')).toBeUndefined();
    expect(header(calls[2], 'Authorization')).toBe('Bearer jwt-new');
    expect(onCredentialsChanged).toHaveBeenCalledWith({ kind: 'jwt', token: 'jwt-new', refresh: 'r-new' });
  });

  it('does not loop when refresh fails', async () => {
    const { fetch, calls } = mockFetch(jsonResponse(401, {}), jsonResponse(401, { error: 'bad refresh' }));
    const { client } = makeClient(fetch, { credentials: { kind: 'jwt', token: 'a', refresh: 'b' } });
    await expect(client.get('/details')).rejects.toMatchObject({ status: 401 });
    expect(calls).toHaveLength(2);
  });

  it('does not try to refresh a personal token', async () => {
    const { fetch, calls } = mockFetch(jsonResponse(401, { error: 'invalid token' }));
    const { client } = makeClient(fetch);
    await expect(client.get('/details')).rejects.toBeInstanceOf(ApiError);
    expect(calls).toHaveLength(1);
  });
});
