---
description: Resolve all [INSERT: ...] proof placeholders in a draft using verified vault entries and verify 0-100 compliance
---

# /brand-resolve-proof Workflow

1. Identify target brand `<slug>` (via `list_brands`) and draft file path `<draft-file>`.
2. Resolve verified proof slots without inventing missing claims:
   ```bash
   node bin/cli.mjs resolve-slots <draft-file> --brand <slug> --out <resolved-file>
   ```
3. Audit the resolved copy for unverified numeric claims, forbidden terms, legal guardrails, AI-slop clichés, and reading grade:
   ```bash
   node bin/cli.mjs check <resolved-file> --brand <slug> --min-score 85
   ```
4. For any remaining `[INSERT: ...]` gaps, ask the user for source evidence using `skills/brand-brain-mcp/templates/proof-verification-checklist.md` and save new proof via `record_verified_proof`.
