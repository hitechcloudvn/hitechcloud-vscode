# Changelog

All notable changes to this extension are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Fixed

* Environments now resolve to `https://api.hitechcloud.vn/api` (`production`) and `https://ote.hitechcloud.vn/api` (`ote`); the public gateway serves the User API under `/api/`, so the previous URLs returned 404. `legacy` is now an alias of `production` (`https://my.hitechcloud.vn/api` redirects 308 for external callers).
* Removed the "switch to legacy" prompt and the temporary `my.hitechcloud.vn/api` notes; snippets offer the production and OTE URLs.

## [0.1.0] - 2026-12-27

### Added

* Sign in with a personal token (`hbuat_…`) or email/password (JWT with refresh, 2FA when requested by the server); sign out. Credentials stored in SecretStorage.
* Settings `hitechcloud.environment` (`production`, `ote`, `legacy`) and `hitechcloud.apiUrl`; `HITECHCLOUD_API_URL` is honoured.
* Activity Bar views: Account, Services, Domains (nameservers), DNS (add/delete records with confirmation), Invoices, Support tickets.
* **HiTechCloud: Call API…** with JSON result editor.
* MCP server definition provider for `https://mcp.hitechcloud.vn/mcp` (OAuth by VS Code, optional personal token header), plus commands to add it to `.vscode/mcp.json` and to copy configs for Cursor, Claude and Windsurf.
* Snippets for curl, fetch, Python, Go, PHP, MCP configs and HiTechCloud AI Hub (rolling out).
* Getting-started walkthrough; English and Vietnamese localization.
