import { describe, it, expect, beforeEach } from 'vitest';
import { ethers } from 'ethers';
import {
  hashPin,
  verifyPin,
  encryptWallet,
  decryptWallet,
  setSessionPin,
  getSessionPin,
  clearSessionPin,
  generateMnemonic,
  walletFromMnemonic,
  walletFromPrivateKey,
  deriveBIP85Seed,
  splitMnemonic,
  reconstructMnemonic,
  validateAddress,
  parseQRCode,
  formatUSD,
  getSwapEngine,
  getSwapQuote,
  executeSwap,
  V2_ROUTERS,
  V3_ROUTERS,
  V3_QUOTERS,
  TRADER_JOE_ROUTERS,
  WRAPPED_NATIVE,
  SWAP_ROUTERS,
  SUPPORTED_SWAP_CHAINS,
} from './crypto';

describe('Cryptographic & Wallet Utility Functions', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('hashes and verifies a PIN with random salt', async () => {
    const pin = '123456';
    const hash1 = await hashPin(pin);
    const hash2 = await hashPin(pin);

    expect(hash1).toContain(':');
    expect(hash1).not.toBe(hash2);
    expect(await verifyPin(pin, hash1)).toBe(true);
    expect(await verifyPin(pin, hash2)).toBe(true);
    expect(await verifyPin('654321', hash1)).toBe(false);
    expect(await verifyPin('123456', 'corrupted:hash')).toBe(false);
  });

  it('encrypts and decrypts wallet payloads with AES-GCM', async () => {
    const payload = JSON.stringify([{ id: 'w1', address: '0x123' }]);
    const encrypted = await encryptWallet(payload, '998877');
    expect(encrypted).not.toContain('0x123');

    const decrypted = await decryptWallet(encrypted, '998877');
    expect(decrypted).toBe(payload);

    await expect(decryptWallet(encrypted, '000000')).rejects.toThrow();
  });

  it('stores and verifies scrambled session PIN', () => {
    setSessionPin('4321');
    expect(getSessionPin()).toBe('4321');
    clearSessionPin();
    expect(getSessionPin()).toBeNull();
  });

  it('generates valid 12 and 24-word mnemonics and EVM wallets', () => {
    const mnemonic12 = generateMnemonic(12);
    expect(mnemonic12.split(' ').length).toBe(12);

    const mnemonic24 = generateMnemonic(24);
    expect(mnemonic24.split(' ').length).toBe(24);

    const mnemonic = 'test test test test test test test test test test test junk';
    const wallet = walletFromMnemonic(mnemonic, 'Test Wallet');
    expect(wallet.name).toBe('Test Wallet');
    expect(wallet.mnemonic).toBe(mnemonic);
    expect(wallet.address).toMatch(/^0x[a-fA-F0-9]{40}$/);
    expect(wallet.privateKey).toMatch(/^0x[a-fA-F0-9]{64}$/);

    const pkWallet = walletFromPrivateKey(wallet.privateKey, 'PK Wallet');
    expect(pkWallet.address).toBe(wallet.address);
  });

  it('derives deterministic standard BIP-85 child seeds', async () => {
    const mnemonic = 'test test test test test test test test test test test junk';
    const child0a = await deriveBIP85Seed(mnemonic, 0, 12);
    const child0b = await deriveBIP85Seed(mnemonic, 0, 12);
    const child1 = await deriveBIP85Seed(mnemonic, 1, 12);

    expect(child0a).toBe(child0b);
    expect(child0a).not.toBe(child1);
    expect(child0a.split(' ').length).toBe(12);
  });

  it('performs Shamir Secret Sharing split and reconstruction safely', () => {
    const mnemonic = 'test test test test test test test test test test test junk';
    const shares = splitMnemonic(mnemonic, 2, 3);
    expect(shares.length).toBe(3);

    expect(reconstructMnemonic([shares[0], shares[1]])).toBe(mnemonic);
    expect(reconstructMnemonic([shares[1], shares[2]])).toBe(mnemonic);
    expect(() => reconstructMnemonic([shares[0], shares[0]])).toThrow();
  });

  it('validates EVM addresses and parses EIP-681 QR URIs', () => {
    const addr = '0x71C7656EC7ab88b098defB751B7401B5f6d8976F';
    expect(validateAddress(addr)).toBe(true);
    expect(validateAddress('0xInvalidAddress')).toBe(false);

    expect(parseQRCode(addr)).toEqual({ address: addr });
    expect(parseQRCode(`ethereum:${addr}?value=1.5`)).toEqual({ address: addr, amount: '1.5' });
    expect(parseQRCode(`ethereum:${addr}@137?value=1500000000000000000`)).toEqual({
      address: addr,
      amount: '1.5',
      chainId: 137,
    });
    expect(parseQRCode(`ethereum:${addr}@1?value=2.014e18`)).toEqual({
      address: addr,
      amount: '2.014',
      chainId: 1,
    });
    expect(parseQRCode('invalid-qr')).toBeNull();
  });

  it('formats USD values accurately without double multiplying', () => {
    expect(formatUSD(2500, 1)).toBe('$2,500.00');
    expect(formatUSD(2, 1500)).toBe('$3,000.00');
  });
});

describe('Multi-engine swap routing configuration', () => {
  it('configures a valid, checksummed router and wrapped native token for all supported chains', () => {
    const expectedChains = ['ethereum', 'bsc', 'polygon', 'arbitrum', 'optimism', 'avalanche', 'base'];
    expect([...SUPPORTED_SWAP_CHAINS].sort()).toEqual([...expectedChains].sort());
    expect(SUPPORTED_SWAP_CHAINS).not.toContain('solana');

    for (const chain of expectedChains) {
      expect(SWAP_ROUTERS[chain]).toBeTruthy();
      expect(WRAPPED_NATIVE[chain]).toBeTruthy();
      expect(ethers.utils.getAddress(SWAP_ROUTERS[chain])).toBe(SWAP_ROUTERS[chain]);
      expect(ethers.utils.getAddress(WRAPPED_NATIVE[chain])).toBe(WRAPPED_NATIVE[chain]);
    }

    for (const address of [...Object.values(V2_ROUTERS), ...Object.values(V3_ROUTERS), ...Object.values(V3_QUOTERS), ...Object.values(TRADER_JOE_ROUTERS)]) {
      expect(() => ethers.utils.getAddress(address)).not.toThrow();
      expect(ethers.utils.getAddress(address)).toBe(address);
    }
  });

  it('selects the correct swap engine per chain', () => {
    expect(getSwapEngine('ethereum')).toBe('v2');
    expect(getSwapEngine('bsc')).toBe('v2');
    expect(getSwapEngine('polygon')).toBe('v2');
    expect(getSwapEngine('base')).toBe('v2');
    expect(getSwapEngine('arbitrum')).toBe('v3');
    expect(getSwapEngine('optimism')).toBe('v3');
    expect(getSwapEngine('avalanche')).toBe('traderjoe');
    expect(getSwapEngine('solana')).toBeNull();
  });

  it('rejects invalid or unsupported quotes without touching the network', async () => {
    await expect(getSwapQuote('ETH', 'ETH', '1', 'ethereum')).resolves.toBeNull();
    await expect(getSwapQuote('ETH', 'USDC', '0', 'ethereum')).resolves.toBeNull();
    await expect(getSwapQuote('ETH', 'USDC', 'abc', 'ethereum')).resolves.toBeNull();
    await expect(getSwapQuote('ETH', 'USDC', '1', 'solana')).resolves.toBeNull();
  });

  it('rejects invalid swap execution requests before any RPC call', async () => {
    const privateKey = `0x${'11'.repeat(32)}`;

    await expect(executeSwap(privateKey, 'ETH', 'ETH', '1', 'ethereum')).rejects.toThrow(
      'Cannot swap a token for itself'
    );
    await expect(executeSwap(privateKey, 'ETH', 'USDC', '1', 'solana')).rejects.toThrow(
      /Swaps are currently supported/
    );
    await expect(executeSwap(privateKey, 'ETH', 'WETH', '1', 'ethereum')).rejects.toThrow(
      /Wrapping or unwrapping/
    );
  });
});
