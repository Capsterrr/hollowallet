// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { WalletProvider } from '../context/WalletContext';
import { useWallet } from '../context/useWallet';
import { WelcomeScreen } from './WelcomeScreen';
import { encryptWallet, hashPin, walletFromMnemonic } from '../utils/crypto';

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

function UnlockProbe() {
  const { activeWallet, isLocked } = useWallet();
  if (!isLocked && activeWallet) {
    return <div data-testid="unlocked-wallet">{activeWallet.name}</div>;
  }
  return <WelcomeScreen />;
}

describe('WelcomeScreen PIN Unlock Integration', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('unlocks vault with PBKDF2-salted PIN hash via keypad', async () => {
    const pin = '2468';
    const wallet = walletFromMnemonic(
      'test test test test test test test test test test test junk',
      'Unlocked Vault'
    );
    const pinHash = await hashPin(pin);
    const encrypted = await encryptWallet(JSON.stringify([wallet]), pin);

    localStorage.setItem('walletPinHash', pinHash);
    localStorage.setItem('wallets', encrypted);
    localStorage.setItem('activeWalletId', wallet.id);

    render(
      <WalletProvider>
        <UnlockProbe />
      </WalletProvider>
    );

    expect(screen.getByText('Welcome Back')).toBeInTheDocument();

    for (const digit of pin) {
      fireEvent.click(screen.getByRole('button', { name: digit }));
    }
    fireEvent.click(screen.getByRole('button', { name: 'Unlock Secure Session' }));

    await waitFor(() => {
      expect(screen.getByTestId('unlocked-wallet')).toHaveTextContent('Unlocked Vault');
    });
  });
});
