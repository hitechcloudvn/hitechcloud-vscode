import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..');
const read = (file: string): string => readFileSync(join(root, file), 'utf8');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : path.endsWith('.ts') ? [path] : [];
  });
}

describe('localization', () => {
  it('package.nls.json and package.nls.vi.json define every %key% used in package.json', () => {
    const manifest = read('package.json');
    const keys = new Set([...manifest.matchAll(/%([\w.]+)%/g)].map((match) => match[1] ?? ''));
    const en = JSON.parse(read('package.nls.json')) as Record<string, string>;
    const vi = JSON.parse(read('package.nls.vi.json')) as Record<string, string>;
    for (const key of keys) {
      expect(en, key).toHaveProperty([key]);
      expect(vi, key).toHaveProperty([key]);
    }
    expect(Object.keys(vi).sort()).toEqual(Object.keys(en).sort());
  });

  it('the Vietnamese runtime bundle translates every vscode.l10n.t string', () => {
    const bundle = JSON.parse(read('l10n/bundle.l10n.vi.json')) as Record<string, string>;
    const pattern = /l10n\.t\(\s*'((?:[^'\\]|\\.)*)'/g;
    const used = new Set<string>();
    for (const file of sourceFiles(join(root, 'src'))) {
      for (const match of readFileSync(file, 'utf8').matchAll(pattern)) {
        used.add((match[1] ?? '').replace(/\\(.)/g, '$1'));
      }
    }
    expect(used.size).toBeGreaterThan(50);
    expect([...used].filter((key) => !(key in bundle))).toEqual([]);
  });
});

describe('manifest', () => {
  interface Manifest {
    contributes: {
      commands: { command: string }[];
      mcpServerDefinitionProviders: { id: string }[];
    };
  }
  const manifest = JSON.parse(read('package.json')) as Manifest;

  it('contributes the MCP provider id used in code', () => {
    expect(manifest.contributes.mcpServerDefinitionProviders.map((p) => p.id)).toContain('hitechcloud.mcp');
    expect(read('src/mcp/provider.ts')).toContain("MCP_PROVIDER_ID = 'hitechcloud.mcp'");
  });

  it('every contributed command is registered in code', () => {
    const code = sourceFiles(join(root, 'src'))
      .map((file) => readFileSync(file, 'utf8'))
      .join('\n');
    for (const { command } of manifest.contributes.commands) {
      expect(code, command).toContain(`'${command}'`);
    }
  });
});
