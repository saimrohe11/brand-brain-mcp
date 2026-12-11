/**
 * MCP Prompts Registry: 4 reusable growth & brand-truth workflows with embedded brand resources.
 */

import { JSONRPC_ERRORS, JsonRpcError } from '../protocol/jsonrpc.mjs';
import { renderFullBrandBriefMarkdown } from './resources-registry.mjs';

export const PROMPT_DEFINITIONS = [
  {
    name: 'brand-brief-for-cro',
    title: 'Brand Brief for CRO Copywriting',
    description:
      'Generate a complete, zero-hallucination brand truth & CRO brief for saimrohe11/cro-content-writer tailored to a channel and optional ICP.',
    arguments: [
      { name: 'brand', description: 'Brand slug (e.g., acme-cloud, velora-skin)', required: true },
      {
        name: 'channel',
        description: 'Target funnel channel (landing-page, pricing-page, ecommerce-pdp, paid-ads, email-sequence)',
        required: true
      },
      { name: 'icpId', description: 'Optional ICP segment ID to focus VoC and objections', required: false }
    ]
  },
  {
    name: 'resolve-draft-proof-slots',
    title: 'Resolve [INSERT: ...] Slots in Draft',
    description:
      'Replace all [INSERT: ...] placeholders in a draft using verified entries from proof.json while preserving unverified gaps untouched.',
    arguments: [
      { name: 'brand', description: 'Brand slug', required: true },
      { name: 'draft', description: 'Copy draft containing [INSERT: ...] tags', required: true }
    ]
  },
  {
    name: 'brand-compliance-audit',
    title: 'Brand Voice & Truth Compliance Audit',
    description:
      'Audit a draft for unverified numeric claims, forbidden brand terms, legal guardrails, AI-slop clichés, and reading grade alignment.',
    arguments: [
      { name: 'brand', description: 'Brand slug', required: true },
      { name: 'draft', description: 'Copy draft to audit', required: true }
    ]
  },
  {
    name: 'competitor-counter-brief',
    title: 'Competitor Counter-Positioning Brief',
    description:
      'Fuse verified brand proof with stored competitor-xray weaknesses into an asymmetric counter-positioning brief.',
    arguments: [
      { name: 'brand', description: 'Brand slug', required: true },
      {
        name: 'competitorDomain',
        description: 'Optional rival domain stored in ecosystem.json',
        required: false
      }
    ]
  }
];

/**
 * List available MCP prompts.
 */
export function listPrompts() {
  return { prompts: PROMPT_DEFINITIONS };
}

/**
 * Render an MCP prompts/get response with live embedded brand resources.
 * @param {import('../vault/vault-store.mjs').VaultStore} vaultStore
 * @param {string} name
 * @param {Record<string, string>} [args]
 */
export function getPrompt(vaultStore, name, args = {}) {
  if (!args || typeof args !== 'object') {
    throw new JsonRpcError(JSONRPC_ERRORS.INVALID_PARAMS, 'Prompt arguments must be an object.');
  }

  const def = PROMPT_DEFINITIONS.find((p) => p.name === name);
  if (!def) {
    throw new JsonRpcError(JSONRPC_ERRORS.INVALID_PARAMS, `Unknown prompt: "${name}".`);
  }

  for (const argDef of def.arguments) {
    if (argDef.required && (typeof args[argDef.name] !== 'string' || !args[argDef.name].trim())) {
      throw new JsonRpcError(
        JSONRPC_ERRORS.INVALID_PARAMS,
        `Prompt "${name}" requires argument "${argDef.name}".`
      );
    }
  }

  const slug = String(args.brand).trim();
  const brand = vaultStore.getBrand(slug);
  const fullBriefText = renderFullBrandBriefMarkdown(brand);

  switch (name) {
    case 'brand-brief-for-cro': {
      const channel = String(args.channel).trim();
      const icpNote = args.icpId
        ? `Focus specifically on ICP "${args.icpId}". Call get_icp_profile(brand="${slug}", icpId="${args.icpId}") for full JTBD Four Forces and objection-proof counters.`
        : `Call get_icp_profile(brand="${slug}") if you need deeper VoC quotes per segment.`;

      return {
        description: def.description,
        messages: [
          {
            role: 'user',
            content: {
              type: 'resource',
              resource: {
                uri: `brand://${slug}/full-brief`,
                mimeType: 'text/markdown',
                text: fullBriefText
              }
            }
          },
          {
            role: 'user',
            content: {
              type: 'text',
              text: [
                `Draft conversion copy for **${brand.identity.name}** (\`${slug}\`) targeting channel: **${channel}**.`,
                icpNote,
                'Non-negotiable execution rules:',
                '1. Use ONLY statistics, prices, guarantees, and quotes present in the Brand Truth Brief or returned by `search_verified_proof` / `get_pricing_and_offers`.',
                '2. If any claim lacks a verified proof record, emit `[INSERT: exact proof needed]`—never fabricate metrics.',
                '3. Avoid every term in `voice.forbiddenTerms`, obey `brand.legalConstraints`, and validate your final copy with `check_brand_compliance` targeting >= 85/100.'
              ].join('\n')
            }
          }
        ]
      };
    }

    case 'resolve-draft-proof-slots': {
      return {
        description: def.description,
        messages: [
          {
            role: 'user',
            content: {
              type: 'resource',
              resource: {
                uri: `brand://${slug}/proof`,
                mimeType: 'application/json',
                text: JSON.stringify(brand.proof, null, 2)
              }
            }
          },
          {
            role: 'user',
            content: {
              type: 'text',
              text: [
                `Run \`resolve_insert_slots\` for brand \`${slug}\` on the draft below, then run \`check_brand_compliance\` on the resulting draft.`,
                'Leave any unmatched `[INSERT: ...]` tag intact and list it clearly as a proof collection action item.',
                '',
                '--- DRAFT ---',
                String(args.draft)
              ].join('\n')
            }
          }
        ]
      };
    }

    case 'brand-compliance-audit': {
      return {
        description: def.description,
        messages: [
          {
            role: 'user',
            content: {
              type: 'resource',
              resource: {
                uri: `brand://${slug}/voice`,
                mimeType: 'application/json',
                text: JSON.stringify(brand.voice, null, 2)
              }
            }
          },
          {
            role: 'user',
            content: {
              type: 'text',
              text: [
                `Audit the draft below by invoking \`check_brand_compliance(brand="${slug}", draft=...)\`.`,
                'For every unverified numeric claim, legal guardrail hit, or forbidden term, provide an exact line-by-line surgical fix grounded in verified vault proof.',
                '',
                '--- DRAFT ---',
                String(args.draft)
              ].join('\n')
            }
          }
        ]
      };
    }

    case 'competitor-counter-brief': {
      const targetDomain = args.competitorDomain ? String(args.competitorDomain).trim() : null;
      return {
        description: def.description,
        messages: [
          {
            role: 'user',
            content: {
              type: 'resource',
              resource: {
                uri: `brand://${slug}/ecosystem`,
                mimeType: 'application/json',
                text: JSON.stringify(brand.ecosystem, null, 2)
              }
            }
          },
          {
            role: 'user',
            content: {
              type: 'text',
              text: [
                `Build an asymmetric counter-positioning brief for **${brand.identity.name}** (\`${slug}\`)${targetDomain ? ` against \`${targetDomain}\`` : ''}.`,
                `1. Call \`get_competitor_memory(brand="${slug}"${targetDomain ? `, competitorDomain="${targetDomain}"` : ''})\` and \`get_brand_profile(brand="${slug}")\`.`,
                '2. Match each rival weakness with a verified proof entry from `search_verified_proof` or guarantee from `get_pricing_and_offers`.',
                '3. List every rival `mustAvoidCliches` phrase and keep counter-headlines strictly original and verified.'
              ].join('\n')
            }
          }
        ]
      };
    }

    default:
      throw new JsonRpcError(JSONRPC_ERRORS.INVALID_PARAMS, `Unknown prompt: "${name}".`);
  }
}
