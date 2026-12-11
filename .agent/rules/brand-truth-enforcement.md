# Always-On Rule: Brand Truth Enforcement

1. Before drafting any marketing, CRO, pricing, PDP, ad, or email copy, query `brand-brain-mcp` (`list_brands`, `get_brand_profile`, `get_icp_profile`, `get_pricing_and_offers`, or `brand://{slug}/full-brief`).
2. **Zero Fabrication:** Never invent customer statistics, ROI percentages, case studies, testimonials, ratings, or uptime SLAs. Use verified entries from `proof.json` or emit explicit `[INSERT: specific proof needed]` tags.
3. **Slot Resolution & Compliance Gate:** Run `resolve_insert_slots` on drafts containing `[INSERT: ...]` tags, then verify final copy via `check_brand_compliance` (`>= 80/100`, `0` unverified numeric claims, `0` legal guardrail violations).
4. **Cross-Repo Memory Hygiene:** Sync outputs from `saimrohe11/competitor-xray` and `saimrohe11/growth-diff-engine` via `sync_ecosystem_artifact` so competitive battlecards and own-site P0/P1 priorities remain authoritative across sessions.
