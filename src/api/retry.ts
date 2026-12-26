export const IDEMPOTENT_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD', 'OPTIONS', 'PUT', 'DELETE']);

/**
 * Parses a `Retry-After` header (delta seconds or HTTP date) into milliseconds.
 * Returns undefined when the header is missing or invalid.
 */
export function parseRetryAfter(header: string | null | undefined, now: number = Date.now()): number | undefined {
  if (header === null || header === undefined) {
    return undefined;
  }
  const value = header.trim();
  if (value === '') {
    return undefined;
  }
  if (/^\d+(\.\d+)?$/.test(value)) {
    return Math.round(Number(value) * 1000);
  }
  const date = Date.parse(value);
  if (Number.isNaN(date)) {
    return undefined;
  }
  return Math.max(0, date - now);
}

export interface BackoffOptions {
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
  /** Returns a number in [0, 1). Injected for deterministic tests. */
  readonly random: () => number;
}

/** Exponential backoff with jitter on the upper half: delay in [d/2, d]. */
export function backoffDelay(attempt: number, options: BackoffOptions): number {
  const exp = Math.min(options.maxDelayMs, options.baseDelayMs * 2 ** attempt);
  return Math.round(exp / 2 + (exp / 2) * options.random());
}

/**
 * Decides whether a response status is retryable for a method.
 * 429 is always retryable (the request was rejected before processing);
 * 502/503/504 only for idempotent methods.
 */
export function isRetryableStatus(status: number, method: string): boolean {
  if (status === 429) {
    return true;
  }
  return (status === 502 || status === 503 || status === 504) && IDEMPOTENT_METHODS.has(method);
}
