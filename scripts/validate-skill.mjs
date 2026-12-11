#!/usr/bin/env node
/**
 * Repository Integrity, Frontmatter, Line Budget, Vault Schema & Adapter Parity Validator.
 * Verifies:
 *  - YAML frontmatter & <380 line budget on skills/brand-brain-mcp/SKILL.md
 *  - All 5 reference playbooks + 2 templates present & non-empty
 *  - All internal Markdown links resolve cleanly
 *  - Valid JSON manifests, zero runtime dependencies, and valid Brand Truth Vaults
 *  - Zero unfinished placeholder markers across source/skill/test/example files
 *  - Byte-for-byte parity between skills/brand-brain-mcp/ and .agent/skills/brand-brain-mcp/
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { VaultStore } from '../src/vault/vault-store.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '..');

const EXPECTED_REFERENCES = [
  '01-vault-schema-and-governance.md',
  '02-mcp-tools-and-resources.md',
  '03-proof-slot-resolution.md',
  '04-ecosystem-orchestration.md',
  '05-client-setup-and-security.md'
];

const EXPECTED_TEMPLATES = [
  'brand-onboarding-questionnaire.md',
  'proof-verification-checklist.md'
];

const PLACEHOLDER_REGEX = new RegExp('\\b(?:' + 'TO' + 'DO|' + 'TB' + 'D|FIX' + 'ME)\\b');

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function listFilesRecursive(dir, relBase = '') {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    const rel = relBase ? path.join(relBase, entry.name) : entry.name;
    if (entry.isDirectory()) {
      results.push(...listFilesRecursive(abs, rel));
    } else if (entry.isFile()) {
      results.push(rel.replace(/\\/g, '/'));
    }
  }
  return results.sort();
}

function parseFrontmatter(mdContent) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(mdContent);
  if (!match) return null;
  const block = match[1];
  const keys = {};
  for (const line of block.split(/\r?\n/)) {
    const m = /^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/.exec(line);
    if (m) keys[m[1]] = m[2].trim();
  }
  return { raw: block, keys };
}

function extractRelativeLinks(mdContent) {
  const links = [];
  const re = /\[[^\]]+\]\(([^)]+)\)/g;
  let m;
  while ((m = re.exec(mdContent)) !== null) {
    const target = m[1].trim().split('#')[0];
    if (!target) continue;
    if (/^(https?:|mailto:|file:|#)/i.test(target)) continue;
    links.push(target);
  }
  return links;
}

/**
 * Validate complete repository integrity.
 * @param {string} [rootDir]
 */
export function validateRepository(rootDir = REPO_ROOT) {
  const errors = [];
  const checks = [];

  const pass = (msg) => checks.push({ ok: true, msg });
  const fail = (msg) => {
    checks.push({ ok: false, msg });
    errors.push(msg);
  };

  // 1. Canonical SKILL.md frontmatter + line budget (< 380 lines)
  const skillPath = path.join(rootDir, 'skills', 'brand-brain-mcp', 'SKILL.md');
  if (!fs.existsSync(skillPath)) {
    fail('Missing canonical skills/brand-brain-mcp/SKILL.md');
  } else {
    const skillText = fs.readFileSync(skillPath, 'utf8');
    const lineCount = skillText.split(/\r?\n/).length;
    if (lineCount >= 380) {
      fail(`SKILL.md exceeds 380-line progressive disclosure budget (${lineCount} lines)`);
    } else {
      pass(`SKILL.md line budget valid (${lineCount}/380 lines)`);
    }

    const fm = parseFrontmatter(skillText);
    if (!fm || fm.keys.name !== 'brand-brain-mcp' || !fm.keys.description || !fm.keys.license) {
      fail('SKILL.md YAML frontmatter missing required fields (name: brand-brain-mcp, description, license)');
    } else {
      pass('SKILL.md YAML frontmatter valid');
    }

    for (const relLink of extractRelativeLinks(skillText)) {
      const resolved = path.resolve(path.dirname(skillPath), relLink);
      if (!fs.existsSync(resolved)) {
        fail(`Broken relative link in SKILL.md: ${relLink}`);
      }
    }
  }

  // 2. References & Templates presence + internal links
  const refDir = path.join(rootDir, 'skills', 'brand-brain-mcp', 'references');
  for (const refFile of EXPECTED_REFERENCES) {
    const p = path.join(refDir, refFile);
    if (!fs.existsSync(p) || fs.statSync(p).size < 200) {
      fail(`Missing or empty reference playbook: ${refFile}`);
    } else {
      const text = fs.readFileSync(p, 'utf8');
      for (const relLink of extractRelativeLinks(text)) {
        const resolved = path.resolve(path.dirname(p), relLink);
        if (!fs.existsSync(resolved)) {
          fail(`Broken relative link in ${refFile}: ${relLink}`);
        }
      }
    }
  }
  if (!errors.some((e) => e.includes('reference playbook'))) {
    pass(`All ${EXPECTED_REFERENCES.length} reference playbooks verified`);
  }

  const tplDir = path.join(rootDir, 'skills', 'brand-brain-mcp', 'templates');
  for (const tplFile of EXPECTED_TEMPLATES) {
    const p = path.join(tplDir, tplFile);
    if (!fs.existsSync(p) || fs.statSync(p).size < 100) {
      fail(`Missing or empty template: ${tplFile}`);
    }
  }
  if (!errors.some((e) => e.includes('template'))) {
    pass(`All ${EXPECTED_TEMPLATES.length} skill templates verified`);
  }

  // 3. JSON manifests & zero runtime dependencies check
  const pkgPath = path.join(rootDir, 'package.json');
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    if (pkg.dependencies && Object.keys(pkg.dependencies).length > 0) {
      fail('package.json must have zero runtime dependencies.');
    } else {
      pass('package.json valid with 0 runtime dependencies');
    }
  } catch (err) {
    fail(`Invalid package.json: ${err.message}`);
  }

  for (const relJson of ['.claude-plugin/plugin.json', '.claude-plugin/marketplace.json']) {
    const p = path.join(rootDir, relJson);
    if (!fs.existsSync(p)) {
      fail(`Missing manifest: ${relJson}`);
    } else {
      try {
        JSON.parse(fs.readFileSync(p, 'utf8'));
      } catch (err) {
        fail(`Invalid JSON in ${relJson}: ${err.message}`);
      }
    }
  }

  // 4. Multi-Brand Truth Vault integrity
  const store = new VaultStore({ vaultDir: path.join(rootDir, 'vault') });
  const vaultReport = store.validateAll();
  store.close();
  if (!vaultReport.valid || vaultReport.brandsChecked < 2) {
    const details = vaultReport.brands
      .filter((b) => !b.valid)
      .map((b) => `${b.slug}: ${b.errors.join(', ')}`)
      .join(' | ');
    fail(`Vault validation failed (brands=${vaultReport.brandsChecked}): ${details}`);
  } else {
    pass(`Brand Truth Vault valid (${vaultReport.brandsChecked} brands, 0 schema/provenance errors)`);
  }

  // 5. Adapter parity (skills/brand-brain-mcp <-> .agent/skills/brand-brain-mcp)
  const canonicalDir = path.join(rootDir, 'skills', 'brand-brain-mcp');
  const agentSkillDir = path.join(rootDir, '.agent', 'skills', 'brand-brain-mcp');
  const canonFiles = listFilesRecursive(canonicalDir);
  const agentFiles = listFilesRecursive(agentSkillDir);
  if (JSON.stringify(canonFiles) !== JSON.stringify(agentFiles)) {
    fail('Adapter parity mismatch: .agent/skills/brand-brain-mcp/ file tree differs from skills/brand-brain-mcp/. Run node scripts/sync-adapters.mjs.');
  } else {
    const hashDrift = [];
    for (const rel of canonFiles) {
      if (sha256File(path.join(canonicalDir, rel)) !== sha256File(path.join(agentSkillDir, rel))) {
        hashDrift.push(rel);
      }
    }
    if (hashDrift.length > 0) {
      fail(`Adapter file hash drift in: ${hashDrift.join(', ')}. Run node scripts/sync-adapters.mjs.`);
    } else {
      pass(`Adapter parity verified (${canonFiles.length} files identical)`);
    }
  }

  // 6. Required multi-agent rules, workflows & examples
  const requiredFiles = [
    '.agent/rules/brand-truth-enforcement.md',
    '.agent/workflows/brand-onboard.md',
    '.agent/workflows/brand-resolve-proof.md',
    '.agent/workflows/brand-sync-suite.md',
    '.cursor/rules/brand-brain-mcp.mdc',
    'AGENTS.md',
    'CLAUDE.md',
    'GEMINI.md',
    'assets/banner.svg',
    'examples/sample-mcp-session-transcript.md',
    'examples/sample-resolved-copy-diff.md',
    'examples/sample-client-configs.md'
  ];
  const missingReq = requiredFiles.filter((r) => !fs.existsSync(path.join(rootDir, r)));
  if (missingReq.length > 0) {
    fail(`Missing required adapter/example files: ${missingReq.join(', ')}`);
  } else {
    pass(`All ${requiredFiles.length} multi-agent rules, workflows, banner & examples present`);
  }

  // 7. Zero unfinished placeholders across source/skill/vault/examples
  const scanDirs = ['src', 'bin', 'scripts', 'skills', '.agent', 'vault', 'examples'];
  const placeholderHits = [];
  for (const dir of scanDirs) {
    const absDir = path.join(rootDir, dir);
    for (const rel of listFilesRecursive(absDir)) {
      const absFile = path.join(absDir, rel);
      const text = fs.readFileSync(absFile, 'utf8');
      if (PLACEHOLDER_REGEX.test(text)) {
        placeholderHits.push(`${dir}/${rel}`);
      }
    }
  }
  if (placeholderHits.length > 0) {
    fail(`Unfinished placeholder markers detected in: ${placeholderHits.join(', ')}`);
  } else {
    pass('Zero unfinished placeholder markers across source, skills, vault, and examples');
  }

  return {
    valid: errors.length === 0,
    checks,
    errors
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const res = validateRepository(REPO_ROOT);
  for (const chk of res.checks) {
    console.log(`${chk.ok ? '[PASS]' : '[FAIL]'} ${chk.msg}`);
  }
  if (!res.valid) {
    console.error(`\nRepository validation failed with ${res.errors.length} error(s).`);
    process.exit(1);
  }
  console.log('\nAll repository integrity checks passed.');
}
