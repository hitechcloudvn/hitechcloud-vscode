import * as vscode from 'vscode';
import {
  type DnsRecord,
  type DnsZone,
  type Domain,
  type HiTechCloudClient,
  PORTAL_URL,
  formatRecordContent,
  parseBalance,
  parseDetails,
  parseDnsRecords,
  parseDnsZones,
  parseDomains,
  parseInvoices,
  parseServices,
  parseTickets,
} from '../api';
import { ApiTreeProvider, Node, joinDefined, openUrlCommand } from './base';

const enc = encodeURIComponent;

export class AccountProvider extends ApiTreeProvider {
  protected async loadRoot(client: HiTechCloudClient): Promise<Node[]> {
    const [detailsBody, balanceBody] = await Promise.all([client.get('/details'), client.get('/balance').catch(() => undefined)]);
    const details = parseDetails(detailsBody);
    const name = joinDefined([details.firstname, details.lastname], ' ');
    const nodes = [
      new Node(name || vscode.l10n.t('(no name)'), { icon: 'account', description: vscode.l10n.t('Name') }),
      new Node(details.email ?? '—', { icon: 'mail', description: vscode.l10n.t('Email') }),
    ];
    if (details.companyname) {
      nodes.push(new Node(details.companyname, { icon: 'organization', description: vscode.l10n.t('Company') }));
    }
    if (balanceBody !== undefined) {
      const balance = parseBalance(balanceBody);
      if (balance.acc_credit !== undefined) {
        nodes.push(new Node(joinDefined([String(balance.acc_credit), balance.currency], ' '), { icon: 'credit-card', description: vscode.l10n.t('Credit') }));
      }
    }
    nodes.push(new Node(vscode.l10n.t('Open my.hitechcloud.vn'), { icon: 'link-external', command: openUrlCommand(`${PORTAL_URL}/clientarea/`) }));
    return nodes;
  }
}

export class ServicesProvider extends ApiTreeProvider {
  protected async loadRoot(client: HiTechCloudClient): Promise<Node[]> {
    return parseServices(await client.get('/service')).map((service) => {
      const slug = service.category_url ?? '';
      const url = slug ? `${PORTAL_URL}/clientarea/services/${enc(slug)}/${enc(service.id)}/` : `${PORTAL_URL}/clientarea/services/`;
      return new Node(service.name ?? `#${service.id}`, {
        id: `service-${service.id}`,
        icon: statusIcon(service.status),
        description: joinDefined([service.domain, service.status]),
        tooltip: new vscode.MarkdownString(
          joinDefined(
            [
              `**${service.name ?? service.id}** (#${service.id})`,
              service.category,
              service.status && vscode.l10n.t('Status: {0}', service.status),
              service.billingcycle && vscode.l10n.t('Billing cycle: {0}', service.billingcycle),
              service.next_due && vscode.l10n.t('Next due: {0}', service.next_due),
              service.total && vscode.l10n.t('Amount: {0}', service.total),
            ],
            '\n\n',
          ),
        ),
        contextValue: 'service',
        command: openUrlCommand(url),
      }, service);
    });
  }

  protected override emptyLabel(): string {
    return vscode.l10n.t('No services.');
  }
}

export class DomainsProvider extends ApiTreeProvider {
  protected async loadRoot(client: HiTechCloudClient): Promise<Node[]> {
    return parseDomains(await client.get('/domain')).map((domain) => {
      const name = domainName(domain);
      return new Node(name, {
        id: `domain-${domain.id}`,
        icon: 'globe',
        description: joinDefined([domain.status, domain.expires ?? domain.next_due]),
        tooltip: joinDefined([name, domain.status, domain.expires && vscode.l10n.t('Expires: {0}', domain.expires)], '\n'),
        contextValue: 'domain',
        command: openUrlCommand(`${PORTAL_URL}/clientarea/domains/${enc(domain.id)}/${enc(name)}/`),
      }, domain);
    });
  }

  protected override emptyLabel(): string {
    return vscode.l10n.t('No domains.');
  }
}

export function domainName(domain: Domain): string {
  return domain.name ?? domain.domain ?? `#${domain.id}`;
}

export interface RecordNodeData {
  readonly zone: DnsZone;
  readonly record: DnsRecord;
}

export class DnsProvider extends ApiTreeProvider {
  protected async loadRoot(client: HiTechCloudClient): Promise<Node[]> {
    return parseDnsZones(await client.get('/dns')).map(
      (zone) =>
        new Node(zone.name ?? `#${zone.domain_id}`, {
          id: `zone-${zone.service_id}-${zone.domain_id}`,
          icon: 'symbol-namespace',
          collapsible: true,
          contextValue: 'dnsZone',
          tooltip: vscode.l10n.t('DNS zone {0} (service #{1})', zone.name ?? zone.domain_id, zone.service_id),
        }, zone),
    );
  }

  protected override async loadChildren(element: Node, client: HiTechCloudClient): Promise<Node[]> {
    const zone = element.data as DnsZone | undefined;
    if (!zone) {
      return [];
    }
    const records = parseDnsRecords(await client.get(`/service/${enc(zone.service_id)}/dns/${enc(zone.domain_id)}`));
    return records.map((record) => {
      const content = formatRecordContent(record.content);
      const data: RecordNodeData = { zone, record };
      return new Node(`${record.type ?? '?'}  ${record.name ?? '@'}`, {
        id: `record-${zone.service_id}-${zone.domain_id}-${record.id}`,
        icon: 'symbol-field',
        description: content,
        tooltip: joinDefined([`${record.name ?? '@'} ${record.type ?? ''} ${content}`, record.ttl !== undefined ? `TTL ${String(record.ttl)}` : undefined], '\n'),
        contextValue: 'dnsRecord',
      }, data);
    });
  }

  protected override emptyLabel(): string {
    return vscode.l10n.t('No DNS zones.');
  }
}

export class InvoicesProvider extends ApiTreeProvider {
  protected async loadRoot(client: HiTechCloudClient): Promise<Node[]> {
    return parseInvoices(await client.get('/invoice')).map(
      (invoice) =>
        new Node(invoice.number !== undefined && invoice.number !== '' ? invoice.number : `#${invoice.id}`, {
          id: `invoice-${invoice.id}`,
          icon: invoice.status?.toLowerCase() === 'paid' ? 'pass' : invoice.status?.toLowerCase() === 'unpaid' ? 'warning' : 'file',
          description: joinDefined([invoice.status, joinDefined([invoice.total, invoice.currency], ' '), invoice.duedate]),
          tooltip: vscode.l10n.t('Invoice #{0} — click to open on my.hitechcloud.vn', invoice.id),
          contextValue: 'invoice',
          command: openUrlCommand(`${PORTAL_URL}/clientarea/invoice/${enc(invoice.id)}/`),
        }, invoice),
    );
  }

  protected override emptyLabel(): string {
    return vscode.l10n.t('No invoices.');
  }
}

export class TicketsProvider extends ApiTreeProvider {
  protected async loadRoot(client: HiTechCloudClient): Promise<Node[]> {
    const nodes = parseTickets(await client.get('/tickets')).map(
      (ticket) =>
        new Node(ticket.subject ?? `#${ticket.ticket_number}`, {
          id: `ticket-${ticket.ticket_number}`,
          icon: ticket.status?.toLowerCase() === 'closed' ? 'issue-closed' : 'issues',
          description: joinDefined([`#${ticket.ticket_number}`, ticket.status, ticket.lastreply]),
          tooltip: joinDefined([ticket.subject, ticket.deptname, ticket.status], '\n'),
          contextValue: 'ticket',
          command: openUrlCommand(`${PORTAL_URL}/tickets/view/${enc(ticket.ticket_number)}/`),
        }, ticket),
    );
    nodes.push(new Node(vscode.l10n.t('Open a new ticket on my.hitechcloud.vn'), { icon: 'add', command: openUrlCommand(`${PORTAL_URL}/tickets/new/`) }));
    return nodes;
  }
}

function statusIcon(status: string | undefined): string {
  switch (status?.toLowerCase()) {
    case 'active':
      return 'vm-running';
    case 'suspended':
      return 'debug-pause';
    case 'pending':
      return 'clock';
    case 'terminated':
    case 'cancelled':
      return 'circle-slash';
    default:
      return 'server';
  }
}
