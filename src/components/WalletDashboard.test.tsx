// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { WalletDashboard } from './WalletDashboard';
import { WalletProvider } from '../context/WalletContext';
import { encryptWallet, hashPin, setSessionPin, walletFromMnemonic } from '../utils/crypto';

vi.mock('qrcode', () => ({
  default: {
    toDataURL: vi.fn().mockResolvedValue('data:image/png;base64,MOCK'),
  },
}));

vi.mock('../utils/crypto', async (importOriginal) => {
  const actual = (await importOriginal()) as typeof import('../utils/crypto');
  return {
    ...actual,
    getBalance: vi.fn().mockResolvedValue('2.0'),
    getTokenBalance: vi.fn().mockImplementation(async (_addr: string, tokenAddr: string) => {
      // USDC on Ethereum
      if (tokenAddr.toLowerCase() === '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48') {
        return '500.0';
      }
      return '0';
    }),
    getTokenPrices: vi.fn().mockResolvedValue({
      ETH: { usd: 2000, change24h: 4.0 },
      USDC: { usd: 1, change24h: 0 },
    }),
    getGasPrice: vi.fn().mockResolvedValue({
      slow: '15.00',
      standard: '20.00',
      fast: '25.00',
      isEip1559: true,
    }),
    getTorStatus: vi.fn().mockResolvedValue({ status: 'inactive', message: 'Not configured' }),
  };
});

describe('WalletDashboard Integration', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('displays native and ERC-20 token balances and accurate USD portfolio total', async () => {
    const pin = '123456';
    const wallet = walletFromMnemonic(
      'test test test test test test test test test test test junk',
      'Primary Vault'
    );
    const pinHash = await hashPin(pin);
    const encrypted = await encryptWallet(JSON.stringify([wallet]), pin);

    localStorage.setItem('walletPinHash', pinHash);
    localStorage.setItem('wallets', encrypted);
    localStorage.setItem('activeWalletId', wallet.id);
    setSessionPin(pin);

    render(
      <WalletProvider>
        <WalletDashboard />
      </WalletProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Primary Vault')).toBeInTheDocument();
    });

    // 2 ETH * $2000 + 500 USDC * $1 = $4,500.00 (verifies no double multiplication and wired tokenBalances)
    await waitFor(() => {
      expect(screen.getByText('$4,500.00')).toBeInTheDocument();
      expect(screen.getByText('500.000000 USDC')).toBeInTheDocument();
    });
  });
});
