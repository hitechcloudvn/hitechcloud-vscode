import * as vscode from 'vscode';
import { type Credentials, HiTechCloudClient, resolveBaseUrl } from './api';

const SECRET_KEY = 'hitechcloud.credentials';
const SIGNED_IN_CONTEXT = 'hitechcloud.signedIn';

export interface SessionInfo {
  readonly signedIn: boolean;
  readonly kind?: Credentials['kind'];
}

/**
 * Owns the credentials (stored only in VS Code SecretStorage) and the API client.
 * Tokens are never written to settings, files or logs.
 */
export class Session implements vscode.Disposable {
  private readonly changeEmitter = new vscode.EventEmitter<SessionInfo>();
  readonly onDidChange = this.changeEmitter.event;
  private credentials: Credentials | undefined;
  private clientInstance: HiTechCloudClient | undefined;
  private readonly disposables: { dispose(): unknown }[] = [];

  constructor(
    private readonly secrets: vscode.SecretStorage,
    private readonly version: string,
  ) {
    this.disposables.push(
      this.changeEmitter,
      vscode.workspace.onDidChangeConfiguration((event) => {
        if (event.affectsConfiguration('hitechcloud.environment') || event.affectsConfiguration('hitechcloud.apiUrl')) {
          this.clientInstance = undefined;
          this.fire();
        }
      }),
      secrets.onDidChange(async (event) => {
        if (event.key === SECRET_KEY) {
          await this.load();
        }
      }),
    );
  }

  get info(): SessionInfo {
    return this.credentials ? { signedIn: true, kind: this.credentials.kind } : { signedIn: false };
  }

  /** Personal token, used optionally as the MCP Authorization header. */
  get personalToken(): string | undefined {
    return this.credentials?.kind === 'pat' ? this.credentials.token : undefined;
  }

  get baseUrl(): string {
    const config = vscode.workspace.getConfiguration('hitechcloud');
    return resolveBaseUrl({
      override: config.get<string>('apiUrl'),
      envVar: process.env.HITECHCLOUD_API_URL,
      environment: config.get<string>('environment'),
    });
  }

  /** Client bound to the current base URL and credentials. */
  get client(): HiTechCloudClient {
    this.clientInstance ??= this.createClient(this.credentials);
    return this.clientInstance;
  }

  createClient(credentials: Credentials | undefined): HiTechCloudClient {
    return new HiTechCloudClient({
      baseUrl: this.baseUrl,
      credentials,
      userAgent: `hitechcloud-vscode/${this.version} (${vscode.env.appName})`,
      onCredentialsChanged: (next) => this.store(next, false),
    });
  }

  async load(): Promise<void> {
    const raw = await this.secrets.get(SECRET_KEY);
    const parsed = parseCredentials(raw);
    if (JSON.stringify(parsed) === JSON.stringify(this.credentials)) {
      void vscode.commands.executeCommand('setContext', SIGNED_IN_CONTEXT, parsed !== undefined);
      return;
    }
    this.credentials = parsed;
    this.clientInstance = undefined;
    this.fire();
  }

  async store(credentials: Credentials, notify = true): Promise<void> {
    this.credentials = credentials;
    await this.secrets.store(SECRET_KEY, JSON.stringify(credentials));
    if (notify) {
      this.clientInstance = undefined;
      this.fire();
    } else {
      this.clientInstance?.setCredentials(credentials);
    }
  }

  async clear(): Promise<void> {
    if (this.credentials?.kind === 'jwt') {
      await this.client.logout();
    }
    this.credentials = undefined;
    this.clientInstance = undefined;
    await this.secrets.delete(SECRET_KEY);
    this.fire();
  }

  dispose(): void {
    for (const disposable of this.disposables) {
      disposable.dispose();
    }
  }

  private fire(): void {
    void vscode.commands.executeCommand('setContext', SIGNED_IN_CONTEXT, this.credentials !== undefined);
    this.changeEmitter.fire(this.info);
  }
}

function parseCredentials(raw: string | undefined): Credentials | undefined {
  if (raw === undefined || raw === '') {
    return undefined;
  }
  try {
    const value = JSON.parse(raw) as Partial<Record<'kind' | 'token' | 'refresh', unknown>>;
    if (typeof value.token !== 'string' || value.token === '') {
      return undefined;
    }
    if (value.kind === 'pat') {
      return { kind: 'pat', token: value.token };
    }
    if (value.kind === 'jwt') {
      return { kind: 'jwt', token: value.token, refresh: typeof value.refresh === 'string' ? value.refresh : undefined };
    }
  } catch {
    // Corrupted entry: treat as signed out.
  }
  return undefined;
}
