import * as vscode from 'vscode';
import { type DnsZone, type Domain, parseNameservers } from '../api';
import type { Session } from '../session';
import { showError } from '../ui/errors';
import type { Node } from '../views/base';
import { type RecordNodeData, domainName } from '../views/providers';

const RECORD_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SRV', 'CAA'] as const;

export function registerResourceCommands(session: Session, refreshDns: () => void): vscode.Disposable[] {
  return [
    vscode.commands.registerCommand('hitechcloud.domain.showNameservers', (node?: Node) => showNameservers(session, node)),
    vscode.commands.registerCommand('hitechcloud.dns.addRecord', async (node?: Node) => {
      if (await addRecord(session, node)) refreshDns();
    }),
    vscode.commands.registerCommand('hitechcloud.dns.deleteRecord', async (node?: Node) => {
      if (await deleteRecord(session, node)) refreshDns();
    }),
  ];
}

async function showNameservers(session: Session, node: Node | undefined): Promise<void> {
  const domain = node?.data as Domain | undefined;
  if (!domain) {
    return;
  }
  try {
    const body = await session.client.get(`/domain/${encodeURIComponent(domain.id)}/ns`);
    const nameservers = parseNameservers(body);
    const name = domainName(domain);
    if (nameservers.length === 0) {
      await vscode.window.showInformationMessage(vscode.l10n.t('No nameservers returned for {0}.', name));
      return;
    }
    const copy = vscode.l10n.t('Copy');
    const choice = await vscode.window.showInformationMessage(
      vscode.l10n.t('Nameservers of {0}', name),
      { modal: true, detail: nameservers.join('\n') },
      copy,
    );
    if (choice === copy) {
      await vscode.env.clipboard.writeText(nameservers.join('\n'));
    }
  } catch (error) {
    await showError(error, session.baseUrl);
  }
}

async function addRecord(session: Session, node: Node | undefined): Promise<boolean> {
  const zone = node?.data as DnsZone | undefined;
  if (!zone) {
    return false;
  }
  const zoneName = zone.name ?? zone.domain_id;
  const type = await vscode.window.showQuickPick([...RECORD_TYPES], { title: vscode.l10n.t('Add DNS record to {0} (1/4): type', zoneName) });
  if (type === undefined) return false;
  const name = await vscode.window.showInputBox({
    title: vscode.l10n.t('Add DNS record to {0} (2/4): name', zoneName),
    prompt: vscode.l10n.t('Host name, e.g. "www" or "@" for the zone apex.'),
    value: '@',
    ignoreFocusOut: true,
  });
  if (name === undefined) return false;
  const content = await vscode.window.showInputBox({
    title: vscode.l10n.t('Add DNS record to {0} (3/4): content', zoneName),
    prompt: vscode.l10n.t('Record value, e.g. an IP address or target host.'),
    ignoreFocusOut: true,
    validateInput: (value) => (value.trim() === '' ? vscode.l10n.t('The value cannot be empty.') : undefined),
  });
  if (content === undefined) return false;
  const ttlText = await vscode.window.showInputBox({
    title: vscode.l10n.t('Add DNS record to {0} (4/4): TTL', zoneName),
    value: '3600',
    ignoreFocusOut: true,
    validateInput: (value) => (/^\d+$/.test(value.trim()) ? undefined : vscode.l10n.t('Enter a number of seconds.')),
  });
  if (ttlText === undefined) return false;

  const body: Record<string, string | number> = { name: name.trim(), type, content: content.trim(), ttl: Number(ttlText.trim()) };
  if (type === 'MX' || type === 'SRV') {
    const priority = await vscode.window.showInputBox({ title: vscode.l10n.t('Priority'), value: '10', ignoreFocusOut: true });
    if (priority === undefined) return false;
    body.priority = Number(priority) || 0;
  }

  const confirm = vscode.l10n.t('Add record');
  const choice = await vscode.window.showWarningMessage(
    vscode.l10n.t('Add this DNS record to {0}?', zoneName),
    { modal: true, detail: `${String(body.name)} ${type} ${String(body.content)} (TTL ${String(body.ttl)})` },
    confirm,
  );
  if (choice !== confirm) return false;
  try {
    await session.client.request('POST', `/service/${encodeURIComponent(zone.service_id)}/dns/${encodeURIComponent(zone.domain_id)}/records`, { body });
    await vscode.window.showInformationMessage(vscode.l10n.t('DNS record added.'));
    return true;
  } catch (error) {
    await showError(error, session.baseUrl);
    return false;
  }
}

async function deleteRecord(session: Session, node: Node | undefined): Promise<boolean> {
  const data = node?.data as RecordNodeData | undefined;
  if (!data) {
    return false;
  }
  const { zone, record } = data;
  const confirm = vscode.l10n.t('Delete record');
  const choice = await vscode.window.showWarningMessage(
    vscode.l10n.t('Delete this DNS record from {0}? This cannot be undone.', zone.name ?? zone.domain_id),
    { modal: true, detail: typeof node?.label === 'string' ? `${node.label}  ${String(node.description ?? '')}` : record.id },
    confirm,
  );
  if (choice !== confirm) return false;
  try {
    await session.client.request(
      'DELETE',
      `/service/${encodeURIComponent(zone.service_id)}/dns/${encodeURIComponent(zone.domain_id)}/records/${encodeURIComponent(record.id)}`,
    );
    await vscode.window.showInformationMessage(vscode.l10n.t('DNS record deleted.'));
    return true;
  } catch (error) {
    await showError(error, session.baseUrl);
    return false;
  }
}
