/**
 * MCP Tools Registry: 10 deterministic tools with strict JSON Schemas and MCP tool annotations.
 */

import { matchProofEntries } from '../engines/proof-matcher.mjs';
import { resolveInsertSlots } from '../engines/slot-resolver.mjs';
import { checkBrandCompliance } from '../engines/compliance-checker.mjs';
import { ingestEcosystemArtifact } from '../engines/ecosystem-ingestor.mjs';
import { JSONRPC_ERRORS, JsonRpcError } from '../protocol/jsonrpc.mjs';

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false
};

const WRITE_ADDITIVE_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false
};

const WRITE_IDEMPOTENT_ANNOTATIONS = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false
};

export const TOOL_DEFINITIONS = [
  {
    name: 'list_brands',
    title: 'List Brand Vaults',
    description:
      'List every brand configured in the Brand Truth Vault along with proof counts, ICP counts, pricing tier counts, and last ecosystem sync timestamp.',
    inputSchema: {
      type: 'object',
      properties: {
        includeInvalid: {
          type: 'boolean',
          description: 'Include brands that currently have schema validation errors (default: true).'
        }
      },
      additionalProperties: false
    },
    annotations: READ_ONLY_ANNOTATIONS
  },
  {
    name: 'get_brand_profile',
    title: 'Get Brand Profile & Voice',
    description:
      'Return complete brand identity, positioning, unique mechanism, contrarian belief, legal constraints, voice pillars, reading grade target, and forbidden/preferred terms.',
    inputSchema: {
      type: 'object',
      properties: {
        brand: {
          type: 'string',
          description: 'Brand slug (e.g., "acme-cloud", "velora-skin").'
        }
      },
      required: ['brand'],
      additionalProperties: false
    },
    annotations: READ_ONLY_ANNOTATIONS
  },
  {
    name: 'search_verified_proof',
    title: 'Search Verified Proof Vault',
    description:
      'Search verified case studies, metrics, customer quotes, reviews, and certifications using weighted BM25 + tag + funnel-stage matching. Excludes expired proof by default.',
    inputSchema: {
      type: 'object',
      properties: {
        brand: { type: 'string', description: 'Brand slug.' },
        query: { type: 'string', description: 'Natural-language topic, claim need, or objection keywords.' },
        tags: {
          type: 'array',
          items: { type: 'string' },
          description: 'Filter to entries matching at least one tag.'
        },
        funnelStage: {
          type: 'string',
          enum: ['hero', 'pricing', 'pdp', 'paid_ad', 'email', 'checkout'],
          description: 'Optional funnel stage filter.'
        },
        type: {
          type: 'string',
          enum: ['metric', 'case_study', 'testimonial', 'certification', 'award', 'review_aggregate'],
          description: 'Optional proof type filter.'
        },
        includeExpired: {
          type: 'boolean',
          description: 'Set true only when auditing archived/expired entries (default: false).'
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 25,
          description: 'Maximum results to return (default: 5).'
        }
      },
      required: ['brand'],
      additionalProperties: false
    },
    annotations: READ_ONLY_ANNOTATIONS
  },
  {
    name: 'get_icp_profile',
    title: 'Get ICP & Objection Playbook',
    description:
      'Return Ideal Customer Profile segment(s) with JTBD Four Forces, sticky Voice-of-Customer phrases, and objection-to-verified-proof mappings.',
    inputSchema: {
      type: 'object',
      properties: {
        brand: { type: 'string', description: 'Brand slug.' },
        icpId: { type: 'string', description: 'Optional specific ICP ID to retrieve.' },
        includeCounterProof: {
          type: 'boolean',
          description: 'Hydrate counterProofIds with full verified proof entries (default: true).'
        }
      },
      required: ['brand'],
      additionalProperties: false
    },
    annotations: READ_ONLY_ANNOTATIONS
  },
  {
    name: 'get_pricing_and_offers',
    title: 'Get Authoritative Pricing & Offers',
    description:
      'Return verified pricing tiers, billing cadences, annual discounts, trial policy, risk-reversal guarantees, approved CTAs, and discount guardrails.',
    inputSchema: {
      type: 'object',
      properties: {
        brand: { type: 'string', description: 'Brand slug.' }
      },
      required: ['brand'],
      additionalProperties: false
    },
    annotations: READ_ONLY_ANNOTATIONS
  },
  {
    name: 'check_brand_compliance',
    title: 'Check Brand & Truth Compliance',
    description:
      'Run deterministic 5-pillar 0-100 compliance audit checking verified numeric claim integrity, forbidden/preferred brand terms, legal guardrails, AI-slop purity, and readability/you:we ratio.',
    inputSchema: {
      type: 'object',
      properties: {
        brand: { type: 'string', description: 'Brand slug.' },
        draft: { type: 'string', description: 'Markdown or plain-text copy draft to audit.' },
        minScore: {
          type: 'number',
          minimum: 0,
          maximum: 100,
          description: 'Minimum passing compliance score (default: 80).'
        }
      },
      required: ['brand', 'draft'],
      additionalProperties: false
    },
    annotations: READ_ONLY_ANNOTATIONS
  },
  {
    name: 'resolve_insert_slots',
    title: 'Resolve [INSERT: ...] Proof Slots',
    description:
      'Scan a draft for [INSERT: ...] placeholders, match each against verified proof.json entries, inject cited replacements, and preserve unverified slots as explicit collection gaps.',
    inputSchema: {
      type: 'object',
      properties: {
        brand: { type: 'string', description: 'Brand slug.' },
        draft: { type: 'string', description: 'Draft copy containing [INSERT: ...] placeholders.' },
        funnelStage: {
          type: 'string',
          enum: ['hero', 'pricing', 'pdp', 'paid_ad', 'email', 'checkout'],
          description: 'Optional funnel stage preference.'
        },
        minConfidence: {
          type: 'number',
          minimum: 0,
          maximum: 1,
          description: 'Minimum proof match confidence required to replace a slot (default: 0.35).'
        },
        includeCitationTag: {
          type: 'boolean',
          description: 'Append inline [PRF-XXX] citation tag to replacements (default: true).'
        }
      },
      required: ['brand', 'draft'],
      additionalProperties: false
    },
    annotations: READ_ONLY_ANNOTATIONS
  },
  {
    name: 'record_verified_proof',
    title: 'Record Verified Proof Entry',
    description:
      'Persist a newly verified metric, case study, testimonial, certification, award, or review aggregate into proof.json with automatic SHA-256 provenance hashing.',
    inputSchema: {
      type: 'object',
      properties: {
        brand: { type: 'string', description: 'Brand slug.' },
        id: { type: 'string', description: 'Optional explicit proof ID (e.g., PRF-009).' },
        type: {
          type: 'string',
          enum: ['metric', 'case_study', 'testimonial', 'certification', 'award', 'review_aggregate']
        },
        claim: { type: 'string', description: 'Exact approved claim statement.' },
        numericValues: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional explicit numeric tokens; auto-extracted from claim if omitted.'
        },
        quote: { type: 'string', description: 'Optional verbatim customer quote.' },
        attribution: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            role: { type: 'string' },
            company: { type: 'string' }
          },
          required: ['name', 'role', 'company']
        },
        tags: { type: 'array', items: { type: 'string' } },
        funnelStages: {
          type: 'array',
          items: {
            type: 'string',
            enum: ['hero', 'pricing', 'pdp', 'paid_ad', 'email', 'checkout']
          }
        },
        source: {
          type: 'object',
          properties: {
            origin: { type: 'string' },
            url: { type: 'string' },
            verifiedDate: { type: 'string', description: 'YYYY-MM-DD' },
            expiresAt: { type: ['string', 'null'], description: 'Optional YYYY-MM-DD expiry date' }
          },
          required: ['origin', 'url']
        },
        status: {
          type: 'string',
          enum: ['verified', 'expired', 'needs_review']
        }
      },
      required: ['brand', 'type', 'claim', 'source'],
      additionalProperties: false
    },
    annotations: WRITE_ADDITIVE_ANNOTATIONS
  },
  {
    name: 'sync_ecosystem_artifact',
    title: 'Sync Competitor-X-Ray or Growth-Diff Artifact',
    description:
      'Ingest and normalize a competitor-xray (xray-report.json, battlecard.json, cro-handoff.json) or growth-diff-engine (patch-plan.json) artifact into ecosystem.json.',
    inputSchema: {
      type: 'object',
      properties: {
        brand: { type: 'string', description: 'Target brand slug.' },
        filePath: { type: 'string', description: 'Path to JSON artifact file on disk.' },
        artifactJson: {
          type: 'object',
          description: 'Inline JSON artifact payload (alternative to filePath).'
        }
      },
      required: ['brand'],
      additionalProperties: false
    },
    annotations: WRITE_IDEMPOTENT_ANNOTATIONS
  },
  {
    name: 'get_competitor_memory',
    title: 'Get Competitive & Own-Site Ecosystem Memory',
    description:
      'Retrieve stored competitor weaknesses, MarTech gaps, must-avoid industry cliches, and latest own-site growth-diff priorities for a brand.',
    inputSchema: {
      type: 'object',
      properties: {
        brand: { type: 'string', description: 'Brand slug.' },
        competitorDomain: {
          type: 'string',
          description: 'Optional domain filter (e.g., "rivalpulse.example").'
        }
      },
      required: ['brand'],
      additionalProperties: false
    },
    annotations: READ_ONLY_ANNOTATIONS
  }
];

/**
 * Format successful MCP CallToolResult payload.
 * @param {unknown} payload
 */
function toolSuccess(payload) {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(payload, null, 2)
      }
    ],
    structuredContent: payload,
    isError: false
  };
}

/**
 * Require non-empty string argument or throw JSON-RPC -32602.
 * @param {object} args
 * @param {string} key
 * @returns {string}
 */
function requireStringArg(args, key) {
  if (!args || typeof args[key] !== 'string' || args[key].trim().length === 0) {
    throw new JsonRpcError(
      JSONRPC_ERRORS.INVALID_PARAMS,
      `Invalid params: "${key}" must be a non-empty string.`
    );
  }
  return args[key].trim();
}

/**
 * Dispatch an MCP tools/call request.
 * @param {import('../vault/vault-store.mjs').VaultStore} vaultStore
 * @param {string} name
 * @param {object} args
 */
export function executeToolCall(vaultStore, name, args = {}) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) {
    throw new JsonRpcError(JSONRPC_ERRORS.INVALID_PARAMS, 'Tool arguments must be an object.');
  }

  switch (name) {
    case 'list_brands': {
      const includeInvalid = args.includeInvalid !== false;
      const brands = vaultStore
        .listBrands()
        .filter((b) => (includeInvalid ? true : b.valid));
      return toolSuccess({
        vaultRoot: vaultStore.vaultRoot,
        totalBrands: brands.length,
        brands
      });
    }

    case 'get_brand_profile': {
      const slug = requireStringArg(args, 'brand');
      const brand = vaultStore.getBrand(slug);
      return toolSuccess({
        slug: brand.slug,
        identity: brand.identity,
        voice: brand.voice,
        validation: brand.validation
      });
    }

    case 'search_verified_proof': {
      const slug = requireStringArg(args, 'brand');
      const brand = vaultStore.getBrand(slug);
      const limit =
        typeof args.limit === 'number' && args.limit >= 1 && args.limit <= 25
          ? Math.floor(args.limit)
          : 5;
      const matches = matchProofEntries(brand, {
        query: args.query || '',
        tags: Array.isArray(args.tags) ? args.tags : [],
        funnelStage: args.funnelStage || null,
        type: args.type || null,
        includeExpired: Boolean(args.includeExpired),
        limit
      });
      return toolSuccess({
        brand: brand.slug,
        query: args.query || '',
        totalMatches: matches.length,
        matches: matches.map((m) => ({
          id: m.entry.id,
          type: m.entry.type,
          confidence: m.confidence,
          claim: m.entry.claim,
          numericValues: m.entry.numericValues,
          quote: m.entry.quote,
          attribution: m.entry.attribution,
          tags: m.entry.tags,
          funnelStages: m.entry.funnelStages,
          status: m.entry.effectiveStatus,
          provenanceVerified: m.entry.provenanceVerified,
          source: m.entry.source,
          provenanceHash: m.entry.provenanceHash
        }))
      });
    }

    case 'get_icp_profile': {
      const slug = requireStringArg(args, 'brand');
      const brand = vaultStore.getBrand(slug);
      const includeCounterProof = args.includeCounterProof !== false;
      const proofById = new Map((brand.proof?.entries || []).map((e) => [e.id, e]));

      let selected = brand.icps;
      if (args.icpId) {
        selected = brand.icps.filter((i) => i.id === args.icpId);
        if (selected.length === 0) {
          throw new JsonRpcError(
            JSONRPC_ERRORS.INVALID_PARAMS,
            `ICP "${args.icpId}" not found for brand "${slug}". Available: ${brand.icps.map((i) => i.id).join(', ')}`
          );
        }
      }

      const hydrated = selected.map((icp) => ({
        ...icp,
        topObjections: (icp.topObjections || []).map((obj) => ({
          ...obj,
          counterProof: includeCounterProof
            ? (obj.counterProofIds || [])
                .map((pid) => proofById.get(pid))
                .filter((p) => p && p.effectiveStatus === 'verified')
            : undefined
        }))
      }));

      return toolSuccess({
        brand: brand.slug,
        totalSegments: hydrated.length,
        icps: hydrated
      });
    }

    case 'get_pricing_and_offers': {
      const slug = requireStringArg(args, 'brand');
      const brand = vaultStore.getBrand(slug);
      return toolSuccess({
        brand: brand.slug,
        ...brand.offers
      });
    }

    case 'check_brand_compliance': {
      const slug = requireStringArg(args, 'brand');
      const draft = requireStringArg(args, 'draft');
      const brand = vaultStore.getBrand(slug);
      const result = checkBrandCompliance(brand, draft, {
        minScore: typeof args.minScore === 'number' ? args.minScore : 80
      });
      return toolSuccess(result);
    }

    case 'resolve_insert_slots': {
      const slug = requireStringArg(args, 'brand');
      const draft = requireStringArg(args, 'draft');
      const brand = vaultStore.getBrand(slug);
      const result = resolveInsertSlots(brand, draft, {
        funnelStage: args.funnelStage ?? null,
        minConfidence: typeof args.minConfidence === 'number' ? args.minConfidence : 0.35,
        includeCitationTag: args.includeCitationTag !== false
      });
      return toolSuccess(result);
    }

    case 'record_verified_proof': {
      const slug = requireStringArg(args, 'brand');
      requireStringArg(args, 'type');
      requireStringArg(args, 'claim');
      if (!args.source || typeof args.source !== 'object') {
        throw new JsonRpcError(
          JSONRPC_ERRORS.INVALID_PARAMS,
          'Invalid params: "source" object with origin and url is required.'
        );
      }
      const saved = vaultStore.recordProof(slug, args);
      return toolSuccess(saved);
    }

    case 'sync_ecosystem_artifact': {
      const slug = requireStringArg(args, 'brand');
      if (!args.filePath && !args.artifactJson) {
        throw new JsonRpcError(
          JSONRPC_ERRORS.INVALID_PARAMS,
          'Invalid params: provide either "filePath" or "artifactJson".'
        );
      }
      const res = ingestEcosystemArtifact(
        vaultStore,
        slug,
        args.filePath ? String(args.filePath) : args.artifactJson
      );
      return toolSuccess(res);
    }

    case 'get_competitor_memory': {
      const slug = requireStringArg(args, 'brand');
      const brand = vaultStore.getBrand(slug);
      const eco = brand.ecosystem || { lastSyncedAt: null, competitors: [], ownSiteAudits: [] };

      let competitors = eco.competitors || [];
      if (args.competitorDomain) {
        competitors = competitors.filter(
          (c) => c.domain.toLowerCase() === String(args.competitorDomain).toLowerCase()
        );
      }

      const mustAvoidCliches = Array.from(
        new Set(competitors.flatMap((c) => c.mustAvoidCliches || []))
      );

      return toolSuccess({
        brand: brand.slug,
        lastSyncedAt: eco.lastSyncedAt || null,
        competitors,
        ownSiteAudits: eco.ownSiteAudits || [],
        mustAvoidCliches
      });
    }

    default:
      throw new JsonRpcError(
        JSONRPC_ERRORS.INVALID_PARAMS,
        `Unknown tool: "${name}".`
      );
  }
}
