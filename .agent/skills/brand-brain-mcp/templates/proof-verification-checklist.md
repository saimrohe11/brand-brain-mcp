# Proof Verification & QA Sign-Off Checklist

Run this verification checklist before adding any entry to `proof.json` or passing `record_verified_proof`.

## 1. Source Provenance Audit
- [ ] **Verifiable Origin:** Entry names the specific study, billing ledger, G2 snapshot, customer interview, or signed case study (`source.origin`).
- [ ] **Accessible Source URL:** `source.url` points to the live public page, internal benchmark report, or archived interview URI.
- [ ] **Verification Date:** `source.verifiedDate` uses `YYYY-MM-DD` reflecting when the claim was audited.
- [ ] **Expiration Policy:** Time-sensitive benchmarks and review snapshots include `source.expiresAt` (`YYYY-MM-DD`, typically 6–12 months out) so stale numbers auto-expire.

## 2. Numeric & Attribution Accuracy
- [ ] **Exact Numbers Extracted:** Every percentage, dollar figure, duration, and sample size (`n=...`) in `claim` is listed explicitly in `numericValues[]`.
- [ ] **Quote Fidelity:** If `quote` is non-null, it is verbatim from the customer and paired with exact `attribution` (`name`, `role`, `company`).
- [ ] **No Extrapolation:** Averages, medians, and single-customer case study outliers are clearly scoped (never presented as universal guarantees).

## 3. Legal & Brand Voice Alignment
- [ ] **Zero Legal Conflicts:** Claim complies with every item in `brand.json -> legalConstraints[]` (no medical cure claims, unverified compliance badges, or 100% uptime promises).
- [ ] **Zero Forbidden Terms:** Claim wording avoids `voice.forbiddenTerms[]` and follows `voice.preferredTerms[]`.

## 4. Automated Integrity Verification
- [ ] Run `node bin/cli.mjs validate-vault` and confirm **0 errors** and **0 `provenanceHash` drift warnings**.
- [ ] Test resolution via `node bin/cli.mjs resolve-slots <sample-draft.md> --brand <slug>` and confirm `check_brand_compliance` passes `>= 85/100`.
