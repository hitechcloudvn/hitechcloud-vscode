import { describe, expect, it } from 'vitest';
import { buildClientConfig, mergeWorkspaceMcpConfig } from '../../src/mcp/config';

const url = 'https://mcp.hitechcloud.vn/mcp';

describe('buildClientConfig', () => {
  it('builds client specific configs', () => {
    expect(JSON.parse(buildClientConfig('cursor', { url }))).toEqual({ mcpServers: { hitechcloud: { url } } });
    expect(JSON.parse(buildClientConfig('windsurf', { url }))).toEqual({ mcpServers: { hitechcloud: { serverUrl: url } } });
    expect(JSON.parse(buildClientConfig('vscode', { url }))).toEqual({ servers: { hitechcloud: { type: 'http', url } } });
    expect(buildClientConfig('claude-code', { url })).toBe(`claude mcp add --transport http hitechcloud ${url}`);
    expect(buildClientConfig('claude-desktop', { url })).toBe(url);
  });

  it('only ever uses a token placeholder', () => {
    const text = buildClientConfig('cursor', { url, withTokenPlaceholder: true });
    expect(JSON.parse(text)).toEqual({ mcpServers: { hitechcloud: { url, headers: { Authorization: 'Bearer hbuat_…' } } } });
  });
});

describe('mergeWorkspaceMcpConfig', () => {
  it('creates a new document', () => {
    const result = mergeWorkspaceMcpConfig(undefined, { url });
    expect(result.status).toBe('added');
    expect(result.status !== 'invalid' && JSON.parse(result.text)).toEqual({ servers: { hitechcloud: { type: 'http', url } } });
  });

  it('preserves other servers and inputs', () => {
    const existing = JSON.stringify({ inputs: [{ id: 'x' }], servers: { other: { type: 'stdio', command: 'x' } } });
    const result = mergeWorkspaceMcpConfig(existing, { url });
    expect(result.status).toBe('added');
    const parsed = result.status === 'invalid' ? {} : (JSON.parse(result.text) as Record<string, unknown>);
    expect(parsed).toEqual({ inputs: [{ id: 'x' }], servers: { other: { type: 'stdio', command: 'x' }, hitechcloud: { type: 'http', url } } });
  });

  it('reports unchanged and updated', () => {
    const current = JSON.stringify({ servers: { hitechcloud: { type: 'http', url } } });
    expect(mergeWorkspaceMcpConfig(current, { url }).status).toBe('unchanged');
    expect(mergeWorkspaceMcpConfig(current, { url: 'https://example.test/mcp' }).status).toBe('updated');
  });

  it('refuses JSON with comments or wrong shapes', () => {
    expect(mergeWorkspaceMcpConfig('// comment\n{}', { url }).status).toBe('invalid');
    expect(mergeWorkspaceMcpConfig('[]', { url }).status).toBe('invalid');
    expect(mergeWorkspaceMcpConfig('{"servers": []}', { url }).status).toBe('invalid');
  });
});
