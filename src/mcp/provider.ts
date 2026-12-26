import * as vscode from 'vscode';
import { MCP_URL } from '../api';
import type { Session } from '../session';

export const MCP_PROVIDER_ID = 'hitechcloud.mcp';

export function mcpUrl(): string {
  const configured = vscode.workspace.getConfiguration('hitechcloud').get<string>('mcp.url')?.trim();
  return configured !== undefined && configured !== '' ? configured : MCP_URL;
}

/**
 * Registers the customer MCP server with VS Code (Copilot agent mode).
 * By default VS Code performs OAuth 2.1 against the server. When
 * `hitechcloud.mcp.usePersonalToken` is on and a personal token is stored,
 * the token is sent as the Authorization header instead.
 * Discovery is non-interactive, as required by the API.
 */
export function registerMcpProvider(session: Session, version: string): vscode.Disposable {
  // The API is available from VS Code 1.101; guard for forks that do not implement it.
  const lm = (vscode as Partial<typeof vscode>).lm;
  if (typeof lm?.registerMcpServerDefinitionProvider !== 'function') {
    return new vscode.Disposable(() => undefined);
  }
  const emitter = new vscode.EventEmitter<void>();
  const fire = (): void => {
    emitter.fire();
  };
  const provider: vscode.McpServerDefinitionProvider<vscode.McpHttpServerDefinition> = {
    onDidChangeMcpServerDefinitions: emitter.event,
    provideMcpServerDefinitions: () => {
      const config = vscode.workspace.getConfiguration('hitechcloud');
      if (!config.get<boolean>('mcp.enabled', true)) {
        return [];
      }
      const headers: Record<string, string> = {};
      const token = session.personalToken;
      if (config.get<boolean>('mcp.usePersonalToken', false) && token !== undefined) {
        headers.Authorization = `Bearer ${token}`;
      }
      return [new vscode.McpHttpServerDefinition('HiTechCloud', vscode.Uri.parse(mcpUrl()), headers, version)];
    },
  };
  return vscode.Disposable.from(
    emitter,
    lm.registerMcpServerDefinitionProvider(MCP_PROVIDER_ID, provider),
    session.onDidChange(fire),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration('hitechcloud.mcp')) fire();
    }),
  );
}
