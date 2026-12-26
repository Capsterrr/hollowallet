import { describe, it, expect } from 'vitest';
import { isAllowedHost, isAllowedRpcPayload } from './index.js';

describe('Server Proxy Allowlist & RPC Validation', () => {
  it('blocks private/loopback SSRF targets and unallowlisted domains', () => {
    expect(isAllowedHost('http://localhost:8545')).toBe(false);
    expect(isAllowedHost('http://127.0.0.1:9050')).toBe(false);
    expect(isAllowedHost('http://169.254.169.254/latest/meta-data/')).toBe(false);
    expect(isAllowedHost('https://[::1]/rpc')).toBe(false);
    expect(isAllowedHost('https://[fd00::1]/rpc')).toBe(false);
    expect(isAllowedHost('https://evil-attacker.example/rpc')).toBe(false);
    // Plain HTTP is rejected so proxied queries cannot be downgraded in transit.
    expect(isAllowedHost('http://eth.llamarpc.com')).toBe(false);
  });

  it('allows configured RPC, explorer, and price hosts', () => {
    expect(isAllowedHost('https://eth.llamarpc.com')).toBe(true);
    expect(isAllowedHost('https://api.etherscan.io/v2/api')).toBe(true);
    expect(isAllowedHost('https://api.coingecko.com/api/v3/simple/price')).toBe(true);
    expect(isAllowedHost('https://evil-eth.llamarpc.com.attacker.example/rpc')).toBe(false);
  });

  it('validates JSON-RPC 2.0 payloads including signed tx broadcast', () => {
    expect(isAllowedRpcPayload({ jsonrpc: '2.0', id: 1, method: 'eth_getBalance', params: [] })).toBe(true);
    expect(isAllowedRpcPayload({ jsonrpc: '2.0', id: 2, method: 'eth_sendRawTransaction', params: ['0x01'] })).toBe(true);
    expect(isAllowedRpcPayload({ jsonrpc: '2.0', id: 3, method: 'debug_traceTransaction', params: [] })).toBe(false);
    expect(isAllowedRpcPayload({ method: 'eth_getBalance' })).toBe(false);
  });

  it('bounds batch sizes and validates params and id types', () => {
    const call = { jsonrpc: '2.0', id: 1, method: 'eth_getBalance', params: [] };
    expect(isAllowedRpcPayload([])).toBe(false);
    expect(isAllowedRpcPayload(Array.from({ length: 10 }, (_, i) => ({ ...call, id: i })))).toBe(true);
    expect(isAllowedRpcPayload(Array.from({ length: 11 }, (_, i) => ({ ...call, id: i })))).toBe(false);
    expect(isAllowedRpcPayload([call, { ...call, method: 'debug_traceBlock' }])).toBe(false);
    expect(isAllowedRpcPayload([null])).toBe(false);
    expect(isAllowedRpcPayload([[call]])).toBe(false);
    expect(isAllowedRpcPayload({ ...call, params: 'not-array-or-object' })).toBe(false);
    expect(isAllowedRpcPayload({ ...call, params: 42 })).toBe(false);
    expect(isAllowedRpcPayload({ ...call, id: { malicious: true } })).toBe(false);
    expect(isAllowedRpcPayload({ ...call, id: 'req-1' })).toBe(true);
    expect(isAllowedRpcPayload({ ...call, params: { block: 'latest' } })).toBe(true);
  });
});
