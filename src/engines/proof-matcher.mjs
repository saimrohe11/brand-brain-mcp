/**
 * Weighted BM25 + tag + funnel-stage + type proof matcher.
 * Only matches verified, non-expired proof entries unless includeExpired=true.
 */

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'has', 'have',
  'in', 'into', 'is', 'it', 'of', 'on', 'or', 'our', 'that', 'the', 'this', 'to',
  'with', 'your', 'about', 'insert', 'verified', 'brand', 'entry', 'number', 'stat',
  'statistic', 'claim', 'proof', 'data', 'evidence', 'need', 'needed', 'missing'
]);

const TYPE_HINT_WORDS = new Map([
  ['quote', 'testimonial'],
  ['quotes', 'testimonial'],
  ['testimonial', 'testimonial'],
  ['testimonials', 'testimonial'],
  ['case', 'case_study'],
  ['study', 'case_study'],
  ['rating', 'review_aggregate'],
  ['ratings', 'review_aggregate'],
  ['review', 'review_aggregate'],
  ['reviews', 'review_aggregate'],
  ['g2', 'review_aggregate'],
  ['trustpilot', 'review_aggregate'],
  ['certification', 'certification'],
  ['certified', 'certification'],
  ['audit', 'certification'],
  ['award', 'award'],
  ['metric', 'metric'],
  ['metrics', 'metric'],
  ['roi', 'metric']
]);

/**
 * Tokenize text into normalized lowercase terms with basic stem normalization.
 * @param {string} text
 * @returns {string[]}
 */
export function tokenize(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  return text
    .toLowerCase()
    .replace(/[^a-z0-9%$+.]+/g, ' ')
    .split(/\s+/)
    .map((tok) => tok.replace(/^[+.]+|[+.]+$/g, ''))
    .filter((tok) => tok.length >= 2);
}

/**
 * Light deterministic stemmer so singular/plural and common verb inflections align.
 * @param {string} token
 * @returns {string}
 */
function stem(token) {
  if (token.length <= 4) return token;
  if (token.endsWith('ies')) return `${token.slice(0, -3)}y`;
  if (token.endsWith('ing')) return token.slice(0, -3);
  if (token.endsWith('ed')) return token.slice(0, -2);
  if (token.endsWith('es')) return token.slice(0, -2);
  if (token.endsWith('s') && !token.endsWith('ss')) return token.slice(0, -1);
  return token;
}

/**
 * Check whether two normalized tokens match (exact or stem match).
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
function tokensMatch(a, b) {
  if (a === b) return true;
  const sa = stem(a);
  const sb = stem(b);
  if (sa === sb) return true;
  if (sa.length >= 5 && sb.length >= 5 && (sa.startsWith(sb) || sb.startsWith(sa))) {
    return true;
  }
  return false;
}

/**
 * Extract meaningful domain keywords and optional inferred proof type from query.
 * @param {string} query
 */
function parseQueryIntent(query) {
  const rawTokens = tokenize(query);
  const inferredTypes = new Set();
  const domainTokens = [];

  for (const tok of rawTokens) {
    if (TYPE_HINT_WORDS.has(tok)) {
      inferredTypes.add(TYPE_HINT_WORDS.get(tok));
    }
    if (!STOPWORDS.has(tok)) {
      // Keep non-generic tokens; also exclude pure type labels like "quote" or "testimonial"
      // from domain coverage ONLY when other specific topic words exist.
      domainTokens.push(tok);
    }
  }

  const pureTypeWords = new Set(['quote', 'quotes', 'testimonial', 'testimonials', 'metric', 'metrics', 'case', 'study', 'review', 'reviews', 'rating', 'ratings', 'certification', 'award']);
  const topicTokens = domainTokens.filter((t) => !pureTypeWords.has(t));

  return {
    rawTokens,
    domainTokens: topicTokens.length > 0 ? topicTokens : domainTokens,
    hasSpecificTopics: topicTokens.length > 0,
    inferredTypes
  };
}

/**
 * Search and rank proof entries from a loaded BrandRecord.
 * @param {object} brandRecord
 * @param {{
 *   query?: string,
 *   tags?: string[],
 *   funnelStage?: string,
 *   type?: string,
 *   includeExpired?: boolean,
 *   limit?: number
 * }} [options]
 */
export function matchProofEntries(brandRecord, options = {}) {
  const {
    query = '',
    tags = [],
    funnelStage = null,
    type = null,
    includeExpired = false,
    limit = 5
  } = options;

  const allEntries = Array.isArray(brandRecord?.proof?.entries) ? brandRecord.proof.entries : [];

  const candidates = allEntries.filter((entry) => {
    if (!includeExpired && entry.effectiveStatus !== 'verified') return false;
    if (type && entry.type !== type) return false;
    if (funnelStage && Array.isArray(entry.funnelStages) && !entry.funnelStages.includes(funnelStage)) {
      return false;
    }
    if (Array.isArray(tags) && tags.length > 0) {
      const entryTags = new Set((entry.tags || []).map((t) => t.toLowerCase()));
      const hasAnyTag = tags.some((t) => entryTags.has(String(t).toLowerCase()));
      if (!hasAnyTag) return false;
    }
    return true;
  });

  if (candidates.length === 0) {
    return [];
  }

  // If no query string is given, return filtered candidates deterministically ordered by verifiedDate desc
  if (!query || !query.trim()) {
    return candidates
      .slice()
      .sort((a, b) => String(b.source?.verifiedDate || '').localeCompare(String(a.source?.verifiedDate || '')))
      .slice(0, limit)
      .map((entry) => ({
        entry,
        confidence: 1.0,
        matchedTokens: [],
        scoreBreakdown: { filterMatch: 1.0 }
      }));
  }

  const intent = parseQueryIntent(query);
  const queryTerms = intent.domainTokens.length > 0 ? intent.domainTokens : intent.rawTokens;

  // Build weighted document tokens per candidate for BM25 calculation
  const docs = candidates.map((entry) => {
    const claimTokens = tokenize(entry.claim || '');
    const quoteTokens = tokenize(entry.quote || '');
    const tagTokens = (entry.tags || []).flatMap((t) => tokenize(t));
    const metaTokens = tokenize(
      `${entry.source?.origin || ''} ${entry.attribution?.company || ''} ${entry.attribution?.role || ''} ${(entry.numericValues || []).join(' ')}`
    );

    // Weighted term frequency bag (tags 2.5x, claim 2x, quote 1.2x, meta 1x)
    const tf = new Map();
    const addTokens = (list, weight) => {
      for (const tok of list) {
        const s = stem(tok);
        tf.set(s, (tf.get(s) || 0) + weight);
      }
    };
    addTokens(tagTokens, 2.5);
    addTokens(claimTokens, 2.0);
    addTokens(quoteTokens, 1.2);
    addTokens(metaTokens, 1.0);

    const docLength = Array.from(tf.values()).reduce((sum, w) => sum + w, 0) || 1;
    const allTokens = new Set([...claimTokens, ...quoteTokens, ...tagTokens, ...metaTokens]);

    return { entry, tf, docLength, allTokens, tagTokens };
  });

  const avgDocLength = docs.reduce((s, d) => s + d.docLength, 0) / docs.length || 1;
  const N = docs.length;
  const k1 = 1.4;
  const b = 0.65;

  // Compute document frequency per stemmed query token
  const dfMap = new Map();
  for (const qt of queryTerms) {
    const sqt = stem(qt);
    let df = 0;
    for (const d of docs) {
      if (d.tf.has(sqt) || Array.from(d.allTokens).some((t) => tokensMatch(qt, t))) {
        df += 1;
      }
    }
    dfMap.set(sqt, df);
  }

  const scored = docs.map((doc) => {
    let bm25 = 0;
    const matchedTokens = [];
    let tagMatches = 0;

    for (const qt of queryTerms) {
      const sqt = stem(qt);
      const tfVal = doc.tf.get(sqt) || 0;
      const exactMatch = Array.from(doc.allTokens).some((t) => tokensMatch(qt, t));
      if (exactMatch) {
        matchedTokens.push(qt);
      }
      if (doc.tagTokens.some((t) => tokensMatch(qt, t))) {
        tagMatches += 1;
      }

      const df = dfMap.get(sqt) || 0;
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      const effectiveTf = tfVal > 0 ? tfVal : exactMatch ? 1.0 : 0;
      if (effectiveTf > 0) {
        bm25 += idf * ((effectiveTf * (k1 + 1)) / (effectiveTf + k1 * (1 - b + b * (doc.docLength / avgDocLength))));
      }
    }

    // Strict hallucination guard: if query specifies domain topics and ZERO domain topics matched, score 0
    if (intent.hasSpecificTopics && matchedTokens.length === 0) {
      return {
        entry: doc.entry,
        confidence: 0,
        matchedTokens: [],
        scoreBreakdown: { bm25: 0, coverage: 0, tagBoost: 0, typeBoost: 0 }
      };
    }

    const coverage = queryTerms.length > 0 ? matchedTokens.length / queryTerms.length : 0;
    const maxTheoreticalBm25 = Math.max(1.5, queryTerms.length * 1.8);
    const normBm25 = Math.min(1, bm25 / maxTheoreticalBm25);
    const tagBoost = queryTerms.length > 0 ? Math.min(0.22, (tagMatches / queryTerms.length) * 0.22) : 0;
    const typeBoost = intent.inferredTypes.has(doc.entry.type) ? 0.12 : 0;
    const stageBoost =
      funnelStage && Array.isArray(doc.entry.funnelStages) && doc.entry.funnelStages.includes(funnelStage)
        ? 0.08
        : 0;

    const confidence = Number(
      Math.min(1, 0.52 * coverage + 0.28 * normBm25 + tagBoost + typeBoost + stageBoost).toFixed(3)
    );

    return {
      entry: doc.entry,
      confidence,
      matchedTokens: Array.from(new Set(matchedTokens)),
      scoreBreakdown: {
        bm25: Number(bm25.toFixed(3)),
        coverage: Number(coverage.toFixed(3)),
        tagBoost: Number(tagBoost.toFixed(3)),
        typeBoost
      }
    };
  });

  return scored
    .filter((item) => item.confidence > 0)
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, limit);
}
