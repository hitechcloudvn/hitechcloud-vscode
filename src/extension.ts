import * as vscode from 'vscode';
import { registerAuthCommands } from './commands/auth';
import { registerCallApiCommand } from './commands/callApi';
import { registerResourceCommands } from './commands/resources';
import { registerMcpCommands } from './mcp/commands';
import { registerMcpProvider } from './mcp/provider';
import { Session } from './session';
import type { ApiTreeProvider } from './views/base';
import { AccountProvider, DnsProvider, DomainsProvider, InvoicesProvider, ServicesProvider, TicketsProvider } from './views/providers';

const DOCS = {
  vscode: 'https://developers.hitechcloud.vn/vscode',
  userApi: 'https://developers.hitechcloud.vn/user-api',
  mcp: 'https://developers.hitechcloud.vn/ket-noi-mcp',
} as const;

export interface HiTechCloudExtensionApi {
  readonly session: Session;
}

export async function activate(context: vscode.ExtensionContext): Promise<HiTechCloudExtensionApi> {
  const declared = (context.extension.packageJSON as { version?: unknown }).version;
  const version = typeof declared === 'string' ? declared : '0.0.0';
  const session = new Session(context.secrets, version);
  context.subscriptions.push(session);

  const providers: Record<string, ApiTreeProvider> = {
    'hitechcloud.account': new AccountProvider(session),
    'hitechcloud.services': new ServicesProvider(session),
    'hitechcloud.domains': new DomainsProvider(session),
    'hitechcloud.dns': new DnsProvider(session),
    'hitechcloud.invoices': new InvoicesProvider(session),
    'hitechcloud.tickets': new TicketsProvider(session),
  };
  for (const [viewId, provider] of Object.entries(providers)) {
    context.subscriptions.push(provider, vscode.window.createTreeView(viewId, { treeDataProvider: provider, showCollapseAll: viewId === 'hitechcloud.dns' }));
  }
  const dnsProvider = providers['hitechcloud.dns'];

  context.subscriptions.push(
    ...registerAuthCommands(session),
    ...registerResourceCommands(session, () => dnsProvider?.refresh()),
    ...registerMcpCommands(),
    registerCallApiCommand(session),
    registerMcpProvider(session, version),
    vscode.commands.registerCommand('hitechcloud.refresh', () => {
      for (const provider of Object.values(providers)) provider.refresh();
    }),
    vscode.commands.registerCommand('hitechcloud.openDocs', (target?: keyof typeof DOCS) =>
      vscode.env.openExternal(vscode.Uri.parse(DOCS[target ?? 'vscode'])),
    ),
  );

  await session.load();
  return { session };
}

export function deactivate(): void {
  // Disposables registered on the extension context are released by VS Code.
}
