#!/usr/bin/env node
/**
 * Unified Brand Brain MCP CLI.
 * Commands:
 *   serve           Start MCP server over --stdio (default) or --http Streamable HTTP
 *   init-brand      Scaffold a new schema-valid 6-file brand vault directory
 *   validate-vault  Validate all brand vault schemas, proof hashes & cross-references
 *   check           Run 5-pillar 0-100 Brand & Truth Compliance audit on a draft file
 *   resolve-slots   Resolve [INSERT: ...] proof slots in a draft using verified vault proof
 *   sync-artifact   Ingest competitor-xray or growth-diff-engine JSON into ecosystem.json
 *   configure       Print or safely --write client configs for Antigravity/Claude/Cursor/Codex
 *   inspect         Run live in-process MCP self-diagnostic probe
 *   install         Install companion skill, rules, and workflows across coding agents
 *   validate        Verify repository integrity, budgets, links, vault & adapter parity
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { VaultStore } from '../src/vault/vault-store.mjs';
import { initBrandVault } from '../src/vault/brand-scaffolder.mjs';
import { resolveInsertSlots } from '../src/engines/slot-resolver.mjs';
import { checkBrandCompliance } from '../src/engines/compliance-checker.mjs';
import { ingestEcosystemArtifact } from '../src/engines/ecosystem-ingestor.mjs';
import { McpServer } from '../src/protocol/mcp-server.mjs';
import { startStdioTransport } from '../src/protocol/stdio-transport.mjs';
import { startHttpTransport } from '../src/protocol/http-transport.mjs';
import {
  SUPPORTED_CLIENTS,
  generateClientConfig,
  writeClientConfigSafely
} from '../src/config/client-config-generator.mjs';
import { syncDirectoryExact } from '../scripts/sync-adapters.mjs';
import { validateRepository } from '../scripts/validate-skill.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '..');

function printHelp() {
  console.log(`
Brand Brain MCP v1.0.0 — Zero-Dependency Multi-Brand Truth Vault & MCP Server

Usage:
  brand-brain-mcp <command> [options]

Commands:
  serve                         Run MCP server over --stdio (default) or --http
  init-brand <slug>             Scaffold a new valid brand directory inside vault/brands/
  validate-vault                Validate all brand JSON files, provenance hashes & links
  check <draft-file>            Audit draft copy (0-100) for voice, legal & unverified claims
  resolve-slots <draft-file>    Resolve [INSERT: ...] tags using verified proof.json entries
  sync-artifact <json-file>     Ingest competitor-xray or growth-diff-engine JSON artifact
  configure                     Generate (or --write) MCP configs for coding clients
  inspect                       Run local MCP capability & vault diagnostic probe
  install                       Install companion skill, rules & workflows across agents
  validate                      Verify repo integrity, skill line budgets & adapter parity

Options:
  --stdio                       Use newline-delimited JSON-RPC 2.0 stdio transport (default)
  --http                        Use Streamable HTTP transport (POST /mcp + GET /health)
  --port <n>                    HTTP port (default: 3333)
  --host <addr>                 HTTP bind address (default: 127.0.0.1)
  --token <secret>              Optional Bearer auth token for Streamable HTTP
  --allowed-origins <csv>       Comma-separated additional trusted HTTP Origin URLs
  --watch                       Hot-reload vault JSON files via fs.watch
  --vault <dir>                 Override Brand Truth Vault directory
  --brand <slug>                Target brand slug (for check, resolve-slots, sync-artifact)
  --name <title>                Brand display name (for init-brand)
  --model <type>                b2b_saas | d2c_ecommerce | agency | edtech | local_service
  --website <url>               Brand URL (for init-brand)
  --industry <str>              Brand industry (for init-brand)
  --overwrite                   Overwrite existing brand vault on init-brand
  --min-score <n>               Minimum compliance score for check (default: 80)
  --min-confidence <n>          Minimum proof match confidence for resolve-slots (default: 0.35)
  --no-citation                 Omit [PRF-XXX] inline tags in resolve-slots output
  --out <file>                  Write resolved draft output to file
  --client <name>               antigravity | claude-code | cursor | claude-desktop | codex | all
  --http-url <url>              Emit Streamable HTTP client config instead of stdio
  --write                       Safely update client config file on disk (with .bak backup)
  --dest <path>                 Custom destination path for configure --write or install
  --target <agent>              claude | antigravity | cursor | codex | all (for install)
  --scope <scope>               project | global (for install)
  --json                        Emit machine-readable JSON output
`);
}

function parseFlags(argv) {
  const positionals = [];
  const flags = {
    stdio: false,
    http: false,
    port: 3333,
    host: '127.0.0.1',
    token: null,
    allowedOrigins: [],
    watch: false,
    vault: null,
    brand: null,
    name: '',
    model: 'b2b_saas',
    website: '',
    industry: '',
    overwrite: false,
    minScore: 80,
    minConfidence: 0.35,
    noCitation: false,
    out: null,
    client: 'all',
    httpUrl: null,
    write: false,
    dest: null,
    target: 'all',
    scope: 'project',
    json: false
  };

  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i];
    if (tok === '--stdio') flags.stdio = true;
    else if (tok === '--http') flags.http = true;
    else if (tok === '--port' && argv[i + 1]) flags.port = Number.parseInt(argv[++i], 10);
    else if (tok === '--host' && argv[i + 1]) flags.host = argv[++i];
    else if (tok === '--token' && argv[i + 1]) flags.token = argv[++i];
    else if (tok === '--allowed-origins' && argv[i + 1]) {
      flags.allowedOrigins = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    } else if (tok === '--watch') flags.watch = true;
    else if (tok === '--vault' && argv[i + 1]) flags.vault = argv[++i];
    else if (tok === '--brand' && argv[i + 1]) flags.brand = argv[++i];
    else if (tok === '--name' && argv[i + 1]) flags.name = argv[++i];
    else if (tok === '--model' && argv[i + 1]) flags.model = argv[++i];
    else if (tok === '--website' && argv[i + 1]) flags.website = argv[++i];
    else if (tok === '--industry' && argv[i + 1]) flags.industry = argv[++i];
    else if (tok === '--overwrite') flags.overwrite = true;
    else if (tok === '--min-score' && argv[i + 1]) flags.minScore = Number.parseFloat(argv[++i]);
    else if (tok === '--min-confidence' && argv[i + 1]) flags.minConfidence = Number.parseFloat(argv[++i]);
    else if (tok === '--no-citation') flags.noCitation = true;
    else if (tok === '--out' && argv[i + 1]) flags.out = argv[++i];
    else if (tok === '--client' && argv[i + 1]) flags.client = argv[++i].toLowerCase();
    else if (tok === '--http-url' && argv[i + 1]) flags.httpUrl = argv[++i];
    else if (tok === '--write') flags.write = true;
    else if (tok === '--dest' && argv[i + 1]) flags.dest = argv[++i];
    else if (tok === '--target' && argv[i + 1]) flags.target = argv[++i].toLowerCase();
    else if (tok === '--scope' && argv[i + 1]) flags.scope = argv[++i].toLowerCase();
    else if (tok === '--json') flags.json = true;
    else if (!tok.startsWith('-')) positionals.push(tok);
    else {
      throw new Error(`Unknown or incomplete flag: ${tok}`);
    }
  }

  return { positionals, flags };
}

async function handleServe(flags) {
  const vaultStore = new VaultStore({
    vaultDir: flags.vault,
    watch: flags.watch
  });

  if (flags.http) {
    const serverHandle = await startHttpTransport({
      vaultStore,
      host: flags.host,
      port: flags.port,
      token: flags.token,
      allowedOrigins: flags.allowedOrigins
    });

    process.stderr.write(
      `[brand-brain-mcp] Streamable HTTP listening on ${serverHandle.mcpUrl} (health: ${serverHandle.healthUrl}, brands: ${vaultStore.brands.size})\n`
    );

    const stop = async () => {
      process.stderr.write('[brand-brain-mcp] Shutting down HTTP transport...\n');
      await serverHandle.close();
      process.exit(0);
    };
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
    return new Promise(() => {}); // Keep server alive until signal
  }

  // Strict stdio protocol hygiene: logs ONLY to stderr
  process.stderr.write(
    `[brand-brain-mcp] STDIO server ready (vault: ${vaultStore.vaultRoot}, brands: ${vaultStore.brands.size}, watch: ${flags.watch})\n`
  );

  let resolveExit;
  const done = new Promise((resolve) => {
    resolveExit = resolve;
  });

  const transport = startStdioTransport({
    vaultStore,
    onClose: () => resolveExit(0)
  });

  const handleSignal = async () => {
    await transport.close();
    resolveExit(0);
  };
  process.once('SIGINT', handleSignal);
  process.once('SIGTERM', handleSignal);

  return done;
}

function handleInitBrand(positionals, flags) {
  const slug = positionals[0];
  if (!slug) {
    console.error('Error: init-brand requires a <slug> argument (e.g., init-brand northstar-ops).');
    return 1;
  }
  const res = initBrandVault({
    vaultDir: flags.vault,
    slug,
    name: flags.name,
    model: flags.model,
    website: flags.website,
    industry: flags.industry,
    overwrite: flags.overwrite
  });
  if (flags.json) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    console.log(`\nInitialized brand vault "${res.slug}" at: ${res.brandDir}`);
    for (const f of res.filesCreated) console.log(`  - ${f}`);
    console.log('');
  }
  return 0;
}

function handleValidateVault(flags) {
  const store = new VaultStore({ vaultDir: flags.vault });
  const report = store.validateAll();
  store.close();

  if (flags.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`\nBrand Truth Vault Validation (${report.vaultRoot}):`);
    for (const b of report.brands) {
      console.log(`  ${b.valid ? '[PASS]' : '[FAIL]'} ${b.slug}`);
      for (const e of b.errors) console.log(`    - ERROR: ${e}`);
      for (const w of b.warnings) console.log(`    - WARN:  ${w}`);
    }
    console.log(`Total brands checked: ${report.brandsChecked} | Status: ${report.valid ? 'VALID' : 'INVALID'}\n`);
  }
  return report.valid ? 0 : 1;
}

function handleCheck(positionals, flags) {
  const draftFile = positionals[0];
  if (!draftFile) {
    console.error('Error: check requires a <draft-file> path.');
    return 1;
  }
  if (!flags.brand) {
    console.error('Error: check requires --brand <slug>.');
    return 1;
  }
  const absDraft = path.resolve(draftFile);
  if (!fs.existsSync(absDraft)) {
    console.error(`Error: Draft file not found: ${absDraft}`);
    return 1;
  }

  const store = new VaultStore({ vaultDir: flags.vault });
  const brand = store.getBrand(flags.brand);
  const draftText = fs.readFileSync(absDraft, 'utf8');
  const result = checkBrandCompliance(brand, draftText, { minScore: flags.minScore });
  store.close();

  if (flags.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`\nBrand Compliance Audit — ${result.brand} | Score: ${result.score}/100 (Grade ${result.grade}) | Passed: ${result.passed ? 'YES' : 'NO'}`);
    console.log(`  Numeric Claim Integrity: ${result.breakdown.verifiedNumericIntegrity.score}/30 (${result.unverifiedClaims.length} unverified)`);
    console.log(`  Brand Voice & Terms:     ${result.breakdown.brandTermsAndVoice.score}/25 (${result.forbiddenAndPreferredHits.length} hits)`);
    console.log(`  Legal Guardrails:        ${result.breakdown.legalGuardrails.score}/15 (${result.legalViolations.length} violations)`);
    console.log(`  AI-Slop Purity:          ${result.breakdown.aiSlopPurity.score}/15 (${result.slopHits.length} clichés)`);
    console.log(`  Readability & You/We:    ${result.breakdown.readabilityAndCustomerCentricity.score}/15 (FK ${result.metrics.fleschKincaidGrade}, you:we ${result.metrics.youWeRatio}:1)`);
    for (const u of result.unverifiedClaims) {
      console.log(`  [CRITICAL L${u.line}] Unverified statistic "${u.token}": ${u.remediation}`);
    }
    for (const lv of result.legalViolations) {
      console.log(`  [LEGAL L${lv.line}] "${lv.matchedText}" violates: ${lv.constraint}`);
    }
    for (const fh of result.forbiddenAndPreferredHits) {
      console.log(`  [VOICE L${fh.line}] ${fh.type} "${fh.term}" -> ${fh.suggestion}`);
    }
    for (const sl of result.slopHits) {
      console.log(`  [SLOP L${sl.line}] "${sl.phrase}" -> ${sl.advice}`);
    }
    console.log('');
  }
  return result.passed ? 0 : 1;
}

function handleResolveSlots(positionals, flags) {
  const draftFile = positionals[0];
  if (!draftFile) {
    console.error('Error: resolve-slots requires a <draft-file> path.');
    return 1;
  }
  if (!flags.brand) {
    console.error('Error: resolve-slots requires --brand <slug>.');
    return 1;
  }
  const absDraft = path.resolve(draftFile);
  if (!fs.existsSync(absDraft)) {
    console.error(`Error: Draft file not found: ${absDraft}`);
    return 1;
  }

  const store = new VaultStore({ vaultDir: flags.vault });
  const brand = store.getBrand(flags.brand);
  const draftText = fs.readFileSync(absDraft, 'utf8');
  const result = resolveInsertSlots(brand, draftText, {
    minConfidence: flags.minConfidence,
    includeCitationTag: !flags.noCitation
  });
  store.close();

  if (flags.out) {
    const outPath = path.resolve(flags.out);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, result.resolvedText, 'utf8');
  }

  if (flags.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`\nSlot Resolution — ${result.brand} | Found: ${result.slotsFound} | Resolved: ${result.resolvedCount} | Unresolved Gaps: ${result.unresolvedCount}`);
    for (const r of result.resolutions) {
      console.log(`  [RESOLVED L${r.line}] ${r.slotText} -> ${r.proofId} (conf ${r.confidence})`);
    }
    for (const g of result.unresolvedGaps) {
      console.log(`  [GAP L${g.line}] ${g.slotText} -> ${g.actionPrompt}`);
    }
    if (!flags.out) {
      console.log('\n--- RESOLVED DRAFT ---\n');
      console.log(result.resolvedText);
    } else {
      console.log(`\nWrote resolved draft to: ${path.resolve(flags.out)}\n`);
    }
  }
  return 0;
}

function handleSyncArtifact(positionals, flags) {
  const jsonFile = positionals[0];
  if (!jsonFile) {
    console.error('Error: sync-artifact requires a <json-file> path.');
    return 1;
  }
  if (!flags.brand) {
    console.error('Error: sync-artifact requires --brand <slug>.');
    return 1;
  }
  const store = new VaultStore({ vaultDir: flags.vault });
  const res = ingestEcosystemArtifact(store, flags.brand, jsonFile);
  store.close();

  if (flags.json) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    console.log(`\nSynced ${res.artifactKind} artifact into brand "${res.slug}" at ${res.lastSyncedAt}:`);
    if (res.competitorsIngested.length) {
      console.log(`  - Competitors updated: ${res.competitorsIngested.join(', ')}`);
    }
    if (res.auditsIngested.length) {
      console.log(`  - Own-site audits updated: ${res.auditsIngested.join(', ')}`);
    }
    console.log('');
  }
  return 0;
}

function handleConfigure(flags) {
  const clients = flags.client === 'all' ? SUPPORTED_CLIENTS : [flags.client];
  const outputs = [];

  for (const client of clients) {
    const cfg = generateClientConfig({
      client,
      repoRoot: REPO_ROOT,
      vaultDir: flags.vault,
      httpUrl: flags.httpUrl
    });

    if (flags.write) {
      const writeDest = clients.length === 1 ? flags.dest : null;
      const writeResult = writeClientConfigSafely(cfg, writeDest);
      outputs.push({ ...cfg, writtenTo: writeResult.dest, backupPath: writeResult.backupPath });
    } else {
      outputs.push(cfg);
    }
  }

  if (flags.json) {
    console.log(JSON.stringify(outputs, null, 2));
  } else {
    for (const item of outputs) {
      console.log(`\n=== ${item.label} (${item.client}) ===`);
      console.log(`Target path: ${item.writtenTo || item.targetPath}`);
      if (item.backupPath) console.log(`Backup created: ${item.backupPath}`);
      if (item.cliCommand) console.log(`CLI command:\n  ${item.cliCommand}`);
      if (item.note) console.log(`Note: ${item.note}`);
      console.log(`Config (${item.format}):\n${item.snippetText}`);
    }
    console.log('');
  }
  return 0;
}

async function handleInspect(flags) {
  const store = new VaultStore({ vaultDir: flags.vault });
  const server = new McpServer({ vaultStore: store });

  const discoverRes = await server.handleMessage({
    jsonrpc: '2.0',
    id: 1,
    method: 'server/discover',
    params: {}
  });
  const initRes = await server.handleMessage({
    jsonrpc: '2.0',
    id: 2,
    method: 'initialize',
    params: { protocolVersion: '2025-11-25', clientInfo: { name: 'cli-inspect', version: '1.0.0' }, capabilities: {} }
  });
  const toolsRes = await server.handleMessage({ jsonrpc: '2.0', id: 3, method: 'tools/list', params: {} });
  const resourcesRes = await server.handleMessage({ jsonrpc: '2.0', id: 4, method: 'resources/list', params: {} });
  const templatesRes = await server.handleMessage({ jsonrpc: '2.0', id: 5, method: 'resources/templates/list', params: {} });
  const promptsRes = await server.handleMessage({ jsonrpc: '2.0', id: 6, method: 'prompts/list', params: {} });

  const brands = store.listBrands();
  server.close();
  store.close();

  const summary = {
    server: discoverRes.result.serverInfo,
    supportedVersions: discoverRes.result.supportedVersions,
    handshakeVersion: initRes.result.protocolVersion,
    discoveryTtlMs: discoverRes.result.ttlMs,
    vaultRoot: store.vaultRoot,
    brands,
    tools: toolsRes.result.tools.map((t) => ({ name: t.name, readOnly: Boolean(t.annotations?.readOnlyHint) })),
    resources: resourcesRes.result.resources.map((r) => r.uri),
    resourceTemplates: templatesRes.result.resourceTemplates.map((t) => t.uriTemplate),
    prompts: promptsRes.result.prompts.map((p) => p.name)
  };

  if (flags.json) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    console.log(`\nBrand Brain MCP Diagnostic Probe (${summary.server.name} v${summary.server.version})`);
    console.log(`  Vault Root:          ${summary.vaultRoot}`);
    console.log(`  Supported Versions:  ${summary.supportedVersions.join(', ')}`);
    console.log(`  Brands Loaded (${summary.brands.length}):   ${summary.brands.map((b) => `${b.slug} (${b.proofCounts.verified} verified)`).join(', ')}`);
    console.log(`  Tools (${summary.tools.length}):          ${summary.tools.map((t) => t.name).join(', ')}`);
    console.log(`  Resources (${summary.resources.length}):      ${summary.resources.join(', ')}`);
    console.log(`  Templates (${summary.resourceTemplates.length}):      ${summary.resourceTemplates.join(', ')}`);
    console.log(`  Prompts (${summary.prompts.length}):        ${summary.prompts.join(', ')}\n`);
  }
  return 0;
}

function handleInstall(flags) {
  const validTargets = new Set(['claude', 'antigravity', 'cursor', 'codex', 'all']);
  if (!validTargets.has(flags.target)) {
    console.error(`Invalid --target "${flags.target}". Choose claude, antigravity, cursor, codex, or all.`);
    return 1;
  }
  if (!['project', 'global'].includes(flags.scope)) {
    console.error(`Invalid --scope "${flags.scope}". Choose project or global.`);
    return 1;
  }

  const baseDir = flags.dest
    ? path.resolve(flags.dest)
    : flags.scope === 'global'
      ? os.homedir()
      : process.cwd();

  const srcSkill = path.join(REPO_ROOT, 'skills', 'brand-brain-mcp');
  const installed = [];
  const want = (t) => flags.target === 'all' || flags.target === t;

  if (want('claude')) {
    const dest = path.join(baseDir, '.claude', 'skills', 'brand-brain-mcp');
    const files = syncDirectoryExact(srcSkill, dest);
    installed.push(`${dest} (${files.length} files)`);
  }

  if (want('antigravity')) {
    const agyBase =
      flags.scope === 'global' && !flags.dest
        ? path.join(baseDir, '.gemini', 'antigravity')
        : path.join(baseDir, '.agent');
    const files = syncDirectoryExact(srcSkill, path.join(agyBase, 'skills', 'brand-brain-mcp'));
    installed.push(`${path.join(agyBase, 'skills', 'brand-brain-mcp')} (${files.length} files)`);

    const rulesDest = path.join(agyBase, 'rules');
    const wfDest = path.join(agyBase, 'workflows');
    fs.mkdirSync(rulesDest, { recursive: true });
    fs.mkdirSync(wfDest, { recursive: true });
    fs.copyFileSync(
      path.join(REPO_ROOT, '.agent', 'rules', 'brand-truth-enforcement.md'),
      path.join(rulesDest, 'brand-truth-enforcement.md')
    );
    for (const wf of ['brand-onboard.md', 'brand-resolve-proof.md', 'brand-sync-suite.md']) {
      fs.copyFileSync(path.join(REPO_ROOT, '.agent', 'workflows', wf), path.join(wfDest, wf));
    }
    installed.push(`${agyBase}/rules & workflows`);
  }

  if (want('cursor')) {
    const cursorRulesDest = path.join(baseDir, '.cursor', 'rules');
    fs.mkdirSync(cursorRulesDest, { recursive: true });
    fs.copyFileSync(
      path.join(REPO_ROOT, '.cursor', 'rules', 'brand-brain-mcp.mdc'),
      path.join(cursorRulesDest, 'brand-brain-mcp.mdc')
    );
    installed.push(path.join(cursorRulesDest, 'brand-brain-mcp.mdc'));
  }

  if (want('codex')) {
    const codexDest = path.join(baseDir, '.codex', 'skills', 'brand-brain-mcp');
    const files = syncDirectoryExact(srcSkill, codexDest);
    installed.push(`${codexDest} (${files.length} files)`);
  }

  console.log(`\nInstalled Brand Brain MCP (${flags.scope} scope, target=${flags.target}):`);
  for (const item of installed) console.log(`  - ${item}`);
  console.log('');
  return 0;
}

export async function runCli(argv = process.argv.slice(2)) {
  const command = argv[0];
  if (!command || command === '--help' || command === '-h') {
    printHelp();
    return 0;
  }
  if (command === '--version' || command === '-v') {
    const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8'));
    console.log(pkg.version);
    return 0;
  }

  const { positionals, flags } = parseFlags(argv.slice(1));

  switch (command) {
    case 'serve':
      return handleServe(flags);
    case 'init-brand':
      return handleInitBrand(positionals, flags);
    case 'validate-vault':
      return handleValidateVault(flags);
    case 'check':
      return handleCheck(positionals, flags);
    case 'resolve-slots':
      return handleResolveSlots(positionals, flags);
    case 'sync-artifact':
      return handleSyncArtifact(positionals, flags);
    case 'configure':
      return handleConfigure(flags);
    case 'inspect':
      return handleInspect(flags);
    case 'install':
      return handleInstall(flags);
    case 'validate': {
      const res = validateRepository(REPO_ROOT);
      for (const chk of res.checks) {
        console.log(`${chk.ok ? '[PASS]' : '[FAIL]'} ${chk.msg}`);
      }
      return res.valid ? 0 : 1;
    }
    default:
      console.error(`Unknown command: ${command}`);
      printHelp();
      return 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  runCli()
    .then((code) => process.exit(code))
    .catch((err) => {
      process.stderr.write(`Fatal error: ${err.message}\n`);
      process.exit(1);
    });
}
