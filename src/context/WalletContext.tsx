import { useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import { WalletContext } from './useWallet';
import type { WalletData, ChainConfig, Token, GasPrice } from '../utils/crypto';
import {
  walletFromMnemonic,
  walletFromPrivateKey,
  generateMnemonic,
  getBalance,
  getTokenPrices,
  getGasPrice,
  encryptWallet,
  decryptWallet,
  hashPin,
  verifyPin,
  getSessionPin,
  setSessionPin,
  clearSessionPin,
  getCustomChains,
  addCustomChain,
  removeCustomChain,
  getAllChains,
  getAllTokens,
  getTokenBalance,
  addCustomToken,
  removeCustomToken,
  getTorStatus,
  isNativeTokenAddress,
  fetchTokenMetadata,
} from '../utils/crypto';

const AUTO_LOCK_STORAGE_KEY = 'wallet_auto_lock_minutes';

// Legacy 4-5 digit PINs remain unlockable, but new PINs must be 6 digits to raise
// the offline brute-force cost of the encrypted local vault.
function isValidPinFormat(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}

function isValidNewPinFormat(pin: string): boolean {
  return /^\d{6}$/.test(pin);
}

function setStorageVerified(key: string, value: string | null): void {
  if (value === null) {
    localStorage.removeItem(key);
    if (localStorage.getItem(key) !== null) {
      throw new Error('Failed to remove local storage entry');
    }
    return;
  }
  localStorage.setItem(key, value);
  if (localStorage.getItem(key) !== value) {
    throw new Error('Failed to verify local storage write');
  }
}

function restoreStorageSnapshot(entries: Array<[string, string | null]>): void {
  for (const [key, value] of entries) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      // Best-effort rollback if storage is unavailable.
    }
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [wallets, setWallets] = useState<WalletData[]>([]);
  const [activeWallet, setActiveWalletState] = useState<WalletData | null>(null);
  const [balances, setBalances] = useState<Record<string, string>>({});
  const [tokenBalances, setTokenBalances] = useState<Record<string, Record<string, string>>>({});
  const [prices, setPrices] = useState<Record<string, { usd: number; change24h: number }>>({});
  const [gasPrices, setGasPrices] = useState<Record<string, GasPrice>>({});
  const [selectedChain, setSelectedChain] = useState<string>('ethereum');
  const [selectedVpn, setSelectedVpn] = useState<string>('none');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [sessionPin, setSessionPinState] = useState<string | null>(() => getSessionPin());
  const [isDecoy, setIsDecoy] = useState(false);
  const [incognitoMode, setIncognitoMode] = useState(false);
  const [hasPinConfigured, setHasPinConfigured] = useState<boolean>(() =>
    Boolean(localStorage.getItem('walletPinHash') || localStorage.getItem('decoyPinHash'))
  );
  const [customChains, setCustomChains] = useState<ChainConfig[]>(() => Object.values(getCustomChains()));
  const [customTokens, setCustomTokens] = useState<Token[]>(() => getAllTokens('ethereum'));
  const [torBackendActive, setTorBackendActive] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [autoLockMinutes, setAutoLockMinutesState] = useState<number>(() => {
    const saved = localStorage.getItem(AUTO_LOCK_STORAGE_KEY);
    const parsed = saved ? Number.parseInt(saved, 10) : 15;
    return Number.isInteger(parsed) && parsed >= 5 && parsed <= 240 ? parsed : 15;
  });

  const isLocked = !sessionPin && hasPinConfigured;

  const lastActivityRef = useRef<number>(Date.now());
  const isDecoyRef = useRef<boolean>(isDecoy);
  isDecoyRef.current = isDecoy;
  const balanceRequestIdRef = useRef(0);
  const activeWalletRef = useRef<WalletData | null>(activeWallet);
  activeWalletRef.current = activeWallet;
  const selectedChainRef = useRef(selectedChain);
  selectedChainRef.current = selectedChain;
  const selectedVpnRef = useRef(selectedVpn);
  selectedVpnRef.current = selectedVpn;
  const failedUnlockCountRef = useRef(0);

  const clearError = useCallback(() => setError(null), []);

  const setAutoLockMinutes = useCallback((minutes: number) => {
    // Auto-lock cannot be disabled on a hot wallet; enforce a 5-minute floor and 4-hour ceiling.
    const safeMinutes = Math.max(5, Math.min(240, Math.floor(minutes)));
    setAutoLockMinutesState(safeMinutes);
    localStorage.setItem(AUTO_LOCK_STORAGE_KEY, String(safeMinutes));
  }, []);

  const setActiveWallet = useCallback((wallet: WalletData) => {
    // Invalidate any in-flight balance sync for the previously active wallet.
    balanceRequestIdRef.current += 1;
    setActiveWalletState(wallet);
    const activeKey = isDecoyRef.current ? 'decoyActiveWalletId' : 'activeWalletId';
    localStorage.setItem(activeKey, wallet.id);
  }, []);

  const persistWallets = useCallback(
    async (walletsToSave: WalletData[], pinOverride?: string, decoyOverride?: boolean) => {
      const activePin = pinOverride || sessionPin || getSessionPin();
      if (!activePin) {
        throw new Error('Wallet is locked. Unlock before saving changes.');
      }

      const dbKey = (decoyOverride ?? isDecoyRef.current) ? 'decoy_wallets' : 'wallets';
      const encrypted = await encryptWallet(JSON.stringify(walletsToSave), activePin);
      const previous = localStorage.getItem(dbKey);
      try {
        setStorageVerified(dbKey, encrypted);
      } catch {
        restoreStorageSnapshot([[dbKey, previous]]);
        throw new Error(
          'Failed to save encrypted wallet vault. Export your recovery phrase and free browser storage before retrying.'
        );
      }
    },
    [sessionPin]
  );

  const unlockWallet = useCallback(async (pin: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);
    try {
      if (!isValidPinFormat(pin)) {
        clearSessionPin();
        setSessionPinState(null);
        setError('Incorrect PIN');
        return false;
      }

      const savedMasterHash = localStorage.getItem('walletPinHash');
      const savedDecoyHash = localStorage.getItem('decoyPinHash');
      const masterMatches = savedMasterHash ? await verifyPin(pin, savedMasterHash) : false;
      const decoyMatches = !masterMatches && savedDecoyHash ? await verifyPin(pin, savedDecoyHash) : false;

      if (!masterMatches && !decoyMatches) {
        clearSessionPin();
        setSessionPinState(null);
        failedUnlockCountRef.current += 1;
        setError('Incorrect PIN');
        // Progressive delay after 5 consecutive failures throttles online brute-force guessing.
        if (failedUnlockCountRef.current >= 5) {
          const delayMs = Math.min(1000 * 2 ** (failedUnlockCountRef.current - 5), 30000);
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
        return false;
      }

      const decoy = decoyMatches;
      const dbKey = decoy ? 'decoy_wallets' : 'wallets';
      const activeKey = decoy ? 'decoyActiveWalletId' : 'activeWalletId';
      const activeLabel = decoy ? 'decoy' : 'master';
      const roleHashKey = decoy ? 'decoyPinHash' : 'walletPinHash';
      let loaded: WalletData[] = [];

      const saved = localStorage.getItem(dbKey);
      if (saved) {
        const decrypted = await decryptWallet(saved, pin);
        const parsed = JSON.parse(decrypted) as unknown;
        if (!Array.isArray(parsed)) {
          throw new Error(`Corrupted ${activeLabel} vault data`);
        }
        loaded = parsed as WalletData[];
      } else if (decoy) {
        const mnemonic = generateMnemonic(12);
        const walletData = walletFromMnemonic(mnemonic, 'Decoy Wallet 1');
        loaded = [walletData];
        try {
          const encrypted = await encryptWallet(JSON.stringify(loaded), pin);
          setStorageVerified('decoy_wallets', encrypted);
          setStorageVerified('decoyActiveWalletId', walletData.id);
        } catch {
          // The decoy vault can still be used in memory, but warn that it will not persist.
          setSyncError(
            'Decoy vault could not be saved to browser storage. Decoy changes will not persist after locking.'
          );
        }
      }

      // Upgrade legacy unsalted SHA-256 PIN hashes to salted PBKDF2 after a verified unlock.
      const currentRoleHash = localStorage.getItem(roleHashKey);
      if (currentRoleHash && !currentRoleHash.includes(':')) {
        try {
          setStorageVerified(roleHashKey, await hashPin(pin));
        } catch {
          // Non-fatal: unlock succeeded; retry hash upgrade on next unlock.
        }
      }
      failedUnlockCountRef.current = 0;

      // Only switch session state after successful decryption and parsing.
      setIsDecoy(decoy);
      isDecoyRef.current = decoy;
      setHasPinConfigured(true);
      setSessionPin(pin);
      setSessionPinState(pin);
      setWallets(loaded);
      if (loaded.length > 0) {
        const activeId = localStorage.getItem(activeKey);
        const active = loaded.find((w) => w.id === activeId) || loaded[0];
        setActiveWalletState(active);
      } else {
        setActiveWalletState(null);
      }
      lastActivityRef.current = Date.now();
      return true;
    } catch (e) {
      clearSessionPin();
      setSessionPinState(null);
      setWallets([]);
      setActiveWalletState(null);
      setError(e instanceof Error ? e.message : 'Unlock failed');
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const setupPin = useCallback(
    async (pin: string, duressPin?: string, initialWallets?: WalletData[]): Promise<void> => {
      const fail = (message: string): never => {
        setError(message);
        throw new Error(message);
      };
      if (!isValidNewPinFormat(pin)) {
        fail('Master PIN must be exactly 6 digits');
      }
      if (duressPin !== undefined && duressPin !== '' && !isValidNewPinFormat(duressPin)) {
        fail('Duress PIN must be exactly 6 digits');
      }
      if (duressPin && duressPin === pin) {
        fail('Duress PIN cannot be the same as Master PIN');
      }
      if (localStorage.getItem('walletPinHash') || localStorage.getItem('decoyPinHash')) {
        fail('A wallet PIN is already configured. Unlock and use Change PIN instead.');
      }

      const vaultWallets = initialWallets ?? wallets;
      const preferredActiveId = localStorage.getItem('activeWalletId');
      const activeWalletData =
        initialWallets && initialWallets.length > 0
          ? initialWallets[initialWallets.length - 1]
          : vaultWallets.find((w) => w.id === preferredActiveId) || vaultWallets[0];
      const activeId = activeWalletData?.id || null;

      try {
        const [hash, decoyHash, encrypted] = await Promise.all([
          hashPin(pin),
          duressPin ? hashPin(duressPin) : Promise.resolve<string | null>(null),
          encryptWallet(JSON.stringify(vaultWallets), pin),
        ]);

        const keys = ['wallets', 'activeWalletId', 'walletPinHash', 'decoyPinHash'];
        const backup: Array<[string, string | null]> = keys.map((key) => [key, localStorage.getItem(key)]);
        try {
          setStorageVerified('wallets', encrypted);
          setStorageVerified('activeWalletId', activeId);
          setStorageVerified('walletPinHash', hash);
          setStorageVerified('decoyPinHash', decoyHash);
        } catch {
          restoreStorageSnapshot(backup);
          fail('Failed to save encrypted vault to browser storage.');
        }

        setSessionPin(pin);
        setSessionPinState(pin);
        setHasPinConfigured(true);
        setWallets(vaultWallets);
        setActiveWalletState(activeWalletData || null);
        lastActivityRef.current = Date.now();
        setError(null);
      } catch (e) {
        const message = e instanceof Error ? e.message : 'Failed to configure PIN';
        setError(message);
        throw new Error(message);
      }
    },
    [wallets]
  );

  const changePin = useCallback(
    async (currentPin: string, newPin: string): Promise<void> => {
      if (!isValidPinFormat(currentPin)) {
        throw new Error('Current PIN is invalid');
      }
      if (!isValidNewPinFormat(newPin)) {
        throw new Error('New PIN must be exactly 6 digits');
      }
      if (currentPin === newPin) {
        throw new Error('New PIN must be different from the current PIN');
      }

      const decoy = isDecoyRef.current;
      const roleHashKey = decoy ? 'decoyPinHash' : 'walletPinHash';
      const roleVaultKey = decoy ? 'decoy_wallets' : 'wallets';
      const otherHashKey = decoy ? 'walletPinHash' : 'decoyPinHash';
      const savedRoleHash = localStorage.getItem(roleHashKey);
      if (!savedRoleHash) {
        throw new Error('No PIN is configured for this vault');
      }
      if (!(await verifyPin(currentPin, savedRoleHash))) {
        throw new Error('Current PIN is incorrect');
      }
      const otherHash = localStorage.getItem(otherHashKey);
      if (otherHash && (await verifyPin(newPin, otherHash))) {
        throw new Error(
          decoy ? 'New PIN cannot match the master PIN' : 'New PIN cannot match the duress/decoy PIN'
        );
      }

      const vaultJson = JSON.stringify(wallets);
      const [newHash, encrypted] = await Promise.all([
        hashPin(newPin),
        encryptWallet(vaultJson, newPin),
      ]);

      // Verify the new ciphertext decrypts back to the exact vault before replacing the stored vault or PIN hash.
      let roundTrip: string;
      try {
        roundTrip = await decryptWallet(encrypted, newPin);
      } catch {
        throw new Error('Failed to verify re-encrypted vault before saving. PIN was not changed.');
      }
      if (roundTrip !== vaultJson) {
        throw new Error('Re-encrypted vault verification mismatch. PIN was not changed.');
      }

      const backup: Array<[string, string | null]> = [
        [roleVaultKey, localStorage.getItem(roleVaultKey)],
        [roleHashKey, localStorage.getItem(roleHashKey)],
      ];
      try {
        // Re-encrypt the matching vault first, then commit the matching PIN hash.
        setStorageVerified(roleVaultKey, encrypted);
        setStorageVerified(roleHashKey, newHash);
      } catch {
        restoreStorageSnapshot(backup);
        throw new Error('Failed to update PIN: browser storage write failed');
      }

      setSessionPin(newPin);
      setSessionPinState(newPin);
      setError(null);
    },
    [wallets]
  );

  const createWallet = useCallback(
    async (name?: string, wordCount: 12 | 24 = 12): Promise<WalletData | null> => {
      try {
        setIsLoading(true);
        setError(null);
        const mnemonic = generateMnemonic(wordCount);
        const walletData = walletFromMnemonic(mnemonic, name || `Wallet ${wallets.length + 1}`);
        const newWallets = [...wallets, walletData];
        // Persist first so a storage failure never leaves the UI claiming an unsaved wallet exists.
        await persistWallets(newWallets);
        setWallets(newWallets);
        setActiveWallet(walletData);
        return walletData;
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to create wallet');
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [wallets, setActiveWallet, persistWallets]
  );

  const importWallet = useCallback(
    async (mnemonic: string, name?: string, derivationPath?: string): Promise<WalletData | null> => {
      try {
        setIsLoading(true);
        setError(null);
        const walletData = walletFromMnemonic(mnemonic, name || `Wallet ${wallets.length + 1}`, derivationPath);
        const newWallets = [...wallets, walletData];
        await persistWallets(newWallets);
        setWallets(newWallets);
        setActiveWallet(walletData);
        return walletData;
      } catch (e) {
        const message = e instanceof Error ? e.message : 'Failed to import mnemonic';
        setError(message);
        throw new Error(message);
      } finally {
        setIsLoading(false);
      }
    },
    [wallets, setActiveWallet, persistWallets]
  );

  const importFromPrivateKey = useCallback(
    async (privateKey: string, name?: string): Promise<WalletData | null> => {
      try {
        setIsLoading(true);
        setError(null);
        const walletData = walletFromPrivateKey(privateKey, name || `Wallet ${wallets.length + 1}`);
        const newWallets = [...wallets, walletData];
        await persistWallets(newWallets);
        setWallets(newWallets);
        setActiveWallet(walletData);
        return walletData;
      } catch (e) {
        const message = e instanceof Error ? e.message : 'Invalid private key';
        setError(message);
        throw new Error(message);
      } finally {
        setIsLoading(false);
      }
    },
    [wallets, setActiveWallet, persistWallets]
  );

  const removeWallet = useCallback(
    async (walletId: string) => {
      if (!wallets.some((w) => w.id === walletId)) return;
      const newWallets = wallets.filter((w) => w.id !== walletId);
      const newActive =
        activeWallet?.id === walletId ? newWallets[0] || null : activeWallet;
      // Only clear activeWalletId when no wallets remain; otherwise the new active id is written after persist.
      await persistWallets(newWallets);
      setWallets(newWallets);

      if (activeWallet?.id === walletId) {
        if (newActive) {
          setActiveWallet(newActive);
        } else {
          setActiveWalletState(null);
          localStorage.removeItem(isDecoyRef.current ? 'decoyActiveWalletId' : 'activeWalletId');
        }
      }
    },
    [wallets, activeWallet, setActiveWallet, persistWallets]
  );

  const renameWallet = useCallback(
    async (walletId: string, name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const newWallets = wallets.map((w) => (w.id === walletId ? { ...w, name: trimmed } : w));
      await persistWallets(newWallets);
      setWallets(newWallets);

      if (activeWallet?.id === walletId) {
        setActiveWalletState({ ...activeWallet, name: trimmed });
      }
    },
    [wallets, activeWallet, persistWallets]
  );

  const addChain = useCallback((chain: ChainConfig): ChainConfig => {
    const added = addCustomChain(chain);
    setCustomChains(Object.values(getCustomChains()));
    return added;
  }, []);

  const removeChain = useCallback(
    (key: string) => {
      removeCustomChain(key);
      setCustomChains(Object.values(getCustomChains()));
      if (selectedChain === key) {
        setSelectedChain('ethereum');
      }
    },
    [selectedChain]
  );

  const importCustomToken = useCallback(
    async (address: string, symbol: string, decimals: number, name: string) => {
      if (!getAllChains()[selectedChain]?.isEvm) {
        throw new Error('Custom tokens can only be imported on EVM networks');
      }
      // Verify bytecode, decimals, and symbol on-chain before persisting token metadata.
      const meta = await fetchTokenMetadata(address.trim(), selectedChain);
      if (meta.decimals !== decimals) {
        throw new Error(
          `Contract reports ${meta.decimals} decimals on-chain (you entered ${decimals}). Correct the decimals field and retry.`
        );
      }
      if (meta.symbol.toUpperCase() !== symbol.trim().toUpperCase()) {
        throw new Error(
          `Contract symbol on-chain is "${meta.symbol}" (you entered "${symbol}"). Use the verified on-chain symbol.`
        );
      }
      const token: Token = { address, symbol: meta.symbol, decimals: meta.decimals, name: name.trim() || meta.symbol };
      addCustomToken(selectedChain, token);
      setCustomTokens(getAllTokens(selectedChain));
    },
    [selectedChain]
  );

  const deleteCustomToken = useCallback(
    (address: string) => {
      removeCustomToken(selectedChain, address);
      setCustomTokens(getAllTokens(selectedChain));
    },
    [selectedChain]
  );

  const refreshTorStatus = useCallback(async (): Promise<boolean> => {
    const info = await getTorStatus();
    const active = info.status === 'active';
    setTorBackendActive(active);
    if (!active && selectedVpn === 'tor') {
      setSelectedVpn('none');
    }
    return active;
  }, [selectedVpn]);

  const refreshBalances = useCallback(async () => {
    if (!activeWallet) return;

    const requestId = ++balanceRequestIdRef.current;
    const requestAddress = activeWallet.address;
    const requestChain = selectedChain;
    const requestVpn = selectedVpn;
    const isStale = () =>
      requestId !== balanceRequestIdRef.current ||
      activeWalletRef.current?.address !== requestAddress ||
      selectedChainRef.current !== requestChain ||
      selectedVpnRef.current !== requestVpn;

    const useTor = selectedVpn === 'tor';
    const allChains = getAllChains();
    const evmChainKeys = Object.keys(allChains).filter((key) => allChains[key].isEvm);

    const chainBalanceResults = await Promise.allSettled(
      evmChainKeys.map(async (chainKey) => {
        const bal = await getBalance(activeWallet.address, chainKey, useTor);
        return [chainKey, bal] as const;
      })
    );
    if (isStale()) return;

    const newBalances: Record<string, string> = {};
    const failedChainNames: string[] = [];
    chainBalanceResults.forEach((result, index) => {
      const chainKey = evmChainKeys[index];
      if (result.status === 'fulfilled') {
        newBalances[chainKey] = result.value[1];
      } else {
        failedChainNames.push(allChains[chainKey]?.name || chainKey);
      }
    });

    const tokens = getAllTokens(selectedChain);
    const erc20Tokens = tokens.filter((t) => !isNativeTokenAddress(t.address));

    const [selectedGasResult, tokenBalResult, tokenPricesResult] = await Promise.allSettled([
      allChains[selectedChain]?.isEvm
        ? getGasPrice(selectedChain, useTor)
        : Promise.resolve({ slow: '0', standard: '0', fast: '0', isEip1559: false }),
      allChains[selectedChain]?.isEvm
        ? Promise.allSettled(
            erc20Tokens.map(async (token) => {
              const bal = await getTokenBalance(activeWallet.address, token.address, selectedChain, useTor);
              return [token.address.toLowerCase(), bal] as const;
            })
          )
        : Promise.resolve([]),
      getTokenPrices(useTor),
    ]);

    if (isStale()) return;

    const newTokenBalances: Record<string, string> = {};
    let failedTokenCount = 0;
    if (tokenBalResult.status === 'fulfilled') {
      for (const entry of tokenBalResult.value) {
        if (entry.status === 'fulfilled') {
          newTokenBalances[entry.value[0]] = entry.value[1];
        } else {
          failedTokenCount += 1;
        }
      }
    }

    const tokenPriceFailed = tokenPricesResult.status === 'rejected';
    const tokenPrices = tokenPricesResult.status === 'fulfilled' ? tokenPricesResult.value : {};

    setBalances((prev) => ({ ...prev, ...newBalances }));
    if (selectedGasResult.status === 'fulfilled') {
      setGasPrices((prev) => ({ ...prev, [selectedChain]: selectedGasResult.value }));
    }
    if (allChains[selectedChain]?.isEvm) {
      setTokenBalances((prev) => ({
        ...prev,
        [selectedChain]: { ...(prev[selectedChain] || {}), ...newTokenBalances },
      }));
    }
    if (Object.keys(tokenPrices).length > 0) {
      setPrices(tokenPrices);
    }

    const anyChainSucceeded = chainBalanceResults.some((r) => r.status === 'fulfilled');
    if (anyChainSucceeded) {
      setLastSyncedAt(Date.now());
    }

    let nextSyncError: string | null = null;
    if (!anyChainSucceeded && evmChainKeys.length > 0) {
      nextSyncError = 'Unable to reach any RPC endpoint. Check your connection or switch privacy network and retry.';
    } else if (failedChainNames.length > 0) {
      nextSyncError = `Could not refresh ${failedChainNames.join(', ')}. Showing last known balance for ${
        failedChainNames.length > 1 ? 'those networks' : 'that network'
      }.`;
    } else if (failedTokenCount > 0 && failedTokenCount === erc20Tokens.length) {
      nextSyncError = `Token balances for ${allChains[selectedChain]?.name || selectedChain} could not be refreshed.`;
    } else if (tokenPriceFailed) {
      nextSyncError = 'Live USD price feed unavailable. Balances are shown without updated fiat values.';
    }
    setSyncError(nextSyncError);
  }, [activeWallet, selectedChain, selectedVpn]);

  const disconnect = useCallback(() => {
    balanceRequestIdRef.current += 1;
    clearSessionPin();
    setSessionPinState(null);
    setActiveWalletState(null);
    setWallets([]);
    setBalances({});
    setTokenBalances({});
    setPrices({});
    setGasPrices({});
    setSyncError(null);
    setLastSyncedAt(null);
    setIncognitoMode(false);
    setSelectedChain('ethereum');
    setSelectedVpn('none');
    setIsDecoy(false);
    isDecoyRef.current = false;
  }, []);

  const wipeAllData = useCallback(() => {
    balanceRequestIdRef.current += 1;
    clearSessionPin();
    localStorage.removeItem('wallets');
    localStorage.removeItem('decoy_wallets');
    localStorage.removeItem('walletPinHash');
    localStorage.removeItem('decoyPinHash');
    localStorage.removeItem('activeWalletId');
    localStorage.removeItem('decoyActiveWalletId');
    localStorage.removeItem('local_transactions');
    localStorage.removeItem('custom_chains');
    localStorage.removeItem('custom_tokens');
    localStorage.removeItem('antiPhishEmoji');
    localStorage.removeItem('antiPhishPhrase');
    localStorage.removeItem('etherscan_api_key');
    setSessionPinState(null);
    setHasPinConfigured(false);
    setActiveWalletState(null);
    setWallets([]);
    setBalances({});
    setTokenBalances({});
    setPrices({});
    setGasPrices({});
    setCustomChains([]);
    setCustomTokens(getAllTokens('ethereum'));
    setSyncError(null);
    setLastSyncedAt(null);
    setIncognitoMode(false);
    setSelectedChain('ethereum');
    setSelectedVpn('none');
    setIsDecoy(false);
    isDecoyRef.current = false;
  }, []);

  // Restore Session on mount
  useEffect(() => {
    const restoreSession = async () => {
      const pin = getSessionPin();
      if (!pin) return;

      try {
        const savedMasterHash = localStorage.getItem('walletPinHash');
        const savedDecoyHash = localStorage.getItem('decoyPinHash');
        const masterMatches = savedMasterHash ? await verifyPin(pin, savedMasterHash) : false;
        const decoyMatches = !masterMatches && savedDecoyHash ? await verifyPin(pin, savedDecoyHash) : false;

        if (!masterMatches && !decoyMatches) {
          clearSessionPin();
          setSessionPinState(null);
          return;
        }

        const decoy = decoyMatches;
        const dbKey = decoy ? 'decoy_wallets' : 'wallets';
        const activeKey = decoy ? 'decoyActiveWalletId' : 'activeWalletId';
        const saved = localStorage.getItem(dbKey);
        let loaded: WalletData[] = [];
        if (saved) {
          const decrypted = await decryptWallet(saved, pin);
          const parsed = JSON.parse(decrypted) as unknown;
          if (!Array.isArray(parsed)) throw new Error('Corrupted vault data');
          loaded = parsed as WalletData[];
        }

        setIsDecoy(decoy);
        isDecoyRef.current = decoy;
        setWallets(loaded);
        if (loaded.length > 0) {
          const activeWalletId = localStorage.getItem(activeKey);
          const wallet = activeWalletId ? loaded.find((w) => w.id === activeWalletId) : undefined;
          setActiveWalletState(wallet || loaded[0]);
        } else {
          setActiveWalletState(null);
        }
      } catch {
        clearSessionPin();
        setSessionPinState(null);
        setWallets([]);
        setActiveWalletState(null);
        setIsDecoy(false);
        isDecoyRef.current = false;
      }
    };
    void restoreSession();
  }, []);

  // Keep custom tokens synced when selected chain changes
  useEffect(() => {
    setCustomTokens(getAllTokens(selectedChain));
  }, [selectedChain]);

  // Poll Tor availability on mount
  useEffect(() => {
    void refreshTorStatus();
  }, [refreshTorStatus]);

  // Sync balances and prices
  useEffect(() => {
    if (!activeWallet) return;
    void refreshBalances();
    const interval = setInterval(() => {
      void refreshBalances();
    }, 30000);
    return () => clearInterval(interval);
  }, [activeWallet, refreshBalances]);

  // Idle auto-lock monitor
  useEffect(() => {
    if (!activeWallet || autoLockMinutes <= 0) return;

    const markActivity = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('pointerdown', markActivity);
    window.addEventListener('keydown', markActivity);

    const timer = setInterval(() => {
      const idleMs = Date.now() - lastActivityRef.current;
      if (idleMs >= autoLockMinutes * 60_000) {
        disconnect();
      }
    }, 15000);

    return () => {
      window.removeEventListener('pointerdown', markActivity);
      window.removeEventListener('keydown', markActivity);
      clearInterval(timer);
    };
  }, [activeWallet, autoLockMinutes, disconnect]);

  return (
    <WalletContext.Provider
      value={{
        wallets,
        activeWallet,
        balances,
        tokenBalances,
        prices,
        gasPrices,
        selectedChain,
        selectedVpn,
        setSelectedVpn,
        isLoading,
        error,
        syncError,
        isLocked,
        hasPinConfigured,
        isDecoy,
        incognitoMode,
        customChains,
        customTokens,
        autoLockMinutes,
        torBackendActive,
        lastSyncedAt,
        clearError,
        unlockWallet,
        setupPin,
        changePin,
        setIncognitoMode,
        setAutoLockMinutes,
        createWallet,
        importWallet,
        importFromPrivateKey,
        setActiveWallet,
        removeWallet,
        renameWallet,
        setSelectedChain,
        refreshBalances,
        refreshTorStatus,
        disconnect,
        wipeAllData,
        addChain,
        removeChain,
        importCustomToken,
        deleteCustomToken,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}
