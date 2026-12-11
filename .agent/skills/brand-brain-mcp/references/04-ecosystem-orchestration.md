# 04 — Closed-Loop 4-Repo AI Growth Engineering Suite Orchestration

`brand-brain-mcp` acts as the persistent shared brain connecting all four repositories in the `saimrohe11` AI Growth Engineering Suite.

## Architecture Flow

```text
saimrohe11/brand-brain-mcp  <-- Central Memory & Verification Layer
   ├── Feeds Brand Voice, ICPs, Offers & Verified Proof --> saimrohe11/cro-content-writer
   ├── Ingests xray-report.json / battlecard.json       <-- saimrohe11/competitor-xray
   ├── Ingests patch-plan.json & Resolves [INSERT]      <--> saimrohe11/growth-diff-engine
```

## End-to-End 5-Stage Operator Workflow

### Stage 1: Verify or Onboard Brand Memory
- Ensure target `<slug>` exists (`list_brands`) or scaffold via `node bin/cli.mjs init-brand <slug>`.
- Populate client intake using [brand-onboarding-questionnaire.md](../templates/brand-onboarding-questionnaire.md) and validate (`node bin/cli.mjs validate-vault`).

### Stage 2: Competitive Intelligence (`competitor-xray` -> `brand-brain-mcp`)
1. Run `saimrohe11/competitor-xray` against 1–3 competitors to emit `xray-report.json`, `battlecard.json`, or `cro-handoff.json`.
2. Sync directly into your brand's `ecosystem.json`:
   ```bash
   node bin/cli.mjs sync-artifact ../competitor-xray/xray-output/xray-report.json --brand acme-cloud
   ```
   Or via MCP tool: `sync_ecosystem_artifact(brand="acme-cloud", filePath="...")`.

### Stage 3: High-Converting Copy (`brand-brain-mcp` -> `cro-content-writer`)
1. Pull grounded context using `brand-brief-for-cro` or `competitor-counter-brief`.
2. Draft conversion copy following `cro-content-writer`'s 7-metric standard while injecting `[INSERT: ...]` wherever proof is not yet verified.
3. Run `resolve_insert_slots` to fill verified proof (`[PRF-XXX]`), then `check_brand_compliance` (`score >= 85`, `0` unverified numeric claims).

### Stage 4: Own-Site Audit & Diff (`growth-diff-engine` <-> `brand-brain-mcp`)
1. Run `saimrohe11/growth-diff-engine diff` against your live site + local codebase + `xray-report.json`.
2. Feed generated rewrite briefs through `resolve_insert_slots` before editing frontend source files so zero `[INSERT: ...]` placeholders or unverified statistics ship to production.
3. Ingest `growth-output/patch-plan.json` back into `brand-brain-mcp`:
   ```bash
   node bin/cli.mjs sync-artifact ../growth-diff-engine/growth-output/patch-plan.json --brand acme-cloud
   ```

### Stage 5: Post-Ship Verification & Continuous Memory
- After deploying fixes and running `growth-diff-engine verify`, re-sync the updated `patch-plan.json` so `ecosystem.json -> ownSiteAudits[].scoreHistory[]` preserves the verified Before/After delta (e.g., `28/100 -> 94/100`).
- Whenever a new case study or A/B test winner finishes, persist it via `record_verified_proof` so every future copy session reuses that proven winner automatically.
