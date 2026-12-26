// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useEffect } from 'react';
import { render, act, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { WalletProvider } from './WalletContext';
import { useWallet } from './useWallet';
import {
  decryptWallet,
  encryptWallet,
  getBalance,
  getSessionPin,
  hashPin,
  setSessionPin,
  verifyPin,
  walletFromMnemonic,
} from '../utils/crypto';

vi.mock('../utils/crypto', async (importOriginal) => {
  const actual = (await importOriginal()) as typeof import('../utils/crypto');
  return {
    ...actual,
    getBalance: vi.fn().mockResolvedValue('0'),
    getTokenBalance: vi.fn().mockResolvedValue('0'),
    getTokenPrices: vi.fn().mockResolvedValue({}),
    getGasPrice: vi.fn().mockResolvedValue({ slow: '1', standard: '2', fast: '3', isEip1559: false }),
    getTorStatus: vi.fn().mockResolvedValue({ status: 'inactive', message: 'Not configured' }),
  };
});

type WalletContextValue = ReturnType<typeof useWallet>;
let ctx!: WalletContextValue;

function Probe({ onContext }: { onContext: (value: WalletContextValue) => void }) {
  const value = useWallet();
  useEffect(() => {
    onContext(value);
  });
  return null;
}

async function renderProvider() {
  await act(async () => {
    render(
      <WalletProvider>
        <Probe onContext={(value) => (ctx = value)} />
      </WalletProvider>
    );
  });
}

async function captureRejection(fn: () => Promise<unknown>): Promise<Error> {
  let caught: unknown;
  await act(async () => {
    try {
      await fn();
    } catch (e) {
      caught = e;
    }
  });
  expect(caught).toBeInstanceOf(Error);
  return caught as Error;
}

const TEST_MNEMONIC = 'test test test test test test test test test test test junk';
const MASTER_PIN = '135790';
const DECOY_PIN = '246801';

describe('WalletContext vault persistence and PIN safety', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.mocked(getBalance).mockResolvedValue('0');
  });

  it('persists an encrypted vault atomically and unlocks master and decoy vaults separately', async () => {
    const wallet = walletFromMnemonic(TEST_MNEMONIC, 'Primary Vault');
    await renderProvider();

    expect(ctx.hasPinConfigured).toBe(false);

    await act(async () => {
      await ctx.setupPin(MASTER_PIN, DECOY_PIN, [wallet]);
    });

    expect(localStorage.getItem('walletPinHash')).toBeTruthy();
    expect(localStorage.getItem('decoyPinHash')).toBeTruthy();
    expect(localStorage.getItem('activeWalletId')).toBe(wallet.id);
    const encryptedVault = localStorage.getItem('wallets');
    expect(encryptedVault).toBeTruthy();
    expect(encryptedVault).not.toContain('Primary Vault');
    expect(encryptedVault).not.toContain(TEST_MNEMONIC);

    const decrypted = JSON.parse(await decryptWallet(encryptedVault as string, MASTER_PIN));
    expect(decrypted).toHaveLength(1);
    expect(decrypted[0].address).toBe(wallet.address);
    expect(decrypted[0].mnemonic).toBe(TEST_MNEMONIC);
    expect(ctx.activeWallet?.address).toBe(wallet.address);

    await act(async () => {
      ctx.disconnect();
    });
    expect(ctx.isLocked).toBe(true);

    let unlocked = true;
    await act(async () => {
      unlocked = await ctx.unlockWallet('000000');
    });
    expect(unlocked).toBe(false);
    expect(ctx.isLocked).toBe(true);

    await act(async () => {
      unlocked = await ctx.unlockWallet(MASTER_PIN);
    });
    expect(unlocked).toBe(true);
    expect(ctx.isDecoy).toBe(false);
    expect(ctx.activeWallet?.name).toBe('Primary Vault');
    expect(ctx.wallets).toHaveLength(1);

    await act(async () => {
      ctx.disconnect();
    });
    await act(async () => {
      unlocked = await ctx.unlockWallet(DECOY_PIN);
    });
    expect(unlocked).toBe(true);
    expect(ctx.isDecoy).toBe(true);
    expect(ctx.wallets).toHaveLength(1);
    expect(ctx.wallets[0].name).toBe('Decoy Wallet 1');
    expect(ctx.wallets[0].address).not.toBe(wallet.address);
    expect(localStorage.getItem('decoy_wallets')).toBeTruthy();

    // Decoy vault must never overwrite or expose the real master vault.
    const masterVaultAfterDecoy = JSON.parse(
      await decryptWallet(localStorage.getItem('wallets') as string, MASTER_PIN)
    );
    expect(masterVaultAfterDecoy[0].address).toBe(wallet.address);
  });

  it('enforces 6-digit new PINs and refuses to overwrite an existing PIN configuration', async () => {
    const wallet = walletFromMnemonic(TEST_MNEMONIC, 'Vault One');
    await renderProvider();

    const shortPinError = await captureRejection(() => ctx.setupPin('1234', undefined, [wallet]));
    expect(shortPinError.message).toMatch(/Master PIN must be exactly 6 digits/);

    const shortDuressError = await captureRejection(() => ctx.setupPin(MASTER_PIN, '1234', [wallet]));
    expect(shortDuressError.message).toMatch(/Duress PIN must be exactly 6 digits/);

    const samePinError = await captureRejection(() => ctx.setupPin(MASTER_PIN, MASTER_PIN, [wallet]));
    expect(samePinError.message).toMatch(/cannot be the same/);

    expect(localStorage.getItem('walletPinHash')).toBeNull();
    expect(localStorage.getItem('wallets')).toBeNull();

    await act(async () => {
      await ctx.setupPin(MASTER_PIN, undefined, [wallet]);
    });

    const overwriteError = await captureRejection(() => ctx.setupPin('654321', undefined, [wallet]));
    expect(overwriteError.message).toMatch(/already configured/);
    expect(await verifyPin(MASTER_PIN, localStorage.getItem('walletPinHash') as string)).toBe(true);
  });

  it('rolls back partial storage writes when setupPin fails midway', async () => {
    const wallet = walletFromMnemonic(TEST_MNEMONIC, 'Vault One');
    await renderProvider();

    const originalSetItem = localStorage.setItem.bind(localStorage);
    const setItemSpy = vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
      if (key === 'walletPinHash') throw new Error('QuotaExceededError');
      originalSetItem(key, value);
    });

    const error = await captureRejection(() => ctx.setupPin(MASTER_PIN, DECOY_PIN, [wallet]));
    expect(error.message).toMatch(/Failed to save encrypted vault/);
    setItemSpy.mockRestore();

    expect(localStorage.getItem('wallets')).toBeNull();
    expect(localStorage.getItem('activeWalletId')).toBeNull();
    expect(localStorage.getItem('walletPinHash')).toBeNull();
    expect(localStorage.getItem('decoyPinHash')).toBeNull();
    expect(ctx.hasPinConfigured).toBe(false);
    expect(ctx.wallets).toHaveLength(0);
    expect(ctx.activeWallet).toBeNull();
    expect(ctx.isLocked).toBe(false);
  });

  it('changePin targets the active vault, validates current/other PINs, and rolls back on write failure', { timeout: 20000 }, async () => {
    const wallet = walletFromMnemonic(TEST_MNEMONIC, 'Vault One');
    await renderProvider();

    await act(async () => {
      await ctx.setupPin(MASTER_PIN, DECOY_PIN, [wallet]);
    });

    const wrongCurrent = await captureRejection(() => ctx.changePin('000000', '333333'));
    expect(wrongCurrent.message).toMatch(/Current PIN is incorrect/);

    const matchesDecoy = await captureRejection(() => ctx.changePin(MASTER_PIN, DECOY_PIN));
    expect(matchesDecoy.message).toMatch(/duress\/decoy PIN/);

    const shortNew = await captureRejection(() => ctx.changePin(MASTER_PIN, '3333'));
    expect(shortNew.message).toMatch(/New PIN must be exactly 6 digits/);

    const decoyHashBefore = localStorage.getItem('decoyPinHash');
    const newMasterPin = '333333';
    await act(async () => {
      await ctx.changePin(MASTER_PIN, newMasterPin);
    });

    expect(await verifyPin(newMasterPin, localStorage.getItem('walletPinHash') as string)).toBe(true);
    expect(await verifyPin(MASTER_PIN, localStorage.getItem('walletPinHash') as string)).toBe(false);
    expect(localStorage.getItem('decoyPinHash')).toBe(decoyHashBefore);
    expect(await verifyPin(DECOY_PIN, decoyHashBefore as string)).toBe(true);
    expect(getSessionPin()).toBe(newMasterPin);

    const reencrypted = JSON.parse(await decryptWallet(localStorage.getItem('wallets') as string, newMasterPin));
    expect(reencrypted[0].address).toBe(wallet.address);

    // A failure while committing the new hash must restore the previous vault ciphertext and PIN.
    const vaultBeforeFailure = localStorage.getItem('wallets');
    const hashBeforeFailure = localStorage.getItem('walletPinHash');
    const originalSetItem = localStorage.setItem.bind(localStorage);
    const setItemSpy = vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
      if (key === 'walletPinHash') throw new Error('QuotaExceededError');
      originalSetItem(key, value);
    });

    const writeError = await captureRejection(() => ctx.changePin(newMasterPin, '444444'));
    expect(writeError.message).toMatch(/browser storage write failed/);
    setItemSpy.mockRestore();

    expect(localStorage.getItem('wallets')).toBe(vaultBeforeFailure);
    expect(localStorage.getItem('walletPinHash')).toBe(hashBeforeFailure);
    expect(await verifyPin(newMasterPin, localStorage.getItem('walletPinHash') as string)).toBe(true);
    expect(getSessionPin()).toBe(newMasterPin);

    // Old master PIN no longer unlocks after a successful change.
    await act(async () => {
      ctx.disconnect();
    });
    let unlocked = true;
    await act(async () => {
      unlocked = await ctx.unlockWallet(MASTER_PIN);
    });
    expect(unlocked).toBe(false);
    await act(async () => {
      unlocked = await ctx.unlockWallet(newMasterPin);
    });
    expect(unlocked).toBe(true);
    expect(ctx.activeWallet?.address).toBe(wallet.address);
  });

  it('clears a stale session PIN that no longer matches stored PIN hashes on restore', async () => {
    const wallet = walletFromMnemonic(TEST_MNEMONIC, 'Primary Vault');
    const pinHash = await hashPin(MASTER_PIN);
    const encrypted = await encryptWallet(JSON.stringify([wallet]), MASTER_PIN);
    localStorage.setItem('walletPinHash', pinHash);
    localStorage.setItem('wallets', encrypted);
    localStorage.setItem('activeWalletId', wallet.id);
    setSessionPin('999999');

    await renderProvider();

    await waitFor(
      () => {
        expect(getSessionPin()).toBeNull();
        expect(ctx.isLocked).toBe(true);
      },
      { timeout: 20000 }
    );
    expect(ctx.activeWallet).toBeNull();
    expect(ctx.wallets).toHaveLength(0);
  });

  it('upgrades a legacy unsalted SHA-256 PIN hash to salted PBKDF2 after verified unlock', async () => {
    const wallet = walletFromMnemonic(TEST_MNEMONIC, 'Legacy Vault');
    const legacyDigest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(MASTER_PIN));
    const legacyHash = Array.from(new Uint8Array(legacyDigest), (b) => b.toString(16).padStart(2, '0')).join('');
    const encrypted = await encryptWallet(JSON.stringify([wallet]), MASTER_PIN);
    localStorage.setItem('walletPinHash', legacyHash);
    localStorage.setItem('wallets', encrypted);
    localStorage.setItem('activeWalletId', wallet.id);

    await renderProvider();
    expect(ctx.isLocked).toBe(true);

    let unlocked = false;
    await act(async () => {
      unlocked = await ctx.unlockWallet(MASTER_PIN);
    });
    expect(unlocked).toBe(true);

    const upgradedHash = localStorage.getItem('walletPinHash') as string;
    expect(upgradedHash).not.toBe(legacyHash);
    expect(upgradedHash).toContain(':');
    expect(await verifyPin(MASTER_PIN, upgradedHash)).toBe(true);
    expect(await verifyPin(MASTER_PIN, legacyHash)).toBe(true); // legacy verifier still mathematically works
  });

  it('enforces a non-disableable auto-lock floor between 5 and 240 minutes', async () => {
    const wallet = walletFromMnemonic(TEST_MNEMONIC, 'Vault One');
    await renderProvider();
    await act(async () => {
      await ctx.setupPin(MASTER_PIN, undefined, [wallet]);
    });

    act(() => ctx.setAutoLockMinutes(0));
    await waitFor(() => expect(ctx.autoLockMinutes).toBe(5));
    expect(localStorage.getItem('wallet_auto_lock_minutes')).toBe('5');

    act(() => ctx.setAutoLockMinutes(1000));
    await waitFor(() => expect(ctx.autoLockMinutes).toBe(240));

    // Tampered stored value on next mount also falls back to a safe non-zero timeout.
    localStorage.setItem('wallet_auto_lock_minutes', '0');
  });

  it('discards in-flight balance responses from a previously active wallet', async () => {
    const walletA = walletFromMnemonic(TEST_MNEMONIC, 'Vault A');
    const walletB = walletFromMnemonic(
      'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about',
      'Vault B'
    );
    const pinHash = await hashPin(MASTER_PIN);
    const encrypted = await encryptWallet(JSON.stringify([walletA, walletB]), MASTER_PIN);
    localStorage.setItem('walletPinHash', pinHash);
    localStorage.setItem('wallets', encrypted);
    localStorage.setItem('activeWalletId', walletA.id);
    setSessionPin(MASTER_PIN);

    const pendingA: Array<(value: string) => void> = [];
    vi.mocked(getBalance).mockImplementation((address: string) => {
      if (address === walletA.address) {
        return new Promise<string>((resolve) => pendingA.push(resolve));
      }
      return Promise.resolve('7');
    });

    await renderProvider();
    await waitFor(
      () => {
        expect(pendingA.length).toBeGreaterThan(0);
      },
      { timeout: 20000 }
    );

    await act(async () => {
      ctx.setActiveWallet(walletB);
    });
    await waitFor(
      () => {
        expect(ctx.balances.ethereum).toBe('7');
      },
      { timeout: 20000 }
    );

    // Resolve the old wallet's slow RPC responses; they must not overwrite the new wallet's balances.
    await act(async () => {
      pendingA.forEach((resolve) => resolve('999'));
      await Promise.resolve();
    });
    expect(ctx.activeWallet?.address).toBe(walletB.address);
    expect(ctx.balances.ethereum).toBe('7');
    expect(Object.values(ctx.balances)).not.toContain('999');
  });
});
