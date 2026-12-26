// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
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
  parsePositiveAmount,
  getAmountValidationError,
  isZeroAddress,
  addCustomChain,
  getCustomChains,
  safeExplorerTxUrl,
  SWAP_QUOTE_TTL_MS,
  addCustomToken,
  removeCustomToken,
  getAllTokens,
  stakeTokens,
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
    localStorage.clear();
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

  it('matches the BIP-85 BIP39 12-word spec vector and accepts xprv / rejects bad inputs', async () => {
    const master = 'install scatter logic circle pencil average fall shoe quantum disease suspect usage';
    const expected = 'girl mad pet galaxy egg matter matrix prison refuse sense ordinary nose';

    await expect(deriveBIP85Seed(master, 0, 12)).resolves.toBe(expected);
    const xprv = ethers.utils.HDNode.fromMnemonic(master).extendedKey;
    await expect(deriveBIP85Seed(xprv, 0, 12)).resolves.toBe(expected);
    const child24 = await deriveBIP85Seed(master, 0, 24);
    expect(child24.split(' ')).toHaveLength(24);

    await expect(deriveBIP85Seed(master, -1, 12)).rejects.toThrow(/non-negative/);
    await expect(deriveBIP85Seed(master, 0x80000000, 12)).rejects.toThrow(/non-negative/);
    await expect(deriveBIP85Seed('not a mnemonic or key', 0, 12)).rejects.toThrow(/Provide a valid/);
    await expect(deriveBIP85Seed(`${'ab'.repeat(16)}`, 0, 12)).rejects.toThrow(/Provide a valid/);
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
    expect(parseQRCode(`ethereum:${addr}?value=1500000000000000000`)).toEqual({ address: addr, amount: '1.5' });
    // Fractional wei (1.5 wei) is malformed — never guessed as 1.5 whole tokens.
    expect(parseQRCode(`ethereum:${addr}?value=1.5`)).toBeNull();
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

  it('parses EIP-681 value strictly in atomic wei, bounds exponents, and rejects contract-call URIs', () => {
    const addr = '0x71C7656EC7ab88b098defB751B7401B5f6d8976F';

    // EIP-681 `value` is ALWAYS atomic wei, never whole tokens guessed by digit length.
    expect(parseQRCode(`ethereum:${addr}?value=100000`)).toEqual({ address: addr, amount: '0.0000000000001' });
    expect(parseQRCode(`ethereum:${addr}@137?value=100000`)).toEqual({
      address: addr,
      amount: '0.0000000000001',
      chainId: 137,
    });
    expect(parseQRCode(`ethereum:${addr}@1?value=1`)).toEqual({
      address: addr,
      amount: '0.000000000000000001',
      chainId: 1,
    });
    expect(parseQRCode(`ethereum:${addr}?value=1000000000`)?.amount).toBe('0.000000001');
    // Scientific notation that resolves to integer wei is accepted.
    expect(parseQRCode(`ethereum:${addr}@1?value=1.5e18`)?.amount).toBe('1.5');
    // Ambiguous, non-positive, fractional-wei, and unbounded values are rejected.
    expect(parseQRCode(`ethereum:${addr}?value=0`)).toBeNull();
    expect(parseQRCode(`ethereum:${addr}?value=-5`)).toBeNull();
    expect(parseQRCode(`ethereum:${addr}?value=1.5`)).toBeNull();
    expect(parseQRCode(`ethereum:${addr}?amount=1.5`)).toBeNull();
    expect(parseQRCode(`ethereum:${addr}@1?value=1e99999`)).toBeNull();
    // Round-trip with the exact receive-QR format emitted by WalletDashboard.
    const uriValue = ethers.utils.parseUnits('1.5', 18).toString();
    expect(parseQRCode(`ethereum:${addr}@1?value=${uriValue}`)).toEqual({
      address: addr,
      amount: '1.5',
      chainId: 1,
    });
    // Contract-call URIs and malformed chain IDs must never be treated as a plain recipient.
    expect(parseQRCode(`ethereum:${addr}@1/transfer?address=${addr}&uint256=1`)).toBeNull();
    expect(parseQRCode(`ethereum:${addr}@1?address=${addr}&uint256=1`)).toBeNull();
    expect(parseQRCode(`ethereum:${addr}@1?function=transfer`)).toBeNull();
    expect(parseQRCode(`ethereum:${addr}@0`)).toBeNull();
    expect(parseQRCode(`ethereum:${addr}@abc`)).toBeNull();
    expect(parseQRCode('ethereum:not-an-address?value=1')).toBeNull();
  });

  it('strictly validates positive amounts and zero addresses', () => {
    expect(getAmountValidationError('1.5', 18)).toBeNull();
    expect(getAmountValidationError('0.000001', 6)).toBeNull();
    expect(getAmountValidationError('.5', 6)).toBeNull();
    expect(getAmountValidationError('5.', 0)).toBeNull();
    expect(getAmountValidationError('0', 18)).toMatch(/greater than zero/);
    expect(getAmountValidationError('-1', 18)).not.toBeNull();
    expect(getAmountValidationError('1e3', 18)).not.toBeNull();
    expect(getAmountValidationError('abc', 18)).not.toBeNull();
    expect(getAmountValidationError('0.1234567', 6)).toMatch(/decimal places/);
    expect(parsePositiveAmount('5', 0).toString()).toBe('5');

    expect(isZeroAddress(ethers.constants.AddressZero)).toBe(true);
    expect(isZeroAddress('  0x0000000000000000000000000000000000000000 ')).toBe(true);
    expect(isZeroAddress('0x71C7656EC7ab88b098defB751B7401B5f6d8976F')).toBe(false);
    expect(isZeroAddress('')).toBe(false);
  });

  it('keeps every hardcoded 0x address literal in crypto.ts checksummed', () => {
    const source = fs.readFileSync(path.resolve(process.cwd(), 'src/utils/crypto.ts'), 'utf8');
    const literals = source.match(/0x[a-fA-F0-9]{40}/g) || [];
    expect(literals.length).toBeGreaterThan(20);
    for (const literal of literals) {
      expect(() => ethers.utils.getAddress(literal), literal).not.toThrow();
      expect(ethers.utils.getAddress(literal), literal).toBe(literal);
    }
  });

  it('rejects invalid staking requests before any RPC call', async () => {
    const privateKey = `0x${'22'.repeat(32)}`;
    await expect(stakeTokens(privateKey, 'Lido', '0', 'ethereum')).rejects.toThrow(/greater than zero/);
    await expect(stakeTokens(privateKey, 'Lido', 'abc', 'ethereum')).rejects.toThrow(/valid positive amount/);
    await expect(stakeTokens(privateKey, 'Lido', '1', 'polygon')).rejects.toThrow(/verified only for Lido/);
    await expect(stakeTokens(privateKey, 'Unknown', '1', 'ethereum')).rejects.toThrow(/verified only for Lido/);
  });

  it('formats USD values accurately without double multiplying', () => {
    expect(formatUSD(2500, 1)).toBe('$2,500.00');
    expect(formatUSD(2, 1500)).toBe('$3,000.00');
  });
});

describe('Custom token validation', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('validates custom token fields, rejects symbol conflicts, and dedupes by address', () => {
    const tokenA = '0x1111111111111111111111111111111111111111';
    const tokenB = '0x2222222222222222222222222222222222222222';
    addCustomToken('ethereum', { symbol: 'ABC', name: 'ABC Token', address: tokenA, decimals: 0 });

    const added = getAllTokens('ethereum').find((t) => t.address.toLowerCase() === tokenA);
    expect(added?.symbol).toBe('ABC');
    expect(added?.decimals).toBe(0);

    expect(() =>
      addCustomToken('ethereum', { symbol: 'abc', name: 'Other', address: tokenB, decimals: 18 })
    ).toThrow(/already exists/);
    expect(() =>
      addCustomToken('ethereum', { symbol: 'ETH', name: 'Fake Ether', address: tokenB, decimals: 18 })
    ).toThrow(/already exists/);
    expect(() =>
      addCustomToken('ethereum', {
        symbol: 'ZERO',
        name: 'Native',
        address: ethers.constants.AddressZero,
        decimals: 18,
      })
    ).toThrow(/Native asset/);
    expect(() =>
      addCustomToken('ethereum', { symbol: 'BAD', name: 'Bad', address: tokenB, decimals: 18.5 })
    ).toThrow(/integer between 0 and 36/);
    expect(() =>
      addCustomToken('ethereum', { symbol: 'BAD2', name: 'Bad', address: tokenB, decimals: -1 })
    ).toThrow(/integer between 0 and 36/);

    // Re-importing the same address updates metadata without duplicating the token.
    addCustomToken('ethereum', { symbol: 'ABC2', name: 'ABC Token v2', address: tokenA, decimals: 6 });
    const matches = getAllTokens('ethereum').filter((t) => t.address.toLowerCase() === tokenA);
    expect(matches).toHaveLength(1);
    expect(matches[0].decimals).toBe(6);

    removeCustomToken('ethereum', tokenA);
    expect(getAllTokens('ethereum').some((t) => t.address.toLowerCase() === tokenA)).toBe(false);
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

  it('rejects missing or expired confirmed swap quotes offline before any network call', async () => {
    const privateKey = `0x${'11'.repeat(32)}`;
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    await expect(executeSwap(privateKey, 'ETH', 'USDC', '1', 'ethereum')).rejects.toThrow(
      /reviewed swap quote is required/
    );

    const expiredQuote = {
      fromToken: 'ETH',
      toToken: 'USDC',
      fromAmount: '1',
      netSwapAmount: '1',
      feeAmount: '0',
      feePercent: '0%',
      feeRecipient: '',
      toAmount: '2000',
      minReceived: '1980',
      minReceivedWei: ethers.utils.parseUnits('1980', 6).toString(),
      priceImpact: null,
      route: ['ETH', 'USDC'],
      estimatedGas: null,
      createdAt: Date.now() - SWAP_QUOTE_TTL_MS - 1000,
      engine: 'v2' as const,
    };
    await expect(executeSwap(privateKey, 'ETH', 'USDC', '1', 'ethereum', false, 100, expiredQuote)).rejects.toThrow(
      /expired/
    );
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

describe('Custom chain & explorer link hardening', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('never defaults Chain ID to 1 and rejects insecure RPC/explorer URLs', () => {
    const base = { name: 'TestNet', symbol: 'TST', rpcUrl: 'https://rpc.testnet.example', chainId: 12345, explorer: 'https://scan.example', decimals: 18, isCustom: true };

    expect(() => addCustomChain({ ...base, chainId: 0 })).toThrow(/positive integer/);
    expect(() => addCustomChain({ ...base, chainId: '' as unknown as number })).toThrow(/positive integer/);
    expect(() => addCustomChain({ ...base, chainId: undefined as unknown as number })).toThrow(/positive integer/);
    expect(() => addCustomChain({ ...base, rpcUrl: 'http://rpc.testnet.example' })).toThrow(/https/);
    expect(() => addCustomChain({ ...base, rpcUrl: 'https://user:pass@rpc.testnet.example' })).toThrow(/credentials/);
    expect(() => addCustomChain({ ...base, explorer: 'javascript:alert(1)' })).toThrow(/https/);

    const added = addCustomChain(base);
    expect(added.chainId).toBe(12345);
    expect(Object.values(getCustomChains()).some((c) => c.chainId === 12345)).toBe(true);

    // Duplicate name must throw rather than silently ignore.
    expect(() => addCustomChain({ ...base, chainId: 54321 })).toThrow(/already exists/);
  });

  it('drops tampered persisted custom chains and blocks javascript: explorer links', () => {
    localStorage.setItem(
      'custom_chains',
      JSON.stringify({
        custom_evil: { name: 'Evil', symbol: 'EVL', rpcUrl: 'https://evil.example', chainId: 1, explorer: 'javascript:alert(1)', decimals: 18, isEvm: true, isCustom: true },
        custom_http: { name: 'Http', symbol: 'HTP', rpcUrl: 'http://rpc.example', chainId: 5, explorer: 'https://ok.example', decimals: 18, isEvm: true, isCustom: true },
      })
    );
    // Any key constant used by getCustomChains must yield zero valid chains here.
    expect(Object.keys(getCustomChains())).toHaveLength(0);

    const hash = `0x${'ab'.repeat(32)}`;
    expect(safeExplorerTxUrl('https://etherscan.io', hash)).toBe(`https://etherscan.io/tx/${hash}`);
    expect(safeExplorerTxUrl('javascript:alert(1)', hash)).toBeNull();
    expect(safeExplorerTxUrl('http://etherscan.io', hash)).toBeNull();
    expect(safeExplorerTxUrl('https://etherscan.io', '0x123')).toBeNull();
  });
});
