import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  FEE_COLLECTION_ADDRESSES,
  calculateFeeBreakdown,
  getFeeConfig,
  isValidFeeRecipientForChain,
  parseBps,
} from './fees';

describe('Fee Collection Config & Math', () => {
  const originalEvmDefault = FEE_COLLECTION_ADDRESSES.evmDefault;
  const originalEth = FEE_COLLECTION_ADDRESSES.perChain.ethereum;

  afterEach(() => {
    FEE_COLLECTION_ADDRESSES.evmDefault = originalEvmDefault;
    FEE_COLLECTION_ADDRESSES.perChain.ethereum = originalEth;
    vi.restoreAllMocks();
  });

  it('disables fee collection when no fee wallet address is configured', () => {
    FEE_COLLECTION_ADDRESSES.evmDefault = '';
    FEE_COLLECTION_ADDRESSES.perChain.ethereum = '';

    const cfg = getFeeConfig('ethereum', 'swap');
    expect(cfg.enabled).toBe(false);
    expect(cfg.feeBps).toBe(0);
    expect(cfg.recipient).toBe('');

    const breakdown = calculateFeeBreakdown('1.0', 18, 'ethereum', 'swap');
    expect(breakdown.enabled).toBe(false);
    expect(breakdown.feeAmount).toBe('0');
    expect(breakdown.netAmount).toBe('1.0');
  });

  it('uses evmDefault when configured and computes exact swap fee math', () => {
    const collector = '0x71C7656EC7ab88b098defB751B7401B5f6d8976F';
    FEE_COLLECTION_ADDRESSES.evmDefault = collector;
    FEE_COLLECTION_ADDRESSES.perChain.ethereum = '';

    const breakdown = calculateFeeBreakdown('100', 6, 'arbitrum', 'swap');
    expect(breakdown.enabled).toBe(true);
    expect(breakdown.recipient).toBe(collector);
    // Default swap fee is 30 bps = 0.30% of 100 = 0.30 USDC
    expect(breakdown.feeAmount).toBe('0.3');
    expect(breakdown.netAmount).toBe('99.7');
  });

  it('prefers chain-specific override and skips fee on self-transfer', () => {
    const evmDefault = '0x71C7656EC7ab88b098defB751B7401B5f6d8976F';
    const ethOverride = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045';
    FEE_COLLECTION_ADDRESSES.evmDefault = evmDefault;
    FEE_COLLECTION_ADDRESSES.perChain.ethereum = ethOverride;

    const cfg = getFeeConfig('ethereum', 'swap');
    expect(cfg.enabled).toBe(true);
    expect(cfg.recipient).toBe(ethOverride);

    const selfCfg = getFeeConfig('ethereum', 'swap', ethOverride);
    expect(selfCfg.enabled).toBe(false);
  });

  it('validates chain-specific fee recipient address formats', () => {
    expect(isValidFeeRecipientForChain('0x71C7656EC7ab88b098defB751B7401B5f6d8976F', 'ethereum')).toBe(true);
    expect(isValidFeeRecipientForChain('not-an-address', 'ethereum')).toBe(false);
    expect(isValidFeeRecipientForChain('bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq', 'bitcoin')).toBe(true);
    expect(isValidFeeRecipientForChain('TNPeeaaFB7K9cmo4uQpcU32zGK8G1NYqeL', 'tron')).toBe(true);
    // Zero address must never receive fees (burning user funds).
    expect(isValidFeeRecipientForChain('0x0000000000000000000000000000000000000000', 'ethereum')).toBe(false);
  });

  it('disables fee collection when fee recipient is the zero address', () => {
    FEE_COLLECTION_ADDRESSES.evmDefault = '0x0000000000000000000000000000000000000000';
    FEE_COLLECTION_ADDRESSES.perChain.ethereum = '';
    const cfg = getFeeConfig('ethereum', 'swap');
    expect(cfg.enabled).toBe(false);
    expect(cfg.feeBps).toBe(0);
  });

  it('parses BPS strictly without partial-number coercion', () => {
    expect(parseBps(undefined, 30)).toBe(30);
    expect(parseBps('45', 30)).toBe(45);
    expect(parseBps('30abc', 30)).toBe(0);
    expect(parseBps('1e2', 30)).toBe(0);
    expect(parseBps('-10', 30)).toBe(0);
    expect(parseBps('0', 30)).toBe(0);
    expect(parseBps('999999999999', 30)).toBeLessThanOrEqual(10000);
  });
});
