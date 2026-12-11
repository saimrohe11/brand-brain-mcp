/**
 * Brand Truth Vault Scaffolder.
 * Creates a clean, schema-valid 6-file brand directory (`init-brand <slug>`).
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  BUSINESS_MODELS,
  SLUG_REGEX,
  validateCompleteBrand
} from './schema-validator.mjs';
import { atomicWriteJson, resolveVaultRoot } from './vault-store.mjs';

const MODEL_PRESETS = {
  b2b_saas: {
    industry: 'B2B SaaS',
    audienceType: 'b2b',
    readingGradeTarget: { min: 7.0, max: 10.5 },
    category: 'B2B Cloud Software',
    forWho: 'Revenue and engineering teams eliminating manual operational bottlenecks',
    uniqueMechanism: 'Automated workflow telemetry and real-time policy enforcement',
    contrarianBelief: 'Complex enterprise rollouts do not require 6-month onboarding projects',
    legalConstraints: [
      'Do not guarantee specific revenue lift or SLA uptime percentages outside published MSA terms.',
      'Do not claim compliance certifications (SOC 2, HIPAA, ISO 27001) without an active entry in proof.json.'
    ],
    tonePillars: ['Direct & Empirical', 'Operator-to-Operator', 'Zero Hype'],
    trialPolicy: '14-day full-feature trial, no credit card required',
    approvedCtas: ['Start 14-Day Free Trial', 'See Live Sandbox', 'Compare Plans']
  },
  d2c_ecommerce: {
    industry: 'Direct-to-Consumer Commerce',
    audienceType: 'b2c',
    readingGradeTarget: { min: 5.0, max: 8.5 },
    category: 'Consumer Goods',
    forWho: 'Everyday shoppers seeking clinical-grade daily products without luxury markups',
    uniqueMechanism: 'Small-batch formulated actives with transparent ingredient percentages',
    contrarianBelief: 'Daily routines work better with 3 proven essentials than 9-step shelf clutter',
    legalConstraints: [
      'Never claim the product cures, treats, mitigates, or prevents any medical disease.',
      'Avoid absolute clinical cure claims unless backed by an active peer-reviewed study in proof.json.'
    ],
    tonePillars: ['Warm & Clear', 'Ingredient-Transparent', 'Specific'],
    trialPolicy: '30-day empty-bottle satisfaction guarantee',
    approvedCtas: ['Shop the Bundle', 'Build Your Routine', 'Try Risk-Free for 30 Days']
  },
  agency: {
    industry: 'Growth & Digital Agency',
    audienceType: 'b2b',
    readingGradeTarget: { min: 7.0, max: 10.0 },
    category: 'Growth Engineering Consultancy',
    forWho: 'Mid-market marketing teams needing shipped conversion lifts without full-time headcount',
    uniqueMechanism: 'Fixed-scope 14-day conversion audit and sprint-shipped A/B experiments',
    contrarianBelief: 'Retainers built around endless slide decks should be replaced by shipped revenue experiments',
    legalConstraints: [
      'Never guarantee fixed ROAS or conversion lift percentages in public ad copy.',
      'Present client results with exact baseline timeframes and verified source URLs.'
    ],
    tonePillars: ['Pragmatic & Evidence-First', 'Concise', 'Outcome-Anchored'],
    trialPolicy: 'Paid 14-day diagnostic sprint credited toward Month 1',
    approvedCtas: ['Book a Pipeline Audit', 'Review Case Studies', 'See Sprint Scope']
  },
  edtech: {
    industry: 'Education Technology',
    audienceType: 'b2c',
    readingGradeTarget: { min: 6.0, max: 9.0 },
    category: 'Cohort & Self-Paced Learning',
    forWho: 'Working professionals building verifiable practical skills on evenings and weekends',
    uniqueMechanism: 'Project-graded mastery loops with practitioner mentor feedback',
    contrarianBelief: 'Passive video hours do not build job readiness—shipping real graded artifacts does',
    legalConstraints: [
      'Never promise guaranteed job placement or fixed salary jumps without audited placement reports.'
    ],
    tonePillars: ['Encouraging & Practical', 'Specific', 'No Empty Hype'],
    trialPolicy: '7-day full curriculum refund guarantee',
    approvedCtas: ['Explore Curriculum', 'Join Next Cohort', 'Preview Free Module']
  },
  local_service: {
    industry: 'Local & Multi-Location Services',
    audienceType: 'b2c',
    readingGradeTarget: { min: 5.0, max: 8.0 },
    category: 'On-Demand Local Service',
    forWho: 'Homeowners and local operators needing transparent pricing and on-time arrival',
    uniqueMechanism: 'Upfront flat-rate quotes with live technician arrival tracking',
    contrarianBelief: 'Service visits should never carry hidden dispatch surprises or 4-hour arrival windows',
    legalConstraints: [
      'Only advertise licensed, bonded, or insured status for jurisdictions recorded in proof.json.'
    ],
    tonePillars: ['Straightforward & Neighborly', 'Transparent', 'Urgent-Friendly'],
    trialPolicy: '100% workmanship satisfaction re-service guarantee',
    approvedCtas: ['Check Same-Day Slots', 'Get Instant Flat Quote', 'Call Local Dispatch']
  }
};

/**
 * Convert kebab slug to Title Case display name.
 * @param {string} slug
 * @returns {string}
 */
function slugToTitle(slug) {
  return slug
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/**
 * Scaffold a valid 6-file brand vault directory.
 * @param {{
 *   vaultDir?: string | null,
 *   slug: string,
 *   name?: string,
 *   model?: string,
 *   website?: string,
 *   industry?: string,
 *   overwrite?: boolean
 * }} opts
 */
export function initBrandVault({
  vaultDir = null,
  slug,
  name = '',
  model = 'b2b_saas',
  website = '',
  industry = '',
  overwrite = false
}) {
  if (typeof slug !== 'string' || !SLUG_REGEX.test(slug)) {
    throw new Error(`Invalid slug "${slug}". Use lowercase kebab-case (e.g., "northstar-ops").`);
  }
  if (!BUSINESS_MODELS.has(model)) {
    throw new Error(
      `Invalid business model "${model}". Expected one of: ${Array.from(BUSINESS_MODELS).join(', ')}.`
    );
  }

  const vaultRoot = resolveVaultRoot(vaultDir);
  const brandDir = path.join(vaultRoot, 'brands', slug);
  if (fs.existsSync(brandDir) && !overwrite) {
    throw new Error(`Brand vault already exists at: ${brandDir} (pass --overwrite to replace).`);
  }

  const preset = MODEL_PRESETS[model];
  const displayName = name?.trim() || slugToTitle(slug);
  const cleanWebsite = website?.trim() || `https://${slug}.example`;

  const brand = {
    slug,
    name: displayName,
    tagline: `${displayName} — verified value proposition pending client intake`,
    website: cleanWebsite,
    industry: industry?.trim() || preset.industry,
    businessModel: model,
    positioning: {
      category: preset.category,
      forWho: preset.forWho,
      uniqueMechanism: preset.uniqueMechanism,
      contrarianBelief: preset.contrarianBelief,
      primaryCompetitors: ['competitor-one.example']
    },
    legalConstraints: preset.legalConstraints
  };

  const voice = {
    tonePillars: preset.tonePillars,
    readingGradeTarget: preset.readingGradeTarget,
    audienceType: preset.audienceType,
    preferredTerms: [
      {
        avoid: 'users',
        useInstead: 'teams',
        reason: 'Speaks directly to operational buyers instead of generic software metrics.'
      }
    ],
    forbiddenTerms: [
      'cutting-edge',
      'synergy',
      'game-changer',
      'unlock the power',
      'world-class'
    ],
    formattingRules: [
      'Lead every hero headline with the buyer outcome or bottleneck eliminated.',
      'Never invent numbers; use [INSERT: verified metric] when proof.json lacks a matching record.',
      'Keep paragraphs under 3 sentences and prefer scannable bullet points.'
    ],
    sampleGoldenLines: [
      `${displayName} replaces manual spreadsheets with verifiable real-time records.`
    ],
    sampleOffBrandLines: [
      `Unlock next-level synergy with our cutting-edge ${displayName} platform.`
    ]
  };

  const proof = {
    entries: []
  };

  const icps = [
    {
      id: 'primary-buyer',
      name: `Primary ${displayName} Buyer`,
      role: model === 'd2c_ecommerce' ? 'Repeat Everyday Consumer' : 'Head of Operations / VP Growth',
      sophisticationLevel: 3,
      awarenessStage: 'solution-aware',
      jtbdFourForces: {
        push: ['Current workflow wastes manual team hours every week'],
        pull: [`Wants ${preset.uniqueMechanism.toLowerCase()} without disruptive migration`],
        anxiety: ['Worries onboarding will stall team velocity or require hidden fees'],
        habit: ['Relies on familiar spreadsheets or incumbent point tools']
      },
      stickyVocPhrases: [
        'tired of guessing what actually worked',
        'needs proof before switching'
      ],
      topObjections: [
        {
          objection: 'How long until we see measurable impact without extra team bandwidth?',
          counterProofIds: []
        }
      ]
    }
  ];

  const offers = {
    tiers: [
      {
        name: 'Starter',
        price: 49,
        currency: 'USD',
        billingCycle: 'monthly',
        annualDiscountPct: 20,
        highlighted: false,
        bestFor: 'Small teams validating core workflows',
        keyFeatures: ['Core workspace access', 'Email support', 'Standard exports']
      },
      {
        name: 'Growth',
        price: 149,
        currency: 'USD',
        billingCycle: 'monthly',
        annualDiscountPct: 20,
        highlighted: true,
        bestFor: 'Scaling teams running repeatable weekly growth workflows',
        keyFeatures: ['Unlimited team seats', 'Priority SLA support', 'API & webhook integrations']
      }
    ],
    trialPolicy: preset.trialPolicy,
    guarantees: [preset.trialPolicy],
    approvedCtas: preset.approvedCtas,
    discountGuardrails: 'Maximum 20% annual prepay discount; never combine ad-hoc promo codes.'
  };

  const ecosystem = {
    lastSyncedAt: null,
    competitors: [],
    ownSiteAudits: []
  };

  const validation = validateCompleteBrand(slug, {
    brand,
    voice,
    proof,
    icps,
    offers,
    ecosystem
  });

  if (!validation.valid) {
    throw new Error(`Internal scaffold validation error: ${validation.errors.join('; ')}`);
  }

  fs.mkdirSync(brandDir, { recursive: true });
  atomicWriteJson(path.join(brandDir, 'brand.json'), brand);
  atomicWriteJson(path.join(brandDir, 'voice.json'), voice);
  atomicWriteJson(path.join(brandDir, 'proof.json'), proof);
  atomicWriteJson(path.join(brandDir, 'icps.json'), icps);
  atomicWriteJson(path.join(brandDir, 'offers.json'), offers);
  atomicWriteJson(path.join(brandDir, 'ecosystem.json'), ecosystem);

  return {
    slug,
    brandDir,
    filesCreated: ['brand.json', 'voice.json', 'proof.json', 'icps.json', 'offers.json', 'ecosystem.json']
  };
}
