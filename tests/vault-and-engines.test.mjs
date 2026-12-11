import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  computeProvenanceHash,
  validateBrandJson,
  validateCompleteBrand
} from '../src/vault/schema-validator.mjs';
import { VaultStore, BrandNotFoundError } from '../src/vault/vault-store.mjs';
import { initBrandVault } from '../src/vault/brand-scaffolder.mjs';
import { matchProofEntries } from '../src/engines/proof-matcher.mjs';
import { resolveInsertSlots } from '../src/engines/slot-resolver.mjs';
import { checkBrandCompliance } from '../src/engines/compliance-checker.mjs';
import { ingestEcosystemArtifact } from '../src/engines/ecosystem-ingestor.mjs';
import { generateClientConfig, writeClientConfigSafely } from '../src/config/client-config-generator.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const DEFAULT_VAULT = path.join(REPO_ROOT, 'vault');

function createTempVaultCopy() {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bbm-vault-'));
  fs.cpSync(DEFAULT_VAULT, tmpRoot, { recursive: true });
  return tmpRoot;
}

describe('Brand Truth Vault & Deterministic Engines', () => {
  it('validates demo brand vaults (acme-cloud and velora-skin) cleanly', () => {
    const store = new VaultStore({ vaultDir: DEFAULT_VAULT });
    const report = store.validateAll();
    store.close();

    assert.equal(report.valid, true);
    assert.equal(report.brandsChecked, 2);
    for (const b of report.brands) {
      assert.equal(b.valid, true, `${b.slug} failed: ${b.errors.join(', ')}`);
      assert.equal(b.errors.length, 0);
      assert.equal(b.warnings.length, 0);
    }
  });

  it('rejects malformed brand schemas and unknown brand slugs', () => {
    const badBrand = validateBrandJson({ slug: 'BAD_SLUG', name: '' }, 'bad-slug');
    assert.equal(badBrand.valid, false);
    assert.ok(badBrand.errors.length >= 3);

    const store = new VaultStore({ vaultDir: DEFAULT_VAULT });
    assert.throws(() => store.getBrand('does-not-exist'), BrandNotFoundError);
    store.close();
  });

  it('excludes expired proof entries unless includeExpired=true and detects provenance drift', () => {
    const store = new VaultStore({ vaultDir: DEFAULT_VAULT });
    const acme = store.getBrand('acme-cloud');

    // PRF-008 is archived/expired (2025-12-31)
    const defaultCanary = matchProofEntries(acme, { query: 'canary beta', includeExpired: false });
    assert.equal(defaultCanary.some((r) => r.entry.id === 'PRF-008'), false);

    const defaultLegacy = matchProofEntries(acme, { query: '30 pilot accounts 2024', includeExpired: false });
    assert.equal(defaultLegacy.length, 0);

    const archivedResults = matchProofEntries(acme, { query: '30 pilot accounts 2024', includeExpired: true });
    assert.equal(archivedResults.length, 1);
    assert.equal(archivedResults[0].entry.id, 'PRF-008');

    // Simulate runtime expiry when status=verified has past expiresAt
    const cloned = structuredClone(acme);
    cloned.proof.entries[0].source.expiresAt = '2020-01-01';
    const check = validateCompleteBrand('acme-cloud', {
      brand: cloned.identity,
      voice: cloned.voice,
      proof: cloned.proof,
      icps: cloned.icps,
      offers: cloned.offers,
      ecosystem: cloned.ecosystem
    });
    assert.ok(check.warnings.some((w) => w.includes('expired on 2020-01-01')));
    store.close();
  });

  it('scaffolds a valid new brand vault and records verified proof with SHA-256 provenance', () => {
    const tmpVault = createTempVaultCopy();
    try {
      const scaffolded = initBrandVault({
        vaultDir: tmpVault,
        slug: 'northstar-ops',
        name: 'Northstar Ops',
        model: 'b2b_saas'
      });
      assert.equal(scaffolded.filesCreated.length, 6);

      const store = new VaultStore({ vaultDir: tmpVault });
      const saved = store.recordProof('northstar-ops', {
        type: 'metric',
        claim: 'Northstar Ops cut mean incident triage time by 52% across 40 engineering orgs.',
        tags: ['triage', 'incidents', 'speed'],
        funnelStages: ['hero', 'pricing'],
        source: {
          origin: 'Northstar Q4 Benchmark',
          url: 'https://northstar-ops.example/q4-study',
          verifiedDate: '2026-11-15'
        }
      });

      assert.equal(saved.entry.id, 'PRF-001');
      assert.ok(saved.entry.numericValues.includes('52%'));
      assert.equal(saved.entry.provenanceHash, computeProvenanceHash(saved.entry));

      const validation = store.validateAll();
      assert.equal(validation.valid, true);
      assert.equal(validation.brandsChecked, 3);
      store.close();
    } finally {
      fs.rmSync(tmpVault, { recursive: true, force: true });
    }
  });

  it('hot-reloads brand changes via fs.watch in a temp vault', async () => {
    const tmpVault = createTempVaultCopy();
    const store = new VaultStore({ vaultDir: tmpVault, watch: true });
    try {
      let updatedEvent = null;
      store.once('brand-updated', (evt) => {
        updatedEvent = evt;
      });

      const voicePath = path.join(tmpVault, 'brands', 'acme-cloud', 'voice.json');
      const voice = JSON.parse(fs.readFileSync(voicePath, 'utf8'));
      voice.tonePillars.push('Evidence-Anchored');
      fs.writeFileSync(voicePath, JSON.stringify(voice, null, 2), 'utf8');

      // Wait up to 1.5s for debounced fs.watch reload
      for (let i = 0; i < 30 && !updatedEvent; i += 1) {
        await new Promise((r) => setTimeout(r, 50));
      }

      assert.ok(updatedEvent, 'Expected brand-updated event after editing voice.json');
      assert.equal(updatedEvent.slug, 'acme-cloud');
      assert.ok(store.getBrand('acme-cloud').voice.tonePillars.includes('Evidence-Anchored'));
    } finally {
      store.close();
      fs.rmSync(tmpVault, { recursive: true, force: true });
    }
  });

  it('resolves matched [INSERT: ...] slots while leaving unverified gaps untouched', () => {
    const store = new VaultStore({ vaultDir: DEFAULT_VAULT });
    const acme = store.getBrand('acme-cloud');
    store.close();

    const draft = [
      'Cut your staging cloud bill before Friday without YAML rewrites.',
      '- Savings: [INSERT: cloud compute waste savings ROI metric]',
      '- Quote: [INSERT: customer quote about FinLedger rollback speed]',
      '- Gap: [INSERT: verified Fortune 500 hospital HIPAA BAA audit]'
    ].join('\n');

    const res = resolveInsertSlots(acme, draft);
    assert.equal(res.slotsFound, 3);
    assert.equal(res.resolvedCount, 2);
    assert.equal(res.unresolvedCount, 1);
    assert.ok(res.resolvedText.includes('34%'));
    assert.ok(res.resolvedText.includes('[PRF-001]'));
    assert.ok(res.resolvedText.includes('[PRF-002]'));
    assert.ok(res.resolvedText.includes('[INSERT: verified Fortune 500 hospital HIPAA BAA audit]'));
    assert.equal(res.unresolvedGaps[0].suggestedProofType, 'certification');
  });

  it('detects unverified numbers, forbidden terms, legal violations, and AI slop accurately', () => {
    const store = new VaultStore({ vaultDir: DEFAULT_VAULT });
    const acme = store.getBrand('acme-cloud');
    const velora = store.getBrand('velora-skin');
    store.close();

    const riskyAcmeDraft = [
      'Unlock the power of AcmeCloud for 99.999% uptime and 100% uptime guarantees!',
      'We help 50,000 teams save $250,000 per year and utilize cutting-edge synergy.'
    ].join('\n');

    const badAudit = checkBrandCompliance(acme, riskyAcmeDraft, { minScore: 80 });
    assert.equal(badAudit.passed, false);
    assert.ok(badAudit.score < 70);
    assert.ok(badAudit.unverifiedClaims.some((u) => u.token === '99.999%'));
    assert.ok(badAudit.unverifiedClaims.some((u) => u.token === '50,000 teams'));
    assert.ok(badAudit.unverifiedClaims.some((u) => u.token === '$250,000/yr') || badAudit.unverifiedClaims.some((u) => u.token.includes('250,000')));
    assert.ok(badAudit.legalViolations.length >= 1);
    assert.ok(badAudit.forbiddenAndPreferredHits.some((h) => h.term === 'utilize'));

    const riskyD2cDraft = 'This FDA-approved skincare serum cures eczema overnight.';
    const d2cAudit = checkBrandCompliance(velora, riskyD2cDraft);
    assert.equal(d2cAudit.passed, false);
    assert.ok(d2cAudit.legalViolations.length >= 2);

    const cleanDraft = [
      'Cut wasted AWS and GCP staging compute by 34% within 14 days of connecting AcmeCloud. [PRF-001]',
      'Your engineering teams connect read-only IAM in 6 minutes with zero YAML rewrites. [PRF-003]',
      'Start your 14-day free trial on Starter ($79/mo) backed by a 30-day money-back guarantee.'
    ].join('\n');
    const cleanAudit = checkBrandCompliance(acme, cleanDraft, { minScore: 85 });
    assert.equal(cleanAudit.passed, true);
    assert.ok(cleanAudit.score >= 90, `Expected >= 90, got ${cleanAudit.score}`);
    assert.equal(cleanAudit.unverifiedClaims.length, 0);
    assert.equal(cleanAudit.legalViolations.length, 0);
  });

  it('ingests competitor-xray and growth-diff-engine JSON artifacts with deduplication', () => {
    const tmpVault = createTempVaultCopy();
    const store = new VaultStore({ vaultDir: tmpVault });
    try {
      const xrayPayload = {
        meta: {
          domain: 'deploygrid.example',
          origin: 'https://deploygrid.example',
          crawledAt: '2026-12-11T09:00:00.000Z'
        },
        scores: {
          copyStrengthScore: 52,
          conversionArchitectureScore: 48,
          seoGeoReadinessScore: 61,
          vulnerabilityScore: 59
        },
        positioning: {
          homepageUrl: 'https://deploygrid.example/',
          heroH1: 'Enterprise Kubernetes Control',
          heroPrimaryCta: 'Request Enterprise Demo'
        },
        copyIntelligence: {
          topSlopPhrases: [{ phrase: 'single pane of glass', count: 3 }]
        },
        pricingIntelligence: { isDemoGated: true, tiers: [], guarantees: [] },
        exploitableWeaknesses: [
          {
            id: 'demo-gated-pricing',
            severity: 'high',
            finding: 'Pricing hidden behind sales demo form.'
          }
        ]
      };

      const res1 = ingestEcosystemArtifact(store, 'acme-cloud', xrayPayload);
      assert.equal(res1.artifactKind, 'competitor-xray');
      assert.deepEqual(res1.competitorsIngested, ['deploygrid.example']);

      const patchPlan = {
        generatedAt: '2026-12-11T10:00:00.000Z',
        target: { domain: 'acmecloud.example' },
        scorecard: {
          overallScore: 96,
          overallGrade: 'S',
          pillarBreakdown: [{ id: 'conversion', weightedScore: 24.5 }]
        },
        changes: [
          { ticketId: 'CHG-01', priority: 'P1', title: 'Add FAQ JSON-LD on /compare', pxlScore: 82 }
        ]
      };

      const res2 = ingestEcosystemArtifact(store, 'acme-cloud', patchPlan);
      assert.equal(res2.artifactKind, 'growth-diff-engine');
      const eco = store.getBrand('acme-cloud').ecosystem;
      assert.equal(eco.competitors.length, 2);
      const ownAudit = eco.ownSiteAudits.find((a) => a.domain === 'acmecloud.example');
      assert.equal(ownAudit.overallScore, 96);
      assert.equal(ownAudit.scoreHistory.length, 3);
    } finally {
      store.close();
      fs.rmSync(tmpVault, { recursive: true, force: true });
    }
  });

  it('generates multi-client configs and backs up existing files on write', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bbm-cfg-'));
    try {
      const cfgPath = path.join(tmpDir, 'mcp_config.json');
      fs.writeFileSync(cfgPath, JSON.stringify({ mcpServers: { other: { command: 'echo' } } }), 'utf8');

      const generated = generateClientConfig({ client: 'antigravity', repoRoot: REPO_ROOT });
      const written = writeClientConfigSafely(generated, cfgPath);

      assert.ok(written.backupPath && fs.existsSync(written.backupPath));
      const merged = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      assert.ok(merged.mcpServers.other);
      assert.ok(merged.mcpServers['brand-brain']);

      const codexCfg = generateClientConfig({ client: 'codex', repoRoot: REPO_ROOT });
      assert.ok(codexCfg.snippetText.includes('[mcp_servers.brand-brain]'));
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
