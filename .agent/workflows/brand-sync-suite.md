---
description: Ingest competitor-xray and growth-diff-engine JSON artifacts into brand ecosystem memory
---

# /brand-sync-suite Workflow

1. Locate the latest JSON outputs from `saimrohe11/competitor-xray` (`xray-report.json`, `battlecard.json`, or `cro-handoff.json`) and/or `saimrohe11/growth-diff-engine` (`patch-plan.json`).
2. Ingest each artifact into the brand's `ecosystem.json`:
   ```bash
   node bin/cli.mjs sync-artifact <path-to-artifact.json> --brand <slug>
   ```
3. Verify synced intelligence via MCP tool `get_competitor_memory(brand="<slug>")` or resource `brand://<slug>/ecosystem`.
4. Generate an updated counter-positioning brief using MCP prompt `competitor-counter-brief` grounded in verified `proof.json` entries.
