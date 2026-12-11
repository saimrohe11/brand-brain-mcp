# Changelog

All notable changes to **`brand-brain-mcp`** are documented in this file.

## [1.0.0] — 2026-12-11

### Added
- **Pure-Node MCP Protocol Engine (`src/protocol/`):** Native JSON-RPC 2.0 parser/dispatcher supporting handshake revisions (`2024-11-05`, `2025-03-26`, `2025-06-18`, `2025-11-25`) and `2026-07-28` stateless `server/discover`.
- **Dual Transports:** Strict newline-delimited STDIO (`stdio-transport.mjs`) and localhost-hardened Streamable HTTP (`http-transport.mjs` with `Origin` 403 defense, constant-time Bearer auth, `202` notification support, and `/health`).
- **Multi-Brand Truth Vault (`src/vault/`):** Strict schema validation across 6 modular JSON files per brand (`brand.json`, `voice.json`, `proof.json`, `icps.json`, `offers.json`, `ecosystem.json`), SHA-256 provenance hashing, automatic expiration filtering, atomic writes, and debounced `fs.watch` hot-reload.
- **Deterministic Intelligence Engines (`src/engines/`):** Weighted BM25 proof matcher, `[INSERT: ...]` slot resolver, 5-pillar 0–100 brand compliance & unverified numeric claim detector, and cross-repo artifact ingestor for `saimrohe11/competitor-xray` and `saimrohe11/growth-diff-engine`.
- **Full MCP Capability Surface (`src/mcp/`):** 10 tools with JSON Schemas & MCP annotations, `brand://index` + `brand://{slug}/{section}` resources, 4 user-facing prompts, and `completion/complete` handlers.
- **Demo Multi-Brand Vaults (`vault/brands/`):** `acme-cloud` (B2B SaaS) and `velora-skin` (D2C Skincare).
- **Multi-Client Config Generator & Companion Skill:** `configure --client ...` for Antigravity 2.0, Claude Code, Cursor, Claude Desktop, and OpenAI Codex plus canonical `skills/brand-brain-mcp/` synced to `.agent/skills/brand-brain-mcp/`.
- **Offline Test Suite (`tests/`):** Unit, live child-process STDIO JSON-RPC, live Streamable HTTP, and repo parity tests running on pure `node:test`.
