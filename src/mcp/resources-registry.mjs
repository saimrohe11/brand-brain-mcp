/**
 * MCP Resources & Resource Templates Registry.
 * Exposes:
 *   - Static index: brand://index (application/json)
 *   - Dynamic template: brand://{slug}/{section}
 *     where section in [identity, voice, proof, icps, offers, ecosystem, full-brief]
 */

import { JSONRPC_ERRORS, JsonRpcError } from '../protocol/jsonrpc.mjs';

export const RESOURCE_SECTIONS = [
  'identity',
  'voice',
  'proof',
  'icps',
  'offers',
  'ecosystem',
  'full-brief'
];

export const RESOURCE_TEMPLATES = [
  {
    uriTemplate: 'brand://{slug}/{section}',
    name: 'Brand Truth Vault Section',
    title: 'Brand Truth Vault Section',
    description:
      'Read any brand section (identity, voice, proof, icps, offers, ecosystem) as JSON, or full-brief as a Markdown brief.',
    mimeType: 'application/json'
  }
];

/**
 * Format a complete Markdown brand truth brief for direct prompt injection.
 * @param {object} brand
 * @returns {string}
 */
export function renderFullBrandBriefMarkdown(brand) {
  const id = brand.identity;
  const v = brand.voice;
  const verifiedProof = (brand.proof?.entries || []).filter(
    (e) => e.effectiveStatus === 'verified'
  );
  const offers = brand.offers;
  const eco = brand.ecosystem || { competitors: [], ownSiteAudits: [] };

  const lines = [
    `# Brand Truth Brief: ${id.name} (\`${brand.slug}\`)`,
    '',
    `> **Tagline:** ${id.tagline}`,
    `> **Website:** ${id.website} | **Industry:** ${id.industry} | **Model:** ${id.businessModel}`,
    '',
    '## 1. Positioning & Legal Guardrails',
    `- **Category:** ${id.positioning.category}`,
    `- **For Who:** ${id.positioning.forWho}`,
    `- **Unique Mechanism:** ${id.positioning.uniqueMechanism}`,
    `- **Contrarian Belief:** ${id.positioning.contrarianBelief}`,
    `- **Primary Competitors:** ${(id.positioning.primaryCompetitors || []).join(', ') || 'None listed'}`,
    '- **Legal Constraints (NEVER VIOLATE):**',
    ...(id.legalConstraints || []).map((c) => `  - ${c}`),
    '',
    '## 2. Brand Voice & Terminology',
    `- **Tone Pillars:** ${(v.tonePillars || []).join(' | ')}`,
    `- **Audience & Reading Level:** \`${v.audienceType}\` (Flesch-Kincaid Grade ${v.readingGradeTarget.min}–${v.readingGradeTarget.max})`,
    `- **Forbidden Terms:** ${(v.forbiddenTerms || []).map((t) => `\`${t}\``).join(', ')}`,
    '- **Preferred Substitutions:**',
    ...(v.preferredTerms || []).map(
      (p) => `  - Avoid \`${p.avoid}\` -> Use **\`${p.useInstead}\`** (${p.reason})`
    ),
    '',
    `## 3. Verified Proof Vault (${verifiedProof.length} Active Entries)`,
    ...verifiedProof.map(
      (p) =>
        `- **${p.id}** (\`${p.type}\` | verified ${p.source.verifiedDate}): ${p.claim} _(Source: ${p.source.origin})_`
    ),
    '',
    `## 4. Ideal Customer Profiles (${brand.icps.length} Segments)`,
    ...brand.icps.flatMap((icp) => [
      `### ${icp.name} (\`${icp.id}\`) — ${icp.role}`,
      `- **Sophistication:** Stage ${icp.sophisticationLevel}/5 | **Awareness:** ${icp.awarenessStage}`,
      `- **Sticky VoC Phrases:** ${(icp.stickyVocPhrases || []).map((q) => `"${q}"`).join('; ')}`,
      `- **Key Objections & Proof Counters:** ${(icp.topObjections || [])
        .map((o) => `${o.objection} -> [${(o.counterProofIds || []).join(', ')}]`)
        .join(' | ')}`
    ]),
    '',
    '## 5. Authoritative Pricing & Offers',
    ...(offers.tiers || []).map(
      (t) =>
        `- **${t.name}**${t.highlighted ? ' _(Recommended)_' : ''}: ${t.price === null ? 'Custom' : `${t.currency} ${t.price}/${t.billingCycle}`} — ${t.bestFor}`
    ),
    `- **Trial Policy:** ${offers.trialPolicy}`,
    `- **Guarantees:** ${(offers.guarantees || []).join('; ')}`,
    `- **Approved CTAs:** ${(offers.approvedCtas || []).join(' | ')}`,
    `- **Discount Guardrails:** ${offers.discountGuardrails}`,
    '',
    '## 6. Ecosystem Intelligence (competitor-xray & growth-diff-engine)',
    `- **Last Synced:** ${eco.lastSyncedAt || 'Not synced yet'}`,
    ...(eco.competitors || []).map(
      (c) =>
        `- **Competitor \`${c.domain}\`:** Copy ${c.scores?.copyStrengthScore ?? '?'}/100 | Conv ${c.scores?.conversionArchitectureScore ?? '?'}/100 | Top Weaknesses: ${(c.weaknesses || []).map((w) => w.finding || w.id).join('; ') || 'None'}`
    ),
    ...(eco.ownSiteAudits || []).map(
      (a) =>
        `- **Own-Site Audit \`${a.domain}\`:** ${a.overallScore}/100 (Grade ${a.overallGrade}) | Open P0/P1: ${(a.weaknesses || []).map((w) => `[${w.priority}] ${w.title}`).join('; ') || 'None'}`
    )
  ];

  return `${lines.join('\n')}\n`;
}

/**
 * List static and concrete dynamic brand resources.
 * @param {import('../vault/vault-store.mjs').VaultStore} vaultStore
 */
export function listResources(vaultStore) {
  const resources = [
    {
      uri: 'brand://index',
      name: 'Brand Truth Vault Index',
      title: 'Brand Truth Vault Index',
      description: 'Directory of all brand vaults, proof counts, and sync timestamps.',
      mimeType: 'application/json'
    }
  ];

  for (const b of vaultStore.listBrands()) {
    resources.push({
      uri: `brand://${b.slug}/full-brief`,
      name: `${b.name} — Full Brand Truth Brief`,
      title: `${b.name} — Full Brand Truth Brief`,
      description: `Complete Markdown brief for ${b.name} (${b.proofCounts.verified} verified proofs, ${b.icpCount} ICPs).`,
      mimeType: 'text/markdown'
    });
  }

  return { resources };
}

/**
 * List resource templates.
 */
export function listResourceTemplates() {
  return { resourceTemplates: RESOURCE_TEMPLATES };
}

/**
 * Parse and validate a brand:// URI.
 * @param {string} uri
 * @returns {{ kind: 'index' } | { kind: 'section', slug: string, section: string }}
 */
export function parseBrandUri(uri) {
  if (typeof uri !== 'string' || !uri.startsWith('brand://')) {
    throw new JsonRpcError(
      JSONRPC_ERRORS.INVALID_PARAMS,
      `Invalid resource URI "${String(uri)}". Expected "brand://index" or "brand://{slug}/{section}".`
    );
  }

  if (uri === 'brand://index') {
    return { kind: 'index' };
  }

  const rest = uri.slice('brand://'.length);
  const parts = rest.split('/');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new JsonRpcError(
      JSONRPC_ERRORS.INVALID_PARAMS,
      `Invalid resource URI "${uri}". Expected "brand://{slug}/{section}".`
    );
  }

  const [slug, section] = parts;
  if (!RESOURCE_SECTIONS.includes(section)) {
    throw new JsonRpcError(
      JSONRPC_ERRORS.INVALID_PARAMS,
      `Unknown brand resource section "${section}". Supported: ${RESOURCE_SECTIONS.join(', ')}.`
    );
  }

  return { kind: 'section', slug, section };
}

/**
 * Read a brand:// resource by URI.
 * @param {import('../vault/vault-store.mjs').VaultStore} vaultStore
 * @param {string} uri
 */
export function readResource(vaultStore, uri) {
  const parsed = parseBrandUri(uri);

  if (parsed.kind === 'index') {
    const payload = {
      vaultRoot: vaultStore.vaultRoot,
      brands: vaultStore.listBrands()
    };
    return {
      contents: [
        {
          uri,
          mimeType: 'application/json',
          text: JSON.stringify(payload, null, 2)
        }
      ]
    };
  }

  const brand = vaultStore.getBrand(parsed.slug);

  if (parsed.section === 'full-brief') {
    return {
      contents: [
        {
          uri,
          mimeType: 'text/markdown',
          text: renderFullBrandBriefMarkdown(brand)
        }
      ]
    };
  }

  const sectionData = brand[parsed.section];
  return {
    contents: [
      {
        uri,
        mimeType: 'application/json',
        text: JSON.stringify(sectionData, null, 2)
      }
    ]
  };
}
