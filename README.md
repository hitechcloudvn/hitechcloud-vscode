<p align="center"><img src="docs/presentation/images/banner-en.png" alt="HiTechCloud for Visual Studio Code: Browse your account, call the User API and give Copilot access from the editor"></p>

# HiTechCloud for Visual Studio Code

**English** · [Tiếng Việt](README.vi.md)

Work with your HiTechCloud account without leaving the editor: services, domains, DNS zones, invoices and support tickets in the Activity Bar, any User API call from the Command Palette, and the HiTechCloud MCP server registered for GitHub Copilot agent mode. Read more in the [documentation](https://developers.hitechcloud.vn/vscode), the [User API reference](https://developers.hitechcloud.vn/user-api) and the [MCP guide](https://developers.hitechcloud.vn/ket-noi-mcp).

**Showcase**: [features, flow, components](docs/presentation/SHOWCASE.md) · **Overview deck**: [PowerPoint](docs/presentation/hitechcloud-vscode-en.pptx), [PDF](docs/presentation/hitechcloud-vscode-en.pdf)

<p align="center"><img src="docs/presentation/images/features-en.png" alt="What the extension does: Account views; Call API; MCP for Copilot; SecretStorage; Snippets; Two languages"></p>

## How it works

<p align="center"><img src="docs/presentation/images/flow-en.png" alt="Install → Sign in → Browse → Use Copilot"></p>

## Features

| Area | What you get |
| --- | --- |
| Sign in | Personal token (`hbuat_…`, recommended) or email/password with automatic token refresh and 2FA when the server asks for it. Credentials live only in VS Code SecretStorage (OS keychain). |
| Activity Bar | **Account** (name, email, credit), **Services**, **Domains** (inline “Show nameservers”), **DNS** (zones and records; add/delete with confirmation), **Invoices** and **Support tickets** (open on my.hitechcloud.vn). |
| Call API… | Pick a method and path, enter a JSON body, and see the response in a JSON editor. Write requests ask for confirmation. |
| MCP | Registers `https://mcp.hitechcloud.vn/mcp` with VS Code through the official `mcpServerDefinitionProviders` contribution. VS Code handles OAuth 2.1; optionally send your personal token instead. Commands to add the server to `.vscode/mcp.json` or copy a config for Cursor, Claude and Windsurf. |
| Snippets | `hitechcloud-…` snippets for curl, fetch (JS/TS), Python, Go, PHP, MCP JSON configs and HiTechCloud AI Gateway (OpenAI-compatible, `https://ai-hub.hitechcloud.vn/gateway/v1`). |
| Walkthrough | **Get started with HiTechCloud** in the Welcome page. |
| Languages | English and Vietnamese (follows the VS Code display language). |

## Install

From a release:

```bash
code --install-extension hitechcloud-0.1.0.vsix
```

Download the `.vsix` from [GitHub Releases](https://github.com/hitechcloudvn/hitechcloud-vscode/releases). Marketplace listings (publisher `hitechcloud`, id `hitechcloud.hitechcloud`) will follow.

### Cursor, Devin Desktop (Windsurf), VSCodium, Kiro and other VS Code-compatible editors

The same `.vsix` works in editors built on VS Code 1.101 or newer. These editors install extensions from
[Open VSX](https://open-vsx.org) rather than the Visual Studio Marketplace; the listing
`hitechcloud.hitechcloud` appears there once the first release is published with an Open VSX token. Until
then, install the `.vsix` from [GitHub Releases](https://github.com/hitechcloudvn/hitechcloud-vscode/releases):

| Editor | Install the `.vsix` |
|---|---|
| Cursor (Grok Build) | Extensions view → `…` → **Install from VSIX…**, or `cursor --install-extension hitechcloud-0.1.0.vsix` |
| Devin Desktop (formerly Windsurf) | Extensions view → `…` → **Install from VSIX…** (older Windsurf builds: `windsurf --install-extension hitechcloud-0.1.0.vsix`) |
| VSCodium | `codium --install-extension hitechcloud-0.1.0.vsix` |
| Kiro | Extensions view → `…` → **Install from VSIX…** |

The views, sign-in and **Call API** work the same everywhere. The automatic MCP registration uses a
VS Code API that forks may not implement; in that case the extension skips it silently. Add the server to
the editor's own MCP settings instead: run **HiTechCloud: Copy MCP config for Cursor/Claude/Windsurf**, or use
the dedicated plugins [hitechcloud-cursor](https://github.com/hitechcloudvn/hitechcloud-cursor) and
[hitechcloud-windsurf](https://github.com/hitechcloudvn/hitechcloud-windsurf).

## Getting started

1. Create a personal token at [my.hitechcloud.vn](https://my.hitechcloud.vn) → **API & MCP** and choose its scopes and lifetime.
2. Run **HiTechCloud: Sign in with personal token** from the Command Palette and paste the token.
3. Open the **HiTechCloud** view in the Activity Bar.

> **Endpoint note.** The default environment is `production` (`https://api.hitechcloud.vn/api`); `ote` (`https://ote.hitechcloud.vn/api`) is a sandbox with sample data. The old `https://my.hitechcloud.vn/api` address is closed to external callers and redirects (308) to production; `legacy` is kept as an alias of `production`.

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `hitechcloud.environment` | `production` | `production` = `https://api.hitechcloud.vn/api`, `ote` = `https://ote.hitechcloud.vn/api` (sandbox), `legacy` = `https://api.hitechcloud.vn/api`. |
| `hitechcloud.apiUrl` | empty | Overrides the base URL. Precedence: this setting, then `HITECHCLOUD_API_URL`, then the environment. |
| `hitechcloud.mcp.enabled` | `true` | Register the HiTechCloud MCP server with VS Code. |
| `hitechcloud.mcp.usePersonalToken` | `false` | Send the stored personal token as the MCP `Authorization` header instead of OAuth. |
| `hitechcloud.mcp.url` | `https://mcp.hitechcloud.vn/mcp` | MCP server URL. |

The OTE sandbox uses the public demo account `demo@ote.hitechcloud.vn` / `ote-demo-2026` once it is open.

## Commands

| Command | Description |
| --- | --- |
| HiTechCloud: Sign in with personal token | Store an `hbuat_…` token. |
| HiTechCloud: Sign in with email/password | JWT sign-in; prompts for a 2FA code when the server requests it. |
| HiTechCloud: Sign out | Clears stored credentials (and revokes the JWT session). |
| HiTechCloud: Refresh | Reload all views. |
| HiTechCloud: Call API… | Send any User API request. |
| HiTechCloud: Add MCP server to workspace (.vscode/mcp.json) | Adds the server entry (never writes a token). |
| HiTechCloud: Copy MCP config for Cursor/Claude/Windsurf | Copies a ready-to-paste config. |

## MCP for AI assistants

Once installed, the **HiTechCloud** MCP server appears in VS Code’s MCP server list. In Copilot Chat (agent mode), start it and sign in with HiTechCloud ID; choose the scopes (for example `services:read`, `dns:manage`) on the consent screen. Actions that cost money, are destructive or reveal secrets require `confirm: true`, so the assistant must ask you first.

Configuration for other clients:

```json
{
  "mcpServers": {
    "hitechcloud": { "url": "https://mcp.hitechcloud.vn/mcp" }
  }
}
```

See [developers.hitechcloud.vn/ket-noi-mcp](https://developers.hitechcloud.vn/ket-noi-mcp) and [developers.hitechcloud.vn/mcp-khach-hang](https://developers.hitechcloud.vn/mcp-khach-hang).

## Security

* Tokens are stored only in SecretStorage and are never written to settings, workspace files or logs.
* `.vscode/mcp.json` created by the extension contains only the server URL; OAuth is handled by VS Code.
* Requests that change data (Call API with POST/PUT/PATCH/DELETE, DNS add/delete) require a confirmation dialog.
* The client retries `429`/`503` responses a limited number of times, honouring `Retry-After`.

## Related projects

| Repository | Description |
| --- | --- |
| [hitechcloud-sdk](https://github.com/hitechcloudvn/hitechcloud-sdk) | Multi-language SDK and OpenAPI document for the User API |
| [hitechcloud-cli](https://github.com/hitechcloudvn/hitechcloud-cli) | `hitechcloud` command-line tool |
| [hitechcloud-skills](https://github.com/hitechcloudvn/hitechcloud-skills) | Agent Skills and Claude Code plugin |

## Development

```bash
npm ci
npm run lint && npm run typecheck && npm test
npm run build
xvfb-run -a npm run test:integration   # extension host test
npx @vscode/vsce package --no-dependencies
```

Press `F5` in VS Code with this folder open to launch an Extension Development Host.

Live read-only smoke test of the API client (credentials from the environment, never printed):

```bash
HITECHCLOUD_API_URL=https://api.hitechcloud.vn/api HITECHCLOUD_TOKEN=hbuat_… npm run smoke
```

## License

[MIT](LICENSE)

## Project documents

[License](LICENSE) · [Security policy](SECURITY.md) · [Contributing](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Support](SUPPORT.md) · [Changelog](CHANGELOG.md)
