# GEMINI.md — Google Antigravity Context

`brand-brain-mcp` is the central Truth Vault & MCP Server connecting the 4-repo AI Growth Engineering Suite (`saimrohe11/competitor-xray`, `saimrohe11/cro-content-writer`, `saimrohe11/growth-diff-engine`, and `saimrohe11/brand-brain-mcp`).

## Antigravity Integration
- **Canonical Skill Mirror:** `.agent/skills/brand-brain-mcp/` (kept byte-identical via `node scripts/sync-adapters.mjs`).
- **Always-On Rule:** `.agent/rules/brand-truth-enforcement.md`
- **Slash Workflows:**
  - `/brand-onboard`: Scaffold & validate a new multi-brand truth vault
  - `/brand-resolve-proof`: Resolve `[INSERT: ...]` slots and verify 0–100 compliance
  - `/brand-sync-suite`: Ingest `competitor-xray` and `growth-diff-engine` outputs into brand memory
- **MCP Registration:** Run `node bin/cli.mjs configure --client antigravity --write` to wire `brand-brain` into `~/.gemini/config/mcp_config.json`.
