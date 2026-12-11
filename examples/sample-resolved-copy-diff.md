# Sample Copy Diff: Unverified AI Draft -> Vault-Grounded Copy (`42/100 F` -> `100/100 S`)

Generated directly by running `resolve_insert_slots` (`src/engines/slot-resolver.mjs`) and `check_brand_compliance` (`src/engines/compliance-checker.mjs`) against `vault/brands/acme-cloud/`.

---

## 1. Before Draft (`42 / 100 — Grade F`, Failed)

```markdown
# Unlock the Power of Cloud Observability

AcmeCloud helps 10,000+ enterprises utilize cutting-edge synergy to cut cloud bills by 60% with 100% uptime.

- [INSERT: cloud compute waste savings ROI metric]
- [INSERT: FinLedger deployment rollback case study]
- [INSERT: G2 customer review rating]
```

### Diagnostic Findings (`check_brand_compliance`)
- **Verified Numeric Integrity (`0 / 30` — 3 CRITICAL violations):**
  - Line 3: Unverified statistic `60%` (not in `proof.json` or `offers.json`)
  - Line 3: Unverified statistic `100%` (not in `proof.json` or `offers.json`)
  - Line 3: Unverified statistic `10,000+ enterprises` (not in `proof.json` or `offers.json`)
- **Brand Terms & Voice (`4 / 25` — 4 hits):**
  - Line 1: Forbidden term `unlock the power`
  - Line 3: Forbidden term `cutting-edge`
  - Line 3: Forbidden term `synergy`
  - Line 3: Preferred substitution `utilize` -> use **`use`**
- **Legal Guardrails (`7.5 / 15` — 1 violation):**
  - Line 3: `"100% uptime"` violates `brand.json -> legalConstraints[0]` (*Never promise 100% uptime or zero-incident guarantees in marketing copy.*)
- **Open `[INSERT: ...]` Slots Detected (`3`):** Lines 5, 6, 7

---

## 2. Deterministic Slot Resolution (`resolve_insert_slots`)

| Line | Slot Placeholder | Matched Entry | Confidence | Provenance Source |
| ---: | --- | --- | ---: | --- |
| 5 | `[INSERT: cloud compute waste savings ROI metric]` | **`PRF-001`** | `1.000` | AcmeCloud Q3 2026 Aggregate Telemetry Benchmark (`2026-10-15`) |
| 6 | `[INSERT: FinLedger deployment rollback case study]` | **`PRF-002`** | `1.000` | FinLedger Signed Customer Case Study (`2026-09-22`) |
| 7 | `[INSERT: G2 customer review rating]` | **`PRF-005`** | `0.750` | G2 Verified Cloud Cost Management Category Snapshot (`2026-11-18`) |

---

## 3. After Draft (`100 / 100 — Grade S`, Passed)

```markdown
# Ship Zero-Downtime Releases & Cut Cloud Waste Without Platform Headcount

Connect your AWS IAM role and GitHub App in 6 minutes—then spot which pull request doubled your staging bill before Monday. [PRF-003]

- Engineering teams cut wasted AWS and GCP staging compute by 34% within 14 days of connecting AcmeCloud [PRF-001]
- FinLedger migrated 48 microservices onto AcmeCloud release gates, saving $48,000 per year while cutting rollback time from 42 minutes to 90 seconds [PRF-002]
- Rated 4.9/5 across 312 verified DevOps and SRE reviews on G2 [PRF-005]

Start your 14-day free trial on Starter ($79/mo) or Growth ($249/mo), backed by our 30-day unconditional money-back guarantee.
```

### Final Compliance Scorecard
| Pillar | Before | After | Delta |
| --- | ---: | ---: | ---: |
| **Verified Numeric Claim Integrity** | `0 / 30` | **`30 / 30`** | **`+30`** |
| **Brand Terms & Voice** | `4 / 25` | **`25 / 25`** | **`+21`** |
| **Legal & Regulatory Guardrails** | `7.5 / 15` | **`15 / 15`** | **`+7.5`** |
| **AI-Slop Purity** | `15 / 15` | **`15 / 15`** | `0` |
| **Readability & Customer-Centricity** | `15 / 15` | **`15 / 15`** (`FK 8.99`, `you:we 3:1`) | `0` |
| **Composite Compliance Score** | **`42 / 100 (F)`** | **`100 / 100 (S)`** | **`+58 pts`** |
