/**
 * Core Model Context Protocol (MCP) JSON-RPC 2.0 Dispatcher.
 * Supports:
 *   - Handshake-based revisions: 2024-11-05, 2025-03-26, 2025-06-18, 2025-11-25
 *   - 2026-07-28 stateless discovery (`server/discover`) + stateless direct calls
 *   - Full tools/*, resources/*, prompts/*, completion/complete, ping, logging/setLevel
 */

import {
  JSONRPC_ERRORS,
  JsonRpcError,
  validateJsonRpcMessage,
  parseJsonRpcPayload,
  makeResultResponse,
  makeErrorResponse,
  makeNotification
} from './jsonrpc.mjs';
import { TOOL_DEFINITIONS, executeToolCall } from '../mcp/tools-registry.mjs';
import {
  listResources,
  listResourceTemplates,
  readResource,
  parseBrandUri
} from '../mcp/resources-registry.mjs';
import { listPrompts, getPrompt } from '../mcp/prompts-registry.mjs';
import { handleCompletion } from '../mcp/completions-registry.mjs';

export const SERVER_INFO = {
  name: 'brand-brain-mcp',
  version: '1.0.0'
};

export const SUPPORTED_VERSIONS = [
  '2026-07-28',
  '2025-11-25',
  '2025-06-18',
  '2025-03-26',
  '2024-11-05'
];

export const HANDSHAKE_DEFAULT_VERSION = '2025-11-25';

export const SERVER_INSTRUCTIONS = [
  'brand-brain-mcp is the authoritative multi-brand Truth Vault for verified brand voice, ICPs, pricing, legal constraints, and cross-repo competitive memory.',
  'Always call get_brand_profile or read brand://{slug}/full-brief before drafting copy.',
  'Never invent statistics, customer quotes, or guarantees: resolve [INSERT: ...] tags via resolve_insert_slots and verify finished drafts with check_brand_compliance.'
].join(' ');

export const SERVER_CAPABILITIES = {
  tools: { listChanged: true },
  resources: { subscribe: true, listChanged: true },
  prompts: { listChanged: true },
  completions: {},
  logging: {}
};

const VALID_LOG_LEVELS = new Set([
  'debug',
  'info',
  'notice',
  'warning',
  'error',
  'critical',
  'alert',
  'emergency'
]);

export class McpServer {
  /**
   * @param {{ vaultStore: import('../vault/vault-store.mjs').VaultStore, onNotify?: (msg: object) => void }} options
   */
  constructor(options) {
    this.vaultStore = options.vaultStore;
    this.onNotify = typeof options.onNotify === 'function' ? options.onNotify : () => {};
    this.initialized = false;
    this.negotiatedVersion = HANDSHAKE_DEFAULT_VERSION;
    this.logLevel = 'info';
    /** @type {Set<string>} */
    this.subscribedUris = new Set();

    this._onBrandUpdated = ({ uris, section }) => {
      if (section === 'index') {
        this.onNotify(makeNotification('notifications/resources/list_changed'));
      }
      for (const uri of uris || []) {
        if (this.subscribedUris.has(uri)) {
          this.onNotify(makeNotification('notifications/resources/updated', { uri }));
        }
      }
    };

    this.vaultStore.on('brand-updated', this._onBrandUpdated);
  }

  /**
   * Close listeners cleanly.
   */
  close() {
    this.vaultStore.off('brand-updated', this._onBrandUpdated);
  }

  /**
   * Build server discovery metadata shared between initialize and server/discover.
   */
  getCapabilitiesDescriptor() {
    return {
      capabilities: SERVER_CAPABILITIES,
      serverInfo: SERVER_INFO,
      instructions: SERVER_INSTRUCTIONS
    };
  }

  /**
   * Dispatch a single validated JSON-RPC method invocation.
   * @param {string} method
   * @param {any} params
   */
  async dispatchMethod(method, params) {
    switch (method) {
      case 'initialize': {
        const requested = typeof params?.protocolVersion === 'string' ? params.protocolVersion : '';
        const negotiated = SUPPORTED_VERSIONS.includes(requested)
          ? requested
          : HANDSHAKE_DEFAULT_VERSION;
        this.negotiatedVersion = negotiated;
        return {
          protocolVersion: negotiated,
          ...this.getCapabilitiesDescriptor()
        };
      }

      case 'server/discover': {
        return {
          supportedVersions: SUPPORTED_VERSIONS,
          ...this.getCapabilitiesDescriptor(),
          ttlMs: 30000,
          cacheScope: 'client'
        };
      }

      case 'notifications/initialized':
      case 'notifications/cancelled':
      case 'notifications/roots/list_changed':
        return undefined;

      case 'ping':
        return {};

      case 'logging/setLevel': {
        const level = params?.level;
        if (typeof level !== 'string' || !VALID_LOG_LEVELS.has(level)) {
          throw new JsonRpcError(
            JSONRPC_ERRORS.INVALID_PARAMS,
            `Invalid logging level "${String(level)}".`
          );
        }
        this.logLevel = level;
        return {};
      }

      case 'tools/list':
        return { tools: TOOL_DEFINITIONS };

      case 'tools/call': {
        if (!params || typeof params.name !== 'string' || !params.name.trim()) {
          throw new JsonRpcError(
            JSONRPC_ERRORS.INVALID_PARAMS,
            'tools/call requires a non-empty string "name" parameter.'
          );
        }
        return executeToolCall(this.vaultStore, params.name.trim(), params.arguments ?? {});
      }

      case 'resources/list':
        return listResources(this.vaultStore);

      case 'resources/templates/list':
        return listResourceTemplates();

      case 'resources/read': {
        if (!params || typeof params.uri !== 'string' || !params.uri.trim()) {
          throw new JsonRpcError(
            JSONRPC_ERRORS.INVALID_PARAMS,
            'resources/read requires a non-empty string "uri" parameter.'
          );
        }
        return readResource(this.vaultStore, params.uri.trim());
      }

      case 'resources/subscribe': {
        if (!params || typeof params.uri !== 'string' || !params.uri.trim()) {
          throw new JsonRpcError(
            JSONRPC_ERRORS.INVALID_PARAMS,
            'resources/subscribe requires a non-empty string "uri" parameter.'
          );
        }
        const uri = params.uri.trim();
        parseBrandUri(uri);
        this.subscribedUris.add(uri);
        return {};
      }

      case 'resources/unsubscribe': {
        if (!params || typeof params.uri !== 'string' || !params.uri.trim()) {
          throw new JsonRpcError(
            JSONRPC_ERRORS.INVALID_PARAMS,
            'resources/unsubscribe requires a non-empty string "uri" parameter.'
          );
        }
        this.subscribedUris.delete(params.uri.trim());
        return {};
      }

      case 'prompts/list':
        return listPrompts();

      case 'prompts/get': {
        if (!params || typeof params.name !== 'string' || !params.name.trim()) {
          throw new JsonRpcError(
            JSONRPC_ERRORS.INVALID_PARAMS,
            'prompts/get requires a non-empty string "name" parameter.'
          );
        }
        return getPrompt(this.vaultStore, params.name.trim(), params.arguments ?? {});
      }

      case 'completion/complete':
        return handleCompletion(this.vaultStore, params);

      default:
        throw new JsonRpcError(
          JSONRPC_ERRORS.METHOD_NOT_FOUND,
          `Method not found: "${method}".`
        );
    }
  }

  /**
   * Handle one parsed JSON-RPC message object; returns response object or null for notifications.
   * @param {unknown} rawMessage
   * @returns {Promise<object | null>}
   */
  async handleMessage(rawMessage) {
    const validated = validateJsonRpcMessage(rawMessage);
    if (!validated.valid) {
      return makeErrorResponse(validated.id, validated.error.code, validated.error.message);
    }

    if (validated.method === 'notifications/initialized') {
      this.initialized = true;
    }

    // Notifications receive zero response per JSON-RPC 2.0 spec
    if (validated.isNotification) {
      try {
        await this.dispatchMethod(validated.method, validated.params);
      } catch (err) {
        if (this.logLevel === 'debug') {
          process.stderr.write(`[brand-brain-mcp] Notification error: ${err.message}\n`);
        }
      }
      return null;
    }

    try {
      const result = await this.dispatchMethod(validated.method, validated.params);
      return makeResultResponse(validated.id, result ?? {});
    } catch (err) {
      const code =
        typeof err?.code === 'number' && err.code <= -32000 && err.code >= -32768
          ? err.code
          : JSONRPC_ERRORS.INTERNAL_ERROR;
      const data = err?.details ? { details: err.details } : undefined;
      return makeErrorResponse(
        validated.id,
        code,
        err?.message || 'Internal server error',
        data
      );
    }
  }

  /**
   * Parse and process a raw JSON-RPC 2.0 string (single or batch).
   * Returns null if only notifications were sent, otherwise a JSON-RPC object or batch array.
   * @param {string} rawText
   * @returns {Promise<object | object[] | null>}
   */
  async handleRawPayload(rawText) {
    let parsed;
    try {
      parsed = parseJsonRpcPayload(rawText);
    } catch (err) {
      return makeErrorResponse(
        null,
        err.code || JSONRPC_ERRORS.PARSE_ERROR,
        err.message
      );
    }

    if (!parsed.isBatch) {
      return this.handleMessage(parsed.items[0]);
    }

    const responses = [];
    for (const item of parsed.items) {
      const res = await this.handleMessage(item);
      if (res !== null) {
        responses.push(res);
      }
    }
    return responses.length > 0 ? responses : null;
  }
}
