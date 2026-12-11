/**
 * Multi-Client MCP Configuration Generator & Safe Writer.
 * Generates exact config snippets for:
 *   - Google Antigravity 2.0 (~/.gemini/config/mcp_config.json)
 *   - Claude Code (.mcp.json + `claude mcp add` CLI command)
 *   - Cursor (.cursor/mcp.json)
 *   - Claude Desktop (claude_desktop_config.json)
 *   - OpenAI Codex (~/.codex/config.toml)
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '..', '..');

export const SUPPORTED_CLIENTS = [
  'antigravity',
  'claude-code',
  'cursor',
  'claude-desktop',
  'codex'
];

/**
 * Resolve OS-specific Claude Desktop config path.
 */
export function getClaudeDesktopConfigPath() {
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    return path.join(appData, 'Claude', 'claude_desktop_config.json');
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json');
  }
  return path.join(os.homedir(), '.config', 'Claude', 'claude_desktop_config.json');
}

/**
 * Escape string safely for TOML double-quoted value.
 * @param {string} val
 */
function tomlString(val) {
  return `"${String(val).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/**
 * Generate configuration object/text and target file path for a specific MCP client.
 * @param {{
 *   client: string,
 *   repoRoot?: string,
 *   vaultDir?: string | null,
 *   httpUrl?: string | null,
 *   projectDir?: string
 * }} opts
 */
export function generateClientConfig(opts) {
  const {
    client,
    repoRoot = REPO_ROOT,
    vaultDir = null,
    httpUrl = null,
    projectDir = process.cwd()
  } = opts;

  const cliEntry = path.resolve(repoRoot, 'bin', 'cli.mjs');
  const resolvedVault = path.resolve(vaultDir || path.join(repoRoot, 'vault'));

  const stdioArgs = [cliEntry, 'serve', '--stdio', '--vault', resolvedVault];

  if (client === 'antigravity') {
    const targetPath = path.join(os.homedir(), '.gemini', 'config', 'mcp_config.json');
    const serverEntry = httpUrl
      ? { serverUrl: httpUrl }
      : { command: 'node', args: stdioArgs };
    const snippetObj = { mcpServers: { 'brand-brain': serverEntry } };
    return {
      client,
      label: 'Google Antigravity 2.0',
      format: 'json',
      targetPath,
      serverEntry,
      snippetText: JSON.stringify(snippetObj, null, 2),
      cliCommand: null
    };
  }

  if (client === 'claude-code') {
    const targetPath = path.join(projectDir, '.mcp.json');
    const serverEntry = httpUrl
      ? { type: 'http', url: httpUrl }
      : {
          command: 'node',
          args: stdioArgs,
          env: { BRAND_BRAIN_VAULT: resolvedVault }
        };
    const snippetObj = { mcpServers: { 'brand-brain': serverEntry } };
    const cliCommand = httpUrl
      ? `claude mcp add --transport http brand-brain "${httpUrl}"`
      : `claude mcp add --transport stdio brand-brain -- node "${cliEntry}" serve --stdio --vault "${resolvedVault}"`;
    return {
      client,
      label: 'Claude Code',
      format: 'json',
      targetPath,
      serverEntry,
      snippetText: JSON.stringify(snippetObj, null, 2),
      cliCommand
    };
  }

  if (client === 'cursor') {
    const targetPath = path.join(projectDir, '.cursor', 'mcp.json');
    const serverEntry = httpUrl
      ? { url: httpUrl }
      : { command: 'node', args: stdioArgs };
    const snippetObj = { mcpServers: { 'brand-brain': serverEntry } };
    return {
      client,
      label: 'Cursor',
      format: 'json',
      targetPath,
      serverEntry,
      snippetText: JSON.stringify(snippetObj, null, 2),
      cliCommand: null
    };
  }

  if (client === 'claude-desktop') {
    const targetPath = getClaudeDesktopConfigPath();
    const serverEntry = httpUrl
      ? {
          command: 'node',
          args: stdioArgs
        }
      : {
          command: 'node',
          args: stdioArgs
        };
    const snippetObj = { mcpServers: { 'brand-brain': serverEntry } };
    return {
      client,
      label: 'Claude Desktop',
      format: 'json',
      targetPath,
      serverEntry,
      snippetText: JSON.stringify(snippetObj, null, 2),
      cliCommand: null,
      note: httpUrl ? 'Claude Desktop prefers local stdio transport for local MCP servers; stdio command emitted.' : null
    };
  }

  if (client === 'codex') {
    const targetPath = path.join(os.homedir(), '.codex', 'config.toml');
    const lines = httpUrl
      ? [
          '[mcp_servers.brand-brain]',
          `url = ${tomlString(httpUrl)}`
        ]
      : [
          '[mcp_servers.brand-brain]',
          'command = "node"',
          `args = [${stdioArgs.map(tomlString).join(', ')}]`
        ];
    return {
      client,
      label: 'OpenAI Codex',
      format: 'toml',
      targetPath,
      serverEntry: null,
      snippetText: lines.join('\n'),
      cliCommand: null
    };
  }

  throw new Error(
    `Unsupported client "${client}". Expected one of: ${SUPPORTED_CLIENTS.join(', ')}, or "all".`
  );
}

/**
 * Safely merge/write generated client config to disk, creating a .bak backup if file already exists.
 * @param {ReturnType<typeof generateClientConfig>} generated
 * @param {string | null} [customDestPath]
 */
export function writeClientConfigSafely(generated, customDestPath = null) {
  const dest = path.resolve(customDestPath || generated.targetPath);
  fs.mkdirSync(path.dirname(dest), { recursive: true });

  let backupPath = null;
  const exists = fs.existsSync(dest);
  if (exists) {
    backupPath = `${dest}.bak.${Date.now()}`;
    fs.copyFileSync(dest, backupPath);
  }

  if (generated.format === 'json') {
    let baseObj = {};
    if (exists) {
      const existingRaw = fs.readFileSync(dest, 'utf8').trim();
      if (existingRaw) {
        baseObj = JSON.parse(existingRaw);
      }
    }
    if (!baseObj.mcpServers || typeof baseObj.mcpServers !== 'object') {
      baseObj.mcpServers = {};
    }
    baseObj.mcpServers['brand-brain'] = generated.serverEntry;
    fs.writeFileSync(dest, `${JSON.stringify(baseObj, null, 2)}\n`, 'utf8');
  } else {
    // TOML merge: replace existing [mcp_servers.brand-brain] section if present, else append
    let existing = exists ? fs.readFileSync(dest, 'utf8') : '';
    const sectionRe = /\[mcp_servers\.brand-brain\][\s\S]*?(?=\n\[|$)/;
    if (sectionRe.test(existing)) {
      existing = existing.replace(sectionRe, generated.snippetText);
    } else {
      existing = existing.trimEnd()
        ? `${existing.trimEnd()}\n\n${generated.snippetText}\n`
        : `${generated.snippetText}\n`;
    }
    fs.writeFileSync(dest, existing, 'utf8');
  }

  return {
    dest,
    backupPath,
    client: generated.client
  };
}
