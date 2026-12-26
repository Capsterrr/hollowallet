import { BigNumber, ethers } from 'ethers';
import axios from 'axios';
import { calculateFeeBreakdown, type FeeBreakdown } from '../config/fees';

export interface WalletData {
  id: string;
  name: string;
  address: string;
  privateKey: string;
  mnemonic?: string;
  createdAt: number;
}

export interface ChainConfig {
  name: string;
  symbol: string;
  rpcUrl: string;
  fallbackRpcUrls?: string[];
  chainId: number;
  explorer: string;
  decimals: number;
  isEvm: boolean;
  isTestnet?: boolean;
  faucetUrl?: string;
  isPrivacy?: boolean;
  isBitcoin?: boolean;
  isCustom?: boolean;
}

export interface Token {
  symbol: string;
  name: string;
  address: string;
  decimals: number;
  logoUrl?: string;
}

export interface Transaction {
  hash: string;
  from: string;
  to: string;
  value: string;
  symbol: string;
  timestamp: number;
  status: 'pending' | 'confirmed' | 'failed';
  chain: string;
  feeHash?: string;
  feeAmount?: string;
}

export interface GasPrice {
  slow: string;
  standard: string;
  fast: string;
  isEip1559: boolean;
  baseFeeGwei?: string;
  priorityFeeGwei?: string;
}

export interface TxExecutionResult {
  hash: string;
  status: 'pending' | 'confirmed' | 'failed';
  feeHash?: string;
  feeAmount?: string;
  feeError?: string;
  routerAddress?: string;
}

export const CHAINS: Record<string, ChainConfig> = {
  ethereum: {
    name: 'Ethereum',
    symbol: 'ETH',
    rpcUrl: 'https://ethereum-rpc.publicnode.com',
    fallbackRpcUrls: ['https://1rpc.io/eth'],
    chainId: 1,
    explorer: 'https://etherscan.io',
    decimals: 18,
    isEvm: true,
  },
  bsc: {
    name: 'BNB Smart Chain',
    symbol: 'BNB',
    rpcUrl: 'https://bsc-dataseed.binance.org',
    fallbackRpcUrls: ['https://bsc-rpc.publicnode.com'],
    chainId: 56,
    explorer: 'https://bscscan.com',
    decimals: 18,
    isEvm: true,
  },
  polygon: {
    name: 'Polygon',
    symbol: 'POL',
    rpcUrl: 'https://polygon-bor-rpc.publicnode.com',
    fallbackRpcUrls: ['https://1rpc.io/matic'],
    chainId: 137,
    explorer: 'https://polygonscan.com',
    decimals: 18,
    isEvm: true,
  },
  arbitrum: {
    name: 'Arbitrum One',
    symbol: 'ETH',
    rpcUrl: 'https://arbitrum-one-rpc.publicnode.com',
    fallbackRpcUrls: ['https://arb1.arbitrum.io/rpc'],
    chainId: 42161,
    explorer: 'https://arbiscan.io',
    decimals: 18,
    isEvm: true,
  },
  optimism: {
    name: 'Optimism',
    symbol: 'ETH',
    rpcUrl: 'https://optimism-rpc.publicnode.com',
    fallbackRpcUrls: ['https://mainnet.optimism.io'],
    chainId: 10,
    explorer: 'https://optimistic.etherscan.io',
    decimals: 18,
    isEvm: true,
  },
  avalanche: {
    name: 'Avalanche',
    symbol: 'AVAX',
    rpcUrl: 'https://avalanche-c-chain-rpc.publicnode.com',
    fallbackRpcUrls: ['https://api.avax.network/ext/bc/C/rpc'],
    chainId: 43114,
    explorer: 'https://snowtrace.io',
    decimals: 18,
    isEvm: true,
  },
  base: {
    name: 'Base',
    symbol: 'ETH',
    rpcUrl: 'https://base-rpc.publicnode.com',
    fallbackRpcUrls: ['https://mainnet.base.org'],
    chainId: 8453,
    explorer: 'https://basescan.org',
    decimals: 18,
    isEvm: true,
  },
  bitcoin: {
    name: 'Bitcoin (Coming Soon)',
    symbol: 'BTC',
    rpcUrl: 'https://blockstream.info/api',
    chainId: 0,
    explorer: 'https://blockstream.info',
    decimals: 8,
    isEvm: false,
    isBitcoin: true,
  },
  solana: {
    name: 'Solana (Coming Soon)',
    symbol: 'SOL',
    rpcUrl: 'https://api.mainnet-beta.solana.com',
    chainId: 101,
    explorer: 'https://solscan.io',
    decimals: 9,
    isEvm: false,
  },
  tron: {
    name: 'Tron (Coming Soon)',
    symbol: 'TRX',
    rpcUrl: 'https://api.trongrid.io',
    chainId: 728126428,
    explorer: 'https://tronscan.org',
    decimals: 6,
    isEvm: false,
  },
  monero: {
    name: 'Monero (Coming Soon)',
    symbol: 'XMR',
    rpcUrl: 'http://localhost:18081',
    chainId: 0,
    explorer: 'https://blockchair.com/monero',
    decimals: 12,
    isEvm: false,
    isPrivacy: true,
  },
};

export const VPN_OPTIONS = [
  { id: 'none', name: 'Direct RPC', icon: '🌐' },
  { id: 'tor', name: 'Tor Network Proxy', icon: '🧅' },
];

export const POPULAR_TOKENS: Record<string, Token[]> = {
  ethereum: [
    { symbol: 'ETH', name: 'Ethereum', address: ethers.constants.AddressZero, decimals: 18 },
    { symbol: 'USDC', name: 'USD Coin', address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', decimals: 6 },
    { symbol: 'USDT', name: 'Tether USD', address: '0xdAC17F958D2ee523a2206206994597C13D831ec7', decimals: 6 },
    { symbol: 'WBTC', name: 'Wrapped Bitcoin', address: '0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599', decimals: 8 },
    { symbol: 'WETH', name: 'Wrapped Ether', address: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', decimals: 18 },
    { symbol: 'UNI', name: 'Uniswap', address: '0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984', decimals: 18 },
    { symbol: 'LINK', name: 'Chainlink', address: '0x514910771AF9Ca656af840dff83E8264EcF986CA', decimals: 18 },
    { symbol: 'AAVE', name: 'Aave', address: '0x7Fc66500c84A76Ad7e9c93437bFc5Ac33E2DDaE9', decimals: 18 },
    { symbol: 'MKR', name: 'Maker', address: '0x9f8F72aA9304c8B593d555F12eF6589cC3A579A2', decimals: 18 },
    { symbol: 'DAI', name: 'Dai Stablecoin', address: '0x6B175474E89094C44Da98b954EedeAC495271d0F', decimals: 18 },
    { symbol: 'SUSHI', name: 'SushiSwap', address: '0x6B3595068778DD592e39A122f4f5a5cF09C90fE2', decimals: 18 },
    { symbol: 'CRV', name: 'Curve DAO', address: '0xD533a949740bb3306d119CC777fa900bA034cd52', decimals: 18 },
  ],
  bsc: [
    { symbol: 'BNB', name: 'BNB', address: ethers.constants.AddressZero, decimals: 18 },
    { symbol: 'USDC', name: 'USD Coin', address: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', decimals: 18 },
    { symbol: 'USDT', name: 'Tether USD', address: '0x55d398326f99059fF775485246999027B3197955', decimals: 18 },
    { symbol: 'CAKE', name: 'PancakeSwap', address: '0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82', decimals: 18 },
    { symbol: 'BUSD', name: 'Binance USD', address: '0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56', decimals: 18 },
    { symbol: 'WBNB', name: 'Wrapped BNB', address: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c', decimals: 18 },
    { symbol: 'XVS', name: 'Venus', address: '0xcF6BB5389c92Bdda8a3747Ddb454cB7a64626C63', decimals: 18 },
  ],
  polygon: [
    { symbol: 'POL', name: 'Polygon', address: ethers.constants.AddressZero, decimals: 18 },
    { symbol: 'USDC', name: 'USD Coin', address: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', decimals: 6 },
    { symbol: 'USDT', name: 'Tether USD', address: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F', decimals: 6 },
    { symbol: 'QUICK', name: 'QuickSwap', address: '0x831753DD7087CaC61aB5644b308642cc1c33Dc13', decimals: 18 },
    { symbol: 'WPOL', name: 'Wrapped POL', address: '0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270', decimals: 18 },
  ],
  arbitrum: [
    { symbol: 'ETH', name: 'Ethereum', address: ethers.constants.AddressZero, decimals: 18 },
    { symbol: 'USDC', name: 'USD Coin', address: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', decimals: 6 },
    { symbol: 'USDT', name: 'Tether USD', address: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9', decimals: 6 },
    { symbol: 'ARB', name: 'Arbitrum', address: '0x912CE59144191C1204E64559FE8253a0e49E6548', decimals: 18 },
    { symbol: 'WETH', name: 'Wrapped Ether', address: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1', decimals: 18 },
    { symbol: 'GMX', name: 'GMX', address: '0xfc5A1A6EB076a2C7aD06eD22C90d7E710E35ad0a', decimals: 18 },
  ],
  optimism: [
    { symbol: 'ETH', name: 'Ethereum', address: ethers.constants.AddressZero, decimals: 18 },
    { symbol: 'USDC', name: 'USD Coin', address: '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85', decimals: 6 },
    { symbol: 'USDT', name: 'Tether USD', address: '0x94b008aA00579c1307B0EF2c499aD98a8ce58e58', decimals: 6 },
    { symbol: 'OP', name: 'Optimism', address: '0x4200000000000000000000000000000000000042', decimals: 18 },
    { symbol: 'WETH', name: 'Wrapped Ether', address: '0x4200000000000000000000000000000000000006', decimals: 18 },
  ],
  avalanche: [
    { symbol: 'AVAX', name: 'Avalanche', address: ethers.constants.AddressZero, decimals: 18 },
    { symbol: 'USDC', name: 'USD Coin', address: '0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E', decimals: 6 },
    { symbol: 'USDT', name: 'Tether USD', address: '0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7', decimals: 6 },
    { symbol: 'JOE', name: 'Trader Joe', address: '0x6e84a6216eA6dACC71eE8E6b0a5B7322EEbC0fDd', decimals: 18 },
    { symbol: 'WAVAX', name: 'Wrapped AVAX', address: '0xB31f66AA3C1e785363F0875A1B74E27b85FD66c7', decimals: 18 },
  ],
  base: [
    { symbol: 'ETH', name: 'Ethereum', address: ethers.constants.AddressZero, decimals: 18 },
    { symbol: 'USDC', name: 'USD Coin', address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', decimals: 6 },
    { symbol: 'WETH', name: 'Wrapped Ether', address: '0x4200000000000000000000000000000000000006', decimals: 18 },
    { symbol: 'DEGEN', name: 'Degen', address: '0x4ed4E862860beD51a9570b96d89aF5E1B0Efefed', decimals: 18 },
  ],
};

export const ERC20_ABI = [
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function balanceOf(address owner) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function transfer(address to, uint256 amount) returns (bool)',
  'event Transfer(address indexed from, address indexed to, uint256 value)',
];

export const LIDO_STETH_ADDRESS = '0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84';
const LIDO_ABI = [
  'function submit(address _referral) external payable returns (uint256)',
];

export function isNativeTokenAddress(address: string): boolean {
  return !address || address.toLowerCase() === ethers.constants.AddressZero.toLowerCase();
}

export function isZeroAddress(address: string): boolean {
  return Boolean(address) && address.trim().toLowerCase() === ethers.constants.AddressZero.toLowerCase();
}

/**
 * Parses a strictly positive decimal token amount into atomic units.
 * Rejects exponent notation, malformed input, and precision beyond the token's decimals.
 */
export function parsePositiveAmount(amount: string, decimals: number): BigNumber {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 255) {
    throw new Error('Invalid token decimals');
  }
  const trimmed = (amount || '').trim();
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(trimmed)) {
    throw new Error('Enter a valid positive amount');
  }
  const normalized = trimmed.startsWith('.') ? `0${trimmed}` : trimmed;
  const withoutTrailingDot = normalized.endsWith('.') ? normalized.slice(0, -1) : normalized;
  const [, fraction = ''] = withoutTrailingDot.split('.');
  if (fraction.length > decimals) {
    throw new Error(`Amount supports at most ${decimals} decimal places`);
  }
  const value = ethers.utils.parseUnits(withoutTrailingDot, decimals);
  if (value.lte(0)) {
    throw new Error('Amount must be greater than zero');
  }
  return value;
}

export function getAmountValidationError(amount: string, decimals: number): string | null {
  try {
    parsePositiveAmount(amount, decimals);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : 'Invalid amount';
  }
}

export function isEvmChain(chainKey: string): boolean {
  const chain = getAllChains()[chainKey];
  return Boolean(chain && chain.isEvm !== false);
}

function toArrayBufferBytes(input: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(new ArrayBuffer(input.byteLength));
  copy.set(input);
  return copy;
}

function randomArrayBufferBytes(length: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(length));
  crypto.getRandomValues(bytes);
  return bytes;
}

export interface ScrambledKey {
  partA: Uint8Array;
  partB: Uint8Array;
  checksum: string;
}

export function scrambleKey(key: string): ScrambledKey {
  const bytes = new TextEncoder().encode(key);
  const partA = crypto.getRandomValues(new Uint8Array(bytes.length));
  const partB = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    partB[i] = bytes[i] ^ partA[i];
  }
  const checksum = ethers.utils.id(key);
  return { partA, partB, checksum };
}

export function descrambleKey(scrambled: ScrambledKey): string {
  const { partA, partB } = scrambled;
  const bytes = new Uint8Array(partA.length);
  for (let i = 0; i < partA.length; i++) {
    bytes[i] = partA[i] ^ partB[i];
  }
  const decoded = new TextDecoder().decode(bytes);
  bytes.fill(0);
  return decoded;
}

export function setSessionPin(pin: string): void {
  const scrambled = scrambleKey(pin);
  sessionStorage.setItem(
    'wallet_session_pin',
    JSON.stringify({
      partA: Array.from(scrambled.partA),
      partB: Array.from(scrambled.partB),
      checksum: scrambled.checksum,
    })
  );
}

export function getSessionPin(): string | null {
  const stored = sessionStorage.getItem('wallet_session_pin');
  if (!stored) return null;
  try {
    const data = JSON.parse(stored) as { partA: number[]; partB: number[]; checksum: string };
    const scrambled: ScrambledKey = {
      partA: new Uint8Array(data.partA),
      partB: new Uint8Array(data.partB),
      checksum: data.checksum,
    };
    const decoded = descrambleKey(scrambled);
    if (ethers.utils.id(decoded) !== data.checksum) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function clearSessionPin(): void {
  sessionStorage.removeItem('wallet_session_pin');
}

async function deriveKeyFromPin(pin: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const pinBytes = toArrayBufferBytes(new TextEncoder().encode(pin));
  const baseKey = await crypto.subtle.importKey(
    'raw',
    pinBytes,
    { name: 'PBKDF2' },
    false,
    ['deriveKey', 'deriveBits']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 600000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptWallet(data: string, pin: string): Promise<string> {
  const salt = randomArrayBufferBytes(16);
  const iv = randomArrayBufferBytes(12);
  const key = await deriveKeyFromPin(pin, salt);
  const plaintext = toArrayBufferBytes(new TextEncoder().encode(data));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);

  const combined = new Uint8Array(salt.length + iv.length + encrypted.byteLength);
  combined.set(salt, 0);
  combined.set(iv, salt.length);
  combined.set(new Uint8Array(encrypted), salt.length + iv.length);

  let binary = '';
  for (let i = 0; i < combined.length; i++) {
    binary += String.fromCharCode(combined[i]);
  }
  return btoa(binary);
}

export async function decryptWallet(encryptedData: string, pin: string): Promise<string> {
  const decodedBinary = atob(encryptedData);
  const combined = new Uint8Array(new ArrayBuffer(decodedBinary.length));
  for (let i = 0; i < decodedBinary.length; i++) {
    combined[i] = decodedBinary.charCodeAt(i);
  }
  if (combined.length <= 28) {
    throw new Error('Corrupted encrypted vault data');
  }
  const salt = toArrayBufferBytes(combined.slice(0, 16));
  const iv = toArrayBufferBytes(combined.slice(16, 28));
  const ciphertext = toArrayBufferBytes(combined.slice(28));

  const key = await deriveKeyFromPin(pin, salt);
  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
  return new TextDecoder().decode(decrypted);
}

export async function hashPin(pin: string): Promise<string> {
  const salt = randomArrayBufferBytes(32);
  const pinBytes = toArrayBufferBytes(new TextEncoder().encode(pin));
  const baseKey = await crypto.subtle.importKey('raw', pinBytes, { name: 'PBKDF2' }, false, ['deriveBits']);
  const derivedBits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    baseKey,
    256
  );
  const hashHex = Array.from(new Uint8Array(derivedBits), (b) => b.toString(16).padStart(2, '0')).join('');
  const saltHex = Array.from(salt, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${saltHex}:${hashHex}`;
}

export async function verifyPin(pin: string, storedHash: string): Promise<boolean> {
  if (!storedHash) return false;

  let computedHash = '';
  let expectedHash = storedHash;

  if (!storedHash.includes(':')) {
    const data = toArrayBufferBytes(new TextEncoder().encode(pin));
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    computedHash = Array.from(new Uint8Array(hashBuffer), (b) => b.toString(16).padStart(2, '0')).join('');
  } else {
    const parts = storedHash.split(':');
    if (parts.length !== 2 || !/^[0-9a-f]+$/i.test(parts[0]) || parts[0].length % 2 !== 0) {
      return false;
    }
    const [saltHex, expected] = parts;
    expectedHash = expected;
    const salt = new Uint8Array(new ArrayBuffer(saltHex.length / 2));
    for (let i = 0; i < salt.length; i++) {
      salt[i] = parseInt(saltHex.slice(i * 2, i * 2 + 2), 16);
    }
    const pinBytes = toArrayBufferBytes(new TextEncoder().encode(pin));
    const baseKey = await crypto.subtle.importKey('raw', pinBytes, { name: 'PBKDF2' }, false, ['deriveBits']);
    const derivedBits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
      baseKey,
      256
    );
    computedHash = Array.from(new Uint8Array(derivedBits), (b) => b.toString(16).padStart(2, '0')).join('');
  }

  if (computedHash.length !== expectedHash.length) return false;
  let result = 0;
  for (let i = 0; i < computedHash.length; i++) {
    result |= computedHash.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return result === 0;
}

export function generateMnemonic(wordCount: 12 | 24 = 12): string {
  const entropyLen = wordCount === 24 ? 32 : 16;
  const entropy = crypto.getRandomValues(new Uint8Array(entropyLen));
  return ethers.utils.entropyToMnemonic(entropy);
}

export function isValidMnemonic(mnemonic: string): boolean {
  return ethers.utils.isValidMnemonic(mnemonic.trim().toLowerCase().replace(/\s+/g, ' '));
}

export function walletFromMnemonic(
  mnemonic: string,
  name: string = 'Wallet',
  derivationPath: string = "m/44'/60'/0'/0/0"
): WalletData {
  const normalized = mnemonic.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!ethers.utils.isValidMnemonic(normalized)) {
    throw new Error('Invalid BIP-39 mnemonic phrase');
  }
  const wallet = ethers.Wallet.fromMnemonic(normalized, derivationPath);
  return {
    id: generateWalletId(),
    name,
    address: wallet.address,
    privateKey: wallet.privateKey,
    mnemonic: normalized,
    createdAt: Date.now(),
  };
}

export function walletFromPrivateKey(privateKey: string, name: string = 'Wallet'): WalletData {
  const trimmed = privateKey.trim();
  const normalizedKey = trimmed.startsWith('0x') ? trimmed : `0x${trimmed}`;
  const wallet = new ethers.Wallet(normalizedKey);
  return {
    id: generateWalletId(),
    name,
    address: wallet.address,
    privateKey: wallet.privateKey,
    createdAt: Date.now(),
  };
}

function generateWalletId(): string {
  const array = new Uint8Array(8);
  crypto.getRandomValues(array);
  return 'wallet_' + Array.from(array, (b) => b.toString(16).padStart(2, '0')).join('');
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export function apiUrl(path: string): string {
  return API_BASE_URL ? `${API_BASE_URL}${path}` : path;
}

export async function getTorStatus(): Promise<{ status: 'active' | 'inactive'; message: string }> {
  try {
    const response = await fetch(apiUrl('/api/tor-status'));
    if (!response.ok) {
      return { status: 'inactive', message: 'Backend Tor endpoint unavailable' };
    }
    const data = (await response.json()) as { status?: string; message?: string };
    return {
      status: data.status === 'active' ? 'active' : 'inactive',
      message: data.message || 'Tor status unknown',
    };
  } catch {
    return { status: 'inactive', message: 'Backend server unreachable' };
  }
}

export async function torProxyRequest<T = unknown>(
  url: string,
  method: 'GET' | 'POST',
  data: unknown = null
): Promise<T> {
  if (method === 'GET') {
    const response = await fetch(apiUrl(`/api/proxy?url=${encodeURIComponent(url)}`), {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      const errBody = await response.json().catch(() => ({})) as { error?: string };
      throw new Error(errBody.error || `Proxy GET error (${response.status})`);
    }
    return (await response.json()) as T;
  }

  const response = await fetch(apiUrl('/api/proxy'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, data }),
  });
  if (!response.ok) {
    const errBody = await response.json().catch(() => ({})) as { error?: string };
    throw new Error(errBody.error || `Proxy POST error (${response.status})`);
  }
  return (await response.json()) as T;
}

let rpcRequestId = 1;

class TorJsonRpcProvider extends ethers.providers.StaticJsonRpcProvider {
  private readonly targetUrl: string;

  constructor(targetUrl: string, network?: ethers.providers.Networkish) {
    super(targetUrl, network);
    this.targetUrl = targetUrl;
  }

  override async send(method: string, params: Array<unknown>): Promise<unknown> {
    const payload = {
      jsonrpc: '2.0',
      id: rpcRequestId++,
      method,
      params,
    };
    const res = await torProxyRequest<{
      result?: unknown;
      error?: { code?: number; message?: string };
    }>(this.targetUrl, 'POST', payload);

    if (res?.error) {
      throw new Error(res.error.message || `RPC error ${res.error.code ?? ''}`);
    }
    return res?.result;
  }
}

/**
 * Verifies the endpoint's actual eth_chainId against the configured chain. StaticJsonRpcProvider
 * otherwise trusts the configured chainId blindly, which could sign wrong-chain transactions.
 */
async function assertProviderChainId(
  provider: ethers.providers.JsonRpcProvider,
  expectedChainId: number
): Promise<void> {
  const raw = (await provider.send('eth_chainId', [])) as string | number;
  const actual = typeof raw === 'string' ? parseInt(raw, 16) : Number(raw);
  if (!Number.isSafeInteger(actual) || actual !== expectedChainId) {
    throw new Error(
      `RPC endpoint chain ID mismatch (expected ${expectedChainId}, endpoint reported ${String(raw)})`
    );
  }
}

export function getJsonRpcProvider(
  chainKey: string,
  useTor: boolean = false,
  rpcOverride?: string
): ethers.providers.JsonRpcProvider {
  const chain = getAllChains()[chainKey];
  if (!chain || !chain.isEvm) {
    throw new Error(`EVM RPC is not supported for ${chain?.name || chainKey}`);
  }
  const targetUrl = rpcOverride || chain.rpcUrl;
  const network = { name: chain.name, chainId: chain.chainId };

  if (useTor) {
    return new TorJsonRpcProvider(targetUrl, network);
  }
  return new ethers.providers.StaticJsonRpcProvider(targetUrl, network);
}

async function withEvmProviderFallback<T>(
  chainKey: string,
  useTor: boolean,
  fn: (provider: ethers.providers.JsonRpcProvider) => Promise<T>
): Promise<T> {
  const chain = getAllChains()[chainKey];
  if (!chain || !chain.isEvm) {
    throw new Error(`Unsupported EVM chain: ${chainKey}`);
  }
  const candidates = [chain.rpcUrl, ...(chain.fallbackRpcUrls || [])];
  let lastError: unknown = null;

  for (const rpcUrl of candidates) {
    try {
      const provider = getJsonRpcProvider(chainKey, useTor, rpcUrl);
      await assertProviderChainId(provider, chain.chainId);
      return await fn(provider);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('All RPC endpoints failed');
}

export async function getBalance(address: string, chainKey: string, useTor: boolean = false): Promise<string> {
  const chain = getAllChains()[chainKey];
  if (!chain) return '0';
  if (!chain.isEvm) {
    // Non-EVM signers are not active yet; do not query non-EVM chains with an EVM 0x address
    return '0';
  }

  // Let RPC failures propagate so the UI can distinguish "unavailable" from a real zero balance.
  return withEvmProviderFallback(chainKey, useTor, async (provider) => {
    const balance = await provider.getBalance(address);
    return ethers.utils.formatUnits(balance, chain.decimals);
  });
}

export async function getTokenBalance(
  address: string,
  tokenAddress: string,
  chainKey: string,
  useTor: boolean = false
): Promise<string> {
  const chain = getAllChains()[chainKey];
  if (!chain || !chain.isEvm || isNativeTokenAddress(tokenAddress)) return '0';

  return withEvmProviderFallback(chainKey, useTor, async (provider) => {
    const token = new ethers.Contract(tokenAddress, ERC20_ABI, provider);
    const [balance, decimals] = await Promise.all([
      token.balanceOf(address) as Promise<BigNumber>,
      token.decimals() as Promise<number>,
    ]);
    return ethers.utils.formatUnits(balance, decimals);
  });
}

/**
 * Fetches authoritative ERC-20 metadata from the chain after confirming the target
 * is a deployed contract. Used to prevent importing fake symbol/decimals metadata.
 */
export async function fetchTokenMetadata(
  tokenAddress: string,
  chainKey: string,
  useTor: boolean = false
): Promise<{ symbol: string; decimals: number }> {
  if (!ethers.utils.isAddress(tokenAddress) || isNativeTokenAddress(tokenAddress)) {
    throw new Error('Invalid ERC-20 contract address');
  }
  return withEvmProviderFallback(chainKey, useTor, async (provider) => {
    const code = await provider.getCode(tokenAddress);
    if (!code || code === '0x' || code === '0x0') {
      throw new Error('Address has no contract bytecode on this network');
    }
    const token = new ethers.Contract(tokenAddress, ERC20_ABI, provider);
    const [rawDecimals, rawSymbol] = await Promise.all([
      token.decimals() as Promise<number>,
      token.symbol().catch(() => 'TOKEN') as Promise<string>,
    ]);
    const decimals = Number(rawDecimals);
    if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) {
      throw new Error('Contract returned unsupported decimals');
    }
    const symbol = String(rawSymbol || 'TOKEN').trim().slice(0, 24).toUpperCase();
    return { symbol: symbol || 'TOKEN', decimals };
  });
}

export async function getGasPrice(chainKey: string, useTor: boolean = false): Promise<GasPrice> {
  const chain = getAllChains()[chainKey];
  if (!chain || !chain.isEvm) {
    return { slow: '0', standard: '0', fast: '0', isEip1559: false };
  }

  try {
    return await withEvmProviderFallback(chainKey, useTor, async (provider) => {
      const feeData = await provider.getFeeData();
      const baseWei = feeData.maxFeePerGas || feeData.gasPrice || (await provider.getGasPrice());
      const gwei = parseFloat(ethers.utils.formatUnits(baseWei, 'gwei'));
      return {
        slow: (gwei * 0.9).toFixed(2),
        standard: gwei.toFixed(2),
        fast: (gwei * 1.25).toFixed(2),
        isEip1559: Boolean(feeData.maxFeePerGas && feeData.maxPriorityFeePerGas),
        baseFeeGwei: feeData.lastBaseFeePerGas
          ? parseFloat(ethers.utils.formatUnits(feeData.lastBaseFeePerGas, 'gwei')).toFixed(2)
          : undefined,
        priorityFeeGwei: feeData.maxPriorityFeePerGas
          ? parseFloat(ethers.utils.formatUnits(feeData.maxPriorityFeePerGas, 'gwei')).toFixed(2)
          : undefined,
      };
    });
  } catch {
    return { slow: '1', standard: '2', fast: '3', isEip1559: false };
  }
}

function applySpeedMultiplier(value: BigNumber, gasSpeed: 'slow' | 'standard' | 'fast'): BigNumber {
  if (gasSpeed === 'slow') return value.mul(90).div(100);
  if (gasSpeed === 'fast') return value.mul(125).div(100);
  return value;
}

async function buildFeeOverrides(
  provider: ethers.providers.JsonRpcProvider,
  gasSpeed: 'slow' | 'standard' | 'fast'
): Promise<ethers.providers.TransactionRequest> {
  const feeData = await provider.getFeeData();
  if (feeData.maxFeePerGas && feeData.maxPriorityFeePerGas) {
    return {
      maxFeePerGas: applySpeedMultiplier(feeData.maxFeePerGas, gasSpeed),
      maxPriorityFeePerGas: applySpeedMultiplier(feeData.maxPriorityFeePerGas, gasSpeed),
    };
  }
  const gasPrice = feeData.gasPrice || (await provider.getGasPrice());
  return {
    gasPrice: applySpeedMultiplier(gasPrice, gasSpeed),
  };
}

export async function estimateGas(
  from: string,
  to: string,
  amount: string,
  chainKey: string,
  useTor: boolean = false,
  tokenAddress?: string
): Promise<string> {
  const chain = getAllChains()[chainKey];
  if (!chain || !chain.isEvm) {
    throw new Error(`Gas estimation is not supported on ${chain?.name || chainKey}`);
  }

  // Never fabricate a gas number on failure: a failed simulation must block signing.
  return withEvmProviderFallback(chainKey, useTor, async (provider) => {
    const feeData = await provider.getFeeData();
    const effectivePrice = feeData.maxFeePerGas || feeData.gasPrice || (await provider.getGasPrice());

    let gasEstimate: BigNumber;
    if (tokenAddress && !isNativeTokenAddress(tokenAddress)) {
      const contract = new ethers.Contract(tokenAddress, ERC20_ABI, provider);
      const decimals = (await contract.decimals()) as number;
      const value = parsePositiveAmount(amount, Number(decimals));
      gasEstimate = await contract.estimateGas.transfer(to, value, { from });
    } else {
      const value = parsePositiveAmount(amount, chain.decimals);
      gasEstimate = await provider.estimateGas({ from, to, value });
    }

    const gasCost = gasEstimate.mul(effectivePrice);
    return ethers.utils.formatUnits(gasCost, chain.decimals);
  });
}

async function getHealthyProvider(chainKey: string, useTor: boolean): Promise<ethers.providers.JsonRpcProvider> {
  return withEvmProviderFallback(chainKey, useTor, async (provider) => {
    await provider.getBlockNumber();
    return provider;
  });
}

/** Returns true when the address has deployed bytecode on the selected chain. */
export async function isContractAddress(
  address: string,
  chainKey: string,
  useTor: boolean = false
): Promise<boolean> {
  if (!ethers.utils.isAddress(address)) return false;
  // Let RPC failures throw so callers never mistake an unchecked contract for an EOA.
  return withEvmProviderFallback(chainKey, useTor, async (provider) => {
    const code = await provider.getCode(address);
    return Boolean(code && code !== '0x' && code !== '0x0');
  });
}

export async function sendTransaction(
  privateKey: string,
  toAddress: string,
  amount: string,
  chainKey: string,
  gasSpeed: 'slow' | 'standard' | 'fast' = 'standard',
  useTor: boolean = false
): Promise<TxExecutionResult> {
  const chain = getAllChains()[chainKey];
  if (!chain || !chain.isEvm) {
    throw new Error(`Sending transactions is not yet supported on ${chain?.name || chainKey}`);
  }
  if (isZeroAddress(toAddress)) {
    throw new Error('Recipient cannot be the zero address');
  }
  if (!ethers.utils.isAddress(toAddress)) {
    throw new Error('Invalid recipient EVM address');
  }

  const amountWei = parsePositiveAmount(amount, chain.decimals);
  const normalizedAmount = ethers.utils.formatUnits(amountWei, chain.decimals);
  const provider = await getHealthyProvider(chainKey, useTor);
  const wallet = new ethers.Wallet(privateKey, provider);
  const feeBreakdown: FeeBreakdown = calculateFeeBreakdown(
    normalizedAmount,
    chain.decimals,
    chainKey,
    'send',
    wallet.address
  );

  if (feeBreakdown.netWei.lte(0)) {
    throw new Error('Amount must be greater than zero');
  }

  const feeOverrides = await buildFeeOverrides(provider, gasSpeed);
  const effectiveGasPrice = feeOverrides.maxFeePerGas || feeOverrides.gasPrice || BigNumber.from(0);
  const estimatedTransferGas = await provider.estimateGas({
    from: wallet.address,
    to: toAddress,
    value: feeBreakdown.netWei,
  });
  const gasLimit = estimatedTransferGas.mul(120).div(100);
  const gasBudget = gasLimit.mul(effectiveGasPrice).mul(feeBreakdown.enabled ? 2 : 1);
  const balance = await provider.getBalance(wallet.address);

  if (balance.lt(feeBreakdown.grossWei.add(gasBudget))) {
    throw new Error(`Insufficient ${chain.symbol} balance for transfer, fee, and gas`);
  }

  const tx = await wallet.sendTransaction({
    to: toAddress,
    value: feeBreakdown.netWei,
    ...feeOverrides,
    gasLimit,
    chainId: chain.chainId,
  });

  if (!feeBreakdown.enabled || feeBreakdown.feeWei.lte(0)) {
    return { hash: tx.hash, status: 'pending' };
  }

  // Wait for primary transfer confirmation before collecting platform fee
  const receipt = await tx.wait(1);
  if (receipt.status !== 1) {
    return { hash: tx.hash, status: 'failed' };
  }

  try {
    const feeTx = await wallet.sendTransaction({
      to: feeBreakdown.recipient,
      value: feeBreakdown.feeWei,
      ...feeOverrides,
      chainId: chain.chainId,
    });
    return {
      hash: tx.hash,
      status: 'confirmed',
      feeHash: feeTx.hash,
      feeAmount: feeBreakdown.feeAmount,
    };
  } catch (feeErr) {
    return {
      hash: tx.hash,
      status: 'confirmed',
      feeError: feeErr instanceof Error ? feeErr.message : 'Fee transfer failed',
    };
  }
}

export async function sendTokenTransaction(
  privateKey: string,
  tokenAddress: string,
  toAddress: string,
  amount: string,
  chainKey: string,
  gasSpeed: 'slow' | 'standard' | 'fast' = 'standard',
  useTor: boolean = false,
  expectedDecimals?: number
): Promise<TxExecutionResult> {
  const chain = getAllChains()[chainKey];
  if (!chain || !chain.isEvm) {
    throw new Error(`Token transfers are not yet supported on ${chain?.name || chainKey}`);
  }
  if (isZeroAddress(toAddress)) {
    throw new Error('Recipient cannot be the zero address');
  }
  if (isZeroAddress(tokenAddress)) {
    throw new Error('Invalid token contract address');
  }
  if (!ethers.utils.isAddress(tokenAddress) || !ethers.utils.isAddress(toAddress)) {
    throw new Error('Invalid token or recipient address');
  }

  const provider = await getHealthyProvider(chainKey, useTor);
  const wallet = new ethers.Wallet(privateKey, provider);
  const token = new ethers.Contract(tokenAddress, ERC20_ABI, wallet);

  const [decimals, tokenBalance, nativeBalance] = await Promise.all([
    token.decimals() as Promise<number>,
    token.balanceOf(wallet.address) as Promise<BigNumber>,
    provider.getBalance(wallet.address),
  ]);

  const tokenDecimals = Number(decimals);
  const curatedToken = (POPULAR_TOKENS[chainKey] || []).find(
    (t) => !isNativeTokenAddress(t.address) && t.address.toLowerCase() === tokenAddress.toLowerCase()
  );
  if (curatedToken && curatedToken.decimals !== tokenDecimals) {
    throw new Error(
      `Token decimals mismatch on network (expected ${curatedToken.decimals}, RPC reported ${tokenDecimals}). Transfer aborted.`
    );
  }
  if (expectedDecimals !== undefined && expectedDecimals !== tokenDecimals) {
    throw new Error('Token decimals do not match the reviewed value. Transfer aborted.');
  }
  const amountWei = parsePositiveAmount(amount, tokenDecimals);
  const normalizedAmount = ethers.utils.formatUnits(amountWei, tokenDecimals);
  const feeBreakdown = calculateFeeBreakdown(
    normalizedAmount,
    tokenDecimals,
    chainKey,
    'send',
    wallet.address
  );
  if (feeBreakdown.netWei.lte(0)) {
    throw new Error('Amount must be greater than zero');
  }
  if (tokenBalance.lt(feeBreakdown.grossWei)) {
    throw new Error('Insufficient token balance');
  }

  const feeOverrides = await buildFeeOverrides(provider, gasSpeed);
  const effectiveGasPrice = feeOverrides.maxFeePerGas || feeOverrides.gasPrice || BigNumber.from(0);
  const estimatedGas = await token.estimateGas.transfer(toAddress, feeBreakdown.netWei);
  const gasLimit = estimatedGas.mul(120).div(100);
  const gasBudget = gasLimit.mul(effectiveGasPrice).mul(feeBreakdown.enabled ? 2 : 1);
  const txOverrides = { ...feeOverrides, gasLimit, chainId: chain.chainId };

  if (nativeBalance.lt(gasBudget)) {
    throw new Error(`Insufficient ${chain.symbol} for gas fees`);
  }

  const tx = (await token.transfer(toAddress, feeBreakdown.netWei, txOverrides)) as ethers.ContractTransaction;

  if (!feeBreakdown.enabled || feeBreakdown.feeWei.lte(0)) {
    return { hash: tx.hash, status: 'pending' };
  }

  const receipt = await tx.wait(1);
  if (receipt.status !== 1) {
    return { hash: tx.hash, status: 'failed' };
  }

  try {
    const feeTx = (await token.transfer(feeBreakdown.recipient, feeBreakdown.feeWei, txOverrides)) as ethers.ContractTransaction;
    return {
      hash: tx.hash,
      status: 'confirmed',
      feeHash: feeTx.hash,
      feeAmount: feeBreakdown.feeAmount,
    };
  } catch (feeErr) {
    return {
      hash: tx.hash,
      status: 'confirmed',
      feeError: feeErr instanceof Error ? feeErr.message : 'Token fee transfer failed',
    };
  }
}

const LOCAL_TXS_KEY = 'local_transactions';
const ETHERSCAN_API_KEY_STORAGE = 'etherscan_api_key';

export function getSavedEtherscanApiKey(): string {
  return (localStorage.getItem(ETHERSCAN_API_KEY_STORAGE) || import.meta.env.VITE_ETHERSCAN_KEY || '').trim();
}

export function saveEtherscanApiKey(key: string): void {
  const trimmed = key.trim();
  if (trimmed) {
    localStorage.setItem(ETHERSCAN_API_KEY_STORAGE, trimmed);
  } else {
    localStorage.removeItem(ETHERSCAN_API_KEY_STORAGE);
  }
}

export function saveLocalTransaction(tx: Transaction): void {
  try {
    const saved = localStorage.getItem(LOCAL_TXS_KEY);
    const allTxs: Transaction[] = saved ? JSON.parse(saved) : [];
    const deduped = allTxs.filter((existing) => existing.hash.toLowerCase() !== tx.hash.toLowerCase());
    deduped.unshift(tx);
    localStorage.setItem(LOCAL_TXS_KEY, JSON.stringify(deduped.slice(0, 100)));
  } catch (e) {
    console.error('Error saving local transaction:', e);
  }
}

export function updateLocalTransactionStatus(
  hash: string,
  status: 'pending' | 'confirmed' | 'failed'
): void {
  try {
    const saved = localStorage.getItem(LOCAL_TXS_KEY);
    if (!saved) return;
    const allTxs: Transaction[] = JSON.parse(saved);
    const updated = allTxs.map((tx) =>
      tx.hash.toLowerCase() === hash.toLowerCase() ? { ...tx, status } : tx
    );
    localStorage.setItem(LOCAL_TXS_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage errors
  }
}

export function getLocalTransactions(address: string, chainKey: string): Transaction[] {
  try {
    const saved = localStorage.getItem(LOCAL_TXS_KEY);
    const allTxs: Transaction[] = saved ? JSON.parse(saved) : [];
    return allTxs.filter(
      (tx) =>
        tx.chain === chainKey &&
        (tx.from.toLowerCase() === address.toLowerCase() || tx.to.toLowerCase() === address.toLowerCase())
    );
  } catch {
    return [];
  }
}

const BLOCKSCOUT_API_URLS: Record<string, string> = {
  ethereum: 'https://eth.blockscout.com/api',
  polygon: 'https://polygon.blockscout.com/api',
  arbitrum: 'https://arbitrum.blockscout.com/api',
  optimism: 'https://optimism.blockscout.com/api',
  base: 'https://base.blockscout.com/api',
};

interface ExplorerTxRecord {
  hash: string;
  from: string;
  to: string;
  value: string;
  timeStamp: string;
  isError: string;
}

interface ExplorerApiResponse {
  status: string;
  result: ExplorerTxRecord[];
}

export async function getTransactionHistory(
  address: string,
  chainKey: string,
  page: number = 1,
  useTor: boolean = false
): Promise<Transaction[]> {
  let localTxs = getLocalTransactions(address, chainKey);
  const chain = getAllChains()[chainKey];
  if (!chain || !chain.isEvm) return localTxs;

  // Reconcile pending local transactions against live RPC receipt
  const pendingLocal = localTxs.filter((tx) => tx.status === 'pending' && tx.hash.startsWith('0x'));
  if (pendingLocal.length > 0) {
    try {
      await withEvmProviderFallback(chainKey, useTor, async (provider) => {
        await Promise.all(
          pendingLocal.map(async (ptx) => {
            try {
              const receipt = await provider.getTransactionReceipt(ptx.hash);
              if (receipt) {
                const newStatus = receipt.status === 1 ? 'confirmed' : 'failed';
                updateLocalTransactionStatus(ptx.hash, newStatus);
                ptx.status = newStatus;
              }
            } catch {
              // keep pending
            }
          })
        );
      });
      localTxs = getLocalTransactions(address, chainKey);
    } catch {
      // ignore RPC failures
    }
  }

  try {
    const apiKey = getSavedEtherscanApiKey();
    let apiUrl = '';

    if (apiKey) {
      apiUrl = `https://api.etherscan.io/v2/api?chainid=${chain.chainId}&module=account&action=txlist&address=${address}&startblock=0&endblock=99999999&page=${page}&offset=20&sort=desc&apikey=${encodeURIComponent(apiKey)}`;
    } else if (BLOCKSCOUT_API_URLS[chainKey]) {
      apiUrl = `${BLOCKSCOUT_API_URLS[chainKey]}?module=account&action=txlist&address=${address}&page=${page}&offset=20&sort=desc`;
    }

    if (!apiUrl) return localTxs;

    let responseData: ExplorerApiResponse | null = null;
    if (useTor) {
      responseData = await torProxyRequest<ExplorerApiResponse>(apiUrl, 'GET', null);
    } else {
      const response = await axios.get<ExplorerApiResponse>(apiUrl, { timeout: 10000 });
      responseData = response.data;
    }

    if (responseData && responseData.status === '1' && Array.isArray(responseData.result)) {
      const apiTxs: Transaction[] = responseData.result.map((tx) => ({
        hash: tx.hash,
        from: tx.from,
        to: tx.to || '',
        value: ethers.utils.formatUnits(tx.value || '0', chain.decimals),
        symbol: chain.symbol,
        timestamp: parseInt(tx.timeStamp, 10) * 1000,
        status: tx.isError === '0' ? 'confirmed' : 'failed',
        chain: chainKey,
      }));

      const merged = [...localTxs];
      apiTxs.forEach((apiTx) => {
        const index = merged.findIndex((ltx) => ltx.hash.toLowerCase() === apiTx.hash.toLowerCase());
        if (index > -1) {
          merged[index] = apiTx;
        } else {
          merged.push(apiTx);
        }
      });
      return merged.sort((a, b) => b.timestamp - a.timestamp);
    }
    return localTxs;
  } catch {
    return localTxs;
  }
}

const COINGECKO_PRICE_URL =
  'https://api.coingecko.com/api/v3/simple/price?ids=ethereum,binancecoin,polygon-ecosystem-token,matic-network,avalanche-2,uniswap,arbitrum,optimism,tether,usd-coin,dai,wrapped-bitcoin,chainlink,aave,maker,sushi,curve-dao-token,wbnb,venus,quickswap,weth,gmx,degen-base,trader-joe,bitcoin,solana,tron,monero&vs_currencies=usd&include_24hr_change=true';

type CoinGeckoPriceResponse = Record<string, { usd?: number; usd_24h_change?: number }>;

export async function getTokenPrices(
  useTor: boolean = false
): Promise<Record<string, { usd: number; change24h: number }>> {
  try {
    let data: CoinGeckoPriceResponse;
    if (useTor) {
      data = await torProxyRequest<CoinGeckoPriceResponse>(COINGECKO_PRICE_URL, 'GET', null);
    } else {
      const response = await axios.get<CoinGeckoPriceResponse>(COINGECKO_PRICE_URL, { timeout: 10000 });
      data = response.data;
    }

    const maticEntry = data['polygon-ecosystem-token']?.usd
      ? data['polygon-ecosystem-token']
      : data['matic-network'];

    return {
      ETH: { usd: data.ethereum?.usd || 0, change24h: data.ethereum?.usd_24h_change || 0 },
      BNB: { usd: data.binancecoin?.usd || 0, change24h: data.binancecoin?.usd_24h_change || 0 },
      POL: { usd: maticEntry?.usd || 0, change24h: maticEntry?.usd_24h_change || 0 },
      WPOL: { usd: maticEntry?.usd || 0, change24h: maticEntry?.usd_24h_change || 0 },
      MATIC: { usd: maticEntry?.usd || 0, change24h: maticEntry?.usd_24h_change || 0 },
      AVAX: { usd: data['avalanche-2']?.usd || 0, change24h: data['avalanche-2']?.usd_24h_change || 0 },
      UNI: { usd: data.uniswap?.usd || 0, change24h: data.uniswap?.usd_24h_change || 0 },
      ARB: { usd: data.arbitrum?.usd || 0, change24h: data.arbitrum?.usd_24h_change || 0 },
      OP: { usd: data.optimism?.usd || 0, change24h: data.optimism?.usd_24h_change || 0 },
      USDC: { usd: data['usd-coin']?.usd ?? 0, change24h: data['usd-coin']?.usd_24h_change || 0 },
      USDT: { usd: data.tether?.usd ?? 0, change24h: data.tether?.usd_24h_change || 0 },
      DAI: { usd: data.dai?.usd ?? 0, change24h: data.dai?.usd_24h_change || 0 },
      WBTC: { usd: data['wrapped-bitcoin']?.usd || 0, change24h: data['wrapped-bitcoin']?.usd_24h_change || 0 },
      LINK: { usd: data.chainlink?.usd || 0, change24h: data.chainlink?.usd_24h_change || 0 },
      AAVE: { usd: data.aave?.usd || 0, change24h: data.aave?.usd_24h_change || 0 },
      MKR: { usd: data.maker?.usd || 0, change24h: data.maker?.usd_24h_change || 0 },
      SUSHI: { usd: data.sushi?.usd || 0, change24h: data.sushi?.usd_24h_change || 0 },
      CRV: { usd: data['curve-dao-token']?.usd || 0, change24h: data['curve-dao-token']?.usd_24h_change || 0 },
      WBNB: { usd: data.wbnb?.usd || data.binancecoin?.usd || 0, change24h: data.wbnb?.usd_24h_change || 0 },
      XVS: { usd: data.venus?.usd || 0, change24h: data.venus?.usd_24h_change || 0 },
      QUICK: { usd: data.quickswap?.usd || 0, change24h: data.quickswap?.usd_24h_change || 0 },
      WETH: { usd: data.weth?.usd || data.ethereum?.usd || 0, change24h: data.weth?.usd_24h_change || 0 },
      GMX: { usd: data.gmx?.usd || 0, change24h: data.gmx?.usd_24h_change || 0 },
      JOE: { usd: data['trader-joe']?.usd || 0, change24h: data['trader-joe']?.usd_24h_change || 0 },
      DEGEN: { usd: data['degen-base']?.usd || 0, change24h: data['degen-base']?.usd_24h_change || 0 },
      BTC: { usd: data.bitcoin?.usd || 0, change24h: data.bitcoin?.usd_24h_change || 0 },
      SOL: { usd: data.solana?.usd || 0, change24h: data.solana?.usd_24h_change || 0 },
      TRX: { usd: data.tron?.usd || 0, change24h: data.tron?.usd_24h_change || 0 },
      XMR: { usd: data.monero?.usd || 0, change24h: data.monero?.usd_24h_change || 0 },
    };
  } catch {
    return {};
  }
}

export function validateAddress(address: string): boolean {
  try {
    return ethers.utils.isAddress(address.trim());
  } catch {
    return false;
  }
}

export function validateChainAddress(address: string, chainKey: string): boolean {
  const trimmed = address.trim();
  if (!trimmed) return false;
  if (isEvmChain(chainKey)) {
    return validateAddress(trimmed);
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
  return false;
}

function parseAtomicWei(raw: string): BigNumber | null {
  const trimmed = raw.trim();
  // Bound input length/exponent so a malicious QR code cannot force huge BigNumber allocations.
  if (!trimmed || trimmed.length > 100) return null;
  try {
    if (/^[+-]?\d+(\.\d+)?[eE][+-]?\d+$/.test(trimmed)) {
      const [mantissa, expPart] = trimmed.toLowerCase().split('e');
      const exponent = parseInt(expPart, 10);
      const unsigned = mantissa.replace(/^[+-]/, '');
      const [intPart, fracPart = ''] = unsigned.split('.');
      if (!Number.isFinite(exponent) || exponent < fracPart.length || exponent - fracPart.length > 100) {
        return null;
      }
      const digits = (intPart + fracPart).replace(/^0+/, '') || '0';
      const result = BigNumber.from(digits).mul(BigNumber.from(10).pow(exponent - fracPart.length));
      return mantissa.startsWith('-') ? result.mul(-1) : result;
    }
    if (/^\d+$/.test(trimmed)) {
      return BigNumber.from(trimmed);
    }
    return null;
  } catch {
    return null;
  }
}

export function parseQRCode(code: string): { address: string; amount?: string; chainId?: number } | null {
  try {
    const trimmed = code.trim();
    if (!trimmed) return null;

    if (trimmed.toLowerCase().startsWith('ethereum:')) {
      const withoutScheme = trimmed.slice('ethereum:'.length);
      // Reject EIP-681 contract-call URIs (e.g. /transfer?address=...&uint256=...)
      // so a token contract is never mistaken for a plain recipient address.
      if (!withoutScheme || withoutScheme.includes('/')) return null;
      const [addrPart, queryPart] = withoutScheme.split('?');
      if (!addrPart) return null;
      const [address, chainIdPart] = addrPart.split('@');
      if (!validateAddress(address)) return null;

      let chainId: number | undefined;
      if (chainIdPart) {
        if (!/^\d+$/.test(chainIdPart)) return null;
        const parsedChainId = Number.parseInt(chainIdPart, 10);
        if (!Number.isSafeInteger(parsedChainId) || parsedChainId <= 0) return null;
        chainId = parsedChainId;
      }

      let amount: string | undefined;
      if (queryPart) {
        const params = new URLSearchParams(queryPart);
        if (
          params.has('address') ||
          params.has('uint256') ||
          params.has('function') ||
          params.has('amount') ||
          !/^(?:value(?:=[^&]*)?)?$/.test(queryPart.trim())
        ) {
          return null;
        }
        const valueParam = (params.get('value') || '').trim();
        if (params.has('value')) {
          // EIP-681 defines `value` strictly in atomic wei. Never guess between wei and whole
          // tokens based on digit length: a wrong guess can cost 10^12x of funds.
          const wei = valueParam ? parseAtomicWei(valueParam) : null;
          if (!wei || wei.lte(0) || wei.gt(ethers.constants.MaxUint256)) return null;
          amount = ethers.utils.formatUnits(wei, 18);
        }
      }

      const parsed: { address: string; amount?: string; chainId?: number } = { address };
      if (amount !== undefined) parsed.amount = amount;
      if (chainId !== undefined) parsed.chainId = chainId;
      return parsed;
    }

    if (trimmed.includes(':') && trimmed.startsWith('0x')) {
      const [address, amount] = trimmed.split(':');
      if (validateAddress(address) && (!amount || /^\d+(?:\.\d+)?$/.test(amount.trim()))) {
        const parsed: { address: string; amount?: string } = { address };
        if (amount && amount.trim()) parsed.amount = amount.trim();
        return parsed;
      }
    }

    if (validateAddress(trimmed)) {
      return { address: trimmed };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Builds a block explorer transaction link only when the explorer base URL uses https:
 * and the hash is a well-formed transaction hash. Blocks javascript:/data: link injection.
 */
export function safeExplorerTxUrl(explorer: string | undefined, txHash: string): string | null {
  if (!explorer || !/^0x[0-9a-fA-F]{64}$/.test(txHash || '')) return null;
  try {
    const base = new URL(explorer.trim());
    if (base.protocol !== 'https:') return null;
    return `${base.origin}${base.pathname.replace(/\/+$/, '')}/tx/${txHash}`;
  } catch {
    return null;
  }
}

export function formatAddress(address: string): string {
  if (!address) return '';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function formatBalance(balance: string, decimals: number = 6): string {
  const num = parseFloat(balance);
  if (isNaN(num) || num === 0) return '0';
  if (num < 0.000001) return '< 0.000001';
  return num.toFixed(decimals);
}

export function formatUSD(amount: number, price: number = 1): string {
  const usd = amount * price;
  if (!Number.isFinite(usd) || usd <= 0) return '$0.00';
  if (usd < 0.01) return '< $0.01';
  return usd.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

export function formatTimestamp(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now.getTime() - date.getTime();

  if (diff < 60000) return 'Just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;

  return date.toLocaleDateString();
}

export const SWAP_QUOTE_TTL_MS = 90_000;

export interface SwapQuote {
  fromToken: string;
  toToken: string;
  fromAmount: string;
  netSwapAmount: string;
  feeAmount: string;
  feePercent: string;
  feeRecipient: string;
  toAmount: string;
  minReceived: string;
  minReceivedWei: string;
  priceImpact: number | null;
  route: string[];
  estimatedGas: string | null;
  createdAt: number;
  v2Path?: string[];
  engine?: SwapEngine;
  feeTier?: number;
  routerAddress?: string;
}

export interface StakeInfo {
  validator: string;
  protocol: string;
  contractAddress: string;
  apy: number | null;
  minStake: string;
}

export interface NFTItem {
  tokenId: string;
  contractAddress: string;
  name: string;
  description: string;
  imageUrl: string;
  attributes: Record<string, string>;
}

export const V2_ROUTERS: Record<string, string> = {
  ethereum: '0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D',
  bsc: '0x10ED43C718714eb63d5aA57B78B54704E256024E',
  polygon: '0xa5E0829CaCEd8fFDD4De3c43696c57F7D7A678ff',
  base: '0x4752ba5DBc23f44D87826276BF6Fd6b1C372aD24',
};

// Arbitrum and Optimism use Uniswap V3 (deepest liquidity for the listed assets).
export const V3_ROUTERS: Record<string, string> = {
  arbitrum: '0xE592427A0AEce92De3Edee1F18E0157C05861564',
  optimism: '0xE592427A0AEce92De3Edee1F18E0157C05861564',
};

export const V3_QUOTERS: Record<string, string> = {
  arbitrum: '0x61fFE014bA17989E743c5F6cB21bF9697530B21e',
  optimism: '0x61fFE014bA17989E743c5F6cB21bF9697530B21e',
};

// Trader Joe's JoeRouter02 uses AVAX-specific native swap methods.
export const TRADER_JOE_ROUTERS: Record<string, string> = {
  avalanche: '0x60aE616a2155Ee3d9A68541Ba4544862310933d4',
};

export const WRAPPED_NATIVE: Record<string, string> = {
  ethereum: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
  bsc: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c',
  polygon: '0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270',
  arbitrum: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1',
  optimism: '0x4200000000000000000000000000000000000006',
  avalanche: '0xB31f66AA3C1e785363F0875A1B74E27b85FD66c7',
  base: '0x4200000000000000000000000000000000000006',
};

export const SWAP_ROUTERS: Record<string, string> = {
  ...V2_ROUTERS,
  ...V3_ROUTERS,
  ...TRADER_JOE_ROUTERS,
};

export const SUPPORTED_SWAP_CHAINS = [
  'ethereum',
  'bsc',
  'polygon',
  'arbitrum',
  'optimism',
  'avalanche',
  'base',
].filter((chain) => Boolean(SWAP_ROUTERS[chain]));

export type SwapEngine = 'v2' | 'v3' | 'traderjoe';

export function getSwapEngine(chainKey: string): SwapEngine | null {
  if (V2_ROUTERS[chainKey]) return 'v2';
  if (V3_ROUTERS[chainKey]) return 'v3';
  if (TRADER_JOE_ROUTERS[chainKey]) return 'traderjoe';
  return null;
}

const UNISWAP_V2_ROUTER_ABI = [
  'function getAmountsOut(uint amountIn, address[] memory path) public view returns (uint[] memory amounts)',
  'function swapExactTokensForTokens(uint amountIn, uint amountOutMin, address[] calldata path, address to, uint deadline) external returns (uint[] memory amounts)',
  'function swapExactETHForTokens(uint amountOutMin, address[] calldata path, address to, uint deadline) external payable returns (uint[] memory amounts)',
  'function swapExactTokensForETH(uint amountIn, uint amountOutMin, address[] calldata path, address to, uint deadline) external returns (uint[] memory amounts)',
  'function swapExactAVAXForTokens(uint amountOutMin, address[] calldata path, address to, uint deadline) external payable returns (uint[] memory amounts)',
  'function swapExactTokensForAVAX(uint amountIn, uint amountOutMin, address[] calldata path, address to, uint deadline) external returns (uint[] memory amounts)',
];

const UNISWAP_V3_ROUTER_ABI = [
  'function exactInputSingle((address tokenIn, address tokenOut, uint24 fee, address recipient, uint256 deadline, uint256 amountIn, uint256 amountOutMinimum, uint160 sqrtPriceLimitX96)) external payable returns (uint256 amountOut)',
  'function multicall(bytes[] calldata data) external payable returns (bytes[] memory results)',
  'function unwrapWETH9(uint256 amountMinimum, address recipient) external payable',
];

const UNISWAP_V3_QUOTER_ABI = [
  'function quoteExactInputSingle((address tokenIn, address tokenOut, uint256 amountIn, uint24 fee, uint160 sqrtPriceLimitX96)) external returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate)',
];

const UNISWAP_V3_FEE_TIERS = [100, 500, 3000, 10000];

interface V3QuoteResult {
  feeTier: number;
  amountOut: BigNumber;
}

async function findBestV3Quote(
  provider: ethers.providers.JsonRpcProvider,
  quoterAddress: string,
  tokenIn: string,
  tokenOut: string,
  amountIn: BigNumber
): Promise<V3QuoteResult | null> {
  const quoter = new ethers.Contract(quoterAddress, UNISWAP_V3_QUOTER_ABI, provider);
  const results = await Promise.all(
    UNISWAP_V3_FEE_TIERS.map(async (feeTier): Promise<V3QuoteResult | null> => {
      try {
        const raw = (await quoter.callStatic.quoteExactInputSingle({
          tokenIn,
          tokenOut,
          amountIn,
          fee: feeTier,
          sqrtPriceLimitX96: 0,
        })) as ArrayLike<BigNumber> & { amountOut?: BigNumber };
        const amountOut = raw.amountOut ?? raw[0];
        if (amountOut && amountOut.gt(0)) return { feeTier, amountOut };
        return null;
      } catch {
        return null;
      }
    })
  );
  const best = results.filter((r): r is V3QuoteResult => r !== null);
  if (best.length === 0) return null;
  return best.reduce((top, current) => (current.amountOut.gt(top.amountOut) ? current : top));
}

interface V2RouteQuote {
  path: string[];
  amountOut: BigNumber;
}

async function findBestV2Route(
  router: ethers.Contract,
  fromAddress: string,
  toAddress: string,
  wrappedAddress: string,
  amountIn: BigNumber
): Promise<V2RouteQuote | null> {
  const candidates: string[][] = [];
  const touchesWrapped =
    fromAddress.toLowerCase() === wrappedAddress.toLowerCase() ||
    toAddress.toLowerCase() === wrappedAddress.toLowerCase();
  if (!touchesWrapped) {
    candidates.push([fromAddress, toAddress]);
    candidates.push([fromAddress, wrappedAddress, toAddress]);
  } else {
    candidates.push([fromAddress, toAddress]);
  }

  let best: V2RouteQuote | null = null;
  for (const path of candidates) {
    try {
      const amounts = (await router.getAmountsOut(amountIn, path)) as BigNumber[];
      const amountOut = amounts[amounts.length - 1];
      if (amountOut.gt(0) && (!best || amountOut.gt(best.amountOut))) {
        best = { path, amountOut };
      }
    } catch {
      // Try the next candidate route.
    }
  }
  return best;
}

async function ensureTokenAllowance(
  tokenContract: ethers.Contract,
  ownerAddress: string,
  spenderAddress: string,
  amount: BigNumber,
  label: string
): Promise<void> {
  const allowance = (await tokenContract.allowance(ownerAddress, spenderAddress)) as BigNumber;
  if (allowance.gte(amount)) return;

  // Some tokens (e.g. USDT) require resetting a non-zero allowance to zero first.
  if (allowance.gt(0)) {
    const resetTx = (await tokenContract.approve(spenderAddress, BigNumber.from(0))) as ethers.ContractTransaction;
    const resetReceipt = await resetTx.wait(1);
    if (resetReceipt.status !== 1) throw new Error(`Failed to reset ${label} allowance`);
  }

  const approveTx = (await tokenContract.approve(spenderAddress, amount)) as ethers.ContractTransaction;
  const approveReceipt = await approveTx.wait(1);
  if (approveReceipt.status !== 1) throw new Error(`Failed to approve ${label}`);
}

function resolveUniqueTokenBySymbol(tokens: Token[], symbol: string): Token | null {
  if (!symbol) return null;
  const matches = tokens.filter((t) => t.symbol === symbol);
  return matches.length === 1 ? matches[0] : null;
}

export async function getSwapQuote(
  fromTokenSymbol: string,
  toTokenSymbol: string,
  amount: string,
  chainKey: string,
  useTor: boolean = false,
  slippageBps: number = 100,
  senderAddress?: string
): Promise<SwapQuote | null> {
  const engine = getSwapEngine(chainKey);
  const routerAddress = SWAP_ROUTERS[chainKey];
  const wrappedAddress = WRAPPED_NATIVE[chainKey];
  if (!engine || !routerAddress || !wrappedAddress) return null;
  if (!fromTokenSymbol || !toTokenSymbol || fromTokenSymbol === toTokenSymbol) return null;

  try {
    // Only curated, audited-list tokens may be swapped; unvetted custom/honeypot tokens are excluded.
    const tokens = POPULAR_TOKENS[chainKey] || [];
    const fromToken = resolveUniqueTokenBySymbol(tokens, fromTokenSymbol);
    const toToken = resolveUniqueTokenBySymbol(tokens, toTokenSymbol);
    if (!fromToken || !toToken) return null;

    let fromWei: BigNumber;
    try {
      fromWei = parsePositiveAmount(amount, fromToken.decimals);
    } catch {
      return null;
    }
    const normalizedAmount = ethers.utils.formatUnits(fromWei, fromToken.decimals);

    const fromAddress = isNativeTokenAddress(fromToken.address) ? wrappedAddress : fromToken.address;
    const toAddress = isNativeTokenAddress(toToken.address) ? wrappedAddress : toToken.address;
    if (fromAddress.toLowerCase() === toAddress.toLowerCase()) return null;

    const feeBreakdown = calculateFeeBreakdown(
      normalizedAmount,
      fromToken.decimals,
      chainKey,
      'swap',
      senderAddress
    );
    if (feeBreakdown.netWei.lte(0)) return null;

    const safeSlippageBps = Math.max(1, Math.min(slippageBps, 5000));
    let amountOut: BigNumber;
    let feeTier: number | undefined;
    let v2Path: string[] | undefined;
    let route: string[] = [fromTokenSymbol, toTokenSymbol];

    if (engine === 'v3') {
      const quoterAddress = V3_QUOTERS[chainKey];
      if (!quoterAddress) return null;
      const best = await withEvmProviderFallback(chainKey, useTor, (provider) =>
        findBestV3Quote(provider, quoterAddress, fromAddress, toAddress, feeBreakdown.netWei)
      );
      if (!best) return null;
      amountOut = best.amountOut;
      feeTier = best.feeTier;
    } else {
      const best = await withEvmProviderFallback(chainKey, useTor, async (provider) => {
        const router = new ethers.Contract(routerAddress, UNISWAP_V2_ROUTER_ABI, provider);
        return findBestV2Route(router, fromAddress, toAddress, wrappedAddress, feeBreakdown.netWei);
      });
      if (!best) return null;
      amountOut = best.amountOut;
      v2Path = best.path;
      route = best.path.map((address) => {
        if (address.toLowerCase() === fromAddress.toLowerCase()) return fromTokenSymbol;
        if (address.toLowerCase() === toAddress.toLowerCase()) return toTokenSymbol;
        const intermediate = tokens.find(
          (t) => !isNativeTokenAddress(t.address) && t.address.toLowerCase() === address.toLowerCase()
        );
        return intermediate?.symbol || 'Wrapped';
      });
    }

    const minOut = amountOut.mul(10000 - safeSlippageBps).div(10000);

    return {
      fromToken: fromTokenSymbol,
      toToken: toTokenSymbol,
      fromAmount: normalizedAmount,
      netSwapAmount: feeBreakdown.netAmount,
      feeAmount: feeBreakdown.feeAmount,
      feePercent: feeBreakdown.feePercent,
      feeRecipient: feeBreakdown.recipient,
      toAmount: ethers.utils.formatUnits(amountOut, toToken.decimals),
      minReceived: ethers.utils.formatUnits(minOut, toToken.decimals),
      minReceivedWei: minOut.toString(),
      // Realized price impact and final gas depend on pool state at inclusion time; do not invent constants.
      priceImpact: null,
      route,
      estimatedGas: null,
      createdAt: Date.now(),
      v2Path,
      engine,
      feeTier,
      routerAddress,
    };
  } catch (e) {
    console.error('Error fetching swap quote:', e);
    return null;
  }
}

export async function executeSwap(
  privateKey: string,
  fromTokenSymbol: string,
  toTokenSymbol: string,
  amount: string,
  chainKey: string,
  useTor: boolean = false,
  slippageBps: number = 100,
  confirmedQuote?: SwapQuote
): Promise<TxExecutionResult> {
  const engine = getSwapEngine(chainKey);
  const routerAddress = SWAP_ROUTERS[chainKey];
  const wrappedAddress = WRAPPED_NATIVE[chainKey];
  if (!engine || !routerAddress || !wrappedAddress) {
    throw new Error(`Swaps are currently supported on: ${SUPPORTED_SWAP_CHAINS.join(', ')}`);
  }

  // Restrict swaps to curated tokens so user-imported or spoofed tokens cannot enter DEX routes.
  const tokens = POPULAR_TOKENS[chainKey] || [];
  const fromToken = tokens.find((t) => t.symbol === fromTokenSymbol);
  const toToken = tokens.find((t) => t.symbol === toTokenSymbol);
  if (!fromToken || !toToken) throw new Error('Token details not found in curated list');
  if (fromTokenSymbol === toTokenSymbol) throw new Error('Cannot swap a token for itself');

  const fromIsNative = isNativeTokenAddress(fromToken.address);
  const toIsNative = isNativeTokenAddress(toToken.address);
  const fromAddress = fromIsNative ? wrappedAddress : fromToken.address;
  const toAddress = toIsNative ? wrappedAddress : toToken.address;
  if (fromAddress.toLowerCase() === toAddress.toLowerCase()) {
    throw new Error('Wrapping or unwrapping the native asset is not supported as a swap');
  }

  // Validate the confirmed quote offline before touching the network so stale, missing,
  // or mismatched confirmations can never trigger provider calls or signing.
  if (!confirmedQuote) {
    throw new Error('A reviewed swap quote is required before execution. Please review a fresh quote.');
  }
  const quoteAge = Date.now() - confirmedQuote.createdAt;
  if (!Number.isFinite(confirmedQuote.createdAt) || quoteAge > SWAP_QUOTE_TTL_MS || quoteAge < -30_000) {
    throw new Error('The reviewed swap quote has expired (quotes are valid for 90 seconds). Get a fresh quote.');
  }

  const fromWei = parsePositiveAmount(amount, fromToken.decimals);
  const normalizedAmount = ethers.utils.formatUnits(fromWei, fromToken.decimals);
  if (!Number.isFinite(slippageBps) || slippageBps < 1 || slippageBps > 5000) {
    throw new Error('Slippage tolerance is outside the permitted range (0.01% to 50%).');
  }

  const provider = await getHealthyProvider(chainKey, useTor);
  const wallet = new ethers.Wallet(privateKey, provider);

  const feeBreakdown = calculateFeeBreakdown(
    normalizedAmount,
    fromToken.decimals,
    chainKey,
    'swap',
    wallet.address
  );
  if (feeBreakdown.netWei.lte(0)) throw new Error('Swap amount is too small');

  const chain = getAllChains()[chainKey];
  const deadline = Math.floor(Date.now() / 1000) + 60 * 10;

  // WYSIWYS: execute only the confirmed route and minimum received; never silently re-route
  // or lower the user's confirmed minimum output.
  if (
    confirmedQuote.fromToken !== fromTokenSymbol ||
    confirmedQuote.toToken !== toTokenSymbol ||
    confirmedQuote.fromAmount !== normalizedAmount ||
    confirmedQuote.netSwapAmount !== feeBreakdown.netAmount ||
    (confirmedQuote.routerAddress && confirmedQuote.routerAddress.toLowerCase() !== routerAddress.toLowerCase()) ||
    (confirmedQuote.engine && confirmedQuote.engine !== engine)
  ) {
    throw new Error('Swap quote does not match the requested amount, pair, or platform fee. Review a new quote.');
  }

  const amountOutMin = confirmedQuote.minReceivedWei
    ? BigNumber.from(confirmedQuote.minReceivedWei)
    : ethers.utils.parseUnits(confirmedQuote.minReceived, toToken.decimals);
  if (amountOutMin.lte(0)) throw new Error('Confirmed minimum received is zero; refusing to swap');

  let v2Path: string[] | null = null;
  let v3FeeTier: number | null = null;

  if (engine === 'v3') {
    const quoterAddress = V3_QUOTERS[chainKey];
    if (!quoterAddress) throw new Error('Quoter contract unavailable for this network');
    const feeTier = Number(confirmedQuote.feeTier);
    if (!UNISWAP_V3_FEE_TIERS.includes(feeTier)) {
      throw new Error('Confirmed Uniswap V3 fee tier is invalid. Review a fresh quote.');
    }
    v3FeeTier = feeTier;
    // Pre-approval market check: block before paying approval gas if market is already below confirmed minimum.
    const freshBest = await findBestV3Quote(provider, quoterAddress, fromAddress, toAddress, feeBreakdown.netWei);
    if (!freshBest || freshBest.amountOut.lt(amountOutMin)) {
      throw new Error('Market output is already below your confirmed minimum received. Please review a fresh quote.');
    }
  } else {
    const candidatePath = confirmedQuote.v2Path || [fromAddress, toAddress];
    if (
      !Array.isArray(candidatePath) ||
      candidatePath.length < 2 ||
      candidatePath.length > 4 ||
      !candidatePath.every((addr) => ethers.utils.isAddress(addr)) ||
      candidatePath[0].toLowerCase() !== fromAddress.toLowerCase() ||
      candidatePath[candidatePath.length - 1].toLowerCase() !== toAddress.toLowerCase()
    ) {
      throw new Error('Confirmed swap route is invalid. Review a fresh quote.');
    }
    v2Path = candidatePath;
    const readRouter = new ethers.Contract(routerAddress, UNISWAP_V2_ROUTER_ABI, provider);
    try {
      const amounts = (await readRouter.getAmountsOut(feeBreakdown.netWei, v2Path)) as BigNumber[];
      if (amounts[amounts.length - 1].lt(amountOutMin)) {
        throw new Error('Market output is already below your confirmed minimum received. Please review a fresh quote.');
      }
    } catch (e) {
      if (e instanceof Error && e.message.includes('confirmed minimum received')) throw e;
      throw new Error('Unable to verify route liquidity right now. Transaction aborted before approval.');
    }
  }

  // Pre-flight balance checks before requesting signatures or approvals.
  const nativeBalance = await provider.getBalance(wallet.address);
  const estimatedUnits = BigNumber.from(engine === 'v3' ? 350000 : 260000);
  const feeData = await provider.getFeeData().catch(() => null);
  const gasPrice = feeData?.maxFeePerGas || feeData?.gasPrice || BigNumber.from(0);
  // When a platform fee is enabled, budget gas for both the swap transaction and the
  // follow-up fee transfer so the fee transfer does not fail solely from missing gas.
  const estimatedGasCost = gasPrice.mul(estimatedUnits).mul(feeBreakdown.enabled ? 2 : 1);

  if (fromIsNative) {
    if (nativeBalance.lt(feeBreakdown.grossWei.add(estimatedGasCost))) {
      throw new Error(`Insufficient ${fromToken.symbol} balance to cover the swap amount and gas fees`);
    }
  } else {
    const chain = getAllChains()[chainKey];
    const tokenContract = new ethers.Contract(fromToken.address, ERC20_ABI, wallet);
    const [tokenBal, currentAllowance] = (await Promise.all([
      tokenContract.balanceOf(wallet.address),
      tokenContract.allowance(wallet.address, routerAddress),
    ])) as [BigNumber, BigNumber];
    if (tokenBal.lt(feeBreakdown.grossWei)) {
      throw new Error(`Insufficient ${fromToken.symbol} balance`);
    }

    // Budget gas for the swap plus any required approval transaction(s) and the optional
    // platform-fee transfer, so execution cannot stall halfway after paying for approvals.
    const approvalTxCount = currentAllowance.gte(feeBreakdown.netWei)
      ? 0
      : currentAllowance.gt(0)
        ? 2
        : 1;
    const totalTxCount = 1 + approvalTxCount + (feeBreakdown.enabled ? 1 : 0);
    const totalGasCost = gasPrice.mul(estimatedUnits).mul(totalTxCount);
    if (nativeBalance.lt(totalGasCost)) {
      const approvalNote = approvalTxCount > 0 ? ' including token approval' : '';
      throw new Error(
        `Insufficient ${chain?.symbol || 'native'} balance to cover network gas fees${approvalNote}`
      );
    }
    if (approvalTxCount > 0) {
      await ensureTokenAllowance(tokenContract, wallet.address, routerAddress, feeBreakdown.netWei, fromToken.symbol);
    }
  }

  let tx: ethers.ContractTransaction;

  if (engine === 'v3') {
    const v3Router = new ethers.Contract(routerAddress, UNISWAP_V3_ROUTER_ABI, wallet);
    const feeTier = v3FeeTier as number;
    if (fromIsNative) {
      // The Uniswap V3 SwapRouter wraps msg.value into WETH9 when tokenIn is WETH.
      tx = (await v3Router.exactInputSingle(
        {
          tokenIn: wrappedAddress,
          tokenOut: toAddress,
          fee: feeTier,
          recipient: wallet.address,
          deadline,
          amountIn: feeBreakdown.netWei,
          amountOutMinimum: amountOutMin,
          sqrtPriceLimitX96: 0,
        },
        { value: feeBreakdown.netWei, chainId: chain.chainId }
      )) as ethers.ContractTransaction;
    } else if (toIsNative) {
      // Swap to the router, then unwrap WETH9 directly to the user's wallet in one transaction.
      const swapData = v3Router.interface.encodeFunctionData('exactInputSingle', [
        {
          tokenIn: fromAddress,
          tokenOut: toAddress,
          fee: feeTier,
          recipient: routerAddress,
          deadline,
          amountIn: feeBreakdown.netWei,
          amountOutMinimum: amountOutMin,
          sqrtPriceLimitX96: 0,
        },
      ]);
      const unwrapData = v3Router.interface.encodeFunctionData('unwrapWETH9', [amountOutMin, wallet.address]);
      tx = (await v3Router.multicall([swapData, unwrapData], { chainId: chain.chainId })) as ethers.ContractTransaction;
    } else {
      tx = (await v3Router.exactInputSingle({
        tokenIn: fromAddress,
        tokenOut: toAddress,
        fee: feeTier,
        recipient: wallet.address,
        deadline,
        amountIn: feeBreakdown.netWei,
        amountOutMinimum: amountOutMin,
        sqrtPriceLimitX96: 0,
      }, { chainId: chain.chainId })) as ethers.ContractTransaction;
    }
  } else {
    const v2Router = new ethers.Contract(routerAddress, UNISWAP_V2_ROUTER_ABI, wallet);
    const path = v2Path as string[];
    const isTraderJoe = engine === 'traderjoe';
    if (fromIsNative) {
      const method = isTraderJoe ? 'swapExactAVAXForTokens' : 'swapExactETHForTokens';
      tx = (await v2Router[method](amountOutMin, path, wallet.address, deadline, {
        value: feeBreakdown.netWei,
        chainId: chain.chainId,
      })) as ethers.ContractTransaction;
    } else if (toIsNative) {
      const method = isTraderJoe ? 'swapExactTokensForAVAX' : 'swapExactTokensForETH';
      tx = (await v2Router[method](
        feeBreakdown.netWei,
        amountOutMin,
        path,
        wallet.address,
        deadline,
        { chainId: chain.chainId }
      )) as ethers.ContractTransaction;
    } else {
      tx = (await v2Router.swapExactTokensForTokens(
        feeBreakdown.netWei,
        amountOutMin,
        path,
        wallet.address,
        deadline,
        { chainId: chain.chainId }
      )) as ethers.ContractTransaction;
    }
  }

  if (!feeBreakdown.enabled || feeBreakdown.feeWei.lte(0)) {
    return { hash: tx.hash, status: 'pending', routerAddress };
  }

  // Only collect swap fee once the swap itself confirms on-chain
  const swapReceipt = await tx.wait(1);
  if (swapReceipt.status !== 1) {
    return { hash: tx.hash, status: 'failed', routerAddress };
  }

  try {
    let feeTx: ethers.ContractTransaction;
    if (fromIsNative) {
      feeTx = await wallet.sendTransaction({
        to: feeBreakdown.recipient,
        value: feeBreakdown.feeWei,
        chainId: chain.chainId,
      });
    } else {
      const tokenContract = new ethers.Contract(fromToken.address, ERC20_ABI, wallet);
      feeTx = await tokenContract.transfer(feeBreakdown.recipient, feeBreakdown.feeWei, {
        chainId: chain.chainId,
      });
    }
    return {
      hash: tx.hash,
      status: 'confirmed',
      feeHash: feeTx.hash,
      feeAmount: feeBreakdown.feeAmount,
      routerAddress,
    };
  } catch (feeErr) {
    return {
      hash: tx.hash,
      status: 'confirmed',
      feeError: feeErr instanceof Error ? feeErr.message : 'Swap fee transfer failed',
      routerAddress,
    };
  }
}

export async function getStakeInfo(chainKey: string): Promise<StakeInfo[]> {
  if (chainKey === 'ethereum') {
    return [
      {
        validator: 'Lido',
        protocol: 'Lido Liquid Staking (stETH)',
        contractAddress: LIDO_STETH_ADDRESS,
        // Protocol yield changes continuously with network rewards; never hardcode a numeric APY promise.
        apy: null,
        minStake: 'None',
      },
    ];
  }
  return [];
}

export async function stakeTokens(
  privateKey: string,
  validatorName: string,
  amount: string,
  chainKey: string,
  useTor: boolean = false
): Promise<TxExecutionResult> {
  if (chainKey !== 'ethereum' || validatorName !== 'Lido') {
    throw new Error('On-chain staking is currently verified only for Lido (stETH) on Ethereum');
  }

  const chain = getAllChains()[chainKey];
  if (!chain || !chain.isEvm) {
    throw new Error('Staking requires an EVM network');
  }
  const value = parsePositiveAmount(amount, chain.decimals);

  const provider = await getHealthyProvider(chainKey, useTor);
  const wallet = new ethers.Wallet(privateKey, provider);

  const lido = new ethers.Contract(LIDO_STETH_ADDRESS, LIDO_ABI, wallet);
  // Referral is attribution-only; pass zero address rather than coupling staking to send-fee config.
  const referralAddress = ethers.constants.AddressZero;

  const [balance, feeData, estimatedGas] = await Promise.all([
    provider.getBalance(wallet.address),
    provider.getFeeData(),
    // A failed simulation aborts staking; never fall back to a guessed gas number.
    lido.estimateGas.submit(referralAddress, { value }),
  ]);
  const gasPrice = feeData.maxFeePerGas || feeData.gasPrice || (await provider.getGasPrice());
  const gasBudget = BigNumber.from(estimatedGas).mul(gasPrice);
  if (balance.lt(value.add(gasBudget))) {
    throw new Error('Insufficient ETH balance for stake and gas');
  }

  const tx = (await lido.submit(referralAddress, {
    value,
    gasLimit: estimatedGas.mul(120).div(100),
    chainId: chain.chainId,
  })) as ethers.ContractTransaction;
  return { hash: tx.hash, status: 'pending' };
}

export async function getNFTs(address: string, chainKey: string, useTor: boolean = false): Promise<NFTItem[]> {
  const chain = getAllChains()[chainKey];
  if (!chain || !chain.isEvm) return [];

  // Attempt Blockscout v2 NFT endpoint (public, no API key needed)
  const blockscoutHost = BLOCKSCOUT_API_URLS[chainKey]?.replace(/\/api$/, '');
  if (!blockscoutHost) return [];

  try {
    const url = `${blockscoutHost}/api/v2/addresses/${address}/nft?type=ERC-721%2CERC-1155`;
    let data: { items?: Array<Record<string, unknown>> };
    if (useTor) {
      data = await torProxyRequest<{ items?: Array<Record<string, unknown>> }>(url, 'GET', null);
    } else {
      const response = await axios.get<{ items?: Array<Record<string, unknown>> }>(url, { timeout: 10000 });
      data = response.data;
    }

    if (Array.isArray(data?.items)) {
      return data.items.slice(0, 20).map((item) => {
        const token = (item.token || {}) as Record<string, unknown>;
        const metadata = (item.metadata || {}) as Record<string, unknown>;
        return {
          tokenId: String(item.id || ''),
          contractAddress: String(token.address_hash || token.address || ''),
          name: String(metadata.name || token.name || `NFT #${String(item.id || '')}`),
          description: String(metadata.description || ''),
          imageUrl: String(item.image_url || metadata.image || ''),
          attributes: {},
        };
      });
    }
    return [];
  } catch {
    return [];
  }
}

export const DAPPS: Record<string, { name: string; url: string; category: string; logo: string }[]> = {
  ethereum: [
    { name: 'Uniswap', url: 'https://app.uniswap.org', category: 'DeFi', logo: '🦄' },
    { name: 'Aave', url: 'https://app.aave.com', category: 'DeFi', logo: '👻' },
    { name: 'Lido', url: 'https://stake.lido.fi', category: 'Staking', logo: '🌊' },
    { name: 'OpenSea', url: 'https://opensea.io', category: 'NFT', logo: '🧊' },
    { name: 'Etherscan', url: 'https://etherscan.io', category: 'Explorer', logo: '🔍' },
  ],
  bsc: [
    { name: 'PancakeSwap', url: 'https://pancakeswap.finance', category: 'DeFi', logo: '🥞' },
    { name: 'Venus', url: 'https://app.venus.io', category: 'DeFi', logo: '🪐' },
    { name: 'BscScan', url: 'https://bscscan.com', category: 'Explorer', logo: '🔍' },
  ],
  polygon: [
    { name: 'QuickSwap', url: 'https://quickswap.exchange', category: 'DeFi', logo: '⚡' },
    { name: 'OpenSea', url: 'https://opensea.io', category: 'NFT', logo: '🧊' },
    { name: 'PolygonScan', url: 'https://polygonscan.com', category: 'Explorer', logo: '🔍' },
  ],
  arbitrum: [
    { name: 'Uniswap', url: 'https://app.uniswap.org', category: 'DeFi', logo: '🦄' },
    { name: 'GMX', url: 'https://app.gmx.io', category: 'DeFi', logo: '🦊' },
    { name: 'Arbiscan', url: 'https://arbiscan.io', category: 'Explorer', logo: '🔍' },
  ],
  optimism: [
    { name: 'Uniswap', url: 'https://app.uniswap.org', category: 'DeFi', logo: '🦄' },
    { name: 'Velodrome', url: 'https://velodrome.finance', category: 'DeFi', logo: '🏎️' },
  ],
  avalanche: [
    { name: 'Trader Joe', url: 'https://traderjoexyz.com', category: 'DeFi', logo: '🦅' },
    { name: 'Pangolin', url: 'https://app.pangolin.exchange', category: 'DeFi', logo: '🐸' },
  ],
  base: [
    { name: 'Uniswap', url: 'https://app.uniswap.org', category: 'DeFi', logo: '🦄' },
    { name: 'BaseScan', url: 'https://basescan.org', category: 'Explorer', logo: '🔍' },
  ],
};

const CUSTOM_CHAINS_KEY = 'custom_chains';

function validateCustomChainInput(chain: Omit<ChainConfig, 'isEvm'> & { isEvm?: boolean }): ChainConfig {
  const rawName = (chain.name || '').trim();
  const rawSymbol = (chain.symbol || '').trim();
  const rawRpc = (chain.rpcUrl || '').trim();
  if (!rawName || !rawSymbol || !rawRpc) {
    throw new Error('Network name, currency symbol, and RPC URL are required');
  }

  let rpcUrl: URL;
  try {
    rpcUrl = new URL(rawRpc);
  } catch {
    throw new Error('RPC URL must be a valid https:// URL');
  }
  if (rpcUrl.protocol !== 'https:') {
    throw new Error('Custom RPC URL must use https:// (plain HTTP is blocked to prevent traffic tampering)');
  }
  if (rpcUrl.username || rpcUrl.password) {
    throw new Error('RPC URL must not contain embedded username/password credentials');
  }

  const chainId = Number(chain.chainId);
  if (!/^[0-9]+$/.test(String(chain.chainId).trim()) || !Number.isSafeInteger(chainId) || chainId <= 0) {
    throw new Error('Chain ID must be a positive integer (it is never defaulted to 1)');
  }

  const decimals = Number(chain.decimals ?? 18);
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) {
    throw new Error('Currency decimals must be an integer between 0 and 36');
  }

  const sanitizedName = rawName.replace(/[<>&"'`]/g, '').slice(0, 50);
  const sanitizedSymbol = rawSymbol.replace(/[<>&"'`]/g, '').slice(0, 10);
  if (!sanitizedName || !sanitizedSymbol) throw new Error('Network name or symbol is invalid');

  let sanitizedExplorer = '';
  const rawExplorer = (chain.explorer || '').trim();
  if (rawExplorer) {
    let explorerUrl: URL;
    try {
      explorerUrl = new URL(rawExplorer);
    } catch {
      throw new Error('Block explorer URL must be a valid https:// URL');
    }
    if (explorerUrl.protocol !== 'https:' || explorerUrl.username || explorerUrl.password) {
      throw new Error('Block explorer URL must use https:// (javascript: and other schemes are rejected)');
    }
    sanitizedExplorer = explorerUrl.origin + explorerUrl.pathname.replace(/\/+$/, '');
  }

  return {
    name: sanitizedName,
    symbol: sanitizedSymbol,
    rpcUrl: rpcUrl.toString(),
    chainId,
    explorer: sanitizedExplorer,
    decimals,
    isEvm: true,
    isCustom: true,
  };
}

export function getCustomChains(): Record<string, ChainConfig> {
  try {
    const saved = localStorage.getItem(CUSTOM_CHAINS_KEY);
    if (!saved) return {};
    const parsed = JSON.parse(saved) as Record<string, ChainConfig>;
    const valid: Record<string, ChainConfig> = {};
    // Re-validate stored entries so previously saved unsafe URLs or chain IDs cannot enter active chains.
    for (const [key, entry] of Object.entries(parsed || {})) {
      if (!key.startsWith('custom_') || !entry || typeof entry !== 'object') continue;
      try {
        valid[key] = validateCustomChainInput(entry);
      } catch {
        // Drop invalid entries on load rather than exposing them to signing.
      }
    }
    return valid;
  } catch {
    return {};
  }
}

export function addCustomChain(chain: Omit<ChainConfig, 'isEvm'> & { isEvm?: boolean }): ChainConfig {
  const validated = validateCustomChainInput(chain);
  const customChains = getCustomChains();
  const key = `custom_${validated.name.toLowerCase().replace(/\s+/g, '_')}`;
  if (Object.prototype.hasOwnProperty.call(CHAINS, key) || customChains[key]) {
    throw new Error('A custom network with this name already exists. Remove it first to change its settings.');
  }
  customChains[key] = validated;
  localStorage.setItem(CUSTOM_CHAINS_KEY, JSON.stringify(customChains));
  return validated;
}

/** Verifies a custom RPC endpoint is reachable and reports the exact expected chain ID. */
export async function verifyCustomChainRpc(rpcUrl: string, expectedChainId: number): Promise<void> {
  if (!Number.isSafeInteger(expectedChainId) || expectedChainId <= 0) {
    throw new Error('Chain ID must be a positive integer');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`RPC endpoint returned HTTP ${response.status}`);
    const body = (await response.json()) as { result?: unknown; error?: { message?: string } };
    if (body.error) throw new Error(body.error.message || 'RPC returned an error');
    const actual = typeof body.result === 'string' ? parseInt(body.result, 16) : Number(body.result);
    if (!Number.isSafeInteger(actual) || actual !== expectedChainId) {
      throw new Error(
        `RPC chain ID verification failed: endpoint reports chain ${String(body.result)}, you entered ${expectedChainId}. Network not added.`
      );
    }
  } finally {
    clearTimeout(timer);
  }
}

export async function getSolanaBalance(address: string, useTor: boolean = false): Promise<string> {
  try {
    const payload = { jsonrpc: '2.0', id: 1, method: 'getBalance', params: [address] };
    const data = useTor
      ? await torProxyRequest<{ result?: { value?: number } }>(CHAINS.solana.rpcUrl, 'POST', payload)
      : await fetch(CHAINS.solana.rpcUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }).then((r) => r.json() as Promise<{ result?: { value?: number } }>);

    if (data?.result?.value !== undefined) {
      return (data.result.value / 1e9).toString();
    }
    return '0';
  } catch {
    return '0';
  }
}

export async function getBitcoinBalance(address: string, useTor: boolean = false): Promise<string> {
  try {
    const url = `https://blockstream.info/api/address/${encodeURIComponent(address)}`;
    const data = useTor
      ? await torProxyRequest<{ chain_stats?: { funded_txo_sum?: number; spent_txo_sum?: number } }>(url, 'GET', null)
      : await fetch(url).then((r) => r.json() as Promise<{ chain_stats?: { funded_txo_sum?: number; spent_txo_sum?: number } }>);
    const stats = data?.chain_stats;
    const funded = stats?.funded_txo_sum || 0;
    const spent = stats?.spent_txo_sum || 0;
    return ((funded - spent) / 1e8).toString();
  } catch {
    return '0';
  }
}

export async function getTronBalance(address: string, useTor: boolean = false): Promise<string> {
  try {
    const url = `https://api.trongrid.io/v1/accounts/${encodeURIComponent(address)}`;
    const data = useTor
      ? await torProxyRequest<{ data?: Array<{ balance?: number }> }>(url, 'GET', null)
      : await fetch(url).then((r) => r.json() as Promise<{ data?: Array<{ balance?: number }> }>);
    return ((data?.data?.[0]?.balance || 0) / 1e6).toString();
  } catch {
    return '0';
  }
}

/**
 * Standard BIP-85 child mnemonic derivation.
 * Accepts a BIP-39 mnemonic, a BIP-32 extended root key (xprv...), or a 32-byte hex seed.
 * Derives m/83696968'/39'/0'/{wordCount}'/{index}' and uses HMAC-SHA512 with key
 * "bip-entropy-from-k" over the derived private key, matching the BIP-85 BIP39 test vectors.
 */
export async function deriveBIP85Seed(
  mnemonicOrMasterHex: string,
  index: number,
  wordCount: 12 | 24 = 12
): Promise<string> {
  if (!Number.isInteger(index) || index < 0 || index >= 0x80000000) {
    throw new Error('BIP-85 child index must be a non-negative integer < 2^31');
  }
  if (wordCount !== 12 && wordCount !== 24) {
    throw new Error('BIP-85 mnemonic word count must be 12 or 24');
  }

  let root: ethers.utils.HDNode;
  const trimmed = mnemonicOrMasterHex.trim();
  const normalizedMnemonic = trimmed.toLowerCase().replace(/\s+/g, ' ');
  if (isValidMnemonic(normalizedMnemonic)) {
    root = ethers.utils.HDNode.fromMnemonic(normalizedMnemonic);
  } else if (/^(xprv|tprv)[0-9A-Za-z]+$/.test(trimmed)) {
    try {
      root = ethers.utils.HDNode.fromExtendedKey(trimmed);
    } catch {
      throw new Error('Invalid BIP-32 extended root key');
    }
  } else {
    const hex = trimmed.startsWith('0x') ? trimmed : `0x${trimmed}`;
    let raw: Uint8Array;
    try {
      raw = ethers.utils.arrayify(hex);
    } catch {
      throw new Error('Provide a valid BIP-39 mnemonic, xprv extended root key, or 32-byte hex seed');
    }
    if (raw.length !== 32) {
      throw new Error('Provide a valid BIP-39 mnemonic, xprv extended root key, or 32-byte hex seed');
    }
    root = ethers.utils.HDNode.fromSeed(raw);
  }

  const child = root.derivePath(`m/83696968'/39'/0'/${wordCount}'/${index}'`);
  const keyMaterial = ethers.utils.arrayify(child.privateKey);

  const hmacKeyBytes = toArrayBufferBytes(new TextEncoder().encode('bip-entropy-from-k'));
  const hmacKey = await crypto.subtle.importKey(
    'raw',
    hmacKeyBytes,
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', hmacKey, toArrayBufferBytes(keyMaterial));
  const entropyLen = wordCount === 24 ? 32 : 16;
  const entropy = new Uint8Array(signature).slice(0, entropyLen);
  return ethers.utils.entropyToMnemonic(entropy);
}

const expTable = new Uint8Array(256);
const logTable = new Uint8Array(256);
let gfX = 1;
for (let i = 0; i < 255; i++) {
  expTable[i] = gfX;
  logTable[gfX] = i;
  gfX <<= 1;
  if (gfX & 0x100) gfX ^= 0x11d;
}

function gfAdd(a: number, b: number): number {
  return a ^ b;
}

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return expTable[(logTable[a] + logTable[b]) % 255];
}

function gfDiv(a: number, b: number): number {
  if (b === 0) throw new Error('Divide by zero');
  if (a === 0) return 0;
  return expTable[(logTable[a] - logTable[b] + 255) % 255];
}

export function splitMnemonic(mnemonic: string, threshold: number = 2, totalShares: number = 3): string[] {
  const clean = mnemonic.trim();
  if (!clean) throw new Error('Mnemonic cannot be empty');
  if (threshold < 2 || threshold > totalShares || totalShares > 255) {
    throw new Error('Invalid Shamir threshold or share count');
  }

  const secretBytes = new TextEncoder().encode(clean);
  const shares: Uint8Array[] = Array.from({ length: totalShares }, (_, i) => {
    const shareBytes = new Uint8Array(secretBytes.length + 1);
    shareBytes[0] = i + 1;
    return shareBytes;
  });

  for (let i = 0; i < secretBytes.length; i++) {
    const s = secretBytes[i];
    const coeffs = new Uint8Array(threshold - 1);
    crypto.getRandomValues(coeffs);

    for (let j = 0; j < totalShares; j++) {
      const x = j + 1;
      let y = s;
      let power = 1;
      for (let k = 0; k < threshold - 1; k++) {
        power = gfMul(power, x);
        y = gfAdd(y, gfMul(coeffs[k], power));
      }
      shares[j][i + 1] = y;
    }
  }

  return shares.map((s) => Array.from(s, (b) => b.toString(16).padStart(2, '0')).join(''));
}

export function reconstructMnemonic(shareHexes: string[]): string {
  if (shareHexes.length < 2) {
    throw new Error('At least 2 shares are required to reconstruct');
  }
  const normalized = shareHexes.map((h) => h.trim().toLowerCase());
  const expectedLen = normalized[0].length;
  if (expectedLen < 4 || expectedLen % 2 !== 0) {
    throw new Error('Invalid share format');
  }
  for (const hex of normalized) {
    if (hex.length !== expectedLen || !/^[0-9a-f]+$/.test(hex)) {
      throw new Error('All shares must be valid hex strings of equal length');
    }
  }

  const shares = normalized.map((hex) => {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    }
    return bytes;
  });

  const seenX = new Set<number>();
  for (const share of shares) {
    if (share[0] === 0 || seenX.has(share[0])) {
      throw new Error('Shares must have distinct non-zero indices');
    }
    seenX.add(share[0]);
  }

  const secretLen = shares[0].length - 1;
  const secretBytes = new Uint8Array(secretLen);

  for (let i = 0; i < secretLen; i++) {
    let s = 0;
    for (let j = 0; j < shares.length; j++) {
      const xj = shares[j][0];
      const yj = shares[j][i + 1];

      let num = 1;
      let den = 1;
      for (let k = 0; k < shares.length; k++) {
        if (k === j) continue;
        const xk = shares[k][0];
        num = gfMul(num, xk);
        den = gfMul(den, gfAdd(xj, xk));
      }
      const term = gfMul(yj, gfDiv(num, den));
      s = gfAdd(s, term);
    }
    secretBytes[i] = s;
  }

  return new TextDecoder().decode(secretBytes);
}

const CUSTOM_TOKENS_KEY = 'custom_tokens';

export function getCustomTokens(chainKey: string): Token[] {
  try {
    const saved = localStorage.getItem(CUSTOM_TOKENS_KEY);
    const allTokens = saved ? JSON.parse(saved) : {};
    return allTokens[chainKey] || [];
  } catch {
    return [];
  }
}

export function addCustomToken(chainKey: string, token: Token): void {
  if (!ethers.utils.isAddress(token.address)) {
    throw new Error('Invalid ERC-20 contract address');
  }
  if (isNativeTokenAddress(token.address)) {
    throw new Error('Native asset cannot be imported as an ERC-20 token');
  }
  const symbol = token.symbol.trim();
  const name = token.name.trim();
  if (!symbol || !name) {
    throw new Error('Token symbol and name are required');
  }
  const decimals = Number(token.decimals);
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) {
    throw new Error('Token decimals must be an integer between 0 and 36');
  }
  const normalizedAddress = ethers.utils.getAddress(token.address);
  const existingTokens = getAllTokens(chainKey);
  const symbolConflict = existingTokens.find(
    (t) =>
      t.symbol.trim().toUpperCase() === symbol.toUpperCase() &&
      t.address.toLowerCase() !== normalizedAddress.toLowerCase()
  );
  if (symbolConflict) {
    throw new Error(
      `A token with symbol ${symbol} already exists on this network at ${formatAddress(symbolConflict.address)}`
    );
  }

  let allTokens: Record<string, Token[]> = {};
  try {
    const saved = localStorage.getItem(CUSTOM_TOKENS_KEY);
    if (saved) allTokens = JSON.parse(saved) as Record<string, Token[]>;
  } catch {
    allTokens = {};
  }
  if (!allTokens[chainKey]) {
    allTokens[chainKey] = [];
  }
  allTokens[chainKey] = allTokens[chainKey].filter(
    (t) => t.address.toLowerCase() !== normalizedAddress.toLowerCase()
  );
  allTokens[chainKey].push({
    ...token,
    symbol,
    name,
    decimals,
    address: normalizedAddress,
  });
  localStorage.setItem(CUSTOM_TOKENS_KEY, JSON.stringify(allTokens));
}

export function removeCustomToken(chainKey: string, tokenAddress: string): void {
  try {
    const saved = localStorage.getItem(CUSTOM_TOKENS_KEY);
    const allTokens: Record<string, Token[]> = saved ? JSON.parse(saved) : {};
    if (allTokens[chainKey]) {
      allTokens[chainKey] = allTokens[chainKey].filter(
        (t) => t.address.toLowerCase() !== tokenAddress.toLowerCase()
      );
      localStorage.setItem(CUSTOM_TOKENS_KEY, JSON.stringify(allTokens));
    }
  } catch (e) {
    console.error('Error removing custom token:', e);
  }
}

export function getAllTokens(chainKey: string): Token[] {
  const byAddress = new Map<string, Token>();
  for (const token of [...(POPULAR_TOKENS[chainKey] || []), ...getCustomTokens(chainKey)]) {
    if (!token || typeof token.address !== 'string') continue;
    byAddress.set(token.address.toLowerCase(), token);
  }
  return Array.from(byAddress.values());
}

export function removeCustomChain(chainKey: string): void {
  const customChains = getCustomChains();
  delete customChains[chainKey];
  localStorage.setItem(CUSTOM_CHAINS_KEY, JSON.stringify(customChains));
}

export function getAllChains(): Record<string, ChainConfig> {
  return { ...CHAINS, ...getCustomChains() };
}
