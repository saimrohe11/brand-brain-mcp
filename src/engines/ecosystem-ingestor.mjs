/**
 * Cross-Repo Ecosystem Ingestor & Normalizer.
 * Auto-detects and ingests artifacts from:
 *   - saimrohe11/competitor-xray (xray-report.json, battlecard.json, cro-handoff.json)
 *   - saimrohe11/growth-diff-engine (patch-plan.json or audit summary JSON)
 * Deduplicates by domain, maintains scoreHistory[], and persists via VaultStore.
 */

import fs from 'node:fs';
import path from 'node:path';
import { VaultValidationError } from '../vault/vault-store.mjs';

/**
 * Detect artifact source type and normalize into competitor records or ownSiteAudit records.
 * @param {unknown} raw
 * @returns {{ kind: 'competitor-xray' | 'growth-diff-engine', competitors: object[], ownSiteAudits: object[] }}
 */
export function normalizeEcosystemArtifact(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new VaultValidationError('Ecosystem artifact must be a JSON object.');
  }

  const nowIso = new Date().toISOString();

  // 1. competitor-xray: cro-handoff.json
  if (raw.bridgeTarget === 'saimrohe11/cro-content-writer' && Array.isArray(raw.competitorClaims)) {
    const competitors = raw.competitorClaims.map((c) => ({
      domain: String(c.domain || 'competitor.example'),
      origin: c.homepageUrl ? new URL(c.homepageUrl).origin : `https://${c.domain || 'competitor.example'}`,
      homepageUrl: c.homepageUrl || `https://${c.domain || 'competitor.example'}/`,
      lastSyncedAt: raw.generatedAt || nowIso,
      sourceRepo: 'saimrohe11/competitor-xray',
      scores: {
        copyStrengthScore: Number(c.copyStrengthScore ?? 55),
        conversionArchitectureScore: Number(c.conversionScore ?? 55),
        seoGeoReadinessScore: 60,
        vulnerabilityScore: Number(c.vulnerabilityScore ?? 50)
      },
      heroH1: c.heroH1 || null,
      heroSubheadline: c.heroSubheadline || null,
      heroPrimaryCta: c.primaryCta || null,
      pricingSummary: c.pricingSummary || null,
      weaknesses: Array.isArray(c.topWeaknesses) ? c.topWeaknesses : [],
      mustAvoidCliches: Array.isArray(raw.mustAvoidCliches) ? raw.mustAvoidCliches : [],
      martechDetected: []
    }));

    return { kind: 'competitor-xray', competitors, ownSiteAudits: [] };
  }

  // 2. competitor-xray: battlecard.json
  if (Array.isArray(raw.competitors) && raw.strategicVerdict) {
    const mustAvoidCliches = (raw.industryCliches || []).map((cl) => cl.phrase).filter(Boolean);
    const competitors = raw.competitors.map((c) => {
      const domain = String(c.domain || 'competitor.example');
      const detectedTools = (raw.martechOverlap || [])
        .filter((t) => Array.isArray(t.usedByDomains) && t.usedByDomains.includes(domain))
        .map((t) => t.name || t.id);

      return {
        domain,
        origin: c.origin || `https://${domain}`,
        homepageUrl: c.origin ? `${c.origin}/` : `https://${domain}/`,
        lastSyncedAt: raw.generatedAt || nowIso,
        sourceRepo: 'saimrohe11/competitor-xray',
        scores: {
          copyStrengthScore: Number(c.scores?.copyStrengthScore ?? 55),
          conversionArchitectureScore: Number(c.scores?.conversionArchitectureScore ?? 55),
          seoGeoReadinessScore: Number(c.scores?.seoGeoReadinessScore ?? 60),
          vulnerabilityScore: Number(c.scores?.vulnerabilityScore ?? 50)
        },
        heroH1: c.heroH1 || null,
        heroSubheadline: c.heroSubheadline || null,
        heroPrimaryCta: c.heroPrimaryCta || null,
        pricingSummary: c.hasTransparentPricing
          ? `Transparent pricing ($${c.minPrice ?? '?'}–$${c.maxPrice ?? '?'})`
          : c.isDemoGated
            ? 'Demo-gated / opaque pricing'
            : null,
        weaknesses: Array.isArray(c.exploitableWeaknesses) ? c.exploitableWeaknesses : [],
        mustAvoidCliches,
        martechDetected: detectedTools
      };
    });

    return { kind: 'competitor-xray', competitors, ownSiteAudits: [] };
  }

  // 3. competitor-xray: single xray-report.json
  if (raw.meta?.domain && (raw.scores || raw.positioning || raw.copyIntelligence || raw.exploitableWeaknesses)) {
    const domain = String(raw.meta.domain);
    const tiers = raw.pricingIntelligence?.tiers || [];
    const tierSummary = tiers.length
      ? tiers.map((t) => `${t.name} ${t.currency || '$'}${t.amount ?? ''}/${t.cadence || 'mo'}`).join(', ')
      : raw.pricingIntelligence?.isDemoGated
        ? 'Demo-gated pricing'
        : null;
    const guarantees = raw.pricingIntelligence?.guarantees || [];
    const pricingSummary = [
      tierSummary,
      guarantees.length === 0 ? 'No guarantee detected' : `Guarantees: ${guarantees.join('; ')}`
    ]
      .filter(Boolean)
      .join(' | ');

    const competitor = {
      domain,
      origin: raw.meta.origin || `https://${domain}`,
      homepageUrl: raw.positioning?.homepageUrl || `https://${domain}/`,
      lastSyncedAt: raw.meta.crawledAt || nowIso,
      sourceRepo: 'saimrohe11/competitor-xray',
      scores: {
        copyStrengthScore: Number(raw.scores?.copyStrengthScore ?? 50),
        conversionArchitectureScore: Number(raw.scores?.conversionArchitectureScore ?? 50),
        seoGeoReadinessScore: Number(raw.scores?.seoGeoReadinessScore ?? 50),
        vulnerabilityScore: Number(raw.scores?.vulnerabilityScore ?? 50)
      },
      heroH1: raw.positioning?.heroH1 || null,
      heroSubheadline: raw.positioning?.heroSubheadline || null,
      heroPrimaryCta: raw.positioning?.heroPrimaryCta || null,
      pricingSummary: pricingSummary || null,
      weaknesses: Array.isArray(raw.exploitableWeaknesses) ? raw.exploitableWeaknesses : [],
      mustAvoidCliches: (raw.copyIntelligence?.topSlopPhrases || []).map((s) => s.phrase).filter(Boolean),
      martechDetected: (raw.martechIntelligence?.detected || []).map((t) => t.name || t.id).filter(Boolean)
    };

    return { kind: 'competitor-xray', competitors: [competitor], ownSiteAudits: [] };
  }

  // 4. growth-diff-engine: patch-plan.json (full or simplified audit JSON)
  if ((raw.scorecard && Array.isArray(raw.changes)) || (raw.target?.domain && raw.scorecard) || (raw.domain && raw.overallScore !== undefined)) {
    const domain = String(raw.target?.domain || raw.domain || 'own-site.example');
    const overallScore = Number(raw.scorecard?.overallScore ?? raw.overallScore ?? 0);
    const overallGrade = String(
      raw.scorecard?.overallGrade ||
        raw.overallGrade ||
        (overallScore >= 90 ? 'S' : overallScore >= 80 ? 'A' : overallScore >= 70 ? 'B' : overallScore >= 60 ? 'C' : 'F')
    );

    const pillarScores = {};
    if (Array.isArray(raw.scorecard?.pillarBreakdown)) {
      for (const p of raw.scorecard.pillarBreakdown) {
        if (p.id && p.weightedScore !== null && p.weightedScore !== undefined) {
          pillarScores[p.id] = p.weightedScore;
        }
      }
    } else if (raw.pillarScores && typeof raw.pillarScores === 'object') {
      Object.assign(pillarScores, raw.pillarScores);
    }

    const rawChanges = Array.isArray(raw.changes) ? raw.changes : Array.isArray(raw.findings) ? raw.findings : [];
    const weaknesses = rawChanges
      .filter((c) => ['P0', 'P1'].includes(c.priority) || ['critical', 'high'].includes(c.severity))
      .slice(0, 15)
      .map((c, idx) => ({
        ticketId: c.ticketId || `CHG-${String(idx + 1).padStart(2, '0')}`,
        priority: c.priority || (c.severity === 'critical' ? 'P0' : 'P1'),
        title: c.title || c.finding || c.id || 'Open audit issue',
        pxlScore: Number(c.pxlScore ?? 70),
        evidenceSnippet: c.evidenceSnippet || c.evidence || ''
      }));

    const auditEntry = {
      domain,
      lastSyncedAt: raw.generatedAt || raw.auditedAt || nowIso,
      sourceRepo: 'saimrohe11/growth-diff-engine',
      overallScore,
      overallGrade,
      mode: raw.mode || raw.competitiveDiff?.mode || 'standalone',
      pillarScores,
      competitiveDiffSummary: raw.competitiveDiff?.winTieLoseSummary || raw.competitiveDiffSummary || null,
      weaknesses
    };

    return { kind: 'growth-diff-engine', competitors: [], ownSiteAudits: [auditEntry] };
  }

  throw new VaultValidationError(
    'Unrecognized artifact schema. Expected competitor-xray (xray-report.json / battlecard.json / cro-handoff.json) or growth-diff-engine (patch-plan.json / audit JSON).'
  );
}

/**
 * Ingest an artifact (file path or parsed JSON object) into a brand's ecosystem.json.
 * @param {import('../vault/vault-store.mjs').VaultStore} vaultStore
 * @param {string} slug
 * @param {string | object} input
 */
export function ingestEcosystemArtifact(vaultStore, slug, input) {
  const brand = vaultStore.getBrand(slug);

  let parsed;
  let sourcePath = null;
  if (typeof input === 'string') {
    const abs = path.resolve(input);
    if (!fs.existsSync(abs)) {
      throw new VaultValidationError(`Ecosystem artifact file not found: ${abs}`);
    }
    sourcePath = abs;
    try {
      parsed = JSON.parse(fs.readFileSync(abs, 'utf8'));
    } catch (err) {
      throw new VaultValidationError(`Invalid JSON in ${abs}: ${err.message}`);
    }
  } else {
    parsed = input;
  }

  const normalized = normalizeEcosystemArtifact(parsed);
  const current = brand.ecosystem
    ? JSON.parse(JSON.stringify(brand.ecosystem))
    : { lastSyncedAt: null, competitors: [], ownSiteAudits: [] };

  const competitors = Array.isArray(current.competitors) ? [...current.competitors] : [];
  const ownSiteAudits = Array.isArray(current.ownSiteAudits) ? [...current.ownSiteAudits] : [];

  for (const comp of normalized.competitors) {
    const existingIdx = competitors.findIndex((c) => c.domain === comp.domain);
    const historyPoint = {
      syncedAt: comp.lastSyncedAt,
      ...comp.scores
    };
    if (existingIdx >= 0) {
      const prevHistory = Array.isArray(competitors[existingIdx].scoreHistory)
        ? competitors[existingIdx].scoreHistory
        : [];
      const dedupedHistory = prevHistory.some((h) => h.syncedAt === historyPoint.syncedAt)
        ? prevHistory
        : [...prevHistory, historyPoint];
      competitors[existingIdx] = {
        ...comp,
        scoreHistory: dedupedHistory
      };
    } else {
      competitors.push({
        ...comp,
        scoreHistory: [historyPoint]
      });
    }
  }

  for (const audit of normalized.ownSiteAudits) {
    const existingIdx = ownSiteAudits.findIndex((a) => a.domain === audit.domain);
    const historyPoint = {
      syncedAt: audit.lastSyncedAt,
      overallScore: audit.overallScore,
      overallGrade: audit.overallGrade
    };
    if (existingIdx >= 0) {
      const prevHistory = Array.isArray(ownSiteAudits[existingIdx].scoreHistory)
        ? ownSiteAudits[existingIdx].scoreHistory
        : [];
      const dedupedHistory = prevHistory.some((h) => h.syncedAt === historyPoint.syncedAt)
        ? prevHistory
        : [...prevHistory, historyPoint];
      ownSiteAudits[existingIdx] = {
        ...audit,
        scoreHistory: dedupedHistory
      };
    } else {
      ownSiteAudits.push({
        ...audit,
        scoreHistory: [historyPoint]
      });
    }
  }

  const syncedAt = new Date().toISOString();
  const updated = {
    lastSyncedAt: syncedAt,
    competitors,
    ownSiteAudits
  };

  vaultStore.writeEcosystem(slug, updated);

  return {
    slug,
    artifactKind: normalized.kind,
    sourcePath,
    competitorsIngested: normalized.competitors.map((c) => c.domain),
    auditsIngested: normalized.ownSiteAudits.map((a) => `${a.domain} (${a.overallScore}/100 ${a.overallGrade})`),
    lastSyncedAt: syncedAt,
    totalCompetitorsStored: competitors.length,
    totalAuditsStored: ownSiteAudits.length
  };
}
