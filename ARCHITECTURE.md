# Architecture — `brand-brain-mcp`

`brand-brain-mcp` is architected as a **zero-dependency Node.js v18+ ESM Model Context Protocol (MCP) server and Multi-Brand Truth Vault** with strict separation between protocol transports, vault persistence, deterministic intelligence engines, and MCP registry surfaces.

## 1. Layer Breakdown

```text
bin/cli.mjs
 ├── src/protocol/
 │    ├── jsonrpc.mjs           Strict JSON-RPC 2.0 parser, frame validator & -32700..-32603 builders
 │    ├── mcp-server.mjs        Core MCP dispatcher (2024-11-05..2025-11-25 initialize + 2026-07-28 server/discover)
 │    ├── stdio-transport.mjs   Newline-delimited stdin/stdout loop (zero non-JSON stdout leakage)
 │    └── http-transport.mjs    Localhost Streamable HTTP (POST /mcp, Origin 403 check, Bearer auth, /health)
 ├── src/mcp/
 │    ├── tools-registry.mjs        10 tools with JSON Schemas & MCP annotations
 │    ├── resources-registry.mjs    brand://index + brand://{slug}/{section} + Markdown briefs
 │    ├── prompts-registry.mjs      4 slash prompts embedding live brand resources
 │    └── completions-registry.mjs  completion/complete prefix lookup for slugs, ICPs, sections & channels
 ├── src/vault/
 │    ├── schema-validator.mjs  Strict validator for 6 brand JSON files + SHA-256 provenance hashing
 │    ├── vault-store.mjs       Precedence resolver, in-memory cache, atomic writes & fs.watch hot-reloader
 │    └── brand-scaffolder.mjs  init-brand generator across 5 business models
 ├── src/engines/
 │    ├── proof-matcher.mjs         Weighted BM25 + tag + funnel-stage + type proof ranker
 │    ├── slot-resolver.mjs         [INSERT: ...] slot parser, cited injector & gap preservation
 │    ├── compliance-checker.mjs    5-pillar 0-100 voice, legal, AI-slop & unverified numeric claim engine
 │    └── ecosystem-ingestor.mjs    Auto-normalizer for competitor-xray & growth-diff-engine artifacts
 └── src/config/
      └── client-config-generator.mjs  Antigravity 2.0, Claude Code, Cursor, Claude Desktop & Codex writers
```

## 2. Protocol & Transport Guarantees

1. **Dual-Revision MCP Compliance:**
   - Handshake clients (`2024-11-05`, `2025-03-26`, `2025-06-18`, `2025-11-25`) call `initialize` + `notifications/initialized`.
   - `2026-07-28` stateless clients call `server/discover` (returning `supportedVersions`, `ttlMs: 30000`, `cacheScope: "client"`) or invoke `tools/call` / `resources/read` / `prompts/get` directly without a prior handshake.
2. **STDIO Protocol Hygiene:** All server readiness banners, reload logs, and warnings write strictly to `process.stderr`. Only newline-delimited JSON-RPC frames write to `process.stdout`.
3. **Streamable HTTP Security:** Binds strictly to `127.0.0.1` by default, blocks untrusted browser `Origin` headers with `403`, enforces constant-time Bearer token auth (`401`) when configured, caps payloads at 1 MB (`413`), and emits `202 Accepted` on pure notifications.

## 3. Data Integrity & Provenance Flow

- Every proof record in `vault/brands/<slug>/proof.json` stores a 64-char SHA-256 `provenanceHash` over canonical `{ claim, quote, source.origin, source.url, source.verifiedDate }`.
- Write tools (`record_verified_proof`, `sync_ecosystem_artifact`) validate schemas first, write to a unique temp file in the target directory, atomically rename, reload the in-memory brand cache, and notify subscribed MCP clients via `notifications/resources/updated`.
