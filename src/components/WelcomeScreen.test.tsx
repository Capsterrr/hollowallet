// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { WalletProvider } from '../context/WalletContext';
import { useWallet } from '../context/useWallet';
import { WelcomeScreen } from './WelcomeScreen';
import { decryptWallet, encryptWallet, hashPin, walletFromMnemonic } from '../utils/crypto';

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

  it('backs up the seed, requires backup verification, then persists the wallet atomically with a 6-digit PIN', async () => {
    render(
      <WalletProvider>
        <UnlockProbe />
      </WalletProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Generate Encrypted Wallet/i }));
    const seedDialog = await screen.findByRole('dialog');

    const numbers = within(seedDialog).getAllByText(/^\d+\.$/);
    const words = numbers.map((num) => num.nextElementSibling?.textContent?.trim() || '');
    expect(words).toHaveLength(12);

    // No PIN or vault should be written before backup verification completes.
    expect(localStorage.getItem('walletPinHash')).toBeNull();
    expect(localStorage.getItem('wallets')).toBeNull();

    const verifyLabel = within(seedDialog).getByText(/Verify backup:/).textContent || '';
    const indices = Array.from(verifyLabel.matchAll(/Word #(\d+)/g)).map((m) => Number(m[1]));
    expect(indices).toHaveLength(2);

    fireEvent.change(within(seedDialog).getByLabelText(`Word #${indices[0]}`), {
      target: { value: words[indices[0] - 1] },
    });
    fireEvent.change(within(seedDialog).getByLabelText(`Word #${indices[1]}`), {
      target: { value: words[indices[1] - 1] },
    });
    fireEvent.click(within(seedDialog).getByRole('checkbox'));
    fireEvent.click(within(seedDialog).getByRole('button', { name: 'Activate Wallet' }));

    const securityTitle = await screen.findByText('Security Configuration', {}, { timeout: 10000 });
    const pinDialog = securityTitle.closest('[role="dialog"]') as HTMLElement;
    fireEvent.change(within(pinDialog).getByLabelText('Master PIN (6 digits)'), {
      target: { value: '135790' },
    });
    fireEvent.change(within(pinDialog).getByLabelText('Confirm Master PIN'), {
      target: { value: '135790' },
    });
    fireEvent.click(within(pinDialog).getByRole('button', { name: /Save Security Credentials/i }));

    await waitFor(
      () => {
        expect(screen.getByTestId('unlocked-wallet')).toHaveTextContent('Wallet 1');
      },
      { timeout: 10000 }
    );

    const pinHash = localStorage.getItem('walletPinHash');
    const vault = localStorage.getItem('wallets');
    expect(pinHash).toBeTruthy();
    expect(vault).toBeTruthy();
    expect(await hashPin('135790')).not.toBe(pinHash);
    const decrypted = JSON.parse(await decryptWallet(vault as string, '135790'));
    expect(decrypted).toHaveLength(1);
    expect(decrypted[0].name).toBe('Wallet 1');
    expect(decrypted[0].mnemonic).toBe(words.join(' '));
  });
});
