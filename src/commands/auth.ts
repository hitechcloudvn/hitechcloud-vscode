import * as vscode from 'vscode';
import { ApiError, parseDetails } from '../api';
import type { Session } from '../session';
import { describeError, showError } from '../ui/errors';

export const TOKEN_CREATE_URL = 'https://my.hitechcloud.vn';

export function registerAuthCommands(session: Session): vscode.Disposable[] {
  return [
    vscode.commands.registerCommand('hitechcloud.signIn', () => pickSignInMethod(session)),
    vscode.commands.registerCommand('hitechcloud.signInWithToken', () => signInWithToken(session)),
    vscode.commands.registerCommand('hitechcloud.signInWithPassword', () => signInWithPassword(session)),
    vscode.commands.registerCommand('hitechcloud.signOut', () => signOut(session)),
  ];
}

async function pickSignInMethod(session: Session): Promise<void> {
  const token = { label: vscode.l10n.t('Personal token (hbuat_…)'), detail: vscode.l10n.t('Recommended. Create one at my.hitechcloud.vn → API & MCP.') };
  const password = { label: vscode.l10n.t('Email and password'), detail: vscode.l10n.t('Short-lived session with automatic refresh. Supports 2FA.') };
  const choice = await vscode.window.showQuickPick([token, password], { title: vscode.l10n.t('Sign in to HiTechCloud') });
  if (choice === token) {
    await signInWithToken(session);
  } else if (choice === password) {
    await signInWithPassword(session);
  }
}

async function signInWithToken(session: Session): Promise<void> {
  const openPortal = vscode.l10n.t('Create a token');
  const token = await vscode.window.showInputBox({
    title: vscode.l10n.t('HiTechCloud personal token'),
    prompt: vscode.l10n.t('Paste a personal token created at my.hitechcloud.vn → API & MCP. It is stored in the OS keychain via VS Code SecretStorage.'),
    placeHolder: 'hbuat_…',
    password: true,
    ignoreFocusOut: true,
    validateInput: (value) => (value.trim() === '' ? vscode.l10n.t('The token cannot be empty.') : undefined),
  });
  if (token === undefined) {
    const choice = await vscode.window.showInformationMessage(vscode.l10n.t('No token entered.'), openPortal);
    if (choice === openPortal) {
      await vscode.env.openExternal(vscode.Uri.parse(TOKEN_CREATE_URL));
    }
    return;
  }
  const credentials = { kind: 'pat', token: token.trim() } as const;
  const verified = await verify(session, credentials);
  if (verified === 'rejected') {
    return;
  }
  await session.store(credentials);
  await announce(verified);
}

async function signInWithPassword(session: Session): Promise<void> {
  const username = await vscode.window.showInputBox({
    title: vscode.l10n.t('Sign in to HiTechCloud (1/2)'),
    prompt: vscode.l10n.t('Account email'),
    placeHolder: 'you@example.com',
    ignoreFocusOut: true,
    validateInput: (value) => (value.includes('@') ? undefined : vscode.l10n.t('Enter a valid email address.')),
  });
  if (username === undefined) {
    return;
  }
  const password = await vscode.window.showInputBox({
    title: vscode.l10n.t('Sign in to HiTechCloud (2/2)'),
    prompt: vscode.l10n.t('Password'),
    password: true,
    ignoreFocusOut: true,
  });
  if (password === undefined || password === '') {
    return;
  }
  const client = session.createClient(undefined);
  try {
    let result = await withProgress(() => client.login(username.trim(), password));
    if (result.status === 'mfa_required') {
      const code = await vscode.window.showInputBox({
        title: vscode.l10n.t('Two-factor authentication'),
        prompt: result.message ?? vscode.l10n.t('The server requested a verification code. Enter the code from your authenticator app or email.'),
        ignoreFocusOut: true,
        validateInput: (value) => (value.trim() === '' ? vscode.l10n.t('The code cannot be empty.') : undefined),
      });
      if (code === undefined) {
        return;
      }
      result = await withProgress(() => client.login(username.trim(), password, code.trim()));
      if (result.status === 'mfa_required') {
        await vscode.window.showErrorMessage(vscode.l10n.t('The verification code was not accepted.'));
        return;
      }
    }
    await session.store(result.credentials);
    await announce(await verify(session, result.credentials));
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 400)) {
      await vscode.window.showErrorMessage(vscode.l10n.t('Sign-in failed: {0}', error.message));
      return;
    }
    await showError(error, session.baseUrl);
  }
}

async function signOut(session: Session): Promise<void> {
  if (!session.info.signedIn) {
    await vscode.window.showInformationMessage(vscode.l10n.t('You are not signed in to HiTechCloud.'));
    return;
  }
  await session.clear();
  await vscode.window.showInformationMessage(vscode.l10n.t('Signed out of HiTechCloud.'));
}

type Verification = { readonly name: string } | 'unverified' | 'rejected';

/** Calls GET /details. A 401 rejects the credentials; other failures allow saving anyway. */
async function verify(session: Session, credentials: Parameters<Session['createClient']>[0]): Promise<Verification> {
  const client = session.createClient(credentials);
  try {
    const details = parseDetails(await withProgress(() => client.get('/details')));
    const fullName = [details.firstname, details.lastname].filter(Boolean).join(' ');
    return { name: fullName !== '' ? fullName : (details.email ?? '') };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await vscode.window.showErrorMessage(vscode.l10n.t('The API rejected the token (HTTP 401). Check that it is valid and not expired.'));
      return 'rejected';
    }
    const save = vscode.l10n.t('Save anyway');
    const choice = await vscode.window.showWarningMessage(
      vscode.l10n.t('Could not verify the token: {0}', describeError(error)),
      { modal: true },
      save,
    );
    return choice === save ? 'unverified' : 'rejected';
  }
}

async function announce(result: Verification): Promise<void> {
  if (result === 'rejected') {
    return;
  }
  const message =
    result === 'unverified' || result.name === ''
      ? vscode.l10n.t('Signed in to HiTechCloud.')
      : vscode.l10n.t('Signed in to HiTechCloud as {0}.', result.name);
  await vscode.window.showInformationMessage(message);
}

function withProgress<T>(task: () => Promise<T>): Promise<T> {
  return Promise.resolve(
    vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: vscode.l10n.t('Contacting HiTechCloud…') }, task),
  );
}
