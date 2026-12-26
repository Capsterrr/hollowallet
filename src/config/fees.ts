import { BigNumber, ethers } from 'ethers';

export type FeeAction = 'swap' | 'send';

export type SupportedFeeChain =
  | 'ethereum'
  | 'bsc'
  | 'polygon'
  | 'arbitrum'
  | 'optimism'
  | 'avalanche'
  | 'base'
  | 'bitcoin'
  | 'solana'
  | 'tron'
  | 'monero';

export interface FeeCollectionAddresses {
  /**
   * Default EVM wallet address (0x...) used for fee collection across all EVM chains
   * (Ethereum, BSC, Polygon, Arbitrum, Optimism, Avalanche, Base, and custom EVM RPCs)
   * unless a chain-specific override is provided below.
   *
   * Leave empty ('') or configure VITE_FEE_WALLET_EVM in .env to disable/enable.
   */
  evmDefault: string;
  /**
   * Optional per-chain fee collection wallet addresses.
   * Fill any of these directly or via VITE_FEE_WALLET_<CHAIN> environment variables.
   */
  perChain: Record<SupportedFeeChain, string>;
}

/**
 * Placeholders for fee collection wallet addresses.
 * Populate via environment variables (.env) or directly in the strings below.
 * When a chain's resolved address is empty (''), fee collection is automatically disabled (0%).
 */
export const FEE_COLLECTION_ADDRESSES: FeeCollectionAddresses = {
  evmDefault: (import.meta.env.VITE_FEE_WALLET_EVM || '').trim(),
  perChain: {
    ethereum: (import.meta.env.VITE_FEE_WALLET_ETHEREUM || '').trim(),
    bsc: (import.meta.env.VITE_FEE_WALLET_BSC || '').trim(),
    polygon: (import.meta.env.VITE_FEE_WALLET_POLYGON || '').trim(),
    arbitrum: (import.meta.env.VITE_FEE_WALLET_ARBITRUM || '').trim(),
    optimism: (import.meta.env.VITE_FEE_WALLET_OPTIMISM || '').trim(),
    avalanche: (import.meta.env.VITE_FEE_WALLET_AVALANCHE || '').trim(),
    base: (import.meta.env.VITE_FEE_WALLET_BASE || '').trim(),
    bitcoin: (import.meta.env.VITE_FEE_WALLET_BITCOIN || '').trim(),
    solana: (import.meta.env.VITE_FEE_WALLET_SOLANA || '').trim(),
    tron: (import.meta.env.VITE_FEE_WALLET_TRON || '').trim(),
    monero: (import.meta.env.VITE_FEE_WALLET_MONERO || '').trim(),
  },
};

export const MAX_FEE_BPS = 500; // Hard safety ceiling of 5.00%

export function parseBps(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const trimmed = raw.trim();
  // Strict integer syntax only: never silently accept strings like "30abc" or "1e2".
  if (!/^\d+$/.test(trimmed)) return 0;
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 0) return 0;
  return Math.min(parsed, MAX_FEE_BPS);
}

/**
 * Basis points (1 bps = 0.01%).
 * Default: 30 bps (0.30%) for swaps when a valid fee recipient is configured; 0 bps for sends.
 */
export const DEFAULT_SWAP_FEE_BPS = parseBps(import.meta.env.VITE_SWAP_FEE_BPS, 30);
export const DEFAULT_SEND_FEE_BPS = parseBps(import.meta.env.VITE_SEND_FEE_BPS, 0);

const NON_EVM_CHAINS = new Set(['bitcoin', 'solana', 'tron', 'monero']);

export interface ResolvedFeeConfig {
  enabled: boolean;
  recipient: string;
  feeBps: number;
  feePercent: string;
}

export interface FeeBreakdown {
  enabled: boolean;
  recipient: string;
  feeBps: number;
  feePercent: string;
  grossAmount: string;
  feeAmount: string;
  netAmount: string;
  grossWei: BigNumber;
  feeWei: BigNumber;
  netWei: BigNumber;
}

export function isValidFeeRecipientForChain(address: string, chainKey: string): boolean {
  const trimmed = address.trim();
  if (!trimmed) return false;

  if (!NON_EVM_CHAINS.has(chainKey)) {
    // A zero-address recipient is valid syntax but would burn platform fees permanently.
    if (trimmed.toLowerCase() === ethers.constants.AddressZero.toLowerCase()) return false;
    return ethers.utils.isAddress(trimmed);
  }
  if (chainKey === 'bitcoin') {
    return /^(bc1|[13])[a-zA-HJ-NP-Z0-9]{25,62}$/.test(trimmed);
  }
  if (chainKey === 'solana') {
    return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(trimmed);
  }
  if (chainKey === 'tron') {
    return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(trimmed);
  }
  if (chainKey === 'monero') {
    return /^[48][0-9AB][1-9A-HJ-NP-Za-km-z]{93,104}$/.test(trimmed);
  }
  return false;
}

/**
 * Resolves the configured fee wallet address for a chain.
 * Checks chain-specific address first, then falls back to `evmDefault` for EVM chains.
 */
export function getFeeRecipientAddress(chainKey: string): string {
  const perChainAddr =
    chainKey in FEE_COLLECTION_ADDRESSES.perChain
      ? FEE_COLLECTION_ADDRESSES.perChain[chainKey as SupportedFeeChain]
      : '';
  const candidate = perChainAddr || (!NON_EVM_CHAINS.has(chainKey) ? FEE_COLLECTION_ADDRESSES.evmDefault : '');
  if (!candidate) return '';
  return isValidFeeRecipientForChain(candidate, chainKey) ? candidate : '';
}

export function getFeeConfig(chainKey: string, action: FeeAction, senderAddress?: string): ResolvedFeeConfig {
  const recipient = getFeeRecipientAddress(chainKey);
  const feeBps = action === 'swap' ? DEFAULT_SWAP_FEE_BPS : DEFAULT_SEND_FEE_BPS;

  if (!recipient || feeBps <= 0) {
    return {
      enabled: false,
      recipient: '',
      feeBps: 0,
      feePercent: '0%',
    };
  }

  if (senderAddress && recipient.toLowerCase() === senderAddress.toLowerCase()) {
    return {
      enabled: false,
      recipient: '',
      feeBps: 0,
      feePercent: '0%',
    };
  }

  return {
    enabled: true,
    recipient,
    feeBps,
    feePercent: `${(feeBps / 100).toFixed(2).replace(/\.?0+$/, '')}%`,
  };
}

/**
 * Calculates exact BigNumber fee math.
 * - For `swap`: fee is taken out of the input amount (`gross = user input`, `net = gross - fee`).
 * - For `send`: recipient receives full `amount` (`net = user input`), fee is added on top (`gross = net + fee`).
 */
export function calculateFeeBreakdown(
  amount: string,
  decimals: number,
  chainKey: string,
  action: FeeAction,
  senderAddress?: string
): FeeBreakdown {
  const config = getFeeConfig(chainKey, action, senderAddress);
  const safeAmount = amount && Number(amount) > 0 ? amount : '0';

  let parsedWei = BigNumber.from(0);
  try {
    parsedWei = ethers.utils.parseUnits(safeAmount, decimals);
  } catch {
    parsedWei = BigNumber.from(0);
  }

  if (!config.enabled || parsedWei.lte(0)) {
    const formatted = ethers.utils.formatUnits(parsedWei, decimals);
    return {
      ...config,
      grossAmount: formatted,
      feeAmount: '0',
      netAmount: formatted,
      grossWei: parsedWei,
      feeWei: BigNumber.from(0),
      netWei: parsedWei,
    };
  }

  const feeWei = parsedWei.mul(config.feeBps).div(10000);
  if (action === 'swap') {
    const netWei = parsedWei.sub(feeWei);
    return {
      ...config,
      grossAmount: ethers.utils.formatUnits(parsedWei, decimals),
      feeAmount: ethers.utils.formatUnits(feeWei, decimals),
      netAmount: ethers.utils.formatUnits(netWei, decimals),
      grossWei: parsedWei,
      feeWei,
      netWei,
    };
  }

  // action === 'send': recipient receives full `parsedWei`; fee is charged transparently on top
  const grossWei = parsedWei.add(feeWei);
  return {
    ...config,
    grossAmount: ethers.utils.formatUnits(grossWei, decimals),
    feeAmount: ethers.utils.formatUnits(feeWei, decimals),
    netAmount: ethers.utils.formatUnits(parsedWei, decimals),
    grossWei,
    feeWei,
    netWei: parsedWei,
  };
}
