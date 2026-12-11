import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const CLI_PATH = path.join(REPO_ROOT, 'bin', 'cli.mjs');
const DEFAULT_VAULT = path.join(REPO_ROOT, 'vault');

class StdioJsonRpcClient {
  constructor(vaultDir) {
    this.proc = spawn(process.execPath, [CLI_PATH, 'serve', '--stdio', '--vault', vaultDir], {
      stdio: ['pipe', 'pipe', 'pipe']
    });
    this.stdoutBuffer = '';
    this.stderrLogs = '';
    this.pending = new Map();
    this.nonJsonLines = [];
    this.notifications = [];

    this.proc.stderr.setEncoding('utf8');
    this.proc.stderr.on('data', (chunk) => {
      this.stderrLogs += chunk;
    });

    this.proc.stdout.setEncoding('utf8');
    this.proc.stdout.on('data', (chunk) => {
      this.stdoutBuffer += chunk;
      let idx;
      while ((idx = this.stdoutBuffer.indexOf('\n')) !== -1) {
        const line = this.stdoutBuffer.slice(0, idx).trim();
        this.stdoutBuffer = this.stdoutBuffer.slice(idx + 1);
        if (!line) continue;

        let msg;
        try {
          msg = JSON.parse(line);
        } catch {
          this.nonJsonLines.push(line);
          continue;
        }

        if (Array.isArray(msg)) {
          const batchResolver = this.pending.get('__batch__');
          if (batchResolver) {
            this.pending.delete('__batch__');
            batchResolver.resolve(msg);
          }
          continue;
        }

        if (Object.prototype.hasOwnProperty.call(msg, 'id')) {
          const waiter = this.pending.get(msg.id);
          if (waiter) {
            this.pending.delete(msg.id);
            waiter.resolve(msg);
          }
        } else {
          this.notifications.push(msg);
        }
      }
    });
  }

  request(id, method, params = {}) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Timeout waiting for response id=${id} method=${method}`));
      }, 5000);
      this.pending.set(id, {
        resolve: (val) => {
          clearTimeout(timer);
          resolve(val);
        }
      });
      this.proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
    });
  }

  sendRaw(rawLine) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(null);
        reject(new Error('Timeout waiting for raw JSON-RPC response'));
      }, 5000);
      this.pending.set(null, {
        resolve: (val) => {
          clearTimeout(timer);
          resolve(val);
        }
      });
      this.proc.stdin.write(`${rawLine}\n`);
    });
  }

  sendBatch(arr) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete('__batch__');
        reject(new Error('Timeout waiting for batch JSON-RPC response'));
      }, 5000);
      this.pending.set('__batch__', {
        resolve: (val) => {
          clearTimeout(timer);
          resolve(val);
        }
      });
      this.proc.stdin.write(`${JSON.stringify(arr)}\n`);
    });
  }

  notify(method, params = {}) {
    this.proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`);
  }

  async close() {
    this.proc.stdin.end();
    await new Promise((resolve) => {
      this.proc.once('exit', resolve);
      setTimeout(resolve, 1500);
    });
  }
}

describe('Live Child-Process MCP STDIO Protocol Integration', () => {
  it('speaks pure newline-delimited JSON-RPC 2.0 across 2026-07-28 server/discover, legacy initialize, all 10 tools, resources, prompts, completions, and error codes', async () => {
    const tmpVault = fs.mkdtempSync(path.join(os.tmpdir(), 'bbm-stdio-'));
    fs.cpSync(DEFAULT_VAULT, tmpVault, { recursive: true });
    const client = new StdioJsonRpcClient(tmpVault);

    try {
      // 1. 2026-07-28 Stateless discovery BEFORE initialize
      const disc = await client.request(1, 'server/discover');
      assert.equal(disc.jsonrpc, '2.0');
      assert.ok(disc.result.supportedVersions.includes('2026-07-28'));
      assert.equal(disc.result.ttlMs, 30000);
      assert.equal(disc.result.cacheScope, 'client');
      assert.equal(disc.result.serverInfo.name, 'brand-brain-mcp');
      assert.ok(disc.result.instructions.includes('brand-brain-mcp'));

      // 2. Stateless direct tool call BEFORE initialize
      const earlyBrands = await client.request(2, 'tools/call', {
        name: 'list_brands',
        arguments: {}
      });
      assert.equal(earlyBrands.result.structuredContent.totalBrands, 2);

      // 3. Handshake revision initialize + notifications/initialized + ping
      const init = await client.request(3, 'initialize', {
        protocolVersion: '2025-11-25',
        capabilities: {},
        clientInfo: { name: 'protocol-test', version: '1.0.0' }
      });
      assert.equal(init.result.protocolVersion, '2025-11-25');
      assert.ok(init.result.capabilities.tools);
      assert.ok(init.result.capabilities.resources.subscribe);
      assert.ok(init.result.capabilities.completions);

      client.notify('notifications/initialized', {});
      const pong = await client.request(4, 'ping');
      assert.deepEqual(pong.result, {});

      // 4. tools/list -> all 10 tools with schemas and annotations
      const toolsList = await client.request(5, 'tools/list');
      assert.equal(toolsList.result.tools.length, 10);
      for (const tool of toolsList.result.tools) {
        assert.ok(tool.inputSchema && tool.annotations);
        assert.equal(tool.annotations.openWorldHint, false);
      }

      // 5. Call read & deterministic tools
      const profile = await client.request(6, 'tools/call', {
        name: 'get_brand_profile',
        arguments: { brand: 'velora-skin' }
      });
      assert.equal(profile.result.structuredContent.identity.businessModel, 'd2c_ecommerce');

      const search = await client.request(7, 'tools/call', {
        name: 'search_verified_proof',
        arguments: { brand: 'acme-cloud', query: 'cloud waste aws', limit: 3 }
      });
      assert.equal(search.result.structuredContent.matches[0].id, 'PRF-001');

      const icp = await client.request(8, 'tools/call', {
        name: 'get_icp_profile',
        arguments: { brand: 'acme-cloud', icpId: 'icp-vp-eng' }
      });
      assert.equal(icp.result.structuredContent.icps[0].topObjections[0].counterProof.length >= 1, true);

      const offers = await client.request(9, 'tools/call', {
        name: 'get_pricing_and_offers',
        arguments: { brand: 'acme-cloud' }
      });
      assert.equal(offers.result.structuredContent.tiers.length, 3);

      const resolved = await client.request(10, 'tools/call', {
        name: 'resolve_insert_slots',
        arguments: {
          brand: 'acme-cloud',
          draft: 'Cut waste: [INSERT: cloud compute savings ROI] and [INSERT: unverified FedRAMP high]'
        }
      });
      assert.equal(resolved.result.structuredContent.resolvedCount, 1);
      assert.equal(resolved.result.structuredContent.unresolvedCount, 1);

      const compliance = await client.request(11, 'tools/call', {
        name: 'check_brand_compliance',
        arguments: {
          brand: 'acme-cloud',
          draft: 'Save 34% in 14 days on Starter ($79/mo). [PRF-001]'
        }
      });
      assert.equal(compliance.result.structuredContent.passed, true);

      const memory = await client.request(12, 'tools/call', {
        name: 'get_competitor_memory',
        arguments: { brand: 'acme-cloud' }
      });
      assert.equal(memory.result.structuredContent.competitors[0].domain, 'rivalpulse.example');

      // 6. Write tools inside isolated temp vault
      const recorded = await client.request(13, 'tools/call', {
        name: 'record_verified_proof',
        arguments: {
          brand: 'acme-cloud',
          type: 'metric',
          claim: 'AcmeCloud alerts triggered within 12 seconds across 99% of PR anomalies.',
          tags: ['alerts', 'latency'],
          funnelStages: ['hero'],
          source: { origin: 'Internal SLA Benchmark', url: 'https://acmecloud.example/sla' }
        }
      });
      assert.equal(recorded.result.structuredContent.entry.id, 'PRF-009');

      const synced = await client.request(14, 'tools/call', {
        name: 'sync_ecosystem_artifact',
        arguments: {
          brand: 'velora-skin',
          artifactJson: {
            bridgeTarget: 'saimrohe11/cro-content-writer',
            mustAvoidCliches: ['glass skin'],
            competitorClaims: [
              {
                domain: 'glowbarstudio.example',
                copyStrengthScore: 58,
                conversionScore: 60,
                vulnerabilityScore: 42,
                topWeaknesses: [{ id: 'no-patch-test', severity: 'high', finding: 'No HRIPT patch data' }]
              }
            ]
          }
        }
      });
      assert.deepEqual(synced.result.structuredContent.competitorsIngested, ['glowbarstudio.example']);

      // 7. Resources, Templates, Prompts & Completions
      const resList = await client.request(15, 'resources/list');
      assert.ok(resList.result.resources.some((r) => r.uri === 'brand://index'));
      assert.ok(resList.result.resources.some((r) => r.uri === 'brand://acme-cloud/full-brief'));

      const tplList = await client.request(16, 'resources/templates/list');
      assert.equal(tplList.result.resourceTemplates[0].uriTemplate, 'brand://{slug}/{section}');

      const idxRead = await client.request(17, 'resources/read', { uri: 'brand://index' });
      assert.equal(idxRead.result.contents[0].mimeType, 'application/json');

      const briefRead = await client.request(18, 'resources/read', { uri: 'brand://acme-cloud/full-brief' });
      assert.equal(briefRead.result.contents[0].mimeType, 'text/markdown');
      assert.ok(briefRead.result.contents[0].text.includes('AcmeCloud'));

      const pList = await client.request(19, 'prompts/list');
      assert.equal(pList.result.prompts.length, 4);

      const pGet = await client.request(20, 'prompts/get', {
        name: 'brand-brief-for-cro',
        arguments: { brand: 'acme-cloud', channel: 'pricing-page' }
      });
      assert.equal(pGet.result.messages[0].content.type, 'resource');

      const compBrand = await client.request(21, 'completion/complete', {
        ref: { type: 'ref/prompt', name: 'brand-brief-for-cro' },
        argument: { name: 'brand', value: 'ac' }
      });
      assert.deepEqual(compBrand.result.completion.values, ['acme-cloud']);

      const compIcp = await client.request(22, 'completion/complete', {
        ref: { type: 'ref/prompt', name: 'brand-brief-for-cro' },
        argument: { name: 'icpId', value: 'icp-' },
        context: { arguments: { brand: 'acme-cloud' } }
      });
      assert.ok(compIcp.result.completion.values.includes('icp-vp-eng'));

      // 8. JSON-RPC 2.0 Error Codes (-32601, -32602, -32700, -32600)
      const unknownMethod = await client.request(23, 'nonexistent/method');
      assert.equal(unknownMethod.error.code, -32601);

      const badParams = await client.request(24, 'resources/read', { uri: 'brand://unknown-brand/identity' });
      assert.equal(badParams.error.code, -32602);

      const parseErr = await client.sendRaw('{not valid json');
      assert.equal(parseErr.error.code, -32700);

      const emptyBatchErr = await client.sendRaw('[]');
      assert.equal(emptyBatchErr.error.code, -32600);

      // 9. Batch handling (1 request + 1 notification -> 1 response array)
      const batchRes = await client.sendBatch([
        { jsonrpc: '2.0', method: 'logging/setLevel', params: { level: 'warning' } },
        { jsonrpc: '2.0', id: 25, method: 'ping', params: {} }
      ]);
      assert.equal(batchRes.length, 1);
      assert.equal(batchRes[0].id, 25);

      // 10. Verify zero non-JSON lines leaked to stdout
      assert.equal(client.nonJsonLines.length, 0, `Non-JSON stdout lines detected: ${client.nonJsonLines.join(' | ')}`);
      assert.ok(client.stderrLogs.includes('STDIO server ready'));
    } finally {
      await client.close();
      fs.rmSync(tmpVault, { recursive: true, force: true });
    }
  });
});
