/**
 * Zero-dependency schema validator and SHA-256 provenance hasher for Brand Truth Vault files.
 * Validates the 6 canonical JSON files per brand:
 *   brand.json, voice.json, proof.json, icps.json, offers.json, ecosystem.json
 */

import crypto from 'node:crypto';

export const BUSINESS_MODELS = new Set([
  'b2b_saas',
  'd2c_ecommerce',
  'agency',
  'edtech',
  'local_service'
]);

export const AUDIENCE_TYPES = new Set(['b2c', 'b2b', 'technical']);

export const PROOF_TYPES = new Set([
  'metric',
  'case_study',
  'testimonial',
  'certification',
  'award',
  'review_aggregate'
]);

export const FUNNEL_STAGES = new Set([
  'hero',
  'pricing',
  'pdp',
  'paid_ad',
  'email',
  'checkout'
]);

export const PROOF_STATUSES = new Set(['verified', 'expired', 'needs_review']);

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
export const SHA256_HEX_REGEX = /^[a-f0-9]{64}$/;

/**
 * Check whether an object is a plain key-value record.
 * @param {unknown} val
 * @returns {boolean}
 */
function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Assert non-empty trimmed string.
 * @param {unknown} val
 * @param {string} field
 * @param {string[]} errors
 */
function requireNonEmptyString(val, field, errors) {
  if (typeof val !== 'string' || val.trim().length === 0) {
    errors.push(`${field} must be a non-empty string.`);
  }
}

/**
 * Assert array of strings.
 * @param {unknown} val
 * @param {string} field
 * @param {string[]} errors
 * @param {{ minItems?: number }} [opts]
 */
function requireStringArray(val, field, errors, opts = {}) {
  if (!Array.isArray(val)) {
    errors.push(`${field} must be an array of strings.`);
    return;
  }
  if (opts.minItems && val.length < opts.minItems) {
    errors.push(`${field} must contain at least ${opts.minItems} item(s).`);
  }
  val.forEach((item, idx) => {
    if (typeof item !== 'string' || item.trim().length === 0) {
      errors.push(`${field}[${idx}] must be a non-empty string.`);
    }
  });
}

/**
 * Compute deterministic SHA-256 provenance hash for a proof entry.
 * Covers canonical claim, quote, source.origin, source.url, and source.verifiedDate.
 * @param {object} entry
 * @returns {string}
 */
export function computeProvenanceHash(entry) {
  const canonical = {
    claim: String(entry?.claim ?? '').trim(),
    quote: entry?.quote ? String(entry.quote).trim() : '',
    origin: String(entry?.source?.origin ?? '').trim(),
    url: String(entry?.source?.url ?? '').trim(),
    verifiedDate: String(entry?.source?.verifiedDate ?? '').trim()
  };
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(canonical), 'utf8')
    .digest('hex');
}

/**
 * Check whether a proof entry's expiresAt date is in the past relative to today (YYYY-MM-DD).
 * @param {object} entry
 * @param {string} [todayIso]
 * @returns {boolean}
 */
export function isProofExpired(entry, todayIso = new Date().toISOString().slice(0, 10)) {
  if (!entry || entry.status === 'expired') return true;
  const expiresAt = entry?.source?.expiresAt;
  if (typeof expiresAt === 'string' && ISO_DATE_REGEX.test(expiresAt)) {
    return expiresAt < todayIso;
  }
  return false;
}

/**
 * Validate brand.json payload.
 * @param {unknown} data
 * @param {string} [expectedSlug]
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateBrandJson(data, expectedSlug = null) {
  const errors = [];
  if (!isPlainObject(data)) {
    return { valid: false, errors: ['brand.json must be a JSON object.'] };
  }

  if (typeof data.slug !== 'string' || !SLUG_REGEX.test(data.slug)) {
    errors.push('brand.json: slug must be lowercase kebab-case (e.g., "acme-cloud").');
  } else if (expectedSlug && data.slug !== expectedSlug) {
    errors.push(`brand.json: slug "${data.slug}" does not match folder name "${expectedSlug}".`);
  }

  requireNonEmptyString(data.name, 'brand.json: name', errors);
  requireNonEmptyString(data.tagline, 'brand.json: tagline', errors);
  requireNonEmptyString(data.industry, 'brand.json: industry', errors);

  if (typeof data.website !== 'string' || !/^https?:\/\/.+/.test(data.website)) {
    errors.push('brand.json: website must be a valid http:// or https:// URL.');
  }

  if (!BUSINESS_MODELS.has(data.businessModel)) {
    errors.push(
      `brand.json: businessModel must be one of ${Array.from(BUSINESS_MODELS).join(', ')}.`
    );
  }

  if (!isPlainObject(data.positioning)) {
    errors.push('brand.json: positioning must be an object.');
  } else {
    requireNonEmptyString(data.positioning.category, 'brand.json: positioning.category', errors);
    requireNonEmptyString(data.positioning.forWho, 'brand.json: positioning.forWho', errors);
    requireNonEmptyString(
      data.positioning.uniqueMechanism,
      'brand.json: positioning.uniqueMechanism',
      errors
    );
    requireNonEmptyString(
      data.positioning.contrarianBelief,
      'brand.json: positioning.contrarianBelief',
      errors
    );
    requireStringArray(
      data.positioning.primaryCompetitors,
      'brand.json: positioning.primaryCompetitors',
      errors
    );
  }

  requireStringArray(data.legalConstraints, 'brand.json: legalConstraints', errors);
  return { valid: errors.length === 0, errors };
}

/**
 * Validate voice.json payload.
 * @param {unknown} data
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateVoiceJson(data) {
  const errors = [];
  if (!isPlainObject(data)) {
    return { valid: false, errors: ['voice.json must be a JSON object.'] };
  }

  requireStringArray(data.tonePillars, 'voice.json: tonePillars', errors, { minItems: 1 });

  if (!isPlainObject(data.readingGradeTarget)) {
    errors.push('voice.json: readingGradeTarget must be an object { min, max }.');
  } else {
    const { min, max } = data.readingGradeTarget;
    if (typeof min !== 'number' || typeof max !== 'number' || Number.isNaN(min) || Number.isNaN(max)) {
      errors.push('voice.json: readingGradeTarget.min and .max must be numbers.');
    } else if (min < 1 || max > 20 || min > max) {
      errors.push('voice.json: readingGradeTarget must satisfy 1 <= min <= max <= 20.');
    }
  }

  if (!AUDIENCE_TYPES.has(data.audienceType)) {
    errors.push(
      `voice.json: audienceType must be one of ${Array.from(AUDIENCE_TYPES).join(', ')}.`
    );
  }

  if (!Array.isArray(data.preferredTerms)) {
    errors.push('voice.json: preferredTerms must be an array.');
  } else {
    data.preferredTerms.forEach((item, idx) => {
      if (!isPlainObject(item)) {
        errors.push(`voice.json: preferredTerms[${idx}] must be an object.`);
        return;
      }
      requireNonEmptyString(item.avoid, `voice.json: preferredTerms[${idx}].avoid`, errors);
      requireNonEmptyString(item.useInstead, `voice.json: preferredTerms[${idx}].useInstead`, errors);
      requireNonEmptyString(item.reason, `voice.json: preferredTerms[${idx}].reason`, errors);
    });
  }

  requireStringArray(data.forbiddenTerms, 'voice.json: forbiddenTerms', errors);
  requireStringArray(data.formattingRules, 'voice.json: formattingRules', errors);
  requireStringArray(data.sampleGoldenLines, 'voice.json: sampleGoldenLines', errors);
  requireStringArray(data.sampleOffBrandLines, 'voice.json: sampleOffBrandLines', errors);

  return { valid: errors.length === 0, errors };
}

/**
 * Validate a single proof entry object.
 * @param {unknown} entry
 * @param {number} idx
 * @param {string[]} errors
 */
export function validateProofEntry(entry, idx, errors) {
  const prefix = `proof.json: entries[${idx}]`;
  if (!isPlainObject(entry)) {
    errors.push(`${prefix} must be an object.`);
    return;
  }

  requireNonEmptyString(entry.id, `${prefix}.id`, errors);
  if (!PROOF_TYPES.has(entry.type)) {
    errors.push(`${prefix}.type must be one of ${Array.from(PROOF_TYPES).join(', ')}.`);
  }
  requireNonEmptyString(entry.claim, `${prefix}.claim`, errors);

  if (!Array.isArray(entry.numericValues)) {
    errors.push(`${prefix}.numericValues must be an array of strings.`);
  } else {
    entry.numericValues.forEach((nv, nIdx) => {
      if (typeof nv !== 'string' || nv.trim().length === 0) {
        errors.push(`${prefix}.numericValues[${nIdx}] must be a non-empty string.`);
      }
    });
  }

  if (entry.quote !== undefined && entry.quote !== null) {
    if (typeof entry.quote !== 'string') {
      errors.push(`${prefix}.quote must be a string or null.`);
    } else if (entry.quote.trim().length > 0 && entry.attribution !== undefined && entry.attribution !== null) {
      if (!isPlainObject(entry.attribution)) {
        errors.push(`${prefix}.attribution must be an object when provided.`);
      } else {
        requireNonEmptyString(entry.attribution.name, `${prefix}.attribution.name`, errors);
        requireNonEmptyString(entry.attribution.role, `${prefix}.attribution.role`, errors);
        requireNonEmptyString(entry.attribution.company, `${prefix}.attribution.company`, errors);
      }
    }
  }

  requireStringArray(entry.tags, `${prefix}.tags`, errors);

  if (!Array.isArray(entry.funnelStages) || entry.funnelStages.length === 0) {
    errors.push(`${prefix}.funnelStages must be a non-empty array.`);
  } else {
    entry.funnelStages.forEach((st, sIdx) => {
      if (!FUNNEL_STAGES.has(st)) {
        errors.push(
          `${prefix}.funnelStages[${sIdx}] "${st}" must be one of ${Array.from(FUNNEL_STAGES).join(', ')}.`
        );
      }
    });
  }

  if (!isPlainObject(entry.source)) {
    errors.push(`${prefix}.source must be an object.`);
  } else {
    requireNonEmptyString(entry.source.origin, `${prefix}.source.origin`, errors);
    requireNonEmptyString(entry.source.url, `${prefix}.source.url`, errors);
    if (typeof entry.source.verifiedDate !== 'string' || !ISO_DATE_REGEX.test(entry.source.verifiedDate)) {
      errors.push(`${prefix}.source.verifiedDate must be YYYY-MM-DD.`);
    }
    if (
      entry.source.expiresAt !== undefined &&
      entry.source.expiresAt !== null &&
      (typeof entry.source.expiresAt !== 'string' || !ISO_DATE_REGEX.test(entry.source.expiresAt))
    ) {
      errors.push(`${prefix}.source.expiresAt must be YYYY-MM-DD or null.`);
    }
  }

  if (typeof entry.provenanceHash !== 'string' || !SHA256_HEX_REGEX.test(entry.provenanceHash)) {
    errors.push(`${prefix}.provenanceHash must be a 64-char lowercase SHA-256 hex digest.`);
  }

  if (!PROOF_STATUSES.has(entry.status)) {
    errors.push(`${prefix}.status must be one of ${Array.from(PROOF_STATUSES).join(', ')}.`);
  }
}

/**
 * Validate proof.json payload.
 * @param {unknown} data
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateProofJson(data) {
  const errors = [];
  if (!isPlainObject(data) || !Array.isArray(data.entries)) {
    return { valid: false, errors: ['proof.json must be an object with an entries[] array.'] };
  }

  const seenIds = new Set();
  data.entries.forEach((entry, idx) => {
    validateProofEntry(entry, idx, errors);
    if (entry && typeof entry.id === 'string') {
      if (seenIds.has(entry.id)) {
        errors.push(`proof.json: duplicate entry id "${entry.id}".`);
      }
      seenIds.add(entry.id);
    }
  });

  return { valid: errors.length === 0, errors };
}

/**
 * Validate icps.json payload (top-level array of ICP segments).
 * @param {unknown} data
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateIcpsJson(data) {
  const errors = [];
  const list = Array.isArray(data) ? data : isPlainObject(data) && Array.isArray(data.icps) ? data.icps : null;
  if (!list) {
    return { valid: false, errors: ['icps.json must be an array of ICP segment objects.'] };
  }

  const seenIds = new Set();
  list.forEach((icp, idx) => {
    const prefix = `icps.json[${idx}]`;
    if (!isPlainObject(icp)) {
      errors.push(`${prefix} must be an object.`);
      return;
    }

    requireNonEmptyString(icp.id, `${prefix}.id`, errors);
    if (typeof icp.id === 'string') {
      if (seenIds.has(icp.id)) errors.push(`icps.json: duplicate id "${icp.id}".`);
      seenIds.add(icp.id);
    }

    requireNonEmptyString(icp.name, `${prefix}.name`, errors);
    requireNonEmptyString(icp.role, `${prefix}.role`, errors);

    if (
      typeof icp.sophisticationLevel !== 'number' ||
      icp.sophisticationLevel < 1 ||
      icp.sophisticationLevel > 5
    ) {
      errors.push(`${prefix}.sophisticationLevel must be a number between 1 and 5.`);
    }

    requireNonEmptyString(icp.awarenessStage, `${prefix}.awarenessStage`, errors);

    if (!isPlainObject(icp.jtbdFourForces)) {
      errors.push(`${prefix}.jtbdFourForces must be an object { push, pull, anxiety, habit }.`);
    } else {
      for (const force of ['push', 'pull', 'anxiety', 'habit']) {
        requireStringArray(icp.jtbdFourForces[force], `${prefix}.jtbdFourForces.${force}`, errors);
      }
    }

    requireStringArray(icp.stickyVocPhrases, `${prefix}.stickyVocPhrases`, errors);

    if (!Array.isArray(icp.topObjections)) {
      errors.push(`${prefix}.topObjections must be an array.`);
    } else {
      icp.topObjections.forEach((obj, oIdx) => {
        if (!isPlainObject(obj)) {
          errors.push(`${prefix}.topObjections[${oIdx}] must be an object.`);
          return;
        }
        requireNonEmptyString(obj.objection, `${prefix}.topObjections[${oIdx}].objection`, errors);
        if (!Array.isArray(obj.counterProofIds)) {
          errors.push(`${prefix}.topObjections[${oIdx}].counterProofIds must be an array.`);
        } else {
          obj.counterProofIds.forEach((pid, pIdx) => {
            if (typeof pid !== 'string' || pid.trim().length === 0) {
              errors.push(`${prefix}.topObjections[${oIdx}].counterProofIds[${pIdx}] must be a string.`);
            }
          });
        }
      });
    }
  });

  return { valid: errors.length === 0, errors };
}

/**
 * Validate offers.json payload.
 * @param {unknown} data
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateOffersJson(data) {
  const errors = [];
  if (!isPlainObject(data)) {
    return { valid: false, errors: ['offers.json must be a JSON object.'] };
  }

  if (!Array.isArray(data.tiers)) {
    errors.push('offers.json: tiers must be an array.');
  } else {
    data.tiers.forEach((tier, idx) => {
      const prefix = `offers.json: tiers[${idx}]`;
      if (!isPlainObject(tier)) {
        errors.push(`${prefix} must be an object.`);
        return;
      }
      requireNonEmptyString(tier.name, `${prefix}.name`, errors);
      if (tier.price !== null && (typeof tier.price !== 'number' || Number.isNaN(tier.price) || tier.price < 0)) {
        errors.push(`${prefix}.price must be a non-negative number or null (custom pricing).`);
      }
      requireNonEmptyString(tier.currency, `${prefix}.currency`, errors);
      requireNonEmptyString(tier.billingCycle, `${prefix}.billingCycle`, errors);
      if (
        tier.annualDiscountPct !== undefined &&
        tier.annualDiscountPct !== null &&
        (typeof tier.annualDiscountPct !== 'number' || tier.annualDiscountPct < 0 || tier.annualDiscountPct > 100)
      ) {
        errors.push(`${prefix}.annualDiscountPct must be between 0 and 100.`);
      }
      if (typeof tier.highlighted !== 'boolean') {
        errors.push(`${prefix}.highlighted must be a boolean.`);
      }
      requireNonEmptyString(tier.bestFor, `${prefix}.bestFor`, errors);
      requireStringArray(tier.keyFeatures, `${prefix}.keyFeatures`, errors);
    });
  }

  requireNonEmptyString(data.trialPolicy, 'offers.json: trialPolicy', errors);
  requireStringArray(data.guarantees, 'offers.json: guarantees', errors);
  requireStringArray(data.approvedCtas, 'offers.json: approvedCtas', errors);
  requireNonEmptyString(data.discountGuardrails, 'offers.json: discountGuardrails', errors);

  return { valid: errors.length === 0, errors };
}

/**
 * Validate ecosystem.json payload.
 * @param {unknown} data
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateEcosystemJson(data) {
  const errors = [];
  if (!isPlainObject(data)) {
    return { valid: false, errors: ['ecosystem.json must be a JSON object.'] };
  }

  if (!Array.isArray(data.competitors)) {
    errors.push('ecosystem.json: competitors must be an array.');
  } else {
    data.competitors.forEach((comp, idx) => {
      const prefix = `ecosystem.json: competitors[${idx}]`;
      if (!isPlainObject(comp)) {
        errors.push(`${prefix} must be an object.`);
        return;
      }
      requireNonEmptyString(comp.domain, `${prefix}.domain`, errors);
      requireNonEmptyString(comp.lastSyncedAt, `${prefix}.lastSyncedAt`, errors);
      requireNonEmptyString(comp.sourceRepo, `${prefix}.sourceRepo`, errors);
      if (!Array.isArray(comp.weaknesses)) {
        errors.push(`${prefix}.weaknesses must be an array.`);
      }
      if (comp.scoreHistory !== undefined && !Array.isArray(comp.scoreHistory)) {
        errors.push(`${prefix}.scoreHistory must be an array when provided.`);
      }
    });
  }

  if (!Array.isArray(data.ownSiteAudits)) {
    errors.push('ecosystem.json: ownSiteAudits must be an array.');
  } else {
    data.ownSiteAudits.forEach((audit, idx) => {
      const prefix = `ecosystem.json: ownSiteAudits[${idx}]`;
      if (!isPlainObject(audit)) {
        errors.push(`${prefix} must be an object.`);
        return;
      }
      requireNonEmptyString(audit.domain, `${prefix}.domain`, errors);
      requireNonEmptyString(audit.lastSyncedAt, `${prefix}.lastSyncedAt`, errors);
      requireNonEmptyString(audit.sourceRepo, `${prefix}.sourceRepo`, errors);
      if (!Array.isArray(audit.weaknesses)) {
        errors.push(`${prefix}.weaknesses must be an array.`);
      }
      if (!Array.isArray(audit.scoreHistory)) {
        errors.push(`${prefix}.scoreHistory must be an array.`);
      }
    });
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Validate all 6 files of a loaded brand object and cross-references.
 * @param {string} slug
 * @param {object} files
 * @returns {{ valid: boolean, errors: string[], warnings: string[] }}
 */
export function validateCompleteBrand(slug, files) {
  const errors = [];
  const warnings = [];

  const rBrand = validateBrandJson(files.brand ?? files.identity, slug);
  const rVoice = validateVoiceJson(files.voice);
  const rProof = validateProofJson(files.proof);
  const rIcps = validateIcpsJson(files.icps);
  const rOffers = validateOffersJson(files.offers);
  const rEcosystem = validateEcosystemJson(files.ecosystem);

  errors.push(
    ...rBrand.errors,
    ...rVoice.errors,
    ...rProof.errors,
    ...rIcps.errors,
    ...rOffers.errors,
    ...rEcosystem.errors
  );

  // Cross-reference proof IDs & check provenance + expiry
  const proofEntries = Array.isArray(files.proof?.entries) ? files.proof.entries : [];
  const proofIds = new Set(proofEntries.map((e) => e.id));

  for (const entry of proofEntries) {
    const expectedHash = computeProvenanceHash(entry);
    if (entry.provenanceHash !== expectedHash) {
      warnings.push(
        `proof.json: entry ${entry.id} provenanceHash mismatch (expected ${expectedHash.slice(0, 12)}..., got ${String(entry.provenanceHash).slice(0, 12)}...).`
      );
    }
    if (entry.status === 'verified' && isProofExpired(entry)) {
      warnings.push(
        `proof.json: entry ${entry.id} expired on ${entry.source?.expiresAt}; excluded from default verified matching.`
      );
    }
  }

  const icpsList = Array.isArray(files.icps)
    ? files.icps
    : Array.isArray(files.icps?.icps)
      ? files.icps.icps
      : [];
  for (const icp of icpsList) {
    for (const obj of icp.topObjections || []) {
      for (const pid of obj.counterProofIds || []) {
        if (!proofIds.has(pid)) {
          errors.push(
            `icps.json: ICP "${icp.id}" objection references missing counterProofId "${pid}".`
          );
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}
