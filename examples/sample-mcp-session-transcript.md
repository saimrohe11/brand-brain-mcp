# Sample Live MCP Session Transcript (JSON-RPC 2.0 STDIO)

Captured verbatim from spawning `node bin/cli.mjs serve --stdio` and sending newline-delimited JSON-RPC 2.0 requests over `stdin` / `stdout`.

---

## 1. Stateless Discovery (`2026-07-28` Spec)

**Client -> `stdin`:**
```json
{"jsonrpc":"2.0","id":1,"method":"server/discover","params":{}}
```

**Server -> `stdout`:**
```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "supportedVersions": ["2026-07-28", "2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"],
    "capabilities": {
      "tools": { "listChanged": true },
      "resources": { "subscribe": true, "listChanged": true },
      "prompts": { "listChanged": true },
      "completions": {},
      "logging": {}
    },
    "serverInfo": { "name": "brand-brain-mcp", "version": "1.0.0" },
    "instructions": "brand-brain-mcp is the authoritative multi-brand Truth Vault for verified brand voice, ICPs, pricing, legal constraints, and cross-repo competitive memory. Always call get_brand_profile or read brand://{slug}/full-brief before drafting copy. Never invent statistics, customer quotes, or guarantees: resolve [INSERT: ...] tags via resolve_insert_slots and verify finished drafts with check_brand_compliance.",
    "ttlMs": 30000,
    "cacheScope": "client"
  }
}
```

---

## 2. Handshake Revision (`2025-11-25`) + Initialized Notification

**Client -> `stdin`:**
```json
{"jsonrpc":"2.0","id":2,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"antigravity-client","version":"2.0.0"}}}
{"jsonrpc":"2.0","method":"notifications/initialized","params":{}}
```

**Server -> `stdout` (silent on notification; responds strictly to `id: 2`):**
```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "result": {
    "protocolVersion": "2025-11-25",
    "capabilities": {
      "tools": { "listChanged": true },
      "resources": { "subscribe": true, "listChanged": true },
      "prompts": { "listChanged": true },
      "completions": {},
      "logging": {}
    },
    "serverInfo": { "name": "brand-brain-mcp", "version": "1.0.0" },
    "instructions": "brand-brain-mcp is the authoritative multi-brand Truth Vault for verified brand voice, ICPs, pricing, legal constraints, and cross-repo competitive memory. Always call get_brand_profile or read brand://{slug}/full-brief before drafting copy. Never invent statistics, customer quotes, or guarantees: resolve [INSERT: ...] tags via resolve_insert_slots and verify finished drafts with check_brand_compliance."
  }
}
```

---

## 3. Verified Proof Lookup (`tools/call` -> `search_verified_proof`)

**Client -> `stdin`:**
```json
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"search_verified_proof","arguments":{"brand":"acme-cloud","query":"rollback speed","limit":1}}}
```

**Server -> `stdout`:**
```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "result": {
    "structuredContent": {
      "brand": "acme-cloud",
      "query": "rollback speed",
      "totalMatches": 1,
      "matches": [
        {
          "id": "PRF-002",
          "type": "case_study",
          "confidence": 1,
          "claim": "FinLedger migrated 48 microservices onto AcmeCloud release gates, saving $48,000 per year while cutting rollback time from 42 minutes to 90 seconds.",
          "numericValues": ["48", "$48,000", "42 minutes", "90 seconds"],
          "quote": "We stopped holding Friday release freezes because every canary anomaly now auto-reverts in 90 seconds with full PR blame.",
          "attribution": {
            "name": "Elena Navarro",
            "role": "VP of Platform Engineering",
            "company": "FinLedger"
          },
          "tags": ["case-study", "rollback", "deployment", "enterprise", "roi", "speed", "fintech"],
          "funnelStages": ["hero", "pricing", "email"],
          "status": "verified",
          "provenanceVerified": true,
          "source": {
            "origin": "FinLedger Signed Customer Case Study",
            "url": "https://acmecloud.example/customers/finledger",
            "verifiedDate": "2026-09-22",
            "expiresAt": "2027-09-22"
          },
          "provenanceHash": "3cf6837b53e20ca362fe07ce178897a91fca7ce0d8c0fed9a24f09f9b89d3fb4"
        }
      ]
    }
  }
}
```

---

## 4. Brand Vault Index Read (`resources/read` -> `brand://index`)

**Client -> `stdin`:**
```json
{"jsonrpc":"2.0","id":4,"method":"resources/read","params":{"uri":"brand://index"}}
```

**Server -> `stdout`:**
```json
{
  "jsonrpc": "2.0",
  "id": 4,
  "result": {
    "contents": [
      {
        "uri": "brand://index",
        "mimeType": "application/json",
        "text": "{\n  \"brands\": [\n    { \"slug\": \"acme-cloud\", \"name\": \"AcmeCloud\", \"businessModel\": \"b2b_saas\", \"proofCounts\": { \"total\": 8, \"verified\": 7, \"expired\": 1 } },\n    { \"slug\": \"velora-skin\", \"name\": \"Velora Skin\", \"businessModel\": \"d2c_ecommerce\", \"proofCounts\": { \"total\": 6, \"verified\": 6, \"expired\": 0 } }\n  ]\n}"
      }
    ]
  }
}
```
