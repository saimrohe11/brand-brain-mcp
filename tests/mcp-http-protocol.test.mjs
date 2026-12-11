import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { VaultStore } from '../src/vault/vault-store.mjs';
import { startHttpTransport } from '../src/protocol/http-transport.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const DEFAULT_VAULT = path.join(REPO_ROOT, 'vault');

describe('Live Streamable HTTP MCP Protocol Integration', () => {
  it('serves /health, stateless POST /mcp, 202 Accepted notifications, Mcp-* headers, and Origin 403 protection', async () => {
    const tmpVault = fs.mkdtempSync(path.join(os.tmpdir(), 'bbm-http-'));
    fs.cpSync(DEFAULT_VAULT, tmpVault, { recursive: true });
    const vaultStore = new VaultStore({ vaultDir: tmpVault });
    const server = await startHttpTransport({ vaultStore, port: 0 });

    try {
      // 1. /health endpoint
      const healthRes = await fetch(server.healthUrl);
      assert.equal(healthRes.status, 200);
      const healthJson = await healthRes.json();
      assert.equal(healthJson.status, 'ok');
      assert.equal(healthJson.brandsLoaded, 2);
      assert.equal(healthJson.transport, 'streamable-http');

      // 2. Origin 403 Defense against untrusted remote origin
      const evilRes = await fetch(server.mcpUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://evil.example'
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping', params: {} })
      });
      assert.equal(evilRes.status, 403);

      // 3. Localhost Origin allowed + 2026-07-28 server/discover + Mcp-* headers
      const discRes = await fetch(server.mcpUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://localhost:5173',
          'Mcp-Method': 'server/discover',
          'Mcp-Name': 'brand-brain'
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'server/discover', params: {} })
      });
      assert.equal(discRes.status, 200);
      assert.equal(discRes.headers.get('mcp-method'), 'server/discover');
      assert.equal(discRes.headers.get('mcp-name'), 'brand-brain');
      const discJson = await discRes.json();
      assert.ok(discJson.result.supportedVersions.includes('2026-07-28'));

      // 4. 202 Accepted for notifications
      const notifRes = await fetch(server.mcpUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} })
      });
      assert.equal(notifRes.status, 202);

      // 5. Stateless tools/call via HTTP
      const toolRes = await fetch(server.mcpUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 3,
          method: 'tools/call',
          params: { name: 'list_brands', arguments: {} }
        })
      });
      assert.equal(toolRes.status, 200);
      const toolJson = await toolRes.json();
      assert.equal(toolJson.result.structuredContent.totalBrands, 2);
    } finally {
      await server.close();
      fs.rmSync(tmpVault, { recursive: true, force: true });
    }
  });

  it('enforces Bearer token authentication when configured', async () => {
    const tmpVault = fs.mkdtempSync(path.join(os.tmpdir(), 'bbm-http-auth-'));
    fs.cpSync(DEFAULT_VAULT, tmpVault, { recursive: true });
    const vaultStore = new VaultStore({ vaultDir: tmpVault });
    const server = await startHttpTransport({
      vaultStore,
      port: 0,
      token: 'super-secret-brand-token'
    });

    try {
      // Missing auth -> 401
      const noAuth = await fetch(server.mcpUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping', params: {} })
      });
      assert.equal(noAuth.status, 401);

      // Wrong auth -> 401
      const badAuth = await fetch(server.mcpUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer wrong-token'
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'ping', params: {} })
      });
      assert.equal(badAuth.status, 401);

      // Valid Bearer token -> 200
      const okAuth = await fetch(server.mcpUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer super-secret-brand-token'
        },
        body: JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'ping', params: {} })
      });
      assert.equal(okAuth.status, 200);
      const okJson = await okAuth.json();
      assert.deepEqual(okJson.result, {});
    } finally {
      await server.close();
      fs.rmSync(tmpVault, { recursive: true, force: true });
    }
  });
});
