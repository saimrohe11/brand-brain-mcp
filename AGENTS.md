# AGENTS.md — Universal Agent Instructions (Codex / Open Standards)

`brand-brain-mcp` implements both the **Model Context Protocol (JSON-RPC 2.0 + 2026-07-28 `server/discover`)** and the **Agent Skills Open Standard** (`skills/brand-brain-mcp/SKILL.md`) with zero external runtime dependencies on Node.js v18+.

## Quick Execution Map
- **Start MCP Server (STDIO):** `node bin/cli.mjs serve --stdio --watch`
- **Start MCP Server (Streamable HTTP):** `node bin/cli.mjs serve --http --port 3333 --watch`
- **Inspect Registered Tools/Resources:** `node bin/cli.mjs inspect`
- **Resolve `[INSERT: ...]` Proof Slots:** `node bin/cli.mjs resolve-slots <draft.md> --brand <slug>`
- **Audit Brand & Truth Compliance:** `node bin/cli.mjs check <draft.md> --brand <slug> --min-score 80`
- **Sync Ecosystem Artifact:** `node bin/cli.mjs sync-artifact <xray-or-patch.json> --brand <slug>`
- **Validate & Test Repo:** `node scripts/validate-skill.mjs && node --test tests/*.test.mjs`

## Behavioral Constraints
1. **Strict STDIO Hygiene:** In `--stdio` mode, NEVER write non-JSON-RPC text to `process.stdout`; all diagnostics go strictly to `process.stderr`.
2. **Zero Fabrication:** Never invent customer stats, case studies, ratings, or guarantees. Match verified proof in `vault/brands/<slug>/proof.json` or preserve `[INSERT: ...]` placeholders.
3. **Sync Adapters:** After updating `skills/brand-brain-mcp/`, run `node scripts/sync-adapters.mjs` to keep `.agent/skills/brand-brain-mcp/` byte-identical.
