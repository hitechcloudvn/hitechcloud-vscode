import { buildUrl, stripTrailingSlash } from './environment';
import { ApiError, NetworkError, extractErrorMessage } from './errors';
import { IDEMPOTENT_METHODS, backoffDelay, isRetryableStatus, parseRetryAfter } from './retry';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export const HTTP_METHODS: readonly HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

/** Credentials used for `Authorization: Bearer`. */
export type Credentials =
  | { readonly kind: 'pat'; readonly token: string }
  | { readonly kind: 'jwt'; readonly token: string; readonly refresh?: string | undefined };

export type Query = Readonly<Record<string, string | number | boolean | undefined>>;

export interface RequestOptions {
  readonly query?: Query;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
  /** Skip the Authorization header (login/refresh). */
  readonly anonymous?: boolean;
  /** Disable automatic retries (used for login so failed attempts are not multiplied). */
  readonly retry?: boolean;
}

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export interface ClientOptions {
  readonly baseUrl: string;
  readonly credentials?: Credentials | undefined;
  readonly userAgent?: string;
  /** Maximum number of retries after the first attempt. Default 3. */
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  /** Upper bound for a single wait, including Retry-After. Default 30 s. */
  readonly maxDelayMs?: number;
  readonly timeoutMs?: number;
  readonly fetch?: FetchLike;
  readonly sleep?: (ms: number) => Promise<void>;
  readonly random?: () => number;
  /** Called after a successful JWT refresh so the caller can persist the new tokens. */
  readonly onCredentialsChanged?: (credentials: Credentials) => void | Promise<void>;
}

export type LoginResult =
  | { readonly status: 'ok'; readonly credentials: Credentials & { kind: 'jwt' } }
  | { readonly status: 'mfa_required'; readonly message?: string | undefined };

const MFA_PATTERN = /mfa|2fa|two[\s_-]?factor|otp|verification[\s_-]?code|authenticator/i;

const defaultSleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Minimal, dependency-free client for the HiTechCloud User API.
 * It has no VS Code dependency so it can be unit tested and reused from Node scripts.
 */
export class HiTechCloudClient {
  readonly baseUrl: string;
  private credentials: Credentials | undefined;
  private refreshInFlight: Promise<boolean> | undefined;
  private readonly fetchImpl: FetchLike;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly random: () => number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly timeoutMs: number;
  private readonly userAgent: string;
  private readonly onCredentialsChanged: ClientOptions['onCredentialsChanged'];

  constructor(options: ClientOptions) {
    this.baseUrl = stripTrailingSlash(options.baseUrl);
    this.credentials = options.credentials;
    this.fetchImpl = options.fetch ?? ((input, init) => fetch(input, init));
    this.sleep = options.sleep ?? defaultSleep;
    this.random = options.random ?? Math.random;
    this.maxRetries = options.maxRetries ?? 3;
    this.baseDelayMs = options.baseDelayMs ?? 500;
    this.maxDelayMs = options.maxDelayMs ?? 30_000;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.userAgent = options.userAgent ?? 'hitechcloud-vscode';
    this.onCredentialsChanged = options.onCredentialsChanged;
  }

  get hasCredentials(): boolean {
    return this.credentials !== undefined;
  }

  setCredentials(credentials: Credentials | undefined): void {
    this.credentials = credentials;
  }

  get<T = unknown>(path: string, query?: Query, signal?: AbortSignal): Promise<T> {
    return this.request<T>('GET', path, { ...(query ? { query } : {}), ...(signal ? { signal } : {}) });
  }

  /** Sends a request, retrying 429/5xx per the retry policy and refreshing an expired JWT once. */
  async request<T = unknown>(method: HttpMethod, path: string, options: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options.query);
    const maxRetries = options.retry === false ? 0 : this.maxRetries;
    let refreshed = false;
    for (let attempt = 0; ; attempt++) {
      let response: Response;
      try {
        response = await this.send(method, url, options);
      } catch (error) {
        if (options.signal?.aborted === true) {
          throw error;
        }
        if (IDEMPOTENT_METHODS.has(method) && attempt < maxRetries) {
          await this.sleep(this.delay(attempt, undefined));
          continue;
        }
        throw new NetworkError(`Request to ${method} ${path} failed: ${describe(error)}`, { cause: error });
      }

      if (response.status === 401 && !refreshed && options.anonymous !== true && (await this.tryRefresh())) {
        refreshed = true;
        attempt--;
        continue;
      }

      if (isRetryableStatus(response.status, method) && attempt < maxRetries) {
        const retryAfter = parseRetryAfter(response.headers.get('retry-after'));
        await discard(response);
        await this.sleep(this.delay(attempt, retryAfter));
        continue;
      }

      const body = await readBody(response);
      if (!response.ok) {
        throw new ApiError(
          response.status,
          extractErrorMessage(body, `HTTP ${response.status} ${response.statusText}`.trim()),
          body,
          parseRetryAfter(response.headers.get('retry-after')),
        );
      }
      return body as T;
    }
  }

  /**
   * `POST /login`. When the server asks for a second factor, returns `mfa_required`;
   * call again with `code` (sent as both `code` and `mfa`, following the server response).
   */
  async login(username: string, password: string, code?: string): Promise<LoginResult> {
    const body: Record<string, string> = { username, password };
    if (code !== undefined) {
      body.code = code;
      body.mfa = code;
    }
    let result: unknown;
    try {
      result = await this.request('POST', '/login', { body, anonymous: true, retry: false });
    } catch (error) {
      if (error instanceof ApiError && code === undefined && looksLikeMfa(error.body)) {
        return { status: 'mfa_required', message: error.message };
      }
      throw error;
    }
    const tokens = readTokens(result);
    if (tokens) {
      const credentials = { kind: 'jwt', token: tokens.token, refresh: tokens.refresh } as const;
      this.credentials = credentials;
      return { status: 'ok', credentials };
    }
    if (looksLikeMfa(result)) {
      return { status: 'mfa_required', message: extractErrorMessage(result, '') || undefined };
    }
    throw new ApiError(200, extractErrorMessage(result, 'Login response did not contain a token'), result);
  }

  /** `POST /token` with the stored refresh token. Returns false when no refresh is possible. */
  async refresh(): Promise<boolean> {
    const current = this.credentials;
    if (current?.kind !== 'jwt' || current.refresh === undefined || current.refresh === '') {
      return false;
    }
    const result = await this.request('POST', '/token', {
      anonymous: true,
      query: { refresh_token: current.refresh },
      body: { refresh_token: current.refresh },
    });
    const tokens = readTokens(result);
    if (!tokens) {
      return false;
    }
    const next: Credentials = { kind: 'jwt', token: tokens.token, refresh: tokens.refresh ?? current.refresh };
    this.credentials = next;
    await this.onCredentialsChanged?.(next);
    return true;
  }

  /** Revokes a JWT session (best effort). Personal tokens are revoked on my.hitechcloud.vn. */
  async logout(): Promise<void> {
    const current = this.credentials;
    if (current?.kind === 'jwt') {
      const refresh = current.refresh;
      await this.request('POST', '/revoke', refresh ? { body: { refresh_token: refresh } } : {}).catch(() => undefined);
    }
    this.credentials = undefined;
  }

  private tryRefresh(): Promise<boolean> {
    this.refreshInFlight ??= this.refresh()
      .catch(() => false)
      .finally(() => {
        this.refreshInFlight = undefined;
      });
    return this.refreshInFlight;
  }

  private delay(attempt: number, retryAfterMs: number | undefined): number {
    if (retryAfterMs !== undefined) {
      return Math.min(retryAfterMs, this.maxDelayMs);
    }
    return backoffDelay(attempt, { baseDelayMs: this.baseDelayMs, maxDelayMs: this.maxDelayMs, random: this.random });
  }

  private async send(method: HttpMethod, url: string, options: RequestOptions): Promise<Response> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': this.userAgent,
    };
    if (options.anonymous !== true && this.credentials) {
      headers.Authorization = `Bearer ${this.credentials.token}`;
    }
    let body: string | undefined;
    if (options.body !== undefined && method !== 'GET') {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(options.body);
    }
    const timeout = AbortSignal.timeout(this.timeoutMs);
    const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
    return this.fetchImpl(url, { method, headers, ...(body !== undefined ? { body } : {}), signal });
  }
}

function readTokens(value: unknown): { token: string; refresh?: string } | undefined {
  if (value === null || typeof value !== 'object') {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  const token = record.token;
  if (typeof token !== 'string' || token === '') {
    return undefined;
  }
  const refresh = [record.refresh, record.refresh_token].find((item): item is string => typeof item === 'string' && item !== '');
  return refresh === undefined ? { token } : { token, refresh };
}

/** Heuristic: the server signals a second factor via a field name or message mentioning MFA/2FA/OTP. */
export function looksLikeMfa(value: unknown): boolean {
  if (typeof value === 'string') {
    return MFA_PATTERN.test(value);
  }
  if (value === null || typeof value !== 'object') {
    return false;
  }
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (MFA_PATTERN.test(key) && item !== false && item !== null && item !== 0) {
      return true;
    }
    if (typeof item === 'string' && MFA_PATTERN.test(item)) {
      return true;
    }
    if (Array.isArray(item) && item.some((entry) => typeof entry === 'string' && MFA_PATTERN.test(entry))) {
      return true;
    }
  }
  return false;
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (text === '') {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (response.ok) {
      throw new NetworkError(`Expected JSON from ${response.url || 'the API'} but received ${text.slice(0, 40)}…`);
    }
    return text;
  }
}

async function discard(response: Response): Promise<void> {
  try {
    await response.arrayBuffer();
  } catch {
    // Ignore body read failures while retrying.
  }
}

function describe(error: unknown): string {
  if (error instanceof Error) {
    if (error.name === 'TimeoutError') {
      return 'timed out';
    }
    const cause = (error as Error & { cause?: unknown }).cause;
    return cause instanceof Error ? `${error.message} (${cause.message})` : error.message;
  }
  return String(error);
}
