import * as vscode from 'vscode';
import { ApiError, NetworkError } from '../api';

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

export async function showError(error: unknown): Promise<void> {
  const message = describeError(error);
  if (error instanceof ApiError && error.isUnauthorized) {
    const signIn = vscode.l10n.t('Sign in');
    if ((await vscode.window.showErrorMessage(message, signIn)) === signIn) {
      await vscode.commands.executeCommand('hitechcloud.signIn');
    }
    return;
  }
  await vscode.window.showErrorMessage(message);
}
