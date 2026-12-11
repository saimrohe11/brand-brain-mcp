/**
 * Deterministic `[INSERT: ...]` Slot Resolver Engine.
 * Scans copy drafts for bracketed proof placeholders, queries verified entries
 * in proof.json via BM25 matching, replaces confident matches with cited proof,
 * and leaves unverified slots untouched as explicit collection gaps.
 */

import { matchProofEntries } from './proof-matcher.mjs';

const INSERT_SLOT_REGEX = /\[\s*INSERT\s*:\s*([^\]]+?)\s*\]/gi;

/**
 * Compute 1-based line number for a character offset in text.
 * @param {string} text
 * @param {number} index
 * @returns {number}
 */
function lineNumberAt(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i += 1) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

/**
 * Infer recommended proof type from a slot request description.
 * @param {string} slotQuery
 * @returns {string}
 */
function inferSuggestedType(slotQuery) {
  const lower = slotQuery.toLowerCase();
  if (/quote|testimonial|said|story/.test(lower)) return 'testimonial';
  if (/case study|case-study|customer example/.test(lower)) return 'case_study';
  if (/rating|g2|trustpilot|reviews?/.test(lower)) return 'review_aggregate';
  if (/soc\s?2|iso|hipaa|certif|audit|compliance/.test(lower)) return 'certification';
  if (/award/.test(lower)) return 'award';
  return 'metric';
}

/**
 * Format verified proof replacement text cleanly for inline or standalone slots.
 * @param {object} entry
 * @param {string} slotQuery
 * @param {boolean} includeCitationTag
 * @param {boolean} followedByPeriod
 * @returns {string}
 */
function formatVerifiedReplacement(entry, slotQuery, includeCitationTag, followedByPeriod) {
  const wantsQuote = /\b(quote|testimonial)\b/i.test(slotQuery);
  let base;
  if (wantsQuote && entry.quote) {
    const attr = entry.attribution
      ? ` — ${entry.attribution.name}, ${entry.attribution.role} at ${entry.attribution.company}`
      : '';
    base = `"${entry.quote}"${attr}`;
  } else {
    base = entry.claim;
  }

  let trimmed = base.trim();
  if (includeCitationTag) {
    // Strip trailing period if we append a parenthetical citation or if followed immediately by '.'
    const withoutPeriod = trimmed.replace(/\.$/, '');
    trimmed = `${withoutPeriod} [${entry.id}]`;
  } else if (followedByPeriod) {
    trimmed = trimmed.replace(/\.$/, '');
  }

  return trimmed;
}

/**
 * Resolve all `[INSERT: ...]` placeholders in a draft against a brand's verified proof vault.
 * @param {object} brandRecord
 * @param {string} draftText
 * @param {{
 *   funnelStage?: string | null,
 *   minConfidence?: number,
 *   includeCitationTag?: boolean
 * }} [options]
 */
export function resolveInsertSlots(brandRecord, draftText, options = {}) {
  const text = String(draftText ?? '');
  const funnelStage = options.funnelStage ?? null;
  const minConfidence =
    typeof options.minConfidence === 'number' ? options.minConfidence : 0.35;
  const includeCitationTag = options.includeCitationTag !== false;

  const resolutions = [];
  const unresolvedGaps = [];
  const matches = [];

  INSERT_SLOT_REGEX.lastIndex = 0;
  let m;
  while ((m = INSERT_SLOT_REGEX.exec(text)) !== null) {
    matches.push({
      start: m.index,
      end: m.index + m[0].length,
      slotText: m[0],
      slotQuery: m[1].trim(),
      line: lineNumberAt(text, m.index)
    });
  }

  if (matches.length === 0) {
    return {
      brand: brandRecord?.slug || 'unknown',
      slotsFound: 0,
      resolvedCount: 0,
      unresolvedCount: 0,
      resolvedText: text,
      resolutions: [],
      unresolvedGaps: []
    };
  }

  let cursor = 0;
  const outputParts = [];

  for (const slot of matches) {
    outputParts.push(text.slice(cursor, slot.start));
    const nextChar = text.charAt(slot.end);
    const followedByPeriod = nextChar === '.';

    const ranked = matchProofEntries(brandRecord, {
      query: slot.slotQuery,
      funnelStage,
      limit: 3
    });
    const best = ranked[0] || null;

    if (best && best.confidence >= minConfidence) {
      const replacement = formatVerifiedReplacement(
        best.entry,
        slot.slotQuery,
        includeCitationTag,
        followedByPeriod
      );
      outputParts.push(replacement);
      resolutions.push({
        line: slot.line,
        slotText: slot.slotText,
        slotQuery: slot.slotQuery,
        proofId: best.entry.id,
        proofType: best.entry.type,
        confidence: best.confidence,
        replacement,
        sourceOrigin: best.entry.source?.origin || '',
        sourceUrl: best.entry.source?.url || '',
        verifiedDate: best.entry.source?.verifiedDate || '',
        provenanceHash: best.entry.provenanceHash || ''
      });
    } else {
      // Preserve untouched [INSERT: ...] placeholder when proof is missing
      outputParts.push(slot.slotText);
      const suggestedType = inferSuggestedType(slot.slotQuery);
      unresolvedGaps.push({
        line: slot.line,
        slotText: slot.slotText,
        slotQuery: slot.slotQuery,
        bestCandidateConfidence: best ? best.confidence : 0,
        reason: best
          ? `Top match (${best.entry.id}) confidence ${best.confidence} below threshold ${minConfidence}.`
          : 'No verified, non-expired proof entry in proof.json matched this request.',
        suggestedProofType: suggestedType,
        actionPrompt: `Collect verified "${slot.slotQuery}" evidence (with source URL & date) and save via record_verified_proof for brand "${brandRecord?.slug}".`
      });
    }

    cursor = slot.end;
  }

  outputParts.push(text.slice(cursor));

  return {
    brand: brandRecord?.slug || 'unknown',
    slotsFound: matches.length,
    resolvedCount: resolutions.length,
    unresolvedCount: unresolvedGaps.length,
    resolvedText: outputParts.join(''),
    resolutions,
    unresolvedGaps
  };
}
