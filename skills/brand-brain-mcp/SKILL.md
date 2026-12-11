---
name: brand-brain-mcp
description: Zero-dependency Multi-Brand Truth Vault and Model Context Protocol (MCP) server serving verified brand voice, ICPs, pricing, legal guardrails, [INSERT] proof resolution, and cross-repo competitive memory to Claude Code, Antigravity, Cursor, Claude Desktop, and Codex.
license: MIT
---

# Brand Brain MCP — Central Truth Vault & Growth Suite Memory

**`brand-brain-mcp`** eliminates AI copy hallucinations by grounding every agent, prompt, and workflow in verified brand truth across the 4-repo AI Growth Engineering Suite (`saimrohe11/competitor-xray`, `saimrohe11/cro-content-writer`, `saimrohe11/growth-diff-engine`, and `saimrohe11/brand-brain-mcp`).

## Non-Negotiable Ground Truth Rules

1. **Query Before Drafting:** Always read `brand://{slug}/full-brief` or call `get_brand_profile` + `get_pricing_and_offers` before writing headlines, landing pages, PDPs, emails, or ads.
2. **Never Invent Proof or Metrics:** Every percentage, dollar figure, timeline, customer logo, or quote MUST come from `proof.json` (`search_verified_proof` / `resolve_insert_slots`) or `offers.json`. When no verified entry exists, output an explicit `[INSERT: specific proof needed]` placeholder.
3. **Never Guess Legal Claims:** Strictly obey every rule in `brand.json -> legalConstraints[]` and `voice.json -> forbiddenTerms[]`.
4. **Verify Before Shipping:** Run `check_brand_compliance` (or `node bin/cli.mjs check <file> --brand <slug>`) and confirm **0 unverified numeric claims**, **0 legal violations**, and score **>= 80/100**.

## On-Demand Reference Playbooks (Progressive Disclosure)

Load only the specific playbook matching your active task:

| Task | Load Reference |
| --- | --- |
| Designing or auditing `vault/brands/<slug>/*.json`, SHA-256 provenance, or proof expiration | [01-vault-schema-and-governance.md](references/01-vault-schema-and-governance.md) |
| Calling the 10 MCP tools, `brand://{slug}/{section}` URI templates, prompts, or completions | [02-mcp-tools-and-resources.md](references/02-mcp-tools-and-resources.md) |
| Eliminating `[INSERT: ...]` placeholders and catching fabricated numbers deterministically | [03-proof-slot-resolution.md](references/03-proof-slot-resolution.md) |
| Running the closed-loop 4-repo suite (`competitor-xray` + `cro-content-writer` + `growth-diff-engine`) | [04-ecosystem-orchestration.md](references/04-ecosystem-orchestration.md) |
| Configuring Antigravity 2.0, Claude Code, Cursor, Claude Desktop, Codex & Streamable HTTP auth | [05-client-setup-and-security.md](references/05-client-setup-and-security.md) |

## Ready-to-Use Templates

- **10-Minute Client Intake:** [brand-onboarding-questionnaire.md](templates/brand-onboarding-questionnaire.md)
- **Proof QA Sign-Off:** [proof-verification-checklist.md](templates/proof-verification-checklist.md)

## Quick Execution Sequence

### 1. Ground & Write (`brand-brain-mcp` -> `cro-content-writer`)
1. Call `list_brands` to confirm target `<slug>` (e.g., `acme-cloud` or `velora-skin`).
2. Call `get_brand_profile`, `get_icp_profile`, and `get_pricing_and_offers` (or invoke MCP prompt `brand-brief-for-cro`).
3. Draft copy using `icps.json` sticky VoC phrases and `offers.json` exact prices/guarantees. Emit `[INSERT: ...]` tags anywhere proof has not yet been pulled.

### 2. Resolve Proof Slots & Audit
1. Run `resolve_insert_slots(brand, draft)` to replace `[INSERT: ...]` tags with cited `proof.json` claims (`[PRF-XXX]`) while keeping unverified gaps untouched.
2. Run `check_brand_compliance(brand, resolvedText)` to verify numeric claim integrity (30 pts), brand voice/forbidden terms (25 pts), legal guardrails (15 pts), AI-slop purity (15 pts), and readability/pronoun ratio (15 pts).

### 3. Close the Ecosystem Loop
1. Run `sync_ecosystem_artifact` on outputs from `competitor-xray` (`xray-report.json`, `battlecard.json`, `cro-handoff.json`) or `growth-diff-engine` (`patch-plan.json`).
2. Call `get_competitor_memory` or invoke `competitor-counter-brief` to ship counter-positioned fixes grounded in verified own-brand proof.
