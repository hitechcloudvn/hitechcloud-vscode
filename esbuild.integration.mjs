// Bundles the extension-host integration tests into out/test.
import * as esbuild from 'esbuild';

await esbuild.build({
  entryPoints: {
    runTest: 'test/integration/runTest.ts',
    'suite/index': 'test/integration/suite/index.ts',
  },
  outdir: 'out/test',
  bundle: true,
  format: 'cjs',
  platform: 'node',
  target: 'node20',
  external: ['vscode', 'mocha', '@vscode/test-electron'],
  logLevel: 'info',
});
