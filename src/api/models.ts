/** Loose shapes of the User API responses used by the extension. Unknown fields are ignored. */

export interface ClientDetails {
  readonly id?: string;
  readonly email?: string;
  readonly firstname?: string;
  readonly lastname?: string;
  readonly companyname?: string;
}

export interface Service {
  readonly id: string;
  readonly name?: string;
  readonly domain?: string;
  readonly status?: string;
  readonly billingcycle?: string;
  readonly next_due?: string;
  readonly total?: string;
  readonly category?: string;
  readonly category_url?: string;
}

export interface Domain {
  readonly id: string;
  readonly name?: string;
  readonly domain?: string;
  readonly status?: string;
  readonly expires?: string;
  readonly next_due?: string;
}

export interface Invoice {
  readonly id: string;
  readonly number?: string;
  readonly date?: string;
  readonly duedate?: string;
  readonly total?: string;
  readonly currency?: string;
  readonly status?: string;
}

export interface Ticket {
  readonly ticket_number: string;
  readonly subject?: string;
  readonly status?: string;
  readonly deptname?: string;
  readonly date?: string;
  readonly lastreply?: string;
}

export interface DnsZone {
  readonly domain_id: string;
  readonly name?: string;
  readonly service_id: string;
}

export interface DnsRecord {
  readonly id: string;
  readonly name?: string;
  readonly type?: string;
  readonly content?: unknown;
  readonly ttl?: string | number;
  readonly priority?: string | number;
}

export interface Balance {
  readonly currency?: string;
  readonly acc_balance?: string | number;
  readonly acc_credit?: string | number;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function asObjectArray(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter((item): item is Record<string, unknown> => item !== null && typeof item === 'object') : [];
}

function idOf(value: unknown): string | undefined {
  if (typeof value === 'string' && value !== '') {
    return value;
  }
  return typeof value === 'number' ? String(value) : undefined;
}

/** Normalizes string/number ids so list items always carry a string id. */
function withId<T>(items: Record<string, unknown>[], key: string): T[] {
  const result: T[] = [];
  for (const item of items) {
    const id = idOf(item[key]);
    if (id !== undefined) {
      result.push({ ...item, [key]: id } as T);
    }
  }
  return result;
}

export function parseDetails(body: unknown): ClientDetails {
  const details: ClientDetails = asRecord(asRecord(body).client);
  return details;
}

export function parseServices(body: unknown): Service[] {
  return withId<Service>(asObjectArray(asRecord(body).services), 'id');
}

export function parseDomains(body: unknown): Domain[] {
  return withId<Domain>(asObjectArray(asRecord(body).domains), 'id');
}

export function parseInvoices(body: unknown): Invoice[] {
  return withId<Invoice>(asObjectArray(asRecord(body).invoices), 'id');
}

export function parseTickets(body: unknown): Ticket[] {
  return withId<Ticket>(asObjectArray(asRecord(body).tickets), 'ticket_number');
}

export function parseDnsZones(body: unknown): DnsZone[] {
  return withId<DnsZone>(asObjectArray(asRecord(body).zones), 'domain_id')
    .map((zone) => ({ ...zone, service_id: idOf((zone as unknown as Record<string, unknown>).service_id) ?? '' }))
    .filter((zone) => zone.service_id !== '');
}

export function parseDnsRecords(body: unknown): DnsRecord[] {
  return withId<DnsRecord>(asObjectArray(asRecord(body).records), 'id');
}

export function parseBalance(body: unknown): Balance {
  const balance: Balance = asRecord(asRecord(body).details);
  return balance;
}

/** Nameservers come back either as an array or as ns1..ns4 fields. */
export function parseNameservers(body: unknown): string[] {
  const record = asRecord(body);
  const candidates = [record.nameservers, record.ns, asRecord(record.domain).nameservers];
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate.filter((item): item is string => typeof item === 'string' && item !== '');
    }
  }
  const source = Object.keys(record).some((key) => /^ns\d+$/.test(key)) ? record : asRecord(record.nameservers);
  return Object.keys(source)
    .filter((key) => /^ns\d+$/.test(key))
    .sort()
    .map((key) => source[key])
    .filter((item): item is string => typeof item === 'string' && item !== '');
}

export function formatRecordContent(content: unknown): string {
  if (Array.isArray(content)) {
    return content.map((part) => (typeof part === 'string' || typeof part === 'number' ? String(part) : JSON.stringify(part))).join(' ');
  }
  if (typeof content === 'string' || typeof content === 'number') {
    return String(content);
  }
  return content === undefined ? '' : JSON.stringify(content);
}
