import * as vscode from 'vscode';
import { ApiError, ENVIRONMENTS, NetworkError } from '../api';

/** Short, user-facing description. Never includes tokens or request bodies. */
export function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.status) {
      case 401:
        return vscode.l10n.t('Not authorized. Your sign-in may have expired — sign in again.');
      case 403:
        return vscode.l10n.t('Access denied. The token may lack the required scope.');
      case 404:
        return vscode.l10n.t('Not found (HTTP 404): {0}', error.message);
      case 429:
        return vscode.l10n.t('Rate limited by the API. Please retry in a moment.');
      case 503:
        return vscode.l10n.t('The API is temporarily unavailable (maintenance). Please retry later.');
      default:
        return vscode.l10n.t('API error (HTTP {0}): {1}', error.status, error.message);
    }
  }
  if (error instanceof NetworkError) {
    return vscode.l10n.t('Network error: {0}', error.message);
  }
  return error instanceof Error ? error.message : String(error);
}

/** Whether the error suggests the production endpoint is not reachable yet. */
export function suggestsLegacyEndpoint(error: unknown, baseUrl: string): boolean {
  if (baseUrl !== ENVIRONMENTS.production) {
    return false;
  }
  return (error instanceof ApiError && error.isNotFound) || error instanceof NetworkError;
}

export async function showError(error: unknown, baseUrl: string): Promise<void> {
  const message = describeError(error);
  if (suggestsLegacyEndpoint(error, baseUrl)) {
    const useLegacy = vscode.l10n.t('Use my.hitechcloud.vn/api');
    const choice = await vscode.window.showErrorMessage(
      vscode.l10n.t('{0} If api.hitechcloud.vn is not open yet, switch the environment to "legacy".', message),
      useLegacy,
    );
    if (choice === useLegacy) {
      await vscode.workspace.getConfiguration('hitechcloud').update('environment', 'legacy', vscode.ConfigurationTarget.Global);
    }
    return;
  }
  if (error instanceof ApiError && error.isUnauthorized) {
    const signIn = vscode.l10n.t('Sign in');
    if ((await vscode.window.showErrorMessage(message, signIn)) === signIn) {
      await vscode.commands.executeCommand('hitechcloud.signIn');
    }
    return;
  }
  await vscode.window.showErrorMessage(message);
}
