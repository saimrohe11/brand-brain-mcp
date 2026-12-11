/**
 * Multi-brand Truth Vault store with:
 * - Deterministic vault path resolution (--vault > BRAND_BRAIN_VAULT > CLAUDE_PROJECT_DIR/vault > repo ./vault)
 * - In-memory validated cache & expiry tracking
 * - Automatic SHA-256 provenance hashing and atomic disk writes
 * - Debounced cross-platform fs.watch hot-reloading emitting resource update events
 */

import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { fileURLToPath } from 'node:url';
import {
  SLUG_REGEX,
  computeProvenanceHash,
  isProofExpired,
  validateCompleteBrand,
  validateProofJson,
  validateEcosystemJson
} from './schema-validator.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '..', '..');

export const BRAND_FILE_NAMES = {
  identity: 'brand.json',
  voice: 'voice.json',
  proof: 'proof.json',
  icps: 'icps.json',
  offers: 'offers.json',
  ecosystem: 'ecosystem.json'
};

export class BrandNotFoundError extends Error {
  /** @param {string} slug */
  constructor(slug) {
    super(`Brand "${slug}" was not found in the Truth Vault.`);
    this.name = 'BrandNotFoundError';
    this.code = -32602;
    this.slug = slug;
  }
}

export class VaultValidationError extends Error {
  /** @param {string} message @param {string[]} [details] */
  constructor(message, details = []) {
    super(message);
    this.name = 'VaultValidationError';
    this.code = -32602;
    this.details = details;
  }
}

/**
 * Extract numeric metric tokens from a verified claim string so the
 * unverified-claim detector can match exact statistics.
 * @param {string} text
 * @returns {string[]}
 */
export function extractNumericTokens(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const matches = new Set();
  const patterns = [
    /(?:\$|USD\s?|EUR\s?|£|€|₹)\s?\d[\d,]*(?:\.\d+)?[kKmMbB]?\+?/g,
    /\d+(?:\.\d+)?%/g,
    /\d+(?:\.\d+)?x\b/gi,
    /\b\d+(?:\.\d+)?\s*\/\s*\d+(?:\.\d+)?\b/g,
    /\b\d[\d,]*(?:\.\d+)?\+?\s*(?:days?|hours?|hrs?|minutes?|mins?|seconds?|secs?|weeks?|months?|years?|teams?|customers?|brands?|sites?|countries|integrations?|reviews?)\b/gi,
    /\b\d[\d,]*(?:\.\d+)?\+/g
  ];
  for (const re of patterns) {
    let m;
    while ((m = re.exec(text)) !== null) {
      matches.add(m[0].trim());
    }
  }
  return Array.from(matches);
}

/**
 * Resolve vault root directory using documented precedence.
 * @param {string | null} [explicitVaultDir]
 * @returns {string}
 */
export function resolveVaultRoot(explicitVaultDir = null) {
  if (explicitVaultDir && typeof explicitVaultDir === 'string') {
    return path.resolve(explicitVaultDir);
  }
  if (process.env.BRAND_BRAIN_VAULT) {
    return path.resolve(process.env.BRAND_BRAIN_VAULT);
  }
  if (process.env.CLAUDE_PROJECT_DIR) {
    const projectVault = path.join(path.resolve(process.env.CLAUDE_PROJECT_DIR), 'vault');
    if (fs.existsSync(projectVault)) {
      return projectVault;
    }
  }
  return path.join(REPO_ROOT, 'vault');
}

/**
 * Atomically write JSON file in the same directory using temp write + rename.
 * @param {string} filePath
 * @param {unknown} payload
 */
export function atomicWriteJson(filePath, payload) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
  const serialized = `${JSON.stringify(payload, null, 2)}\n`;
  fs.writeFileSync(tmpPath, serialized, 'utf8');
  fs.renameSync(tmpPath, filePath);
}

export class VaultStore extends EventEmitter {
  /**
   * @param {{ vaultDir?: string | null, watch?: boolean }} [options]
   */
  constructor(options = {}) {
    super();
    this.vaultRoot = resolveVaultRoot(options.vaultDir ?? null);
    this.brandsDir = path.join(this.vaultRoot, 'brands');
    /** @type {Map<string, any>} */
    this.brands = new Map();
    /** @type {Map<string, fs.FSWatcher>} */
    this._watchers = new Map();
    /** @type {Map<string, NodeJS.Timeout>} */
    this._debounceTimers = new Map();
    this._watching = false;

    this.loadAll();
    if (options.watch) {
      this.startWatch();
    }
  }

  /**
   * Validate slug format to guarantee safe directory resolution.
   * @param {string} slug
   */
  assertValidSlug(slug) {
    if (typeof slug !== 'string' || !SLUG_REGEX.test(slug)) {
      throw new VaultValidationError(
        `Invalid brand slug "${String(slug)}". Expected lowercase kebab-case (e.g., "acme-cloud").`
      );
    }
  }

  /**
   * Load all brand directories from vault/brands/ into the in-memory cache.
   */
  loadAll() {
    this.brands.clear();
    if (!fs.existsSync(this.brandsDir)) {
      return;
    }

    const entries = fs
      .readdirSync(this.brandsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .sort((a, b) => a.name.localeCompare(b.name));

    for (const dir of entries) {
      if (!SLUG_REGEX.test(dir.name)) continue;
      this.loadBrand(dir.name);
    }
  }

  /**
   * Load and validate a single brand directory by slug.
   * @param {string} slug
   * @returns {object | null}
   */
  loadBrand(slug) {
    this.assertValidSlug(slug);
    const brandDir = path.join(this.brandsDir, slug);
    if (!fs.existsSync(brandDir)) {
      this.brands.delete(slug);
      return null;
    }

    const loaded = {};
    const parseErrors = [];

    for (const [key, filename] of Object.entries(BRAND_FILE_NAMES)) {
      const filePath = path.join(brandDir, filename);
      if (!fs.existsSync(filePath)) {
        parseErrors.push(`Missing required file ${filename}`);
        loaded[key] = null;
        continue;
      }
      try {
        loaded[key] = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      } catch (err) {
        parseErrors.push(`Invalid JSON in ${filename}: ${err.message}`);
        loaded[key] = null;
      }
    }

    const icpsNormalized = Array.isArray(loaded.icps)
      ? loaded.icps
      : Array.isArray(loaded.icps?.icps)
        ? loaded.icps.icps
        : [];

    const validation =
      parseErrors.length > 0
        ? { valid: false, errors: parseErrors, warnings: [] }
        : validateCompleteBrand(slug, loaded);

    const today = new Date().toISOString().slice(0, 10);
    const rawProofEntries = Array.isArray(loaded.proof?.entries) ? loaded.proof.entries : [];
    const enrichedProofEntries = rawProofEntries.map((entry) => {
      const expired = isProofExpired(entry, today);
      const effectiveStatus =
        entry.status === 'verified' && expired ? 'expired' : entry.status;
      const expectedHash = computeProvenanceHash(entry);
      return {
        ...entry,
        effectiveStatus,
        isExpired: expired,
        provenanceVerified: entry.provenanceHash === expectedHash
      };
    });

    const record = {
      slug,
      dirPath: brandDir,
      loadedAt: new Date().toISOString(),
      identity: loaded.identity,
      voice: loaded.voice,
      proof: {
        entries: enrichedProofEntries
      },
      icps: icpsNormalized,
      offers: loaded.offers,
      ecosystem: loaded.ecosystem,
      validation
    };

    this.brands.set(slug, record);
    return record;
  }

  /**
   * Return lightweight summaries for all loaded brands.
   * @returns {Array<object>}
   */
  listBrands() {
    const out = [];
    for (const record of this.brands.values()) {
      const entries = record.proof?.entries || [];
      const verifiedCount = entries.filter((e) => e.effectiveStatus === 'verified').length;
      const expiredCount = entries.filter((e) => e.effectiveStatus === 'expired').length;
      const needsReviewCount = entries.filter((e) => e.effectiveStatus === 'needs_review').length;

      out.push({
        slug: record.slug,
        name: record.identity?.name || record.slug,
        tagline: record.identity?.tagline || '',
        website: record.identity?.website || '',
        industry: record.identity?.industry || '',
        businessModel: record.identity?.businessModel || 'unknown',
        valid: record.validation.valid,
        proofCounts: {
          total: entries.length,
          verified: verifiedCount,
          expired: expiredCount,
          needsReview: needsReviewCount
        },
        icpCount: record.icps.length,
        tierCount: record.offers?.tiers?.length || 0,
        competitorCount: record.ecosystem?.competitors?.length || 0,
        auditCount: record.ecosystem?.ownSiteAudits?.length || 0,
        lastSyncedAt: record.ecosystem?.lastSyncedAt || null
      });
    }
    return out;
  }

  /**
   * Retrieve a complete brand record or throw BrandNotFoundError.
   * @param {string} slug
   */
  getBrand(slug) {
    this.assertValidSlug(slug);
    const record = this.brands.get(slug);
    if (!record) {
      throw new BrandNotFoundError(slug);
    }
    return record;
  }

  /**
   * Validate all brands in the vault and return a structured audit report.
   */
  validateAll() {
    this.loadAll();
    const results = [];
    let valid = true;
    for (const [slug, record] of this.brands.entries()) {
      if (!record.validation.valid) valid = false;
      results.push({
        slug,
        valid: record.validation.valid,
        errors: record.validation.errors,
        warnings: record.validation.warnings
      });
    }
    if (results.length === 0) {
      valid = false;
    }
    return {
      valid,
      vaultRoot: this.vaultRoot,
      brandsChecked: results.length,
      brands: results
    };
  }

  /**
   * Persist a newly verified proof entry into proof.json with SHA-256 provenance hashing.
   * @param {string} slug
   * @param {object} input
   */
  recordProof(slug, input) {
    const brand = this.getBrand(slug);
    if (!input || typeof input !== 'object') {
      throw new VaultValidationError('Proof payload must be an object.');
    }

    const proofFile = path.join(brand.dirPath, BRAND_FILE_NAMES.proof);
    const currentRaw = fs.existsSync(proofFile)
      ? JSON.parse(fs.readFileSync(proofFile, 'utf8'))
      : { entries: [] };
    const entries = Array.isArray(currentRaw.entries) ? [...currentRaw.entries] : [];

    // Generate next PRF-XXX identifier if omitted
    let nextId = input.id;
    if (!nextId) {
      let maxNum = 0;
      for (const e of entries) {
        const m = /^PRF-(\d+)$/.exec(String(e.id || ''));
        if (m) maxNum = Math.max(maxNum, Number.parseInt(m[1], 10));
      }
      nextId = `PRF-${String(maxNum + 1).padStart(3, '0')}`;
    }

    const verifiedDate =
      input.source?.verifiedDate || new Date().toISOString().slice(0, 10);

    const claim = String(input.claim || '').trim();
    const numericValues =
      Array.isArray(input.numericValues) && input.numericValues.length > 0
        ? input.numericValues.map((v) => String(v).trim())
        : extractNumericTokens(claim);

    const newEntry = {
      id: nextId,
      type: input.type || 'metric',
      claim,
      numericValues,
      quote: input.quote ? String(input.quote).trim() : null,
      attribution: input.quote && input.attribution ? input.attribution : null,
      tags: Array.isArray(input.tags) && input.tags.length > 0 ? input.tags : ['general'],
      funnelStages:
        Array.isArray(input.funnelStages) && input.funnelStages.length > 0
          ? input.funnelStages
          : ['hero'],
      source: {
        origin: String(input.source?.origin || '').trim(),
        url: String(input.source?.url || '').trim(),
        verifiedDate,
        expiresAt: input.source?.expiresAt ?? null
      },
      status: input.status || 'verified',
      provenanceHash: ''
    };
    newEntry.provenanceHash = computeProvenanceHash(newEntry);

    const existingIdx = entries.findIndex((e) => e.id === nextId);
    if (existingIdx >= 0) {
      entries[existingIdx] = newEntry;
    } else {
      entries.push(newEntry);
    }

    const updatedDoc = { entries };
    const validation = validateProofJson(updatedDoc);
    if (!validation.valid) {
      throw new VaultValidationError(
        `Proof entry failed schema validation: ${validation.errors.join('; ')}`,
        validation.errors
      );
    }

    atomicWriteJson(proofFile, updatedDoc);
    this.loadBrand(slug);
    this.emit('brand-updated', {
      slug,
      section: 'proof',
      uris: [`brand://${slug}/proof`, `brand://${slug}/full-brief`, 'brand://index']
    });

    return {
      slug,
      entry: newEntry,
      totalEntries: entries.length
    };
  }

  /**
   * Persist updated ecosystem.json atomically and emit update notification.
   * @param {string} slug
   * @param {object} ecosystemData
   */
  writeEcosystem(slug, ecosystemData) {
    const brand = this.getBrand(slug);
    const validation = validateEcosystemJson(ecosystemData);
    if (!validation.valid) {
      throw new VaultValidationError(
        `Ecosystem update failed schema validation: ${validation.errors.join('; ')}`,
        validation.errors
      );
    }

    const ecoFile = path.join(brand.dirPath, BRAND_FILE_NAMES.ecosystem);
    atomicWriteJson(ecoFile, ecosystemData);
    this.loadBrand(slug);
    this.emit('brand-updated', {
      slug,
      section: 'ecosystem',
      uris: [`brand://${slug}/ecosystem`, `brand://${slug}/full-brief`, 'brand://index']
    });

    return ecosystemData;
  }

  /**
   * Start cross-platform debounced fs.watch across brand directories.
   */
  startWatch() {
    if (this._watching || !fs.existsSync(this.brandsDir)) return;
    this._watching = true;

    const scheduleReload = (slug, section = 'full-brief') => {
      const key = `${slug}:${section}`;
      if (this._debounceTimers.has(key)) {
        clearTimeout(this._debounceTimers.get(key));
      }
      const timer = setTimeout(() => {
        this._debounceTimers.delete(key);
        try {
          if (slug === '*') {
            this.loadAll();
            this._syncBrandSubWatchers();
            this.emit('brand-updated', { slug: '*', section: 'index', uris: ['brand://index'] });
          } else {
            this.loadBrand(slug);
            this.emit('brand-updated', {
              slug,
              section,
              uris: [
                `brand://${slug}/${section}`,
                `brand://${slug}/full-brief`,
                'brand://index'
              ]
            });
          }
        } catch (err) {
          process.stderr.write(`[brand-brain-mcp] Watch reload error: ${err.message}\n`);
        }
      }, 120);
      timer.unref?.();
      this._debounceTimers.set(key, timer);
    };

    try {
      const rootWatcher = fs.watch(this.brandsDir, (eventType, filename) => {
        if (!filename || typeof filename !== 'string') return;
        const normalized = filename.replace(/\\/g, '/');
        const parts = normalized.split('/');
        const slug = parts[0];
        if (SLUG_REGEX.test(slug)) {
          scheduleReload('*');
        }
      });
      this._watchers.set('__root__', rootWatcher);
    } catch {
      // Directory watching unsupported on this filesystem; ignore safely
    }

    this._syncBrandSubWatchers = () => {
      for (const [slug, record] of this.brands.entries()) {
        if (this._watchers.has(slug)) continue;
        try {
          const w = fs.watch(record.dirPath, (eventType, filename) => {
            if (!filename || !filename.endsWith('.json')) return;
            const entry = Object.entries(BRAND_FILE_NAMES).find(([, fn]) => fn === filename);
            const section = entry ? entry[0] : 'full-brief';
            scheduleReload(slug, section);
          });
          this._watchers.set(slug, w);
        } catch {
          // Ignore watcher limits gracefully
        }
      }
    };

    this._syncBrandSubWatchers();
  }

  /**
   * Close all filesystem watchers and pending debounce timers cleanly.
   */
  close() {
    this._watching = false;
    for (const timer of this._debounceTimers.values()) {
      clearTimeout(timer);
    }
    this._debounceTimers.clear();

    for (const watcher of this._watchers.values()) {
      try {
        watcher.close();
      } catch {
        // Ignore already closed watcher
      }
    }
    this._watchers.clear();
  }
}
