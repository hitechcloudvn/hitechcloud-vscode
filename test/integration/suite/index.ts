import * as assert from 'node:assert/strict';
import Mocha from 'mocha';
import * as vscode from 'vscode';

const EXTENSION_ID = 'hitechcloud.hitechcloud';

function defineTests(): void {
  suite('HiTechCloud extension', () => {
    test('activates without errors', async () => {
      const extension = vscode.extensions.getExtension(EXTENSION_ID);
      assert.ok(extension, 'extension should be installed');
      await extension.activate();
      assert.equal(extension.isActive, true);
    });

    test('registers its commands', async () => {
      const commands = await vscode.commands.getCommands(true);
      for (const id of [
        'hitechcloud.signIn',
        'hitechcloud.signInWithToken',
        'hitechcloud.signInWithPassword',
        'hitechcloud.signOut',
        'hitechcloud.refresh',
        'hitechcloud.callApi',
        'hitechcloud.mcp.addToWorkspace',
        'hitechcloud.mcp.copyConfig',
      ]) {
        assert.ok(commands.includes(id), `missing command ${id}`);
      }
    });

    test('refresh works while signed out', async () => {
      await vscode.commands.executeCommand('hitechcloud.refresh');
    });
  });
}

export function run(): Promise<void> {
  const mocha = new Mocha({ ui: 'tdd', color: true, timeout: 30_000 });
  mocha.suite.emit('pre-require', globalThis, 'integration', mocha);
  defineTests();
  return new Promise((resolve, reject) => {
    mocha.run((failures) => {
      if (failures > 0) {
        reject(new Error(`${failures} integration test(s) failed`));
      } else {
        resolve();
      }
    });
  });
}
