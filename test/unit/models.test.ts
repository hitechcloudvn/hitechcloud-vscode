import { describe, expect, it } from 'vitest';
import { extractErrorMessage, formatRecordContent, looksLikeMfa, parseDnsRecords, parseDnsZones, parseNameservers, parseServices, parseTickets } from '../../src/api';

describe('response parsers', () => {
  it('normalizes ids and skips malformed items', () => {
    expect(parseServices({ services: [{ id: 5, name: 'VPS' }, { name: 'no id' }, null] })).toEqual([{ id: '5', name: 'VPS' }]);
    expect(parseTickets({ tickets: [{ ticket_number: '123', subject: 'Hi' }], page: { current: 1 } })).toHaveLength(1);
    expect(parseServices(undefined)).toEqual([]);
  });

  it('parses DNS zones and records', () => {
    expect(parseDnsZones({ zones: [{ domain_id: '60', name: 'example.com', service_id: 10 }, { domain_id: '61' }] })).toEqual([
      { domain_id: '60', name: 'example.com', service_id: '10' },
    ]);
    expect(parseDnsRecords({ records: [{ id: '10', type: 'A', content: '192.0.2.1' }] })[0]?.type).toBe('A');
    expect(formatRecordContent([10, 5060, 'sip.example.com'])).toBe('10 5060 sip.example.com');
  });

  it('parses nameservers from arrays or ns1..nsN fields', () => {
    expect(parseNameservers({ nameservers: ['ns1.example.com', 'ns2.example.com'] })).toEqual(['ns1.example.com', 'ns2.example.com']);
    expect(parseNameservers({ ns2: 'b', ns1: 'a', ns3: '' })).toEqual(['a', 'b']);
    expect(parseNameservers({ nameservers: { ns1: 'x' } })).toEqual(['x']);
  });
});

describe('errors and MFA detection', () => {
  it('extracts messages from common error bodies', () => {
    expect(extractErrorMessage({ error: ['A', 'B'] }, 'x')).toBe('A; B');
    expect(extractErrorMessage({ message: 'Nope' }, 'x')).toBe('Nope');
    expect(extractErrorMessage('<html>', 'fallback')).toBe('fallback');
  });

  it('detects MFA hints', () => {
    expect(looksLikeMfa({ mfa_required: true })).toBe(true);
    expect(looksLikeMfa({ error: ['Please provide 2FA code'] })).toBe(true);
    expect(looksLikeMfa({ error: ['Invalid login details'] })).toBe(false);
    expect(looksLikeMfa({ twofactor: false })).toBe(false);
  });
});
