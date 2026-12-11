/**
 * Deterministic 0-100 Brand & Truth Compliance Engine.
 * Evaluates 5 weighted pillars:
 *   1. Verified Numeric Claim Integrity (30 pts)
 *   2. Brand Forbidden Terms & Preferred Substitutions (25 pts)
 *   3. Legal & Regulatory Claim Guardrails (15 pts)
 *   4. AI-Slop Purity (15 pts)
 *   5. Readability & Customer-Centricity Alignment (15 pts)
 */

export const BANNED_SLOP_ENTRIES = [
  { pattern: /\bunlock(?:s|ed|ing)?\s+the\s+power\b/gi, label: 'unlock the power', advice: 'Replace with the exact measurable capability or outcome.' },
  { pattern: /\bunlock(?:s|ed|ing)?\b/gi, label: 'unlock', advice: 'State the specific asset, workflow, or savings gained.' },
  { pattern: /\bunleash(?:es|ed|ing)?\b/gi, label: 'unleash', advice: 'Use a concrete action verb describing what the customer does.' },
  { pattern: /\belevate(?:s|d|ing)?\b/gi, label: 'elevate', advice: 'Specify what metric rises and by how much.' },
  { pattern: /\bsupercharge(?:s|d|ing)?\b/gi, label: 'supercharge', advice: 'State the exact speed multiplier or latency reduction.' },
  { pattern: /\bturbocharge(?:s|d|ing)?\b/gi, label: 'turbocharge', advice: 'Replace hype with quantified time or throughput saved.' },
  { pattern: /\brevolutionize(?:s|d|ing)?\b/gi, label: 'revolutionize', advice: 'Show how the mechanism differs from the old manual workflow.' },
  { pattern: /\brevolutionary\b/gi, label: 'revolutionary', advice: 'Name the concrete mechanism instead of claiming revolution.' },
  { pattern: /\bseamless(?:ly)?\b/gi, label: 'seamless(ly)', advice: 'Specify exact integration steps (e.g., "2 OAuth clicks, zero YAML").' },
  { pattern: /\bgame[- ]chang(?:er|ing)\b/gi, label: 'game-changer', advice: 'Replace with the concrete before/after business impact.' },
  { pattern: /\bdelve(?:s|d|ing)?\b/gi, label: 'delve', advice: 'Use direct verbs like "inspect", "audit", or "read".' },
  { pattern: /\btapestry\b/gi, label: 'tapestry', advice: 'Remove poetic AI filler; describe the real system or workflow.' },
  { pattern: /\bin today'?s fast[- ]paced (?:world|landscape|market|era)\b/gi, label: "in today's fast-paced world", advice: 'Delete throat-clearing opener; open directly on buyer pain.' },
  { pattern: /\bin today'?s digital (?:world|landscape|era|age)\b/gi, label: "in today's digital landscape", advice: 'Delete throat-clearing opener; open with the trigger event.' },
  { pattern: /\bever[- ]evolving (?:landscape|world|market)\b/gi, label: 'ever-evolving landscape', advice: 'Name the concrete market shift affecting the ICP right now.' },
  { pattern: /\bcutting[- ]edge\b/gi, label: 'cutting-edge', advice: 'Name the actual technology, protocol, or standard used.' },
  { pattern: /\bbleeding[- ]edge\b/gi, label: 'bleeding-edge', advice: 'Cite specific benchmarks or architectural advantages.' },
  { pattern: /\bnext[- ]level\b/gi, label: 'next-level', advice: 'Quantify the exact upgrade over the current alternative.' },
  { pattern: /\btake .*? to the next level\b/gi, label: 'take X to the next level', advice: 'State the exact next business milestone achieved.' },
  { pattern: /\bsynerg(?:y|ies|ize|istic)\b/gi, label: 'synergy', advice: 'Describe how two tools or teams share data directly.' },
  { pattern: /\bleverage(?:s|d|ing)?\b/gi, label: 'leverage', advice: 'Use "use", "connect", or "apply" for higher cognitive fluency.' },
  { pattern: /\bholistic(?:ally)?\b/gi, label: 'holistic', advice: 'List the exact channels or steps covered instead.' },
  { pattern: /\brobust (?:solution|platform|suite|system|engine)\b/gi, label: 'robust solution', advice: 'Cite uptime SLA, throughput limits, or edge cases handled.' },
  { pattern: /\brealm\b/gi, label: 'realm', advice: 'Name the concrete category or industry directly.' },
  { pattern: /\bembark(?:s|ed|ing)?\b/gi, label: 'embark', advice: 'Use "start" or "launch" with a concrete timeframe.' },
  { pattern: /\btestament\b/gi, label: 'testament', advice: 'Present the verified customer metric directly.' },
  { pattern: /\bparadigm shift\b/gi, label: 'paradigm shift', advice: 'Contrast "Old Way vs. New Way" concretely.' },
  { pattern: /\bharness(?:es|ed|ing)?\b/gi, label: 'harness', advice: 'Use "run", "sync", or "capture" with specific inputs.' },
  { pattern: /\bempower(?:s|ed|ing)?\b/gi, label: 'empower', advice: 'State what action the user can perform themselves now.' },
  { pattern: /\bbest[- ]in[- ]class\b/gi, label: 'best-in-class', advice: 'Replace self-praise with an independent rating or benchmark.' },
  { pattern: /\bworld[- ]class\b/gi, label: 'world-class', advice: 'Cite verifiable SLA, response time, or customer review score.' },
  { pattern: /\bstate[- ]of[- ]the[- ]art\b/gi, label: 'state-of-the-art', advice: 'State the exact technical spec or benchmark.' },
  { pattern: /\bfrictionless\b/gi, label: 'frictionless', advice: 'Quantify exact steps or seconds required to complete.' },
  { pattern: /\bstreamline(?:s|d|ing)?\b/gi, label: 'streamline', advice: 'Specify how many steps, tools, or hours are removed.' },
  { pattern: /\breimagine(?:s|d|ing)?\b/gi, label: 'reimagine', advice: 'Show the literal workflow change before vs. after.' },
  { pattern: /\bredefine(?:s|d|ing)?\b/gi, label: 'redefine', advice: 'State the concrete category differentiator.' },
  { pattern: /\bdisrupt(?:s|ed|ing|ive)?\b/gi, label: 'disrupt(ive)', advice: 'Explain what legacy cost or delay your mechanism eliminates.' },
  { pattern: /\bmission[- ]critical\b/gi, label: 'mission-critical', advice: 'Name the exact failure cost if the system goes down.' },
  { pattern: /\bend[- ]to[- ]end (?:solution|platform|visibility)\b/gi, label: 'end-to-end solution', advice: 'Name the exact start point and end artifact produced.' },
  { pattern: /\bturnkey (?:solution|system|platform)\b/gi, label: 'turnkey solution', advice: 'State exact setup minutes and included onboarding steps.' },
  { pattern: /\bactionable insights?\b/gi, label: 'actionable insights', advice: 'Name the exact alert, report, or decision triggered.' },
  { pattern: /\bdata[- ]driven (?:insights|decisions|growth|approach)\b/gi, label: 'data-driven insights', advice: 'Cite the exact metric or attribution feed displayed.' },
  { pattern: /\bsingle pane of glass\b/gi, label: 'single pane of glass', advice: 'List the exact 3-4 tools consolidated into one view.' },
  { pattern: /\bfuture[- ]proof(?:ed|ing)?\b/gi, label: 'future-proof', advice: 'Cite backward compatibility, API versioning, or open export.' },
  { pattern: /\bskyrocket(?:s|ed|ing)?\b/gi, label: 'skyrocket', advice: 'Insert a verified conversion lift % or [INSERT: verified metric].' },
  { pattern: /\bmaximize (?:your )?(?:potential|efficiency|roi|productivity)\b/gi, label: 'maximize efficiency/potential', advice: 'Quantify hours saved or revenue recovered.' },
  { pattern: /\bdigital transformation\b/gi, label: 'digital transformation', advice: 'Name the legacy paper/spreadsheet process being replaced.' },
  { pattern: /\bthought leadership\b/gi, label: 'thought leadership', advice: 'Describe the specific research or tactical playbook.' },
  { pattern: /\bvalue[- ]add(?:ed)?\b/gi, label: 'value-add', advice: 'State the tangible bonus item and dollar value.' },
  { pattern: /\blow[- ]hanging fruit\b/gi, label: 'low-hanging fruit', advice: 'Name the quickest high-leverage fix by name.' },
  { pattern: /\bat the end of the day\b/gi, label: 'at the end of the day', advice: 'Delete filler idiom; state the bottom-line outcome.' },
  { pattern: /\bnavigating the complexities\b/gi, label: 'navigating the complexities', advice: 'Name the exact compliance, tax, or engineering hurdle.' },
  { pattern: /\bdynamic ecosystem\b/gi, label: 'dynamic ecosystem', advice: 'Name the actual platforms or partners connected.' },
  { pattern: /\bcomprehensive suite\b/gi, label: 'comprehensive suite', advice: 'List the 3 core tools included and why they belong together.' },
  { pattern: /\ball[- ]in[- ]one (?:solution|platform|tool)\b/gi, label: 'all-in-one solution', advice: 'Name which specific disconnected tools the buyer can cancel.' },
  { pattern: /\bunparalleled\b/gi, label: 'unparalleled', advice: 'Cite one concrete side-by-side differentiator.' },
  { pattern: /\bunmatched\b/gi, label: 'unmatched', advice: 'Prove the gap with a named competitor comparison.' },
  { pattern: /\bsecond to none\b/gi, label: 'second to none', advice: 'Replace hollow boast with verified G2/SLA numbers.' },
  { pattern: /\bcrafted with care\b/gi, label: 'crafted with care', advice: 'Cite exact materials, active %, or QA checks.' },
  { pattern: /\btailored to your (?:unique )?needs\b/gi, label: 'tailored to your needs', advice: 'Describe how configuration adapts to the user workflow.' },
  { pattern: /\bmade easy\b/gi, label: 'made easy', advice: 'Show the 3 concrete steps and exact setup duration.' },
  { pattern: /\beffortless(?:ly)?\b/gi, label: 'effortless(ly)', advice: 'Specify what manual task disappears and minutes saved.' },
  { pattern: /\blook no further\b/gi, label: 'look no further', advice: 'Delete cliche; present your core differentiation.' },
  { pattern: /\bbridge the gap\b/gi, label: 'bridge the gap', advice: 'Describe the exact handoff or sync between two steps.' },
  { pattern: /\bmove the needle\b/gi, label: 'move the needle', advice: 'Name the exact primary KPI impacted.' },
  { pattern: /\bboasts?\b/gi, label: 'boast(s)', advice: 'Use "includes" or state the verifiable spec directly.' },
  { pattern: /\bplethora\b/gi, label: 'plethora', advice: 'State the exact count.' },
  { pattern: /\bmyriad\b/gi, label: 'myriad', advice: 'Replace vague literary filler with a specific number or list.' },
  { pattern: /\bbeacon\b/gi, label: 'beacon', advice: 'Remove AI metaphor; state the concrete industry role.' },
  { pattern: /\bcornerstone\b/gi, label: 'cornerstone', advice: 'Explain literally why downstream workflows depend on it.' },
  { pattern: /\bgold standard\b/gi, label: 'gold standard', advice: 'Name the actual industry certification.' },
  { pattern: /\bsilver bullet\b/gi, label: 'silver bullet', advice: 'State realistic boundaries and prerequisites honestly.' },
  { pattern: /\bsecret sauce\b/gi, label: 'secret sauce', advice: 'Explain the actual mechanism transparently.' },
  { pattern: /\bscale your business\b/gi, label: 'scale your business', advice: 'Specify exact revenue, order volume, or team capacity gained.' },
  { pattern: /\bgrow your business\b/gi, label: 'grow your business', advice: 'Name the specific pipeline, conversion, or retention lift.' },
  { pattern: /\bsave time and money\b/gi, label: 'save time and money', advice: 'Replace cliche with hours saved/week and $/mo reduced.' },
  { pattern: /\binnovative (?:solution|platform|approach|technology)\b/gi, label: 'innovative solution', advice: 'Explain what works differently from incumbents.' },
  { pattern: /\bgroundbreaking\b/gi, label: 'groundbreaking', advice: 'Cite specific benchmark or unique mechanism.' },
  { pattern: /\btrailblazing\b/gi, label: 'trailblazing', advice: 'Replace puffery with verifiable milestone or proof.' },
  { pattern: /\bhyper[- ]personalized\b/gi, label: 'hyper-personalized', advice: 'Show which user variables customize the output.' },
  { pattern: /\bbespoke (?:solution|experience|strategy)\b/gi, label: 'bespoke solution', advice: 'Describe the exact custom deliverable and timeline.' },
  { pattern: /\bcurated experience\b/gi, label: 'curated experience', advice: 'State what the buyer receives and how it was selected.' },
  { pattern: /\bunprecedented\b/gi, label: 'unprecedented', advice: 'Present concrete historical or benchmark comparisons.' },
  { pattern: /\btransformative\b/gi, label: 'transformative', advice: 'Show measurable before vs. after state.' },
  { pattern: /\bpivotal\b/gi, label: 'pivotal', advice: 'Explain the causal impact on revenue or risk.' },
  { pattern: /\bparamount\b/gi, label: 'paramount', advice: 'Use plain English ("critical" or state the risk of failure).' },
  { pattern: /\bindispensable\b/gi, label: 'indispensable', advice: 'Show retention data or why teams keep using it daily.' },
  { pattern: /\bspearhead(?:s|ed|ing)?\b/gi, label: 'spearhead', advice: 'Use plain active verb ("lead", "own", "run").' },
  { pattern: /\borchestrate(?:s|d|ing)?\b/gi, label: 'orchestrate', advice: 'Use buyer lexicon ("sync", "trigger", "route").' },
  { pattern: /\bpropel(?:s|led|ling)?\b/gi, label: 'propel', advice: 'Replace metaphor with specific downstream outcome.' },
  { pattern: /\bcatapult(?:s|ed|ing)?\b/gi, label: 'catapult', advice: 'Replace hyperbole with measured lift timeframe.' },
  { pattern: /\bignite(?:s|d|ing)?\b/gi, label: 'ignite', advice: 'Use concrete verb describing the user action.' },
  { pattern: /\bfoster(?:s|ed|ing)?\b/gi, label: 'foster', advice: 'Use plain direct verbs ("build", "increase", "encourage").' },
  { pattern: /\bcultivate(?:s|d|ing)?\b/gi, label: 'cultivate', advice: 'Use concrete verb showing measurable result.' },
  { pattern: /\bbolster(?:s|ed|ing)?\b/gi, label: 'bolster', advice: 'State exact metric improved.' },
  { pattern: /\baugment(?:s|ed|ing)?\b/gi, label: 'augment', advice: 'Specify how the workflow improves in plain words.' },
  { pattern: /\boptimize your workflow\b/gi, label: 'optimize your workflow', advice: 'Name the exact bottleneck removed.' },
  { pattern: /\bboost productivity\b/gi, label: 'boost productivity', advice: 'Quantify tasks completed or engineering hours reclaimed.' },
  { pattern: /\bdrive growth\b/gi, label: 'drive growth', advice: 'Name the metric: demo rate, LTV, or paid checkout conversion.' },
  { pattern: /\bachieve your goals\b/gi, label: 'achieve your goals', advice: 'Name the buyer exact goal in VoC language.' },
  { pattern: /\bstand out from the crowd\b/gi, label: 'stand out from the crowd', advice: 'Name the specific competitive advantage.' },
  { pattern: /\bnext[- ]gen(?:eration)?\b/gi, label: 'next-gen(eration)', advice: 'Explain the architectural difference from legacy tools.' }
];

const UNIT_ALIASES = new Map([
  ['day', 'day'], ['days', 'day'],
  ['hour', 'hour'], ['hours', 'hour'], ['hr', 'hour'], ['hrs', 'hour'],
  ['minute', 'minute'], ['minutes', 'minute'], ['min', 'minute'], ['mins', 'minute'],
  ['second', 'second'], ['seconds', 'second'], ['sec', 'second'], ['secs', 'second'],
  ['week', 'week'], ['weeks', 'week'],
  ['month', 'month'], ['months', 'month'],
  ['year', 'year'], ['years', 'year'], ['yr', 'year'],
  ['customer', 'customer'], ['customers', 'customer'],
  ['team', 'team'], ['teams', 'team'],
  ['brand', 'brand'], ['brands', 'brand'],
  ['company', 'company'], ['companies', 'company'],
  ['enterprise', 'enterprise'], ['enterprises', 'enterprise'],
  ['org', 'org'], ['orgs', 'org'],
  ['organization', 'organization'], ['organizations', 'organization'],
  ['user', 'user'], ['users', 'user'],
  ['engineer', 'engineer'], ['engineers', 'engineer'],
  ['microservice', 'microservice'], ['microservices', 'microservice'],
  ['review', 'review'], ['reviews', 'review'],
  ['subject', 'subject'], ['subjects', 'subject'],
  ['panelist', 'panelist'], ['panelists', 'panelist'],
  ['click', 'click'], ['clicks', 'click'],
  ['country', 'country'], ['countries', 'country'],
  ['step', 'step'], ['steps', 'step']
]);

/**
 * Normalize a numeric token into typed lookup keys (e.g., pct:34, money:48000, unit:14:day).
 * @param {string} rawToken
 * @returns {string[]}
 */
export function normalizeNumericKeys(rawToken) {
  const s = String(rawToken || '').trim().toLowerCase();
  if (!s) return [];
  const keys = new Set();

  // Percentage
  const pctMatch = /^([+-]?\d+(?:\.\d+)?)\s*(?:%|percent)$/.exec(s);
  if (pctMatch) {
    keys.add(`pct:${Number(pctMatch[1].replace('+', ''))}`);
  }

  // Currency ($48,000, $48k, $79/mo)
  const moneyMatch = /^(?:\$|usd\s?|eur\s?|£|€|₹)\s*([\d,]+(?:\.\d+)?)\s*([kmb])?\+?(?:\/(?:mo|yr|year|month))?$/.exec(s);
  if (moneyMatch) {
    let val = Number(moneyMatch[1].replace(/,/g, ''));
    const mult = moneyMatch[2];
    if (mult === 'k') val *= 1000;
    else if (mult === 'm') val *= 1_000_000;
    else if (mult === 'b') val *= 1_000_000_000;
    keys.add(`money:${val}`);
  }

  // Multiplier (3x)
  const multMatch = /^(\d+(?:\.\d+)?)x$/.exec(s);
  if (multMatch) {
    keys.add(`mult:${Number(multMatch[1])}`);
  }

  // Out-of-5 rating (4.9/5)
  const ratingMatch = /^(\d+(?:\.\d+)?)\s*\/\s*5$/.exec(s);
  if (ratingMatch) {
    keys.add(`rating:${Number(ratingMatch[1])}/5`);
  }

  // Number + unit (14 days, 14-day, 1,450+ teams, 2-click)
  const unitMatch = /^([\d,]+(?:\.\d+)?)\+?\s*[-\s]\s*([a-z]+)$/.exec(s);
  if (unitMatch) {
    const num = Number(unitMatch[1].replace(/,/g, ''));
    const unit = UNIT_ALIASES.get(unitMatch[2]) || unitMatch[2];
    keys.add(`unit:${num}:${unit}`);
    keys.add(`num:${num}`);
  }

  // Bare count (312, 1,450+, 64)
  const bareMatch = /^([\d,]+(?:\.\d+)?)\+?$/.exec(s);
  if (bareMatch) {
    const num = Number(bareMatch[1].replace(/,/g, ''));
    keys.add(`num:${num}`);
  }

  if (s === 'zero') {
    keys.add('num:0');
  }

  return Array.from(keys);
}

/**
 * Extract numeric claim tokens from a single line of copy (ignoring structural markdown).
 * @param {string} line
 * @returns {string[]}
 */
export function extractClaimTokensFromLine(line) {
  let clean = String(line || '');
  // Ignore URLs, code spans, citation tags [PRF-XXX], [INSERT: ...], markdown headings & ordered list numbers
  clean = clean
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\[PRF-\d+\]/gi, ' ')
    .replace(/\[\s*INSERT\s*:[^\]]*\]/gi, ' ')
    .replace(/`[^`]+`/g, ' ')
    .replace(/^\s*#{1,6}\s+/, '')
    .replace(/^\s*\d+[.)]\s+/, '')
    .replace(/^\s*[-*+]\s+/, '');

  const tokens = [];
  const patterns = [
    /[+-]?\b\d+(?:\.\d+)?%/g,
    /(?:\$|USD\s?|EUR\s?|£|€|₹)\s?\d[\d,]*(?:\.\d+)?[kKmMbB]?\+?(?:\/(?:mo|yr|year|month))?/g,
    /\b\d+(?:\.\d+)?x\b/gi,
    /\b[0-5](?:\.\d+)?\s*\/\s*5\b/g,
    /\b\d[\d,]*(?:\.\d+)?\+?\s*[-\s]\s*(?:days?|hours?|hrs?|minutes?|mins?|seconds?|secs?|weeks?|months?|years?|yr|customers?|teams?|brands?|companies|enterprises?|orgs?|organizations?|users?|engineers?|microservices?|reviews?|subjects?|panelists?|clicks?|countries|steps?)\b/gi
  ];

  for (const re of patterns) {
    let m;
    while ((m = re.exec(clean)) !== null) {
      tokens.push(m[0].trim());
    }
  }

  return tokens;
}

/**
 * Build the complete set of verified numeric keys registered in proof.json & offers.json.
 * @param {object} brandRecord
 * @returns {Set<string>}
 */
function buildVerifiedNumericRegistry(brandRecord) {
  const registry = new Set();
  const addRaw = (tok) => {
    for (const k of normalizeNumericKeys(tok)) {
      registry.add(k);
    }
  };

  for (const entry of brandRecord?.proof?.entries || []) {
    if (entry.effectiveStatus !== 'verified') continue;
    for (const nv of entry.numericValues || []) {
      addRaw(nv);
    }
    // Also register explicit claim & quote numeric phrases from the verified entry itself
    for (const tok of extractClaimTokensFromLine(entry.claim || '')) {
      addRaw(tok);
    }
    if (entry.quote) {
      for (const tok of extractClaimTokensFromLine(entry.quote)) {
        addRaw(tok);
      }
    }
  }

  const offers = brandRecord?.offers;
  if (offers) {
    for (const tier of offers.tiers || []) {
      if (typeof tier.price === 'number') {
        registry.add(`money:${tier.price}`);
        registry.add(`num:${tier.price}`);
      }
      if (typeof tier.annualDiscountPct === 'number') {
        registry.add(`pct:${tier.annualDiscountPct}`);
      }
      for (const feat of tier.keyFeatures || []) {
        for (const tok of extractClaimTokensFromLine(feat)) addRaw(tok);
      }
    }
    for (const tok of extractClaimTokensFromLine(offers.trialPolicy || '')) addRaw(tok);
    for (const g of offers.guarantees || []) {
      for (const tok of extractClaimTokensFromLine(g)) addRaw(tok);
    }
    for (const tok of extractClaimTokensFromLine(offers.discountGuardrails || '')) addRaw(tok);
  }

  return registry;
}

/**
 * Escape string for RegExp construction.
 * @param {string} str
 * @returns {string}
 */
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Compile deterministic legal pattern matchers from brand.legalConstraints[].
 * @param {string[]} legalConstraints
 * @returns {Array<{ constraint: string, regex: RegExp }>}
 */
function compileLegalMatchers(legalConstraints = []) {
  const matchers = [];
  for (const constraint of legalConstraints) {
    const text = String(constraint || '');
    const lower = text.toLowerCase();

    // 1. Any explicitly single- or double-quoted banned phrases
    const quotedRe = /['"]([^'"]{3,80})['"]/g;
    let qm;
    while ((qm = quotedRe.exec(text)) !== null) {
      const phrase = qm[1].trim();
      if (phrase.length >= 3) {
        matchers.push({
          constraint: text,
          regex: new RegExp(`\\b${escapeRegex(phrase)}\\b`, 'i')
        });
      }
    }

    // 2. Semantic constraint matchers
    if (lower.includes('100% uptime') || lower.includes('zero-incident')) {
      matchers.push({
        constraint: text,
        regex: /\b(?:100%\s+uptime|zero[- ]incident|guaranteed?\s+zero\s+downtime)\b/i
      });
    }
    if (/\b(?:cure|treat|heal|prevent)s?\b/.test(lower) && /\b(?:eczema|rosacea|acne|dermatitis|disease)\b/.test(lower)) {
      matchers.push({
        constraint: text,
        regex: /\b(?:cures?|treats?|heals?|prevents?|eliminates?)\s+(?:your\s+)?(?:eczema|rosacea|acne|dermatitis|skin\s+disease)\b/i
      });
    }
    if (lower.includes('guarantee') && (lower.includes('savings') || lower.includes('roi') || lower.includes('revenue'))) {
      matchers.push({
        constraint: text,
        regex: /\bguaranteed?\s+(?:\$[\d,]+|\d+%\s+)?(?:savings|roi|revenue\s+lift)\b/i
      });
    }
    if (lower.includes('hipaa') && lower.includes('starter')) {
      matchers.push({
        constraint: text,
        regex: /\bstarter\b[^.\n]{0,60}\bhipaa\b|\bhipaa\b[^.\n]{0,60}\bstarter\b/i
      });
    }
    if (lower.includes('fake countdown') || lower.includes('urgency')) {
      matchers.push({
        constraint: text,
        regex: /\b(?:offer expires in \d+ minutes|only 1 left at this price forever)\b/i
      });
    }
  }
  return matchers;
}

/**
 * Count approximate English syllables for Flesch-Kincaid Grade Level calculation.
 * @param {string} word
 * @returns {number}
 */
function countSyllables(word) {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return 0;
  if (clean.length <= 3) return 1;
  const trimmed = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const groups = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

/**
 * Compute Flesch-Kincaid Grade Level and pronoun metrics on plain text copy.
 * @param {string} draftText
 */
function analyzeStyleAndReadability(draftText) {
  const plain = String(draftText || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[PRF-\d+\]/gi, ' ')
    .replace(/\[\s*INSERT\s*:[^\]]*\]/gi, ' metric ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/^[#>*\-\s]+/gm, '');

  const sentences = plain
    .split(/[.!?]+(?:\s|$)|\r?\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && /[a-zA-Z]/.test(s));

  const words = (plain.match(/[a-zA-Z]+(?:'[a-zA-Z]+)?/g) || []);
  const wordCount = words.length;
  const sentenceCount = Math.max(1, sentences.length);
  const syllableCount = words.reduce((sum, w) => sum + countSyllables(w), 0);

  const fkGrade =
    wordCount > 0
      ? Number((0.39 * (wordCount / sentenceCount) + 11.8 * (syllableCount / wordCount) - 15.59).toFixed(2))
      : 0;

  const youMatches = plain.match(/\b(?:you|your|you're|yours|yourself)\b/gi) || [];
  const weMatches = plain.match(/\b(?:we|our|we're|ours|us)\b/gi) || [];
  const youCount = youMatches.length;
  const weCount = weMatches.length;
  const youWeRatio =
    weCount === 0
      ? youCount > 0
        ? Number((youCount * 2).toFixed(2))
        : 1.0
      : Number((youCount / weCount).toFixed(2));

  return {
    wordCount,
    sentenceCount,
    fleschKincaidGrade: Math.max(0, fkGrade),
    youCount,
    weCount,
    youWeRatio
  };
}

/**
 * Run the deterministic 5-pillar Brand & Truth Compliance check on draft copy.
 * @param {object} brandRecord
 * @param {string} draftText
 * @param {{ minScore?: number }} [options]
 */
export function checkBrandCompliance(brandRecord, draftText, options = {}) {
  const minScore = typeof options.minScore === 'number' ? options.minScore : 80;
  const text = String(draftText ?? '');
  const lines = text.split(/\r?\n/);

  const verifiedRegistry = buildVerifiedNumericRegistry(brandRecord);
  const unverifiedClaims = [];
  const forbiddenAndPreferredHits = [];
  const legalViolations = [];
  const slopHits = [];
  const insertSlotsFound = [];

  const forbiddenTerms = brandRecord?.voice?.forbiddenTerms || [];
  const preferredTerms = brandRecord?.voice?.preferredTerms || [];
  const legalMatchers = compileLegalMatchers(brandRecord?.identity?.legalConstraints || []);

  let inCodeFence = false;

  lines.forEach((line, idx) => {
    const lineNum = idx + 1;
    if (/^\s*```/.test(line)) {
      inCodeFence = !inCodeFence;
      return;
    }
    if (inCodeFence) return;

    // Track [INSERT: ...] placeholders (informational, zero numeric penalty)
    const slotRe = /\[\s*INSERT\s*:\s*([^\]]+?)\s*\]/gi;
    let sm;
    while ((sm = slotRe.exec(line)) !== null) {
      insertSlotsFound.push({ line: lineNum, slotText: sm[0], slotQuery: sm[1].trim() });
    }

    // 1. Numeric Claim Integrity
    const rawClaims = extractClaimTokensFromLine(line);
    for (const token of rawClaims) {
      const keys = normalizeNumericKeys(token);
      const isVerified = keys.some((k) => verifiedRegistry.has(k));
      if (!isVerified) {
        unverifiedClaims.push({
          line: lineNum,
          token,
          claimSnippet: line.trim(),
          remediation: `No verified entry in proof.json or offers.json backs "${token}". Verify via record_verified_proof or replace with [INSERT: verified metric].`
        });
      }
    }

    // 2a. Brand Forbidden Terms
    const matchedForbiddenLower = new Set();
    for (const term of forbiddenTerms) {
      const re = new RegExp(`\\b${escapeRegex(term)}\\b`, 'gi');
      if (re.test(line)) {
        matchedForbiddenLower.add(term.toLowerCase());
        forbiddenAndPreferredHits.push({
          line: lineNum,
          type: 'forbidden_term',
          term,
          suggestion: 'Remove forbidden brand term and state concrete mechanism or verified metric.',
          snippet: line.trim()
        });
      }
    }

    // 2b. Preferred Substitutions
    for (const pref of preferredTerms) {
      const re = new RegExp(`\\b${escapeRegex(pref.avoid)}\\b`, 'gi');
      if (re.test(line)) {
        forbiddenAndPreferredHits.push({
          line: lineNum,
          type: 'preferred_substitution',
          term: pref.avoid,
          suggestion: `Use "${pref.useInstead}" instead (${pref.reason})`,
          snippet: line.trim()
        });
      }
    }

    // 3. Legal & Regulatory Guardrails
    for (const lm of legalMatchers) {
      const match = lm.regex.exec(line);
      if (match) {
        legalViolations.push({
          line: lineNum,
          matchedText: match[0],
          constraint: lm.constraint,
          snippet: line.trim()
        });
      }
    }

    // 4. AI-Slop Purity (skip if already flagged under brand forbiddenTerms to prevent double counting)
    for (const entry of BANNED_SLOP_ENTRIES) {
      entry.pattern.lastIndex = 0;
      const m = entry.pattern.exec(line);
      if (m) {
        const hitLower = m[0].toLowerCase();
        const labelLower = entry.label.toLowerCase();
        const alreadyCovered = Array.from(matchedForbiddenLower).some(
          (f) => f === labelLower || f === hitLower || f.includes(hitLower) || hitLower.includes(f)
        );
        if (alreadyCovered) {
          continue;
        }
        slopHits.push({
          line: lineNum,
          phrase: m[0],
          label: entry.label,
          advice: entry.advice,
          snippet: line.trim()
        });
      }
    }
  });

  // Deduplicate legal violations on identical line + matchedText
  const uniqueLegal = [];
  const legalKeys = new Set();
  for (const lv of legalViolations) {
    const k = `${lv.line}:${lv.matchedText.toLowerCase()}`;
    if (!legalKeys.has(k)) {
      legalKeys.add(k);
      uniqueLegal.push(lv);
    }
  }

  // Compute pillar scores
  const numericScore = Math.max(0, 30 - unverifiedClaims.length * 10);

  const forbiddenCount = forbiddenAndPreferredHits.filter((h) => h.type === 'forbidden_term').length;
  const prefCount = forbiddenAndPreferredHits.filter((h) => h.type === 'preferred_substitution').length;
  const brandTermsScore = Math.max(0, 25 - forbiddenCount * 6 - prefCount * 3);

  const legalScore = Math.max(0, 15 - uniqueLegal.length * 7.5);

  const slopScore = Math.max(0, 15 - slopHits.length * 3);

  const style = analyzeStyleAndReadability(text);
  const target = brandRecord?.voice?.readingGradeTarget || { min: 6, max: 11 };

  let readabilityScore = 8;
  if (style.wordCount > 0) {
    if (style.fleschKincaidGrade < target.min - 0.5) {
      readabilityScore = Math.max(3, 8 - Math.round((target.min - 0.5 - style.fleschKincaidGrade) * 1.2));
    } else if (style.fleschKincaidGrade > target.max + 0.5) {
      readabilityScore = Math.max(2, 8 - Math.round((style.fleschKincaidGrade - (target.max + 0.5)) * 1.5));
    }
  }

  let pronounScore = 7;
  if (style.weCount > 0 && style.youCount === 0) {
    pronounScore = 2;
  } else if (style.youWeRatio < 0.8) {
    pronounScore = 4;
  } else if (style.youWeRatio < 1.2 && style.weCount > 2) {
    pronounScore = 5.5;
  }

  const readabilityAndVoiceScore = Number((readabilityScore + pronounScore).toFixed(1));
  const totalScore = Math.min(
    100,
    Math.max(
      0,
      Math.round(numericScore + brandTermsScore + legalScore + slopScore + readabilityAndVoiceScore)
    )
  );

  const grade =
    totalScore >= 90 ? 'S' : totalScore >= 80 ? 'A' : totalScore >= 70 ? 'B' : totalScore >= 60 ? 'C' : 'F';

  return {
    brand: brandRecord?.slug || 'unknown',
    score: totalScore,
    grade,
    passed: totalScore >= minScore && unverifiedClaims.length === 0 && uniqueLegal.length === 0,
    minScore,
    breakdown: {
      verifiedNumericIntegrity: { score: numericScore, max: 30, issues: unverifiedClaims.length },
      brandTermsAndVoice: { score: brandTermsScore, max: 25, issues: forbiddenAndPreferredHits.length },
      legalGuardrails: { score: legalScore, max: 15, issues: uniqueLegal.length },
      aiSlopPurity: { score: slopScore, max: 15, issues: slopHits.length },
      readabilityAndCustomerCentricity: {
        score: readabilityAndVoiceScore,
        max: 15,
        readabilityScore,
        pronounScore
      }
    },
    unverifiedClaims,
    forbiddenAndPreferredHits,
    legalViolations: uniqueLegal,
    slopHits,
    insertSlotsFound,
    metrics: {
      wordCount: style.wordCount,
      sentenceCount: style.sentenceCount,
      fleschKincaidGrade: style.fleschKincaidGrade,
      targetReadingGrade: target,
      youCount: style.youCount,
      weCount: style.weCount,
      youWeRatio: style.youWeRatio
    }
  };
}
