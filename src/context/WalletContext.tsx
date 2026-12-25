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
} from '../utils/crypto';

const AUTO_LOCK_STORAGE_KEY = 'wallet_auto_lock_minutes';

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
  const [customChains, setCustomChains] = useState<ChainConfig[]>(() => Object.values(getCustomChains()));
  const [customTokens, setCustomTokens] = useState<Token[]>(() => getAllTokens('ethereum'));
  const [torBackendActive, setTorBackendActive] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [autoLockMinutes, setAutoLockMinutesState] = useState<number>(() => {
    const saved = localStorage.getItem(AUTO_LOCK_STORAGE_KEY);
    const parsed = saved ? parseInt(saved, 10) : 15;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 15;
  });

  const hasPinConfigured = Boolean(localStorage.getItem('walletPinHash'));
  const isLocked = !sessionPin && hasPinConfigured;

  const lastActivityRef = useRef<number>(Date.now());
  const isDecoyRef = useRef<boolean>(isDecoy);
  isDecoyRef.current = isDecoy;

  const clearError = useCallback(() => setError(null), []);

  const setAutoLockMinutes = useCallback((minutes: number) => {
    const safeMinutes = Math.max(0, Math.min(240, minutes));
    setAutoLockMinutesState(safeMinutes);
    localStorage.setItem(AUTO_LOCK_STORAGE_KEY, String(safeMinutes));
  }, []);

  const setActiveWallet = useCallback((wallet: WalletData) => {
    setActiveWalletState(wallet);
    const activeKey = isDecoyRef.current ? 'decoyActiveWalletId' : 'activeWalletId';
    localStorage.setItem(activeKey, wallet.id);
  }, []);

  const persistWallets = useCallback(
    async (walletsToSave: WalletData[], pinOverride?: string, decoyOverride?: boolean) => {
      const activePin = pinOverride || sessionPin || getSessionPin();
      if (!activePin || incognitoMode) return;

      const dbKey = (decoyOverride ?? isDecoyRef.current) ? 'decoy_wallets' : 'wallets';
      const encrypted = await encryptWallet(JSON.stringify(walletsToSave), activePin);
      localStorage.setItem(dbKey, encrypted);
    },
    [sessionPin, incognitoMode]
  );

  const unlockWallet = useCallback(async (pin: string): Promise<boolean> => {
    try {
      setIsLoading(true);
      setError(null);

      const savedMasterHash = localStorage.getItem('walletPinHash');
      const savedDecoyHash = localStorage.getItem('decoyPinHash');

      if (savedMasterHash && (await verifyPin(pin, savedMasterHash))) {
        setIsDecoy(false);
        isDecoyRef.current = false;
        setSessionPin(pin);
        setSessionPinState(pin);

        const saved = localStorage.getItem('wallets');
        if (saved) {
          const decrypted = await decryptWallet(saved, pin);
          const loaded = JSON.parse(decrypted) as WalletData[];
          setWallets(loaded);
          if (loaded.length > 0) {
            const activeId = localStorage.getItem('activeWalletId');
            const active = loaded.find((w) => w.id === activeId);
            setActiveWalletState(active || loaded[0]);
          } else {
            setActiveWalletState(null);
          }
        }
        lastActivityRef.current = Date.now();
        setIsLoading(false);
        return true;
      }

      if (savedDecoyHash && (await verifyPin(pin, savedDecoyHash))) {
        setIsDecoy(true);
        isDecoyRef.current = true;
        setSessionPin(pin);
        setSessionPinState(pin);

        const savedDecoy = localStorage.getItem('decoy_wallets');
        if (savedDecoy) {
          const decrypted = await decryptWallet(savedDecoy, pin);
          const loaded = JSON.parse(decrypted) as WalletData[];
          setWallets(loaded);
          if (loaded.length > 0) {
            const activeId = localStorage.getItem('decoyActiveWalletId');
            const active = loaded.find((w) => w.id === activeId);
            setActiveWalletState(active || loaded[0]);
          } else {
            setActiveWalletState(null);
          }
        } else {
          const mnemonic = generateMnemonic(12);
          const walletData = walletFromMnemonic(mnemonic, 'Decoy Wallet 1');
          const newWallets = [walletData];
          setWallets(newWallets);
          setActiveWalletState(walletData);
          const encrypted = await encryptWallet(JSON.stringify(newWallets), pin);
          localStorage.setItem('decoy_wallets', encrypted);
          localStorage.setItem('decoyActiveWalletId', walletData.id);
        }
        lastActivityRef.current = Date.now();
        setIsLoading(false);
        return true;
      }

      setError('Incorrect PIN');
      setIsLoading(false);
      return false;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unlock failed');
      setIsLoading(false);
      return false;
    }
  }, []);

  const setupPin = useCallback(
    async (pin: string, duressPin?: string) => {
      const hash = await hashPin(pin);
      localStorage.setItem('walletPinHash', hash);
      if (duressPin) {
        const decoyHash = await hashPin(duressPin);
        localStorage.setItem('decoyPinHash', decoyHash);
      } else {
        localStorage.removeItem('decoyPinHash');
      }
      setSessionPin(pin);
      setSessionPinState(pin);
      lastActivityRef.current = Date.now();

      if (wallets.length > 0 && !incognitoMode) {
        await persistWallets(wallets, pin, false);
      }
    },
    [wallets, incognitoMode, persistWallets]
  );

  const changePin = useCallback(
    async (currentPin: string, newPin: string): Promise<boolean> => {
      const savedMasterHash = localStorage.getItem('walletPinHash');
      if (!savedMasterHash) return false;
      const valid = await verifyPin(currentPin, savedMasterHash);
      if (!valid) {
        setError('Current PIN is incorrect');
        return false;
      }
      const newHash = await hashPin(newPin);
      localStorage.setItem('walletPinHash', newHash);
      setSessionPin(newPin);
      setSessionPinState(newPin);
      if (!isDecoyRef.current && wallets.length > 0 && !incognitoMode) {
        await persistWallets(wallets, newPin, false);
      }
      return true;
    },
    [wallets, incognitoMode, persistWallets]
  );

  const createWallet = useCallback(
    async (name?: string, wordCount: 12 | 24 = 12): Promise<WalletData | null> => {
      try {
        setIsLoading(true);
        setError(null);
        const mnemonic = generateMnemonic(wordCount);
        const walletData = walletFromMnemonic(mnemonic, name || `Wallet ${wallets.length + 1}`);
        const newWallets = [...wallets, walletData];
        setWallets(newWallets);
        setActiveWallet(walletData);
        await persistWallets(newWallets);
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
        setWallets(newWallets);
        setActiveWallet(walletData);
        await persistWallets(newWallets);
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
        setWallets(newWallets);
        setActiveWallet(walletData);
        await persistWallets(newWallets);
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
      const newWallets = wallets.filter((w) => w.id !== walletId);
      setWallets(newWallets);
      await persistWallets(newWallets);

      if (activeWallet?.id === walletId) {
        if (newWallets.length > 0) {
          setActiveWallet(newWallets[0]);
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
      setWallets(newWallets);
      await persistWallets(newWallets);

      if (activeWallet?.id === walletId) {
        setActiveWalletState({ ...activeWallet, name: trimmed });
      }
    },
    [wallets, activeWallet, persistWallets]
  );

  const addChain = useCallback((chain: ChainConfig) => {
    addCustomChain(chain);
    setCustomChains(Object.values(getCustomChains()));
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
      const token: Token = { address, symbol, decimals, name };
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

    const useTor = selectedVpn === 'tor';
    const allChains = getAllChains();
    const evmChainKeys = Object.keys(allChains).filter((key) => allChains[key].isEvm);

    const chainBalanceResults = await Promise.allSettled(
      evmChainKeys.map(async (chainKey) => {
        const bal = await getBalance(activeWallet.address, chainKey, useTor);
        return [chainKey, bal] as const;
      })
    );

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
              return [token.symbol, bal] as const;
            })
          )
        : Promise.resolve([]),
      getTokenPrices(useTor),
    ]);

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
    clearSessionPin();
    setSessionPinState(null);
    setActiveWalletState(null);
    setWallets([]);
    setBalances({});
    setTokenBalances({});
    setSyncError(null);
    setIsDecoy(false);
    isDecoyRef.current = false;
  }, []);

  const wipeAllData = useCallback(() => {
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
    setSessionPinState(null);
    setActiveWalletState(null);
    setWallets([]);
    setBalances({});
    setTokenBalances({});
    setCustomChains([]);
    setCustomTokens(getAllTokens('ethereum'));
    setSyncError(null);
    setLastSyncedAt(null);
    setIsDecoy(false);
    isDecoyRef.current = false;
  }, []);

  // Restore Session on mount
  useEffect(() => {
    const restoreSession = async () => {
      const pin = getSessionPin();
      if (!pin) return;

      const savedMasterHash = localStorage.getItem('walletPinHash');
      const savedDecoyHash = localStorage.getItem('decoyPinHash');
      let decoy = false;

      if (savedDecoyHash && (await verifyPin(pin, savedDecoyHash))) {
        decoy = true;
      } else if (savedMasterHash && !(await verifyPin(pin, savedMasterHash))) {
        clearSessionPin();
        setSessionPinState(null);
        return;
      }

      setIsDecoy(decoy);
      isDecoyRef.current = decoy;

      const dbKey = decoy ? 'decoy_wallets' : 'wallets';
      const saved = localStorage.getItem(dbKey);
      if (saved) {
        try {
          const decrypted = await decryptWallet(saved, pin);
          const loaded = JSON.parse(decrypted) as WalletData[];
          setWallets(loaded);

          const activeKey = decoy ? 'decoyActiveWalletId' : 'activeWalletId';
          const activeWalletId = localStorage.getItem(activeKey);
          if (activeWalletId && loaded.length > 0) {
            const wallet = loaded.find((w) => w.id === activeWalletId);
            setActiveWalletState(wallet || loaded[0]);
          } else if (loaded.length > 0) {
            setActiveWalletState(loaded[0]);
          }
        } catch {
          clearSessionPin();
          setSessionPinState(null);
        }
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
