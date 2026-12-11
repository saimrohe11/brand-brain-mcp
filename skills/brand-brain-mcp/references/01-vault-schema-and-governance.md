# 01 — Vault Schema, Provenance Governance & Multi-Brand Layout

Each client or brand inside `vault/brands/<slug>/` owns six modular, Git-friendly JSON files validated by `src/vault/schema-validator.mjs`.

## 1. Directory & Resolution Precedence

`src/vault/vault-store.mjs` locates the Truth Vault using strict deterministic precedence:

1. Explicit `--vault <dir>` CLI flag
2. `BRAND_BRAIN_VAULT` environment variable
3. `${CLAUDE_PROJECT_DIR}/vault` (when present)
4. Default repository `./vault`

Agency workspaces store multiple clients side-by-side (`vault/brands/acme-cloud/`, `vault/brands/velora-skin/`) so a single MCP server switches cleanly across B2B SaaS, D2C e-commerce, and agency brands via the `brand` argument.

## 2. The 6 Canonical Brand Files

| File | Required Fields | Purpose |
| --- | --- | --- |
| `brand.json` | `slug`, `name`, `tagline`, `website`, `industry`, `businessModel`, `positioning`, `legalConstraints[]` | Core identity, mechanism, competitors, and non-negotiable legal boundaries |
| `voice.json` | `tonePillars[]`, `readingGradeTarget{min,max}`, `audienceType`, `preferredTerms[]`, `forbiddenTerms[]`, `formattingRules[]`, `sampleGoldenLines[]`, `sampleOffBrandLines[]` | Enforceable voice rules and banned terminology |
| `proof.json` | `entries[]` (`id`, `type`, `claim`, `numericValues[]`, `quote?`, `attribution?`, `tags[]`, `funnelStages[]`, `source{origin,url,verifiedDate,expiresAt?}`, `provenanceHash`, `status`) | Audited proof repository powering `search_verified_proof`, `resolve_insert_slots`, and numeric claim checks |
| `icps.json` | Array of segments (`id`, `name`, `role`, `sophisticationLevel`, `awarenessStage`, `jtbdFourForces`, `stickyVocPhrases[]`, `topObjections[]`) | Buyer psychology and objection-to-proof mappings (`counterProofIds[]`) |
| `offers.json` | `tiers[]`, `trialPolicy`, `guarantees[]`, `approvedCtas[]`, `discountGuardrails` | Single source of truth for prices, trial durations, guarantees, and CTAs |
| `ecosystem.json` | `lastSyncedAt`, `competitors[]`, `ownSiteAudits[]` | Synchronized `competitor-xray` & `growth-diff-engine` intelligence with `scoreHistory[]` |

## 3. SHA-256 Provenance Hashing & Proof Expiration

- Every entry in `proof.json` carries a 64-character SHA-256 `provenanceHash` calculated over canonical `{ claim, quote, origin, url, verifiedDate }` via `computeProvenanceHash()`.
- If someone manually edits a claim or quote without updating provenance, `validate-vault` flags a drift warning while `record_verified_proof` automatically computes and stamps the exact hash on atomic disk write.
- Entries with `status !== "verified"` OR `source.expiresAt < today (YYYY-MM-DD)` transition to `effectiveStatus: "expired"` at load time and are automatically excluded from `search_verified_proof` and `resolve_insert_slots`.

## 4. Onboarding & Hot-Reload Commands

```bash
# Scaffold a clean brand directory (b2b_saas, d2c_ecommerce, agency, edtech, local_service)
node bin/cli.mjs init-brand northstar-ops --name "Northstar Ops" --model b2b_saas

# Validate all schemas, provenance hashes, and ICP counterProofIds cross-references
node bin/cli.mjs validate-vault
```

Running `serve --watch` attaches a debounced `fs.watch` listener that reloads edited brand JSON files in 120ms and sends `notifications/resources/updated` to subscribed MCP clients.
