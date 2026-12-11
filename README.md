<div align="center">

<img src="assets/banner.svg" alt="Brand Brain MCP — Zero-Dependency Multi-Brand Truth Vault & MCP Server" width="100%" />

<br /><br />

[![License: MIT](https://img.shields.io/badge/License-MIT-18181B?style=flat-square&labelColor=09090B&color=DC2626)](LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0_Runtime-18181B?style=flat-square&labelColor=09090B&color=27272A)](package.json)
[![Node.js 18+](https://img.shields.io/badge/Node.js-18%2B_ESM-18181B?style=flat-square&labelColor=09090B&color=27272A)](package.json)
[![MCP Spec](https://img.shields.io/badge/MCP_Spec-2024--11--05_%E2%86%92_2026--07--28-18181B?style=flat-square&labelColor=09090B&color=DC2626)](src/protocol/mcp-server.mjs)
[![Suite Hub](https://img.shields.io/badge/AI_Growth_Suite-Central_Memory_Layer-18181B?style=flat-square&labelColor=09090B&color=27272A)](ARCHITECTURE.md)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy_Me_a_Coffee-Support-DC2626?style=flat-square&logo=buy-me-a-coffee&logoColor=white)](https://buymeacoffee.com/saimrohe11)

<br />

**A zero-dependency, Multi-Brand Truth Vault & Model Context Protocol (MCP) Server built in pure Node.js v18+ ESM that eliminates AI copy hallucinations by serving verified brand voice, ICPs, pricing, legal constraints, `[INSERT: ...]` proof resolution, and cross-repo competitive memory directly to Claude Code, Google Antigravity, Cursor, Claude Desktop, and OpenAI Codex.**

</div>

---

## Complete 4-Repo AI Growth Operating System

**`brand-brain-mcp`** is the central truth & memory hub uniting all four repositories in the `saimrohe11` AI Growth Engineering Suite:

```mermaid
flowchart TB
    BB["🧠 saimrohe11/brand-brain-mcp<br/>Central Truth Vault & MCP Server (STDIO + Streamable HTTP)<br/>Brand Voice · Verified Proof (SHA-256) · ICPs · Offers · Legal Rules"]

    CX["🔍 saimrohe11/competitor-xray<br/>Live Rival Teardown & MarTech Intelligence<br/>(xray-report.json / battlecard.json / cro-handoff.json)"]
    CCW["✍️ saimrohe11/cro-content-writer<br/>Empirical Conversion Copywriter<br/>(7-Metric Anti-Slop Standard + [INSERT] Slots)"]
    GDE["⚡ saimrohe11/growth-diff-engine<br/>6-Pillar Own-Site Audit & Code Patcher<br/>(patch-plan.json + Before/After Verification)"]

    CX -->|"sync_ecosystem_artifact<br/>(rival weaknesses, pricing, clichés)"| BB
    BB -->|"brand://{slug}/full-brief<br/>brand-brief-for-cro & get_icp_profile"| CCW
    CCW -->|"resolve_insert_slots +<br/>check_brand_compliance"| BB
    GDE -->|"sync_ecosystem_artifact<br/>(own-site P0/P1 scores & delta history)"| BB
    BB -->|"resolve_insert_slots<br/>(zero unverified stats in code patches)"| GDE
```

---

## Why `brand-brain-mcp` Exists

| Problem Without Truth Vault | Solution With `brand-brain-mcp` |
| --- | --- |
| LLMs invent `47% faster` or `4.9/5` stats mid-draft | **Unverified Numeric Claim Detector** catches every number absent from `proof.json` or `offers.json` with exact line numbers |
| Drafts leave broken `[INSERT: customer metric]` tags behind | **`resolve_insert_slots`** matches each `[INSERT: ...]` via weighted BM25, injects cited `[PRF-XXX]` proof, and preserves missing gaps safely |
| Repeating brand voice, prices & FDA/SOC2 constraints every chat | **Dual-Revision MCP Server** (`2024-11-05`..`2025-11-25` + `2026-07-28` `server/discover`) exposes 10 tools, `brand://` resources & 4 prompts live |
| Agency workspaces leak B2B copy rules into D2C brands | **Multi-Brand Vault** (`acme-cloud` B2B SaaS + `velora-skin` D2C Skincare) isolates voice, legal rules, ICPs & proof per slug |
| `competitor-xray` & `growth-diff-engine` insights rot in folders | **`sync_ecosystem_artifact`** normalizes rival gaps & own-site P0/P1 audit history directly into `ecosystem.json` |

---

## Verified Before vs. After Compliance Proof

Captured directly from running our deterministic slot resolver and 5-pillar compliance checker against `vault/brands/acme-cloud/` ([Inspect Full Copy Diff](examples/sample-resolved-copy-diff.md)):

| Compliance Pillar | Before Draft (`F`) | After Resolution (`S`) | Verified Delta |
| --- | ---: | ---: | ---: |
| **Verified Numeric Claim Integrity** | `0 / 30` (3 fabricated stats) | **`30 / 30`** (`0` unverified) | **`+30`** |
| **Brand Terms & Voice** | `4 / 25` (`unlock the power`, `synergy`, `utilize`) | **`25 / 25`** (100% aligned) | **`+21`** |
| **Legal & Regulatory Guardrails** | `7.5 / 15` (`100% uptime` breach) | **`15 / 15`** (`0` legal violations) | **`+7.5`** |
| **AI-Slop Purity** | `15 / 15` | **`15 / 15`** | `0` |
| **Readability & Customer-Centricity** | `15 / 15` (`FK 8.26`) | **`15 / 15`** (`FK 8.99`, `you:we 3:1`) | `0` |
| **Composite Compliance Score** | **`42 / 100 (F)`** | **`100 / 100 (S)`** | **`+58 pts`** |

---

## Quick Setup (Zero `npm install`, Pure Node.js v18+)

### Windows (PowerShell)

```powershell
git clone https://github.com/saimrohe11/brand-brain-mcp.git
cd brand-brain-mcp

# 1. Validate skill budgets, vault schemas & run unit + live STDIO/HTTP MCP tests
node scripts/validate-skill.mjs; if ($LASTEXITCODE -eq 0) { node bin/cli.mjs inspect }; if ($LASTEXITCODE -eq 0) { node --test tests/*.test.mjs }

# 2. Generate & optionally write your client MCP config safely (creates .bak backup)
node bin/cli.mjs configure --client antigravity --write
node bin/cli.mjs install --target all --scope project
```

### macOS & Linux

```bash
git clone https://github.com/saimrohe11/brand-brain-mcp.git
cd brand-brain-mcp

node scripts/validate-skill.mjs && node bin/cli.mjs inspect && node --test tests/*.test.mjs

# Install companion skill, rules & workflows + generate client MCP configs
./install.sh --target all --scope global
node bin/cli.mjs configure --client all
```

---

## Multi-Client MCP Wiring

Run `node bin/cli.mjs configure --client all` to print OS-resolved absolute paths for your machine ([Full Sample Configs](examples/sample-client-configs.md)):

| Client | Target Config / Command | Transport |
| --- | --- | --- |
| **Google Antigravity 2.0** | `~/.gemini/config/mcp_config.json` (`%USERPROFILE%\.gemini\config\mcp_config.json` on Win) | `stdio` or `serverUrl` HTTP |
| **Claude Code** | `.mcp.json` or `claude mcp add --transport stdio brand-brain -- node ...` + `.claude-plugin/` | `stdio` or `http` |
| **Cursor** | `.cursor/mcp.json` + `.cursor/rules/brand-brain-mcp.mdc` | `stdio` or `url` HTTP |
| **Claude Desktop** | `claude_desktop_config.json` (`%APPDATA%\Claude\` / `~/Library/Application Support/Claude/`) | `stdio` |
| **OpenAI Codex** | `~/.codex/config.toml` (`[mcp_servers.brand-brain]`) + `AGENTS.md` | `stdio` or `url` HTTP |

---

## MCP Protocol Surface (`tools`, `resources`, `prompts`, `completions`)

### 1. All 10 MCP Tools

| Tool | Mode | Purpose |
| --- | --- | --- |
| `list_brands` | `readOnly` | Lists every brand vault with verified/expired proof counts, ICPs, tiers & last sync |
| `get_brand_profile` | `readOnly` | Returns `brand.json` identity, positioning, legal guardrails & `voice.json` rules |
| `search_verified_proof` | `readOnly` | Weighted BM25 + tag + funnel-stage search across non-expired `proof.json` entries |
| `get_icp_profile` | `readOnly` | Returns ICP JTBD Four Forces, sticky VoC phrases & hydrated `counterProof` entries |
| `get_pricing_and_offers` | `readOnly` | Returns pricing tiers, trial policy, guarantees, approved CTAs & discount guardrails |
| `check_brand_compliance` | `readOnly` | Runs the 5-pillar 0–100 audit (numeric claims, voice, legal, AI-slop, readability) |
| `resolve_insert_slots` | `readOnly` | Replaces `[INSERT: ...]` placeholders with cited `[PRF-XXX]` proof; preserves missing gaps |
| `record_verified_proof` | `write` | Atomically saves new verified proof into `proof.json` with SHA-256 provenance hash |
| `sync_ecosystem_artifact` | `idempotent` | Ingests `competitor-xray` or `growth-diff-engine` JSON artifacts into `ecosystem.json` |
| `get_competitor_memory` | `readOnly` | Returns rival weaknesses, MarTech stack, avoided clichés & own-site P0/P1 priorities |

### 2. Resources, URI Templates, Slash Prompts & Completions

- **Static Resource:** `brand://index` (`application/json`)
- **URI Template:** `brand://{slug}/{section}` where `{section}` is `identity | voice | proof | icps | offers | ecosystem | full-brief`
- **Live Subscriptions:** `resources/subscribe` emits `notifications/resources/updated` on `fs.watch` edits or write tools
- **4 Slash Prompts (`prompts/get`):** `brand-brief-for-cro`, `resolve-draft-proof-slots`, `brand-compliance-audit`, `competitor-counter-brief`
- **Autocompletion (`completion/complete`):** Prefix completions for `brand`, `section`, `icpId`, `channel`, `type`, and `competitorDomain`

---

## CLI Reference

```bash
# 1. Start STDIO MCP server with debounced fs.watch hot-reload (default mode)
node bin/cli.mjs serve --stdio --watch

# 2. Start localhost Streamable HTTP MCP server with Bearer auth
node bin/cli.mjs serve --http --port 3333 --token "$BRAND_BRAIN_TOKEN" --watch

# 3. Scaffold a new multi-brand directory (b2b_saas | d2c_ecommerce | agency | edtech | local_service)
node bin/cli.mjs init-brand northstar-ops --name "Northstar Ops" --model b2b_saas

# 4. Resolve [INSERT: ...] proof slots and enforce >= 85/100 brand & numeric compliance
node bin/cli.mjs resolve-slots ./draft.md --brand acme-cloud --out ./draft-resolved.md
node bin/cli.mjs check ./draft-resolved.md --brand acme-cloud --min-score 85

# 5. Ingest competitor-xray or growth-diff-engine JSON outputs into brand memory
node bin/cli.mjs sync-artifact ../competitor-xray/xray-output/xray-report.json --brand acme-cloud
node bin/cli.mjs sync-artifact ../growth-diff-engine/growth-output/patch-plan.json --brand acme-cloud

# 6. Validate vault integrity, inspect MCP capabilities, and print client configs
node bin/cli.mjs validate-vault
node bin/cli.mjs inspect
node bin/cli.mjs configure --client all
```

---

## Security & Protocol Compliance

- **Zero External Dependencies:** Runs exclusively on Node.js v18+ built-ins (`node:http`, `node:crypto`, `node:fs`, `node:path`, `node:test`).
- **Dual-Revision MCP Compliance:** Responds to handshake revisions (`2024-11-05`, `2025-03-26`, `2025-06-18`, `2025-11-25`) AND supports `2026-07-28` stateless discovery (`server/discover` with `ttlMs: 30000`, `cacheScope: "client"`) + stateless direct tool/resource/prompt execution.
- **Strict STDIO Protocol Hygiene:** Zero non-JSON characters ever touch `process.stdout` in `--stdio` mode; all startup logs and watch events route strictly to `process.stderr`.
- **Streamable HTTP Hardening:** Binds to `127.0.0.1` by default, rejects untrusted `Origin` headers with `403 Forbidden`, enforces constant-time `Authorization: Bearer` checks (`401`) when configured, caps payloads at 1 MB (`413`), and returns `202 Accepted` on notifications.
- **SHA-256 Proof Provenance:** Every entry in `proof.json` is verified against canonical `{ claim, quote, source }` SHA-256 hashes, and expired entries (`expiresAt < today`) are automatically excluded from copy generation.

---

## Captured Examples & Documentation

- **[Live JSON-RPC 2.0 STDIO Session Transcript](examples/sample-mcp-session-transcript.md)** — Real `server/discover`, `initialize`, `search_verified_proof`, and `brand://index` frames
- **[Before/After Resolved Copy Diff (`42 -> 100`)](examples/sample-resolved-copy-diff.md)** — Deterministic unverified-claim detection & `[INSERT: ...]` resolution
- **[Multi-Client Configuration Guide](examples/sample-client-configs.md)** — Copy-ready Antigravity, Claude Code, Cursor, Claude Desktop & Codex snippets
- **[Architecture Overview](ARCHITECTURE.md)** · **[Companion Skill Playbook](skills/brand-brain-mcp/SKILL.md)** · **[Contributing Guide](CONTRIBUTING.md)**

---

## Troubleshooting

- **Client reports JSON parse error on startup?** Confirm your client spawns `node <abs>/bin/cli.mjs serve --stdio` (not `npm run`, which prints npm banners to `stdout`).
- **Proof search skips a metric you added?** Check `proof.json` `status === "verified"` and `source.expiresAt` is `null` or in the future, then run `node bin/cli.mjs validate-vault`.
- **HTTP client receives `403 Forbidden`?** Browser requests from non-localhost origins require explicit `--allowed-origins https://your-ui.example`.
- **Custom vault location not detected?** Vault resolution checks `--vault <dir>` -> `BRAND_BRAIN_VAULT` env -> `${CLAUDE_PROJECT_DIR}/vault` -> repo `./vault`.

---

## Support This Open-Source Suite

If **`brand-brain-mcp`** (alongside `competitor-xray`, `cro-content-writer`, and `growth-diff-engine`) helps your team ship accurate, zero-hallucination growth systems, consider supporting ongoing open-source work:

<a href="https://buymeacoffee.com/saimrohe20w">
  <img src="https://img.shields.io/badge/Buy_Me_a_Coffee-Support_Open_Source-DC2626?style=for-the-badge&logo=buy-me-a-coffee&logoColor=white" alt="Buy Me a Coffee" />
</a>

---

<div align="center">
Built under the <a href="LICENSE">MIT License</a> by <a href="https://github.com/saimrohe11">saimrohe11</a> · Central Memory Hub of the 4-Repo AI Growth Engineering Suite (<a href="https://github.com/saimrohe11/competitor-xray">competitor-xray</a> + <a href="https://github.com/saimrohe11/cro-content-writer">cro-content-writer</a> + <a href="https://github.com/saimrohe11/growth-diff-engine">growth-diff-engine</a> + <strong>brand-brain-mcp</strong>)
</div>
