# 02 — Complete Reference: MCP Tools, Resources, Prompts & Completions

`brand-brain-mcp` implements pure-Node JSON-RPC 2.0 across handshake revisions (`2024-11-05` through `2025-11-25`) and the **`2026-07-28` stateless `server/discover`** specification.

## 1. All 10 MCP Tools

| Tool Name | Annotations | Required Params | Behavior |
| --- | --- | --- | --- |
| `list_brands` | `readOnlyHint: true` | — | Lists all brands with proof counts, ICP count, tier count, and last sync |
| `get_brand_profile` | `readOnlyHint: true` | `brand` | Returns `identity`, `voice`, legal rules, and validation status |
| `search_verified_proof` | `readOnlyHint: true` | `brand` | Ranked BM25 + tag + stage search across non-expired verified proof |
| `get_icp_profile` | `readOnlyHint: true` | `brand` | Returns ICP segments, JTBD Four Forces, VoC phrases, and hydrated counter-proof |
| `get_pricing_and_offers` | `readOnlyHint: true` | `brand` | Returns tiers, discounts, trial policy, guarantees, CTAs, and guardrails |
| `check_brand_compliance` | `readOnlyHint: true` | `brand`, `draft` | 5-pillar 0–100 audit (numeric integrity, voice, legal, AI-slop, readability) |
| `resolve_insert_slots` | `readOnlyHint: true` | `brand`, `draft` | Resolves `[INSERT: ...]` placeholders with cited proof + reports remaining gaps |
| `record_verified_proof` | `readOnlyHint: false` | `brand`, `type`, `claim`, `source` | Appends/updates `proof.json` atomically with SHA-256 provenance hash |
| `sync_ecosystem_artifact` | `idempotentHint: true` | `brand`, `filePath \| artifactJson` | Ingests `competitor-xray` or `growth-diff-engine` JSON into `ecosystem.json` |
| `get_competitor_memory` | `readOnlyHint: true` | `brand` | Returns stored rival weaknesses, MarTech stack, avoided clichés & own-site P0/P1s |

All tools return standard `content: [{ type: "text", text }]` plus structured `structuredContent` JSON.

## 2. Resources & URI Templates

- **Static Resource:** `brand://index` (`application/json`) — summary table of every loaded brand.
- **Concrete Briefs:** `brand://{slug}/full-brief` (`text/markdown`) — complete formatted brand brief ready for context injection.
- **Dynamic URI Template:** `brand://{slug}/{section}` where `{section}` is `identity | voice | proof | icps | offers | ecosystem | full-brief`.
- **Subscriptions:** Clients can call `resources/subscribe` / `resources/unsubscribe` on any `brand://` URI to receive `notifications/resources/updated` on hot-reload or write tools.

## 3. MCP Slash Prompts

1. `brand-brief-for-cro(brand, channel, icpId?)` — embeds `brand://{brand}/full-brief` + channel rules.
2. `resolve-draft-proof-slots(brand, draft)` — embeds `brand://{brand}/proof` + slot resolution guardrails.
3. `brand-compliance-audit(brand, draft)` — embeds `brand://{brand}/voice` + compliance audit steps.
4. `competitor-counter-brief(brand, competitorDomain?)` — embeds `brand://{brand}/ecosystem` + counter-positioning workflow.

## 4. Autocompletion (`completion/complete`)

Supports prefix completions for prompt and resource arguments:
- `brand` / `slug` -> all loaded brand slugs
- `section` -> `identity`, `voice`, `proof`, `icps`, `offers`, `ecosystem`, `full-brief`
- `icpId` -> ICP segment IDs (scoped to `context.arguments.brand` when supplied)
- `channel` -> `landing-page`, `pricing-page`, `ecommerce-pdp`, `paid-ads`, `email-sequence`
- `type` / `category` -> `metric`, `case_study`, `testimonial`, `certification`, `award`, `review_aggregate`
- `competitorDomain` -> synced rival domains for the target brand
