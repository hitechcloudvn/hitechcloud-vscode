/** Named API environments. The User API paths are identical on every base URL. */
export const ENVIRONMENTS = {
  production: 'https://api.hitechcloud.vn/api',
  ote: 'https://ote.hitechcloud.vn/api',
  legacy: 'https://api.hitechcloud.vn/api',
} as const;

export type EnvironmentName = keyof typeof ENVIRONMENTS;

export const DEFAULT_ENVIRONMENT: EnvironmentName = 'production';

/** Customer portal used for "Open in browser" links (invoices, tickets, services). */
export const PORTAL_URL = 'https://my.hitechcloud.vn';

export const MCP_URL = 'https://mcp.hitechcloud.vn/mcp';

export const AI_HUB_API_URL = 'https://ai-hub.hitechcloud.vn/gateway/v1';

export function isEnvironmentName(value: unknown): value is EnvironmentName {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(ENVIRONMENTS, value);
}

export interface BaseUrlInputs {
  /** Explicit override (setting `hitechcloud.apiUrl`). Wins when non-empty. */
  readonly override?: string | undefined;
  /** Value of the `HITECHCLOUD_API_URL` environment variable. */
  readonly envVar?: string | undefined;
  /** Preset name (setting `hitechcloud.environment`). */
  readonly environment?: string | undefined;
}

/**
 * Resolves the User API base URL.
 * Precedence: explicit override > HITECHCLOUD_API_URL > named environment > production.
 * The result never ends with a slash.
 */
export function resolveBaseUrl(inputs: BaseUrlInputs): string {
  const explicit = [inputs.override, inputs.envVar].map((value) => value?.trim() ?? '').find((value) => value !== '');
  if (explicit !== undefined) {
    const url = new URL(explicit);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      throw new Error(`Unsupported API URL protocol: ${url.protocol}`);
    }
    return stripTrailingSlash(url.toString());
  }
  const name = isEnvironmentName(inputs.environment) ? inputs.environment : DEFAULT_ENVIRONMENT;
  return ENVIRONMENTS[name];
}

export function stripTrailingSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

/**
 * Joins a base URL and a User API path. A leading `/api` prefix (as used in the OpenAPI document)
 * is removed because every base URL above already points at the API root.
 */
export function buildUrl(baseUrl: string, path: string, query?: Readonly<Record<string, string | number | boolean | undefined>>): string {
  let normalized = path.trim();
  if (!normalized.startsWith('/')) {
    normalized = `/${normalized}`;
  }
  if (normalized === '/api' || normalized.startsWith('/api/')) {
    normalized = normalized.slice(4) || '/';
  }
  const url = new URL(stripTrailingSlash(baseUrl) + normalized);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}
