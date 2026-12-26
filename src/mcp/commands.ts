import * as vscode from 'vscode';
import { type McpClientKind, buildClientConfig, mergeWorkspaceMcpConfig } from './config';
import { mcpUrl } from './provider';

export function registerMcpCommands(): vscode.Disposable[] {
  return [
    vscode.commands.registerCommand('hitechcloud.mcp.addToWorkspace', addToWorkspace),
    vscode.commands.registerCommand('hitechcloud.mcp.copyConfig', copyConfig),
  ];
}

async function addToWorkspace(): Promise<void> {
  const folders = vscode.workspace.workspaceFolders ?? [];
  const folder = folders.length > 1 ? await vscode.window.showWorkspaceFolderPick() : folders[0];
  if (!folder) {
    await vscode.window.showWarningMessage(vscode.l10n.t('Open a folder first to add .vscode/mcp.json.'));
    return;
  }
  const uri = vscode.Uri.joinPath(folder.uri, '.vscode', 'mcp.json');
  let existing: string | undefined;
  try {
    existing = new TextDecoder().decode(await vscode.workspace.fs.readFile(uri));
  } catch {
    existing = undefined;
  }
  // The file is shared with the workspace: never write a token into it. VS Code handles OAuth.
  const result = mergeWorkspaceMcpConfig(existing, { url: mcpUrl() });
  if (result.status === 'invalid') {
    await vscode.window.showErrorMessage(
      vscode.l10n.t('.vscode/mcp.json could not be parsed as plain JSON (comments are not supported for automatic edits). Add the "hitechcloud" server manually.'),
    );
    await vscode.window.showTextDocument(uri);
    return;
  }
  if (result.status !== 'unchanged') {
    await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(result.text));
  }
  await vscode.window.showTextDocument(uri);
  const message =
    result.status === 'unchanged'
      ? vscode.l10n.t('The HiTechCloud MCP server is already configured in .vscode/mcp.json.')
      : vscode.l10n.t('Added the HiTechCloud MCP server to .vscode/mcp.json. Start it from the editor and sign in when prompted.');
  await vscode.window.showInformationMessage(message);
}

interface ClientPick extends vscode.QuickPickItem {
  readonly kind_: McpClientKind;
}

async function copyConfig(): Promise<void> {
  const items: ClientPick[] = [
    { label: 'Cursor', description: '~/.cursor/mcp.json', kind_: 'cursor' },
    { label: 'Claude Desktop / claude.ai', description: vscode.l10n.t('Settings → Connectors → Add custom connector (URL)'), kind_: 'claude-desktop' },
    { label: 'Claude Code', description: vscode.l10n.t('terminal command'), kind_: 'claude-code' },
    { label: 'Windsurf', description: '~/.codeium/windsurf/mcp_config.json', kind_: 'windsurf' },
    { label: 'VS Code', description: 'mcp.json', kind_: 'vscode' },
  ];
  const client = await vscode.window.showQuickPick(items, { title: vscode.l10n.t('Copy MCP config for…') });
  if (!client) return;

  let withTokenPlaceholder = false;
  if (client.kind_ !== 'claude-desktop') {
    const oauth = vscode.l10n.t('OAuth (recommended)');
    const pat = vscode.l10n.t('Personal token header (placeholder)');
    const auth = await vscode.window.showQuickPick([oauth, pat], { title: vscode.l10n.t('Authentication') });
    if (auth === undefined) return;
    withTokenPlaceholder = auth === pat;
  }
  await vscode.env.clipboard.writeText(buildClientConfig(client.kind_, { url: mcpUrl(), withTokenPlaceholder }));
  const docs = vscode.l10n.t('Open guide');
  const choice = await vscode.window.showInformationMessage(
    withTokenPlaceholder
      ? vscode.l10n.t('Copied {0} config. Replace hbuat_… with your personal token from my.hitechcloud.vn → API & MCP.', client.label)
      : vscode.l10n.t('Copied {0} config to the clipboard.', client.label),
    docs,
  );
  if (choice === docs) {
    await vscode.env.openExternal(vscode.Uri.parse('https://developers.hitechcloud.vn/ket-noi-mcp'));
  }
}
