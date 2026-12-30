<p align="center"><img src="images/banner-en.png" alt="HiTechCloud for Visual Studio Code"></p>

# HiTechCloud for Visual Studio Code: showcase

**English** · [Tiếng Việt](SHOWCASE.vi.md) · [Back to README](../../README.md)

Browse your account, call the User API and give Copilot access from the editor.

Download: [PowerPoint](hitechcloud-vscode-en.pptx) · [PDF](hitechcloud-vscode-en.pdf)

## Account and code in one window

| Before | With this project |
| --- | --- |
| Jump between the portal and the editor | Six views in the Activity Bar |
| Edit mcp.json before Copilot can connect | VS Code lists the server after the extension is installed |
| Look up request syntax for each language | Snippets for curl, JS, Python, Go and PHP |

## What the extension does

<img src="images/features-en.png" alt="Account views; Call API; MCP for Copilot; SecretStorage; Snippets; Two languages">

## First five minutes

<img src="images/flow-en.png" alt="Install → Sign in → Browse → Use Copilot">

## What the extension is made of

| Part | What it does |
| --- | --- |
| src/ | TypeScript source: API client, views, commands and MCP provider |
| snippets/ | Code snippets for five languages and JSON configs |
| l10n/, package.nls.*.json | English and Vietnamese texts |
| Walkthrough | Get started with HiTechCloud on the Welcome page |

## Install and sign in

1. Download the .vsix and install it
2. Create a personal token on my.hitechcloud.vn
3. Run HiTechCloud: Sign in with personal token
4. Open the HiTechCloud view

```bash
code --install-extension hitechcloud-0.1.0.vsix

# other editors built on VS Code
cursor --install-extension hitechcloud-0.1.0.vsix
codium --install-extension hitechcloud-0.1.0.vsix

# Command Palette
#   HiTechCloud: Sign in with personal token
#   HiTechCloud: Call API...
```

## Good to know

- **Marketplace listings pending.** Install the .vsix until the VS Marketplace and Open VSX pages exist
- **Other editors may skip MCP.** Forks without the provider API need the server added in their own settings
- **VS Code 1.101 or newer.** This is the minimum version the extension declares

## Deck preview

[<img src="images/deck-en.png" alt="Deck preview">](hitechcloud-vscode-en.pdf)
