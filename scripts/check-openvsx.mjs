#!/usr/bin/env node
// Checks that a packaged .vsix meets Open VSX requirements and stays installable in
// VS Code-compatible editors (Cursor, Devin Desktop/Windsurf, VSCodium, Kiro).
// Usage: node scripts/check-openvsx.mjs <file.vsix>
import { execFileSync } from 'node:child_process';
import process from 'node:process';

// Oldest VS Code API the extension targets; forks must be at least this new.
const MAX_ENGINE_FLOOR = [1, 101, 0];

const vsix = process.argv[2];
if (!vsix) {
  console.error('usage: node scripts/check-openvsx.mjs <file.vsix>');
  process.exit(2);
}

const errors = [];
const listing = execFileSync('unzip', ['-Z1', vsix], { encoding: 'utf8' }).split('\n');
const manifest = JSON.parse(execFileSync('unzip', ['-p', vsix, 'extension/package.json'], { encoding: 'utf8' }));

for (const key of ['name', 'publisher', 'version', 'license', 'displayName', 'description']) {
  if (typeof manifest[key] !== 'string' || manifest[key] === '') errors.push(`package.json: "${key}" is required by Open VSX`);
}
if (!/^[a-z0-9][a-z0-9-]*$/.test(manifest.publisher ?? '')) errors.push('publisher must be a valid Open VSX namespace');
if (typeof manifest.repository?.url !== 'string') errors.push('package.json: repository.url is required');
if (!listing.some((f) => /^extension\/LICENSE(\.(md|txt))?$/i.test(f))) errors.push('LICENSE file missing from the .vsix');
if (!listing.some((f) => f.toLowerCase() === 'extension/readme.md')) errors.push('README.md missing from the .vsix');
if (manifest.icon && !listing.includes(`extension/${manifest.icon}`)) errors.push(`icon ${manifest.icon} missing from the .vsix`);

const engine = manifest.engines?.vscode ?? '';
const floor = /^\^?(\d+)\.(\d+)\.(\d+)$/.exec(engine);
if (!floor) {
  errors.push(`engines.vscode must be a caret range like ^1.101.0 (got "${engine}")`);
} else {
  const v = floor.slice(1).map(Number);
  const tooNew = v[0] > MAX_ENGINE_FLOOR[0] || (v[0] === MAX_ENGINE_FLOOR[0] && (v[1] > MAX_ENGINE_FLOOR[1] || (v[1] === MAX_ENGINE_FLOOR[1] && v[2] > MAX_ENGINE_FLOOR[2])));
  if (tooNew) errors.push(`engines.vscode ${engine} is newer than ^${MAX_ENGINE_FLOOR.join('.')}; VS Code forks may refuse to install it`);
}

const proposed = manifest.enabledApiProposals ?? [];
if (proposed.length > 0) errors.push(`enabledApiProposals (${proposed.join(', ')}) cannot be published to Open VSX or used in forks`);

if (errors.length > 0) {
  for (const e of errors) console.error(`error: ${e}`);
  process.exit(1);
}
console.log(`${manifest.publisher}.${manifest.name}@${manifest.version} (engines.vscode ${engine}) is ready for Open VSX.`);
