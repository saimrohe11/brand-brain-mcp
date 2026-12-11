# Contributing to `brand-brain-mcp`

Contributions are welcome! To preserve reliability, portability, and zero-install ergonomics across all AI coding agents, please observe these rules:

1. **Zero External Runtime Dependencies:** Keep `package.json` `dependencies` empty. Use pure Node.js v18+ built-in ESM modules (`node:*`) across `src/`, `scripts/`, `bin/`, and `tests/`.
2. **Strict STDIO Hygiene:** Never write anything except newline-delimited JSON-RPC 2.0 messages to `process.stdout` during `serve --stdio`. Route all logs and diagnostics strictly to `process.stderr`.
3. **Cross-Platform Safety:** Use `node:path`, `os.homedir()`, and `pathToFileURL()` so everything runs identically on Windows PowerShell, macOS, and Linux CI.
4. **Progressive Disclosure & Sync:** Keep `skills/brand-brain-mcp/SKILL.md` under **380 lines**, place detailed playbooks inside `skills/brand-brain-mcp/references/`, and sync adapters after editing:
   ```bash
   node scripts/sync-adapters.mjs
   ```
5. **Required Checks Before Opening a PR:**
   ```bash
   node scripts/validate-skill.mjs
   node bin/cli.mjs validate-vault
   node bin/cli.mjs inspect
   node --test tests/*.test.mjs
   ```
   Ensure `vault/brands/` remains free of temporary test artifacts (`git status` clean).
