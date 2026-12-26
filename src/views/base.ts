import * as vscode from 'vscode';
import type { HiTechCloudClient } from '../api';
import type { Session } from '../session';
import { describeError, suggestsLegacyEndpoint } from '../ui/errors';

/** Tree node used by every HiTechCloud view. */
export class Node extends vscode.TreeItem {
  constructor(
    label: string,
    options: {
      readonly description?: string;
      readonly tooltip?: string | vscode.MarkdownString;
      readonly icon?: string;
      readonly contextValue?: string;
      readonly command?: vscode.Command;
      readonly collapsible?: boolean;
      readonly id?: string;
    } = {},
    readonly data?: unknown,
  ) {
    super(label, options.collapsible === true ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.None);
    if (options.description !== undefined) this.description = options.description;
    if (options.tooltip !== undefined) this.tooltip = options.tooltip;
    if (options.icon !== undefined) this.iconPath = new vscode.ThemeIcon(options.icon);
    if (options.contextValue !== undefined) this.contextValue = options.contextValue;
    if (options.command !== undefined) this.command = options.command;
    if (options.id !== undefined) this.id = options.id;
  }
}

export function openUrlCommand(url: string): vscode.Command {
  return { command: 'vscode.open', title: vscode.l10n.t('Open in browser'), arguments: [vscode.Uri.parse(url)] };
}

/**
 * Base provider: loads root items through the API, renders loading/empty/error states
 * and refreshes when the session or configuration changes.
 */
export abstract class ApiTreeProvider implements vscode.TreeDataProvider<Node>, vscode.Disposable {
  private readonly emitter = new vscode.EventEmitter<Node | undefined>();
  readonly onDidChangeTreeData = this.emitter.event;
  private readonly subscription: vscode.Disposable;

  constructor(protected readonly session: Session) {
    this.subscription = session.onDidChange(() => {
      this.refresh();
    });
  }

  refresh(node?: Node): void {
    this.emitter.fire(node);
  }

  getTreeItem(element: Node): vscode.TreeItem {
    return element;
  }

  async getChildren(element?: Node): Promise<Node[]> {
    if (!this.session.info.signedIn) {
      return [];
    }
    try {
      const nodes = element ? await this.loadChildren(element, this.session.client) : await this.loadRoot(this.session.client);
      return nodes.length > 0 ? nodes : [new Node(this.emptyLabel(), { icon: 'info' })];
    } catch (error) {
      return [errorNode(error, this.session.baseUrl)];
    }
  }

  dispose(): void {
    this.subscription.dispose();
    this.emitter.dispose();
  }

  protected abstract loadRoot(client: HiTechCloudClient): Promise<Node[]>;

  protected loadChildren(_element: Node, _client: HiTechCloudClient): Promise<Node[]> {
    return Promise.resolve([]);
  }

  protected emptyLabel(): string {
    return vscode.l10n.t('Nothing here yet.');
  }
}

export function errorNode(error: unknown, baseUrl: string): Node {
  const message = describeError(error);
  const legacy = suggestsLegacyEndpoint(error, baseUrl);
  const tooltip = new vscode.MarkdownString(
    legacy ? `${message}\n\n${vscode.l10n.t('Tip: until api.hitechcloud.vn is open, set "hitechcloud.environment" to "legacy".')}` : message,
  );
  return new Node(message, {
    icon: 'error',
    tooltip,
    contextValue: 'error',
    command: legacy
      ? { command: 'workbench.action.openSettings', title: vscode.l10n.t('Open settings'), arguments: ['hitechcloud.environment'] }
      : { command: 'hitechcloud.refresh', title: vscode.l10n.t('Refresh') },
  });
}

export function joinDefined(parts: readonly (string | undefined)[], separator = ' · '): string {
  return parts.filter((part): part is string => part !== undefined && part !== '').join(separator);
}
