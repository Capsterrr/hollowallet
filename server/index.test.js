import { describe, it, expect } from 'vitest';
import { isAllowedHost, isAllowedRpcPayload } from './index.js';

describe('Server Proxy Allowlist & RPC Validation', () => {
  it('blocks private/loopback SSRF targets and unallowlisted domains', () => {
    expect(isAllowedHost('http://localhost:8545')).toBe(false);
    expect(isAllowedHost('http://127.0.0.1:9050')).toBe(false);
    expect(isAllowedHost('http://169.254.169.254/latest/meta-data/')).toBe(false);
    expect(isAllowedHost('https://evil-attacker.example/rpc')).toBe(false);
  });

  it('allows configured RPC, explorer, and price hosts', () => {
    expect(isAllowedHost('https://eth.llamarpc.com')).toBe(true);
    expect(isAllowedHost('https://api.etherscan.io/v2/api')).toBe(true);
    expect(isAllowedHost('https://api.coingecko.com/api/v3/simple/price')).toBe(true);
  });

  it('validates JSON-RPC 2.0 payloads including signed tx broadcast', () => {
    expect(isAllowedRpcPayload({ jsonrpc: '2.0', id: 1, method: 'eth_getBalance', params: [] })).toBe(true);
    expect(isAllowedRpcPayload({ jsonrpc: '2.0', id: 2, method: 'eth_sendRawTransaction', params: ['0x01'] })).toBe(true);
    expect(isAllowedRpcPayload({ jsonrpc: '2.0', id: 3, method: 'debug_traceTransaction', params: [] })).toBe(false);
    expect(isAllowedRpcPayload({ method: 'eth_getBalance' })).toBe(false);
  });
});
