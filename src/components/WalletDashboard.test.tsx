// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import jsQR from 'jsqr';
import { WalletDashboard } from './WalletDashboard';
import { WalletProvider } from '../context/WalletContext';
import {
  encryptWallet,
  estimateGas,
  getSwapQuote,
  hashPin,
  isContractAddress,
  setSessionPin,
  walletFromMnemonic,
} from '../utils/crypto';

vi.mock('qrcode', () => ({
  default: {
    toDataURL: vi.fn().mockResolvedValue('data:image/png;base64,MOCK'),
  },
}));

vi.mock('jsqr', () => ({
  default: vi.fn(),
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
    estimateGas: vi.fn().mockResolvedValue('0.0005'),
    isContractAddress: vi.fn().mockResolvedValue(false),
    getSwapQuote: vi.fn().mockResolvedValue(null),
  };
});

const TEST_MNEMONIC = 'test test test test test test test test test test test junk';
const SECOND_MNEMONIC = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
const RECIPIENT = '0x71C7656EC7ab88b098defB751B7401B5f6d8976F';

async function seedVault(wallets: ReturnType<typeof walletFromMnemonic>[]) {
  const pin = '123456';
  const pinHash = await hashPin(pin);
  const encrypted = await encryptWallet(JSON.stringify(wallets), pin);
  localStorage.setItem('walletPinHash', pinHash);
  localStorage.setItem('wallets', encrypted);
  localStorage.setItem('activeWalletId', wallets[0].id);
  setSessionPin(pin);
}

async function renderDashboard(wallets: ReturnType<typeof walletFromMnemonic>[]) {
  await seedVault(wallets);
  render(
    <WalletProvider>
      <WalletDashboard />
    </WalletProvider>
  );
  await waitFor(
    () => {
      expect(screen.getByText(wallets[0].name)).toBeInTheDocument();
    },
    { timeout: 20000 }
  );
}

describe('WalletDashboard Integration', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.mocked(estimateGas).mockResolvedValue('0.0005');
    vi.mocked(isContractAddress).mockResolvedValue(false);
    vi.mocked(getSwapQuote).mockResolvedValue(null);
    vi.mocked(jsQR).mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('displays native and ERC-20 token balances and accurate USD portfolio total', async () => {
    const wallet = walletFromMnemonic(TEST_MNEMONIC, 'Primary Vault');
    await renderDashboard([wallet]);

    // 2 ETH * $2000 + 500 USDC * $1 = $4,500.00 (verifies no double multiplication and wired tokenBalances)
    await waitFor(() => {
      expect(screen.getByText('$4,500.00')).toBeInTheDocument();
      expect(screen.getByText('500.000000 USDC')).toBeInTheDocument();
    });
  });

  it('warns about lookalike and contract recipients on the send confirmation screen', { timeout: 30000 }, async () => {
    const wallet = walletFromMnemonic(TEST_MNEMONIC, 'Primary Vault');
    // Valid lowercase address sharing the first 4 and last 4 characters with the active wallet.
    const lookalike = `${wallet.address.slice(0, 6)}${'a'.repeat(32)}${wallet.address.slice(-4)}`.toLowerCase();
    expect(lookalike).not.toBe(wallet.address.toLowerCase());

    vi.mocked(isContractAddress).mockResolvedValue(true);
    await renderDashboard([wallet]);

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    fireEvent.change(screen.getByLabelText('Recipient Address'), { target: { value: lookalike } });
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '0.1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review Transaction' }));

    await waitFor(() => {
      expect(screen.getByText('Confirm & Sign Transaction')).toBeInTheDocument();
    });
    expect(screen.getByText(/Address Poisoning Warning/)).toBeInTheDocument();
    expect(screen.getByText(/Recipient is a smart contract/)).toBeInTheDocument();
    expect(screen.getByText(/Network: Ethereum \(Chain ID 1\)/)).toBeInTheDocument();
    expect(screen.getAllByText(lookalike).length).toBeGreaterThan(0);
  });

  it('disables Confirm Swap as soon as the quoted form inputs change', { timeout: 20000 }, async () => {
    const wallet = walletFromMnemonic(TEST_MNEMONIC, 'Primary Vault');
    vi.mocked(getSwapQuote).mockResolvedValue({
      fromToken: 'ETH',
      toToken: 'USDC',
      fromAmount: '1',
      netSwapAmount: '1',
      toAmount: '2000',
      minReceived: '1980',
      minReceivedWei: '1980000000',
      createdAt: Date.now(),
      route: ['ETH', 'USDC'],
      engine: 'v2',
      estimatedGas: null,
      priceImpact: null,
      feePercent: '0%',
      feeAmount: '0',
      feeRecipient: '',
    });
    await renderDashboard([wallet]);

    fireEvent.click(screen.getAllByRole('button', { name: 'Swap' })[0]);
    const comboboxes = screen.getAllByRole('combobox');
    fireEvent.mouseDown(comboboxes[1]);
    const usdcOption = await screen.findByRole('option', { name: /USDC/ });
    fireEvent.click(usdcOption);

    fireEvent.change(screen.getByLabelText('Sell Amount'), { target: { value: '1' } });

    await waitFor(
      () => {
        expect(screen.getByText('Minimum Received')).toBeInTheDocument();
      },
      { timeout: 2500 }
    );
    expect(screen.getByRole('button', { name: 'Confirm Swap' })).toBeEnabled();

    // Editing the amount invalidates the quote immediately; the stale quote must not remain executable.
    fireEvent.change(screen.getByLabelText('Sell Amount'), { target: { value: '2' } });
    expect(screen.getByRole('button', { name: 'Confirm Swap' })).toBeDisabled();
  });

  it('switches networks for a valid QR payment request and resets asset and amount', async () => {
    const wallet = walletFromMnemonic(TEST_MNEMONIC, 'Primary Vault');
    await renderDashboard([wallet]);

    vi.stubGlobal(
      'FileReader',
      class {
        result: string | null = null;
        onload: (() => void) | null = null;
        readAsDataURL() {
          this.result = 'data:image/png;base64,MOCK';
          this.onload?.();
        }
      }
    );
    vi.stubGlobal(
      'Image',
      class {
        width = 100;
        height = 100;
        onload: (() => void) | null = null;
        set src(_value: string) {
          this.onload?.();
        }
      }
    );
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({
        drawImage: vi.fn(),
        getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 })),
      } as unknown as CanvasRenderingContext2D);

    try {
      vi.mocked(jsQR).mockReturnValue({
        data: `ethereum:${RECIPIENT}@137?value=1500000000000000000`,
      } as unknown as ReturnType<typeof jsQR>);

      fireEvent.click(screen.getByRole('button', { name: 'Send' }));
      fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '9' } });
      fireEvent.click(screen.getByRole('button', { name: 'Scan QR Code' }));

      const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
      expect(fileInput).toBeTruthy();
      const file = new File(['qr'], 'qr.png', { type: 'image/png' });
      fireEvent.change(fileInput, { target: { files: [file] } });

      await waitFor(() => {
        expect(screen.getByText(/Switched from Ethereum to Polygon/)).toBeInTheDocument();
      });
      await waitFor(() => {
        expect(screen.queryByRole('dialog', { name: 'Scan Recipient QR Code' })).not.toBeInTheDocument();
      });
      expect(screen.getByLabelText('Recipient Address')).toHaveValue(RECIPIENT);
      expect(screen.getByLabelText('Amount')).toHaveValue(1.5);
      expect(screen.getByRole('combobox')).toHaveTextContent('POL (Native)');
    } finally {
      getContextSpy.mockRestore();
    }
  });

  it('blocks QR payment requests for unsupported chain IDs without changing the form', async () => {
    const wallet = walletFromMnemonic(TEST_MNEMONIC, 'Primary Vault');
    await renderDashboard([wallet]);

    vi.stubGlobal(
      'FileReader',
      class {
        result: string | null = null;
        onload: (() => void) | null = null;
        readAsDataURL() {
          this.result = 'data:image/png;base64,MOCK';
          this.onload?.();
        }
      }
    );
    vi.stubGlobal(
      'Image',
      class {
        width = 100;
        height = 100;
        onload: (() => void) | null = null;
        set src(_value: string) {
          this.onload?.();
        }
      }
    );
    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({
        drawImage: vi.fn(),
        getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 })),
      } as unknown as CanvasRenderingContext2D);

    try {
      vi.mocked(jsQR).mockReturnValue({
        data: `ethereum:${RECIPIENT}@999999?value=1`,
      } as unknown as ReturnType<typeof jsQR>);

      fireEvent.click(screen.getByRole('button', { name: 'Send' }));
      fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '9' } });
      fireEvent.click(screen.getByRole('button', { name: 'Scan QR Code' }));
      fireEvent.change(document.querySelector('input[type="file"]') as HTMLInputElement, {
        target: { files: [new File(['qr'], 'qr.png', { type: 'image/png' })] },
      });

      expect(await screen.findByText(/unsupported Chain ID 999999/i)).toBeInTheDocument();
      expect(screen.getByLabelText('Recipient Address')).toHaveValue('');
      expect(screen.getByLabelText('Amount')).toHaveValue(9);
      expect(screen.getByRole('combobox', { hidden: true })).toHaveTextContent('ETH (Native)');
    } finally {
      getContextSpy.mockRestore();
    }
  });

  it('aborts send review and never opens confirmation when gas estimation fails', { timeout: 30000 }, async () => {
    const wallet = walletFromMnemonic(TEST_MNEMONIC, 'Primary Vault');
    vi.mocked(estimateGas).mockRejectedValueOnce(new Error('execution reverted: insufficient funds'));
    await renderDashboard([wallet]);

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    fireEvent.change(screen.getByLabelText('Recipient Address'), { target: { value: RECIPIENT } });
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '0.1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review Transaction' }));

    await waitFor(() => {
      expect(screen.getByText(/Pre-send simulation failed/)).toBeInTheDocument();
    });
    expect(screen.queryByText('Confirm & Sign Transaction')).not.toBeInTheDocument();
  });

  it('aborts send review when recipient contract check fails (fail-closed, no false reassurance)', { timeout: 30000 }, async () => {
    const wallet = walletFromMnemonic(TEST_MNEMONIC, 'Primary Vault');
    vi.mocked(isContractAddress).mockRejectedValueOnce(new Error('RPC unavailable'));
    await renderDashboard([wallet]);

    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    fireEvent.change(screen.getByLabelText('Recipient Address'), { target: { value: RECIPIENT } });
    fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '0.1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review Transaction' }));

    await waitFor(() => {
      expect(screen.getByText(/Pre-send simulation failed/)).toBeInTheDocument();
    });
    expect(screen.queryByText('Confirm & Sign Transaction')).not.toBeInTheDocument();
  });

  it('requires the current wallet PIN before deriving a BIP-85 child seed', { timeout: 30000 }, async () => {
    const wallet = walletFromMnemonic(TEST_MNEMONIC, 'Primary Vault');
    await renderDashboard([wallet]);

    fireEvent.click(screen.getByRole('button', { name: 'Open settings' }));
    fireEvent.click(await screen.findByText('BIP-85 Child Seed Generator'));

    const pinInput = await screen.findByLabelText('Current Wallet PIN');
    fireEvent.change(pinInput, { target: { value: '999999' } });
    fireEvent.click(screen.getByRole('button', { name: 'Derive Mnemonic' }));

    await waitFor(() => {
      expect(screen.getByText(/Incorrect or missing wallet PIN/)).toBeInTheDocument();
    });
    expect(screen.queryByText('Derived BIP-85 Mnemonic (Index 0)')).not.toBeInTheDocument();

    fireEvent.change(pinInput, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Derive Mnemonic' }));

    await waitFor(() => {
      expect(screen.getByText('Derived BIP-85 Mnemonic (Index 0)')).toBeInTheDocument();
    });
  });

  it('requires explicit confirmation before deleting a wallet from the encrypted vault', { timeout: 30000 }, async () => {
    const primary = walletFromMnemonic(TEST_MNEMONIC, 'Primary Vault');
    const savings = walletFromMnemonic(SECOND_MNEMONIC, 'Savings Vault');
    await renderDashboard([primary, savings]);

    fireEvent.click(screen.getByRole('button', { name: /Primary Vault/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Manage \/ Rename Wallets/ }));
    expect(await screen.findByText('Manage Wallets')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete Primary Vault' }));
    expect(await screen.findByText('Delete Wallet?')).toBeInTheDocument();
    expect(screen.getByText(/will be lost forever/)).toBeInTheDocument();

    // Cancelling keeps the wallet in the vault.
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => {
      expect(screen.queryByText('Delete Wallet?')).not.toBeInTheDocument();
    });
    expect(screen.getAllByText('Primary Vault').length).toBeGreaterThan(0);
  });
});
