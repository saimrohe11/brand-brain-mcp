import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateRepository } from '../scripts/validate-skill.mjs';
import { runCli } from '../bin/cli.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

describe('Repository Integrity, Skill Budgets & Adapter Parity', () => {
  it('passes validateRepository() with zero errors', () => {
    const res = validateRepository(REPO_ROOT);
    assert.equal(res.valid, true, `Validation errors: ${res.errors.join(' | ')}`);
  });

  it('keeps skills/brand-brain-mcp/SKILL.md strictly under 380 lines', () => {
    const skillText = fs.readFileSync(
      path.join(REPO_ROOT, 'skills', 'brand-brain-mcp', 'SKILL.md'),
      'utf8'
    );
    const lines = skillText.split(/\r?\n/).length;
    assert.ok(lines < 380, `Expected < 380 lines, got ${lines}`);
  });

  it('runs CLI validate-vault and inspect commands cleanly', async () => {
    const origLog = console.log;
    console.log = () => {};
    try {
      assert.equal(await runCli(['validate-vault', '--json']), 0);
      assert.equal(await runCli(['inspect', '--json']), 0);
    } finally {
      console.log = origLog;
    }
  });
});
