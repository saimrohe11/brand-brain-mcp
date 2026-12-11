/**
 * Strict JSON-RPC 2.0 parser, validator, and message builders.
 * Implements exact JSON-RPC 2.0 error codes (-32700 through -32603).
 */

export const JSONRPC_ERRORS = {
  PARSE_ERROR: -32700,
  INVALID_REQUEST: -32600,
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS: -32602,
  INTERNAL_ERROR: -32603
};

export class JsonRpcError extends Error {
  /**
   * @param {number} code
   * @param {string} message
   * @param {unknown} [data]
   */
  constructor(code, message, data = undefined) {
    super(message);
    this.name = 'JsonRpcError';
    this.code = code;
    this.data = data;
  }
}

/**
 * Validate a single parsed JSON-RPC 2.0 message object.
 * @param {unknown} msg
 * @returns {{ valid: true, isNotification: boolean, id: string|number|null|undefined, method: string, params: any } | { valid: false, id: any, error: { code: number, message: string } }}
 */
export function validateJsonRpcMessage(msg) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
    return {
      valid: false,
      id: null,
      error: { code: JSONRPC_ERRORS.INVALID_REQUEST, message: 'Invalid Request: message must be an object.' }
    };
  }

  const hasId = Object.prototype.hasOwnProperty.call(msg, 'id');
  const id = hasId ? msg.id : undefined;

  if (hasId && id !== null && typeof id !== 'string' && (typeof id !== 'number' || !Number.isFinite(id))) {
    return {
      valid: false,
      id: null,
      error: {
        code: JSONRPC_ERRORS.INVALID_REQUEST,
        message: 'Invalid Request: id must be a string, finite number, or null.'
      }
    };
  }

  if (msg.jsonrpc !== '2.0') {
    return {
      valid: false,
      id: hasId ? id : null,
      error: {
        code: JSONRPC_ERRORS.INVALID_REQUEST,
        message: 'Invalid Request: jsonrpc must equal "2.0".'
      }
    };
  }

  if (typeof msg.method !== 'string' || msg.method.trim().length === 0) {
    return {
      valid: false,
      id: hasId ? id : null,
      error: {
        code: JSONRPC_ERRORS.INVALID_REQUEST,
        message: 'Invalid Request: method must be a non-empty string.'
      }
    };
  }

  if (
    msg.params !== undefined &&
    (typeof msg.params !== 'object' || msg.params === null)
  ) {
    return {
      valid: false,
      id: hasId ? id : null,
      error: {
        code: JSONRPC_ERRORS.INVALID_PARAMS,
        message: 'Invalid params: params must be an object or array when provided.'
      }
    };
  }

  return {
    valid: true,
    isNotification: !hasId || id === undefined,
    id,
    method: msg.method,
    params: msg.params ?? {}
  };
}

/**
 * Parse raw UTF-8 JSON-RPC payload string into single or batch frames.
 * @param {string} raw
 * @returns {{ isBatch: boolean, items: unknown[] }}
 */
export function parseJsonRpcPayload(raw) {
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new JsonRpcError(JSONRPC_ERRORS.PARSE_ERROR, `Parse error: ${err.message}`);
  }

  if (Array.isArray(parsed)) {
    if (parsed.length === 0) {
      throw new JsonRpcError(
        JSONRPC_ERRORS.INVALID_REQUEST,
        'Invalid Request: empty JSON-RPC batch array.'
      );
    }
    return { isBatch: true, items: parsed };
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new JsonRpcError(
      JSONRPC_ERRORS.INVALID_REQUEST,
      'Invalid Request: payload must be a JSON object or non-empty array.'
    );
  }

  return { isBatch: false, items: [parsed] };
}

/**
 * Build a JSON-RPC 2.0 success response object.
 * @param {string|number|null} id
 * @param {unknown} result
 */
export function makeResultResponse(id, result) {
  return {
    jsonrpc: '2.0',
    id,
    result
  };
}

/**
 * Build a JSON-RPC 2.0 error response object.
 * @param {string|number|null} id
 * @param {number} code
 * @param {string} message
 * @param {unknown} [data]
 */
export function makeErrorResponse(id, code, message, data = undefined) {
  const errObj = { code, message };
  if (data !== undefined) {
    errObj.data = data;
  }
  return {
    jsonrpc: '2.0',
    id: id ?? null,
    error: errObj
  };
}

/**
 * Build a JSON-RPC 2.0 notification object.
 * @param {string} method
 * @param {unknown} [params]
 */
export function makeNotification(method, params = undefined) {
  const msg = { jsonrpc: '2.0', method };
  if (params !== undefined) msg.params = params;
  return msg;
}
