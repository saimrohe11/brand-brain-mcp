# 03 — Proof Slot Resolution & Unverified Numeric Claim Detection

The #1 failure mode of AI growth copywriting is hallucinated social proof (invented `47% faster` metrics, unverified G2 ratings, or fabricated quotes). `brand-brain-mcp` prevents this deterministically through two paired engines.

## 1. Resolving `[INSERT: ...]` Placeholders (`src/engines/slot-resolver.mjs`)

1. Drafts authored by `cro-content-writer` or `growth-diff-engine` use explicit `[INSERT: description]` markers wherever empirical evidence is needed.
2. `resolve_insert_slots` parses every `/\[\s*INSERT\s*:\s*([^\]]+)\]/gi` match with exact 1-based line numbers.
3. Each slot description runs through `src/engines/proof-matcher.mjs` (weighted BM25 + tag recall + funnel-stage + proof-type intent scoring over verified, non-expired `proof.json` entries).
4. **Confidence Gate (`>= 0.35` default) & Zero-Hallucination Guard:**
   - If the slot asks for domain topics (e.g. `HIPAA hospital audit`) and **zero** domain tokens match any proof entry, confidence is forced to `0`.
   - Confident matches inject the verified `claim` (or attributed `quote` when the slot asks for a quote/testimonial) tagged with `[PRF-XXX]` and return full citation provenance (`sourceOrigin`, `sourceUrl`, `verifiedDate`, `provenanceHash`).
   - Low-confidence / unmatched slots are **left untouched in the text** and listed in `unresolvedGaps[]` with concrete collection guidance.

## 2. Detecting Unverified Numeric Claims (`src/engines/compliance-checker.mjs`)

Even when a writer omits `[INSERT: ...]` tags and types numbers directly, `check_brand_compliance` catches fabricated figures across 5 weighted pillars (100 points total):

1. **Verified Numeric Claim Integrity (30 pts):** Registers typed numeric keys (`pct:`, `money:`, `mult:`, `rating:`, `unit:`, `num:`) from all active verified `proof.json` entries and `offers.json` prices/discounts/guarantees. Every statistic in the draft (`\d+%`, `$amount`, `Nx`, `4.x/5`, quantified durations/counts) not found in that registry is flagged as a **CRITICAL UNVERIFIED CLAIM** with exact line number (and automatically fails `passed: false` even if total score >= 80!).
2. **Brand Terms & Voice (25 pts):** Flags `voice.forbiddenTerms[]` (-6 pts) and `voice.preferredTerms[]` (`avoid -> useInstead`, -3 pts).
3. **Legal & Regulatory Guardrails (15 pts):** Evaluates quoted forbidden phrases and domain rules in `brand.legalConstraints[]` (-7.5 pts per violation, fails `passed: false`).
4. **AI-Slop Purity (15 pts):** Checks 100+ banned corporate/AI clichés aligned directly with `cro-content-writer` and `growth-diff-engine`.
5. **Readability & Customer-Centricity (15 pts):** Verifies Flesch-Kincaid grade against `voice.readingGradeTarget` and checks `you:we` pronoun ratio.

## 3. CLI Verification Gates

```bash
# Resolve slots into a clean draft file
node bin/cli.mjs resolve-slots ./draft.md --brand acme-cloud --out ./draft-resolved.md

# Enforce >= 85 compliance and 0 unverified claims in CI or pre-commit
node bin/cli.mjs check ./draft-resolved.md --brand acme-cloud --min-score 85
```
