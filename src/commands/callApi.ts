import * as vscode from 'vscode';
import { ApiError, HTTP_METHODS, type HttpMethod } from '../api';
import type { Session } from '../session';
import { describeError } from '../ui/errors';

const COMMON_PATHS = ['/details', '/service', '/domain', '/dns', '/invoice', '/tickets', '/balance'];

export function registerCallApiCommand(session: Session): vscode.Disposable {
  return vscode.commands.registerCommand('hitechcloud.callApi', () => callApi(session));
}

async function callApi(session: Session): Promise<void> {
  if (!session.info.signedIn) {
    const signIn = vscode.l10n.t('Sign in');
    if ((await vscode.window.showWarningMessage(vscode.l10n.t('Sign in to HiTechCloud first.'), signIn)) === signIn) {
      await vscode.commands.executeCommand('hitechcloud.signIn');
    }
    return;
  }
  const method = (await vscode.window.showQuickPick([...HTTP_METHODS], {
    title: vscode.l10n.t('HiTechCloud: Call API (1/3) — method'),
  })) as HttpMethod | undefined;
  if (method === undefined) return;

  const path = await vscode.window.showInputBox({
    title: vscode.l10n.t('HiTechCloud: Call API (2/3) — path'),
    prompt: vscode.l10n.t('Path relative to {0}. Examples: {1}', session.baseUrl, COMMON_PATHS.join(', ')),
    value: '/details',
    ignoreFocusOut: true,
    validateInput: (value) => (value.trim().startsWith('/') ? undefined : vscode.l10n.t('The path must start with "/".')),
  });
  if (path === undefined) return;

  let body: unknown;
  if (method !== 'GET') {
    const text = await vscode.window.showInputBox({
      title: vscode.l10n.t('HiTechCloud: Call API (3/3) — JSON body'),
      prompt: vscode.l10n.t('JSON object, or leave empty for no body.'),
      placeHolder: '{"key": "value"}',
      ignoreFocusOut: true,
      validateInput: (value) => {
        if (value.trim() === '') return undefined;
        try {
          JSON.parse(value);
          return undefined;
        } catch {
          return vscode.l10n.t('Invalid JSON.');
        }
      },
    });
    if (text === undefined) return;
    body = text.trim() === '' ? undefined : (JSON.parse(text) as unknown);

    const confirm = vscode.l10n.t('Send request');
    const choice = await vscode.window.showWarningMessage(
      vscode.l10n.t('{0} {1} may change data in your HiTechCloud account. Continue?', method, path.trim()),
      { modal: true },
      confirm,
    );
    if (choice !== confirm) return;
  }

  const started = Date.now();
  let result: unknown;
  try {
    result = await vscode.window.withProgress(
      { location: vscode.ProgressLocation.Notification, title: vscode.l10n.t('{0} {1}…', method, path.trim()), cancellable: true },
      (_progress, token) => {
        const controller = new AbortController();
        token.onCancellationRequested(() => {
          controller.abort();
        });
        return session.client.request(method, path.trim(), { ...(body !== undefined ? { body } : {}), signal: controller.signal });
      },
    );
  } catch (error) {
    if (!(error instanceof ApiError)) {
      await vscode.window.showErrorMessage(describeError(error));
      return;
    }
    result = { error: { status: error.status, message: error.message, body: error.body } };
  }
  const document = await vscode.workspace.openTextDocument({
    language: 'json',
    content: `${JSON.stringify(result, null, 2)}\n`,
  });
  await vscode.window.showTextDocument(document, { preview: false });
  vscode.window.setStatusBarMessage(vscode.l10n.t('HiTechCloud: {0} {1} finished in {2} ms', method, path.trim(), Date.now() - started), 5000);
}
