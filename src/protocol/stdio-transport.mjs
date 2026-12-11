/**
 * Strict Newline-Delimited JSON-RPC 2.0 STDIO Transport.
 * Protocol Hygiene: NOTHING except valid single-line JSON-RPC 2.0 frames
 * is ever written to stdout. All diagnostics/logs go strictly to stderr.
 */

import { McpServer } from './mcp-server.mjs';

/**
 * Start the MCP stdio server over readable/writable streams (default process.stdin / process.stdout).
 * @param {{
 *   vaultStore: import('../vault/vault-store.mjs').VaultStore,
 *   stdin?: NodeJS.ReadableStream,
 *   stdout?: NodeJS.WritableStream,
 *   stderr?: NodeJS.WritableStream,
 *   onClose?: () => void
 * }} options
 */
export function startStdioTransport(options) {
  const {
    vaultStore,
    stdin = process.stdin,
    stdout = process.stdout,
    stderr = process.stderr,
    onClose = () => {}
  } = options;

  const writeFrame = (obj) => {
    if (!obj || stdout.destroyed) return;
    stdout.write(`${JSON.stringify(obj)}\n`);
  };

  const server = new McpServer({
    vaultStore,
    onNotify: writeFrame
  });

  let buffer = '';
  let closed = false;
  let chain = Promise.resolve();

  const processLine = (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    chain = chain
      .then(async () => {
        const response = await server.handleRawPayload(trimmed);
        if (response !== null) {
          writeFrame(response);
        }
      })
      .catch((err) => {
        stderr.write(`[brand-brain-mcp] Fatal stdio dispatch error: ${err.message}\n`);
      });
  };

  const onData = (chunk) => {
    buffer += typeof chunk === 'string' ? chunk : chunk.toString('utf8');
    let newlineIdx;
    while ((newlineIdx = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, newlineIdx);
      buffer = buffer.slice(newlineIdx + 1);
      processLine(line);
    }
  };

  const shutdown = async () => {
    if (closed) return;
    closed = true;
    await chain;
    stdin.off('data', onData);
    stdin.off('end', onEnd);
    server.close();
    vaultStore.close();
    onClose();
  };

  const onEnd = () => {
    if (buffer.trim()) {
      processLine(buffer);
      buffer = '';
    }
    shutdown();
  };

  stdin.setEncoding('utf8');
  stdin.on('data', onData);
  stdin.on('end', onEnd);
  stdin.resume();

  return {
    server,
    close: shutdown
  };
}
