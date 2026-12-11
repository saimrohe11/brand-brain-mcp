/**
 * Streamable HTTP MCP Transport (pure node:http).
 * - Binds strictly to 127.0.0.1 by default (safe localhost-only posture)
 * - Validates Origin header (403 Forbidden for non-localhost unless explicitly whitelisted)
 * - Optional Bearer token authentication (401 Unauthorized) using constant-time compare
 * - POST /mcp -> 200 OK JSON-RPC response, or 202 Accepted for notifications
 * - Supports Mcp-Method / Mcp-Name / Mcp-Protocol-Version headers
 * - GET /health -> server readiness & vault inventory summary
 */

import http from 'node:http';
import crypto from 'node:crypto';
import { McpServer, SERVER_INFO } from './mcp-server.mjs';
import { JSONRPC_ERRORS, makeErrorResponse } from './jsonrpc.mjs';

const MAX_BODY_BYTES = 1024 * 1024; // 1 MB safety cap

/**
 * Constant-time token check preventing timing side-channels.
 * @param {string} provided
 * @param {string} expected
 * @returns {boolean}
 */
function safeTokenMatches(provided, expected) {
  const a = Buffer.from(String(provided || ''), 'utf8');
  const b = Buffer.from(String(expected || ''), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Check whether an Origin header belongs to localhost or an explicit allowlist.
 * Requests without an Origin header (e.g., CLI / native desktop MCP clients) are permitted.
 * @param {string | undefined} originHeader
 * @param {string[]} allowedOrigins
 * @returns {boolean}
 */
export function isOriginAllowed(originHeader, allowedOrigins = []) {
  if (!originHeader) return true;
  if (allowedOrigins.includes('*') || allowedOrigins.includes(originHeader)) {
    return true;
  }
  try {
    const parsed = new URL(originHeader);
    const host = parsed.hostname.toLowerCase();
    return host === '127.0.0.1' || host === 'localhost' || host === '::1' || host === '[::1]';
  } catch {
    return false;
  }
}

/**
 * Send JSON HTTP response cleanly.
 * @param {http.ServerResponse} res
 * @param {number} statusCode
 * @param {unknown} body
 * @param {Record<string, string>} [extraHeaders]
 */
function sendJson(res, statusCode, body, extraHeaders = {}) {
  const text = JSON.stringify(body);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(text);
}

/**
 * Read request body safely up to maxBytes.
 * @param {http.IncomingMessage} req
 * @param {number} maxBytes
 * @returns {Promise<string>}
 */
function readBody(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return;
      total += chunk.length;
      if (total > maxBytes) {
        settled = true;
        const err = new Error('Payload too large');
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (!settled) {
        settled = true;
        resolve(Buffer.concat(chunks).toString('utf8'));
      }
    });

    req.on('error', (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
  });
}

/**
 * Start Streamable HTTP MCP transport on host:port.
 * @param {{
 *   vaultStore: import('../vault/vault-store.mjs').VaultStore,
 *   host?: string,
 *   port?: number,
 *   token?: string | null,
 *   allowedOrigins?: string[]
 * }} options
 */
export async function startHttpTransport(options) {
  const {
    vaultStore,
    host = '127.0.0.1',
    port = 3333,
    token = process.env.BRAND_BRAIN_TOKEN || null,
    allowedOrigins = []
  } = options;

  const mcpServer = new McpServer({ vaultStore });

  const httpServer = http.createServer(async (req, res) => {
    const originHeader = req.headers.origin;
    if (!isOriginAllowed(originHeader, allowedOrigins)) {
      sendJson(res, 403, {
        error: 'Forbidden: untrusted Origin header.',
        origin: originHeader
      });
      return;
    }

    const corsHeaders = originHeader
      ? {
          'Access-Control-Allow-Origin': originHeader,
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization, Mcp-Method, Mcp-Name, Mcp-Protocol-Version',
          Vary: 'Origin'
        }
      : {};

    if (req.method === 'OPTIONS') {
      res.writeHead(204, corsHeaders);
      res.end();
      return;
    }

    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`);

    if (req.method === 'GET' && reqUrl.pathname === '/health') {
      sendJson(
        res,
        200,
        {
          status: 'ok',
          server: SERVER_INFO.name,
          version: SERVER_INFO.version,
          brandsLoaded: vaultStore.brands.size,
          transport: 'streamable-http'
        },
        corsHeaders
      );
      return;
    }

    if (token) {
      const auth = String(req.headers.authorization || '');
      const bearerPrefix = 'Bearer ';
      const provided = auth.startsWith(bearerPrefix) ? auth.slice(bearerPrefix.length).trim() : '';
      if (!provided || !safeTokenMatches(provided, token)) {
        sendJson(
          res,
          401,
          { error: 'Unauthorized: valid Authorization: Bearer <token> header required.' },
          {
            ...corsHeaders,
            'WWW-Authenticate': 'Bearer realm="brand-brain-mcp"'
          }
        );
        return;
      }
    }

    if (reqUrl.pathname === '/mcp' && req.method === 'POST') {
      let rawBody;
      try {
        rawBody = await readBody(req, MAX_BODY_BYTES);
      } catch (err) {
        const status = err.statusCode === 413 ? 413 : 400;
        sendJson(
          res,
          status,
          makeErrorResponse(null, JSONRPC_ERRORS.INVALID_REQUEST, err.message),
          corsHeaders
        );
        return;
      }

      if (!rawBody.trim()) {
        sendJson(
          res,
          400,
          makeErrorResponse(null, JSONRPC_ERRORS.PARSE_ERROR, 'Empty request body.'),
          corsHeaders
        );
        return;
      }

      const rpcResponse = await mcpServer.handleRawPayload(rawBody);
      if (rpcResponse === null) {
        // Pure JSON-RPC notification -> 202 Accepted with empty body
        res.writeHead(202, {
          ...corsHeaders,
          'Cache-Control': 'no-store'
        });
        res.end();
        return;
      }

      const responseHeaders = { ...corsHeaders };
      const reqMcpMethod = req.headers['mcp-method'];
      const reqMcpName = req.headers['mcp-name'];
      if (typeof reqMcpMethod === 'string' && reqMcpMethod.trim()) {
        responseHeaders['Mcp-Method'] = reqMcpMethod.trim();
      }
      if (typeof reqMcpName === 'string' && reqMcpName.trim()) {
        responseHeaders['Mcp-Name'] = reqMcpName.trim();
      }
      responseHeaders['Mcp-Protocol-Version'] = mcpServer.negotiatedVersion;

      sendJson(res, 200, rpcResponse, responseHeaders);
      return;
    }

    sendJson(res, 404, { error: 'Not Found. Use POST /mcp or GET /health.' }, corsHeaders);
  });

  await new Promise((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(port, host, () => {
      httpServer.off('error', reject);
      resolve();
    });
  });

  const addr = httpServer.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : port;
  const baseUrl = `http://${host === '::1' ? '[::1]' : host}:${actualPort}`;

  const close = () =>
    new Promise((resolve) => {
      mcpServer.close();
      vaultStore.close();
      httpServer.close(() => resolve());
    });

  return {
    httpServer,
    mcpServer,
    host,
    port: actualPort,
    baseUrl,
    mcpUrl: `${baseUrl}/mcp`,
    healthUrl: `${baseUrl}/health`,
    close
  };
}
