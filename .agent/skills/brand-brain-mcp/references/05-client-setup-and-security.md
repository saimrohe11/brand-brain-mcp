# 05 — Multi-Client Setup, Dual Transports & Security Hardening

`brand-brain-mcp` runs natively over pure Node.js v18+ built-in ESM modules (`node:http`, `node:crypto`, `node:fs`) with zero external runtime dependencies.

## 1. Local STDIO Setup (Default & Recommended)

Every coding agent spawns `node <abs-path>/bin/cli.mjs serve --stdio --vault <abs-vault-dir>`.

- **Protocol Hygiene:** Only newline-delimited JSON-RPC 2.0 messages are written to `stdout`. All startup messages, reload events, and warnings write exclusively to `stderr`.
- **Dual MCP Spec Support:**
  - Legacy handshake clients (`2024-11-05` through `2025-11-25`) send `initialize` + `notifications/initialized`.
  - `2026-07-28` stateless clients call `server/discover` (returns `supportedVersions`, `ttlMs: 30000`, `cacheScope: "client"`, `capabilities`, `instructions`) or execute direct tool/resource/prompt calls immediately.

Generate client configs automatically:

```bash
# Print ready-to-paste snippets for every client
node bin/cli.mjs configure --client all

# Safely merge into an existing config (creates a timestamped .bak backup first)
node bin/cli.mjs configure --client antigravity --write
node bin/cli.mjs configure --client claude-code --write
```

### Target Config Locations

| Client | Config File / Command |
| --- | --- |
| **Google Antigravity 2.0** | `~/.gemini/config/mcp_config.json` (Windows: `%USERPROFILE%\.gemini\config\mcp_config.json`) |
| **Claude Code** | Project `.mcp.json` or `claude mcp add --transport stdio brand-brain -- node ...` |
| **Cursor** | Project `.cursor/mcp.json` |
| **Claude Desktop** | `%APPDATA%\Claude\claude_desktop_config.json` (Win) / `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS) |
| **OpenAI Codex** | `~/.codex/config.toml` under `[mcp_servers.brand-brain]` |

## 2. Streamable HTTP Transport & Security Model

Start the local HTTP MCP endpoint when connecting remote-URL MCP clients, local dashboards, or CI workflows:

```bash
node bin/cli.mjs serve --http --port 3333 --token "$BRAND_BRAIN_TOKEN" --watch
```

Built-in security defenses (`src/protocol/http-transport.mjs`):
1. **Loopback-Only Default Bind:** Listens strictly on `127.0.0.1` unless `--host` is explicitly overridden.
2. **DNS Rebinding / CSRF Origin Defense:** Inspects the `Origin` header on every HTTP request and rejects untrusted browser origins with `403 Forbidden` (only `localhost`, `127.0.0.1`, `[::1]`, or explicit `--allowed-origins` entries pass).
3. **Constant-Time Bearer Auth:** When `--token` or `BRAND_BRAIN_TOKEN` is set, every `POST /mcp` call requires `Authorization: Bearer <secret>` verified via `crypto.timingSafeEqual` (`401 Unauthorized` otherwise).
4. **Payload & Header Discipline:** Enforces a 1 MB request body cap (`413`), echoes `Mcp-Method` / `Mcp-Name` / `Mcp-Protocol-Version` headers, and returns `202 Accepted` on JSON-RPC notifications.

## 3. Vault Integrity & Audit

Run `node bin/cli.mjs inspect` after changing configs or vaults to verify protocol discovery, loaded brand counts, all 10 tools, `brand://` URI templates, and prompt templates in one command.
