# CLAUDE.md — Brand Brain MCP Repository Guide

This repository provides a **zero-dependency Node.js v18+ Multi-Brand Truth Vault and Model Context Protocol (MCP) Server** connecting `saimrohe11/competitor-xray`, `saimrohe11/cro-content-writer`, and `saimrohe11/growth-diff-engine` to Claude Code, Google Antigravity, Cursor, Claude Desktop, and OpenAI Codex.

## Core Architecture
- `src/protocol/`: Pure-Node JSON-RPC 2.0 parser/validator, MCP dispatcher supporting handshake revisions (`2024-11-05`–`2025-11-25`) + `2026-07-28` stateless `server/discover`, newline-delimited STDIO transport, and localhost-hardened Streamable HTTP transport (`POST /mcp`, Origin 403 check, optional Bearer auth).
- `src/vault/`: Strict schema validation for 6 JSON files per brand (`brand.json`, `voice.json`, `proof.json`, `icps.json`, `offers.json`, `ecosystem.json`), SHA-256 provenance hashing, atomic writes, debounced `fs.watch` hot-reloader, and brand scaffolding.
- `src/engines/`: BM25 weighted proof matcher, `[INSERT: ...]` slot resolver, 5-pillar 0–100 brand compliance & unverified numeric claim detector, and cross-repo ecosystem ingestor.
- `src/mcp/`: 10 MCP tools with JSON Schemas + tool annotations, `brand://index` & `brand://{slug}/{section}` resources, 4 slash prompts, and `completion/complete` handlers.
- `skills/brand-brain-mcp/`: Canonical Agent Skill (`SKILL.md` < 380 lines + 5 `references/` + 2 `templates/`).

## Mandatory Verification Commands After Editing
```bash
node scripts/sync-adapters.mjs
node scripts/validate-skill.mjs
node bin/cli.mjs validate-vault
node --test tests/*.test.mjs
```

## Non-Negotiables
- Zero external runtime dependencies in `src/`, `scripts/`, `bin/`, or `tests/`.
- Strict `stdout` hygiene in `--stdio` mode: only valid newline-delimited JSON-RPC 2.0 frames.
- Never write temporary test data into `vault/brands/`; protocol write tests must run against cloned temp directories.
