/** Error returned by the HiTechCloud User API (non-2xx HTTP status). */
export class ApiError extends Error {
  override readonly name = 'ApiError';

  constructor(
    readonly status: number,
    message: string,
    readonly body: unknown,
    readonly retryAfterMs?: number,
  ) {
    super(message);
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  get isRateLimited(): boolean {
    return this.status === 429;
  }
}

/** Network failure, timeout or an unparsable response. */
export class NetworkError extends Error {
  override readonly name = 'NetworkError';
}

/** Extracts a human readable message from typical User API error bodies. */
export function extractErrorMessage(body: unknown, fallback: string): string {
  if (typeof body === 'string') {
    const trimmed = body.trim();
    return trimmed !== '' && trimmed.length <= 300 && !trimmed.startsWith('<') ? trimmed : fallback;
  }
  if (body === null || typeof body !== 'object') {
    return fallback;
  }
  const record = body as Record<string, unknown>;
  for (const key of ['error', 'message', 'info', 'errors']) {
    const text = flattenMessage(record[key]);
    if (text !== undefined) {
      return text;
    }
  }
  return fallback;
}

function flattenMessage(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim() !== '') {
    return value.trim();
  }
  if (Array.isArray(value)) {
    const parts = value.filter((item): item is string => typeof item === 'string' && item.trim() !== '');
    return parts.length > 0 ? parts.join('; ') : undefined;
  }
  return undefined;
}
