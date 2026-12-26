/** Pure helpers that build MCP client configuration snippets. Never embed real tokens. */

export const MCP_SERVER_NAME = 'hitechcloud';

export const TOKEN_PLACEHOLDER = 'Bearer hbuat_…';

export type McpClientKind = 'vscode' | 'cursor' | 'windsurf' | 'claude-code' | 'claude-desktop';

export interface McpConfigOptions {
  readonly url: string;
  /** Adds an Authorization header with a placeholder personal token. */
  readonly withTokenPlaceholder?: boolean;
}

function headers(options: McpConfigOptions): { headers?: Record<string, string> } {
  return options.withTokenPlaceholder === true ? { headers: { Authorization: TOKEN_PLACEHOLDER } } : {};
}

export function vscodeServerEntry(options: McpConfigOptions): Record<string, unknown> {
  return { type: 'http', url: options.url, ...headers(options) };
}

/** Text to put on the clipboard for a given client. */
export function buildClientConfig(kind: McpClientKind, options: McpConfigOptions): string {
  switch (kind) {
    case 'vscode':
      return pretty({ servers: { [MCP_SERVER_NAME]: vscodeServerEntry(options) } });
    case 'cursor':
      return pretty({ mcpServers: { [MCP_SERVER_NAME]: { url: options.url, ...headers(options) } } });
    case 'windsurf':
      return pretty({ mcpServers: { [MCP_SERVER_NAME]: { serverUrl: options.url, ...headers(options) } } });
    case 'claude-code': {
      const header = options.withTokenPlaceholder === true ? ` --header "Authorization: ${TOKEN_PLACEHOLDER}"` : '';
      return `claude mcp add --transport http ${MCP_SERVER_NAME} ${options.url}${header}`;
    }
    case 'claude-desktop':
      // Remote servers are added through Settings → Connectors → Add custom connector.
      return options.url;
  }
}

export type MergeResult =
  | { readonly status: 'added' | 'updated' | 'unchanged'; readonly text: string }
  | { readonly status: 'invalid'; readonly reason: string };

/**
 * Adds or updates the `hitechcloud` entry in a `.vscode/mcp.json` document.
 * Other servers and top-level keys (e.g. `inputs`) are preserved. JSON with comments is not rewritten.
 */
export function mergeWorkspaceMcpConfig(existing: string | undefined, options: McpConfigOptions): MergeResult {
  const entry = vscodeServerEntry(options);
  if (existing === undefined || existing.trim() === '') {
    return { status: 'added', text: pretty({ servers: { [MCP_SERVER_NAME]: entry } }) };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(existing);
  } catch {
    return { status: 'invalid', reason: 'not-json' };
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { status: 'invalid', reason: 'not-object' };
  }
  const document = parsed as Record<string, unknown>;
  const rawServers = document.servers;
  if (rawServers !== undefined && (rawServers === null || typeof rawServers !== 'object' || Array.isArray(rawServers))) {
    return { status: 'invalid', reason: 'servers-not-object' };
  }
  const servers = { ...((rawServers ?? {}) as Record<string, unknown>) };
  const previous = servers[MCP_SERVER_NAME];
  if (previous !== undefined && JSON.stringify(previous) === JSON.stringify(entry)) {
    return { status: 'unchanged', text: existing };
  }
  servers[MCP_SERVER_NAME] = entry;
  return { status: previous === undefined ? 'added' : 'updated', text: pretty({ ...document, servers }) };
}

function pretty(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}
