## Summary
- What changed in this PR?

## Verification Checklist
- [ ] Zero external runtime dependencies added (`package.json` `dependencies` remains empty)
- [ ] `node scripts/sync-adapters.mjs` executed if `skills/brand-brain-mcp/` changed
- [ ] `node scripts/validate-skill.mjs` passed cleanly
- [ ] `node bin/cli.mjs validate-vault` passed cleanly
- [ ] `node --test tests/*.test.mjs` passed 100% (including live STDIO and HTTP MCP protocol suites)
- [ ] Zero non-JSON lines written to `process.stdout` in `--stdio` mode
