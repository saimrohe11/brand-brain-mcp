/**
 * MCP Autocompletion Registry (`completion/complete`).
 * Provides fast prefix completions for brand slugs, resource sections,
 * ICP IDs, proof categories, competitor domains, and CRO channels.
 */

import { PROOF_TYPES } from '../vault/schema-validator.mjs';
import { RESOURCE_SECTIONS } from './resources-registry.mjs';
import { JSONRPC_ERRORS, JsonRpcError } from '../protocol/jsonrpc.mjs';

const CHANNELS = [
  'landing-page',
  'pricing-page',
  'ecommerce-pdp',
  'paid-ads',
  'email-sequence'
];

/**
 * Filter candidate strings by case-insensitive prefix, capping at 20 items.
 * @param {string[]} candidates
 * @param {string} prefix
 */
function matchPrefix(candidates, prefix = '') {
  const cleanPrefix = String(prefix || '').toLowerCase();
  const unique = Array.from(new Set(candidates)).sort((a, b) => a.localeCompare(b));
  const matched = unique.filter((v) => v.toLowerCase().startsWith(cleanPrefix));
  const values = matched.slice(0, 20);
  return {
    completion: {
      values,
      total: matched.length,
      hasMore: matched.length > values.length
    }
  };
}

/**
 * Execute an MCP `completion/complete` lookup.
 * @param {import('../vault/vault-store.mjs').VaultStore} vaultStore
 * @param {object} params
 */
export function handleCompletion(vaultStore, params) {
  if (!params || typeof params !== 'object' || !params.ref || !params.argument) {
    throw new JsonRpcError(
      JSONRPC_ERRORS.INVALID_PARAMS,
      'completion/complete requires ref and argument objects.'
    );
  }

  const argName = String(params.argument.name || '').trim();
  const argValue = String(params.argument.value ?? '');
  const contextArgs = params.context?.arguments || {};

  if (!argName) {
    throw new JsonRpcError(JSONRPC_ERRORS.INVALID_PARAMS, 'completion argument.name is required.');
  }

  if (argName === 'brand' || argName === 'slug') {
    const slugs = vaultStore.listBrands().map((b) => b.slug);
    return matchPrefix(slugs, argValue);
  }

  if (argName === 'section') {
    return matchPrefix(RESOURCE_SECTIONS, argValue);
  }

  if (argName === 'channel') {
    return matchPrefix(CHANNELS, argValue);
  }

  if (argName === 'type' || argName === 'category' || argName === 'proofCategory') {
    return matchPrefix(Array.from(PROOF_TYPES), argValue);
  }

  if (argName === 'icpId') {
    const targetSlug = contextArgs.brand || contextArgs.slug;
    let ids = [];
    if (targetSlug && vaultStore.brands.has(targetSlug)) {
      ids = vaultStore.getBrand(targetSlug).icps.map((i) => i.id);
    } else {
      for (const b of vaultStore.brands.values()) {
        ids.push(...b.icps.map((i) => i.id));
      }
    }
    return matchPrefix(ids, argValue);
  }

  if (argName === 'competitorDomain') {
    const targetSlug = contextArgs.brand || contextArgs.slug;
    const domains = [];
    if (targetSlug && vaultStore.brands.has(targetSlug)) {
      const b = vaultStore.getBrand(targetSlug);
      domains.push(...(b.ecosystem?.competitors || []).map((c) => c.domain));
    } else {
      for (const b of vaultStore.brands.values()) {
        domains.push(...(b.ecosystem?.competitors || []).map((c) => c.domain));
      }
    }
    return matchPrefix(domains, argValue);
  }

  return matchPrefix([], argValue);
}
