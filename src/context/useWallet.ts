import { createContext, useContext } from 'react';
import type { WalletData, ChainConfig, Token, GasPrice } from '../utils/crypto';

export interface WalletContextType {
  wallets: WalletData[];
  activeWallet: WalletData | null;
  balances: Record<string, string>;
  tokenBalances: Record<string, Record<string, string>>;
  prices: Record<string, { usd: number; change24h: number }>;
  gasPrices: Record<string, GasPrice>;
  selectedChain: string;
  selectedVpn: string;
  isLoading: boolean;
  error: string | null;
  syncError: string | null;
  isLocked: boolean;
  hasPinConfigured: boolean;
  isDecoy: boolean;
  incognitoMode: boolean;
  customChains: ChainConfig[];
  customTokens: Token[];
  autoLockMinutes: number;
  torBackendActive: boolean;
  lastSyncedAt: number | null;
  clearError: () => void;
  unlockWallet: (pin: string) => Promise<boolean>;
  setupPin: (pin: string, duressPin?: string, initialWallets?: WalletData[]) => Promise<void>;
  changePin: (currentPin: string, newPin: string) => Promise<void>;
  setIncognitoMode: (active: boolean) => void;
  setAutoLockMinutes: (minutes: number) => void;
  createWallet: (name?: string, wordCount?: 12 | 24) => Promise<WalletData | null>;
  importWallet: (mnemonic: string, name?: string, derivationPath?: string) => Promise<WalletData | null>;
  importFromPrivateKey: (privateKey: string, name?: string) => Promise<WalletData | null>;
  setActiveWallet: (wallet: WalletData) => void;
  removeWallet: (walletId: string) => Promise<void>;
  renameWallet: (walletId: string, name: string) => Promise<void>;
  setSelectedChain: (chain: string) => void;
  setSelectedVpn: (vpn: string) => void;
  refreshBalances: () => Promise<void>;
  refreshTorStatus: () => Promise<boolean>;
  disconnect: () => void;
  wipeAllData: () => void;
  addChain: (chain: ChainConfig) => ChainConfig;
  removeChain: (key: string) => void;
  importCustomToken: (address: string, symbol: string, decimals: number, name: string) => Promise<void>;
  deleteCustomToken: (address: string) => void;
}

export const WalletContext = createContext<WalletContextType | undefined>(undefined);

export function useWallet(): WalletContextType {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error('useWallet must be used within a WalletProvider');
  }
  return context;
}
