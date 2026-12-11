---
description: Scaffold and validate a new multi-brand truth vault inside vault/brands/
---

# /brand-onboard Workflow

1. Gather client positioning, voice rules, legal boundaries, verified proof, ICP Four Forces, and pricing using `skills/brand-brain-mcp/templates/brand-onboarding-questionnaire.md`.
2. Scaffold the new brand directory:
   ```bash
   node bin/cli.mjs init-brand <slug> --name "<Brand Name>" --model b2b_saas
   ```
3. Populate `brand.json`, `voice.json`, `proof.json`, `icps.json`, and `offers.json` (use `record_verified_proof` or stamp SHA-256 provenance hashes).
4. Validate schemas, provenance hashes, and ICP `counterProofIds` integrity:
   ```bash
   node bin/cli.mjs validate-vault
   ```
5. Inspect live MCP exposure via `node bin/cli.mjs inspect`.
