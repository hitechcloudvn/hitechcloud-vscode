// Live, read-only smoke test of the API client against a real account.
// Credentials come from the environment only and are never printed:
//   HITECHCLOUD_API_URL   base URL (default https://api.hitechcloud.vn/api)
//   HITECHCLOUD_TOKEN     personal token, or
//   HITECHCLOUD_USERNAME / HITECHCLOUD_PASSWORD for email/password sign-in.
// Output: one line per endpoint with the HTTP outcome and the number of records.
import { createRequire } from 'node:module';
import * as esbuild from 'esbuild';

await esbuild.build({
  entryPoints: ['src/api/index.ts'],
  outfile: '.smoke/api.cjs',
  bundle: true,
  format: 'cjs',
  platform: 'node',
  target: 'node20',
  logLevel: 'warning',
});
const require = createRequire(import.meta.url);
const { HiTechCloudClient, resolveBaseUrl, parseDetails, parseServices, parseDomains, parseInvoices, parseTickets, parseDnsZones } =
  require('../.smoke/api.cjs');

const baseUrl = resolveBaseUrl({ envVar: process.env.HITECHCLOUD_API_URL });
const client = new HiTechCloudClient({ baseUrl, userAgent: 'hitechcloud-vscode/smoke' });

if (process.env.HITECHCLOUD_TOKEN) {
  client.setCredentials({ kind: 'pat', token: process.env.HITECHCLOUD_TOKEN });
  console.log('auth: personal token');
} else if (process.env.HITECHCLOUD_USERNAME && process.env.HITECHCLOUD_PASSWORD) {
  const result = await client.login(process.env.HITECHCLOUD_USERNAME, process.env.HITECHCLOUD_PASSWORD).catch((error) => {
    console.log(`auth: POST /login → FAILED: ${error.name}${error.status ? ` HTTP ${error.status}` : ''}`);
    process.exit(2);
  });
  if (result.status !== 'ok') {
    console.log('auth: POST /login → second factor required (not supported in smoke test)');
    process.exit(2);
  }
  console.log(`auth: POST /login → OK (refresh token ${result.credentials.refresh ? 'present' : 'absent'})`);
} else {
  console.error('Set HITECHCLOUD_TOKEN or HITECHCLOUD_USERNAME/HITECHCLOUD_PASSWORD.');
  process.exit(2);
}

const checks = [
  ['/details', (body) => (parseDetails(body).id !== undefined ? 1 : 0)],
  ['/service', (body) => parseServices(body).length],
  ['/domain', (body) => parseDomains(body).length],
  ['/invoice', (body) => parseInvoices(body).length],
  ['/tickets', (body) => parseTickets(body).length],
  ['/dns', (body) => parseDnsZones(body).length],
];

let failed = 0;
console.log(`base: ${baseUrl}`);
for (const [path, count] of checks) {
  try {
    const body = await client.get(path);
    console.log(`GET ${path} → OK, ${count(body)} record(s)`);
  } catch (error) {
    failed++;
    console.log(`GET ${path} → FAILED: ${error.name}${error.status ? ` HTTP ${error.status}` : ''}`);
  }
}
if (process.env.HITECHCLOUD_TOKEN === undefined) {
  try {
    console.log(`POST /token → ${(await client.refresh()) ? 'OK (refreshed)' : 'no refresh token'}`);
    const body = await client.get('/details');
    console.log(`GET /details (new token) → OK, ${parseDetails(body).id !== undefined ? 1 : 0} record(s)`);
  } catch (error) {
    failed++;
    console.log(`POST /token → FAILED: ${error.name}${error.status ? ` HTTP ${error.status}` : ''}`);
  }
  await client.logout();
  console.log('POST /revoke → done (best effort)');
}
process.exit(failed === 0 ? 0 : 1);
