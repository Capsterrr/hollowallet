import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { utils as ethersUtils } from 'ethers';
import {
  Box,
  Typography,
  Button,
  TextField,
  IconButton,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Card,
  CardContent,
  List,
  ListItem,
  ListItemAvatar,
  Avatar,
  Alert,
  Tab,
  Tabs,
  FormControlLabel,
  Switch,
  Chip,
  Select,
  InputLabel,
  FormControl,
  ToggleButton,
  ToggleButtonGroup,
  CircularProgress,
} from '@mui/material';
import {
  Wallet as WalletIcon,
  Send as SendIcon,
  QrCode,
  History,
  ContentCopy,
  Check,
  Logout,
  ExpandMore,
  Add,
  SwapHoriz,
  Savings,
  Collections,
  Language,
  TrendingUp,
  TrendingDown,
  Search,
  Settings,
  Shield,
  PriorityHigh,
  Autorenew,
  CameraAlt,
  CallMerge,
  FileCopy,
  Refresh,
  DeleteOutline,
  Edit,
  Key as KeyIcon,
  OpenInNew,
  UploadFile,
} from '@mui/icons-material';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { useWallet } from '../context/useWallet';
import { calculateFeeBreakdown } from '../config/fees';
import {
  COLORS,
  pageBackground,
  dialogPaperSx,
  darkMenuProps,
  orangeButtonSx,
  softButtonSx,
} from '../theme';
import { HolloBrand, HolloMark } from './HolloLogo';
import {
  formatBalance,
  formatUSD,
  formatAddress,
  formatTimestamp,
  sendTransaction,
  sendTokenTransaction,
  validateAddress,
  getTransactionHistory,
  estimateGas,
  getNFTs,
  DAPPS,
  getAllChains,
  getAllTokens,
  deriveBIP85Seed,
  splitMnemonic,
  reconstructMnemonic,
  getSwapQuote,
  executeSwap,
  getStakeInfo,
  stakeTokens,
  saveLocalTransaction,
  SWAP_ROUTERS,
  SUPPORTED_SWAP_CHAINS,
  verifyPin,
  parseQRCode,
  isNativeTokenAddress,
  isValidMnemonic,
  getSavedEtherscanApiKey,
  saveEtherscanApiKey,
  apiUrl,
  type Transaction,
  type NFTItem,
  type SwapQuote,
  type StakeInfo,
  type TxExecutionResult,
} from '../utils/crypto';

const EMOJIS = ['🛡️', '🧅', '🔑', '🔐', '🦁', '🦅', '🍀', '🌌', '🌋', '🛸', '🪐', '🦉'];

interface TokenWithPrice {
  symbol: string;
  name: string;
  address: string;
  decimals: number;
  balance: string;
  price: number;
  change24h: number;
  value: number;
  isNative: boolean;
}

const DARK_MENU_PROPS = darkMenuProps;

const PORTFOLIO_BAR_COLORS = ['#FFFFFF', '#FFE3D1', '#FFD08A', '#B9CBFF', '#8FA9FF'];

export function WalletDashboard() {
  const {
    wallets,
    activeWallet,
    balances,
    tokenBalances,
    prices,
    gasPrices,
    selectedChain,
    setSelectedChain,
    refreshBalances,
    refreshTorStatus,
    disconnect,
    setActiveWallet,
    createWallet,
    importWallet,
    importFromPrivateKey,
    removeWallet,
    renameWallet,
    changePin,
    selectedVpn,
    setSelectedVpn,
    addChain,
    removeChain,
    importCustomToken,
    deleteCustomToken,
    isDecoy,
    incognitoMode,
    setIncognitoMode,
    autoLockMinutes,
    setAutoLockMinutes,
    torBackendActive,
    lastSyncedAt,
    syncError,
  } = useWallet();

  const useTor = selectedVpn === 'tor';
  const allChains = getAllChains();
  const activeChain = allChains[selectedChain] || allChains.ethereum;
  const isEvm = activeChain?.isEvm !== false;

  // Modal triggers
  const [showSend, setShowSend] = useState(false);
  const [showConfirmTx, setShowConfirmTx] = useState(false);
  const [showReceive, setShowReceive] = useState(false);
  const [showBackup, setShowBackup] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showSwap, setShowSwap] = useState(false);
  const [showStake, setShowStake] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAddChain, setShowAddChain] = useState(false);
  const [showImportToken, setShowImportToken] = useState(false);
  const [showPrivacyCenter, setShowPrivacyCenter] = useState(false);
  const [showBIP85, setShowBIP85] = useState(false);
  const [showSSS, setShowSSS] = useState(false);
  const [showScanModal, setShowScanModal] = useState(false);
  const [showManageWallets, setShowManageWallets] = useState(false);
  const [showInAppImport, setShowInAppImport] = useState(false);
  const [showChangePin, setShowChangePin] = useState(false);

  // Clipboard & status alerts
  const [copied, setCopied] = useState(false);
  const [clipboardAlert, setClipboardAlert] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastTxBanner, setLastTxBanner] = useState<{
    title: string;
    result: TxExecutionResult;
    explorerUrl: string;
  } | null>(null);

  // Forms
  const [sendForm, setSendForm] = useState({ to: '', amount: '', tokenSymbol: '' });
  const [customChainForm, setCustomChainForm] = useState({
    name: '',
    symbol: '',
    rpcUrl: '',
    chainId: '',
    explorer: '',
    decimals: '18',
  });
  const [customTokenForm, setCustomTokenForm] = useState({
    address: '',
    symbol: '',
    decimals: '18',
    name: '',
  });
  const [tokenImportError, setTokenImportError] = useState<string | null>(null);
  const [swapForm, setSwapForm] = useState({ fromToken: '', toToken: '', amount: '' });
  const [slippageBps, setSlippageBps] = useState<number>(100);
  const [swapQuote, setSwapQuote] = useState<SwapQuote | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [stakeForm, setStakeForm] = useState({ validator: 'Lido', amount: '' });
  const [stakeOptions, setStakeOptions] = useState<StakeInfo[]>([]);

  // Wallet rename / import / PIN change states
  const [renameTargetId, setRenameTargetId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [inAppImportMode, setInAppImportMode] = useState<'mnemonic' | 'privateKey'>('mnemonic');
  const [inAppImportInput, setInAppImportInput] = useState('');
  const [inAppImportName, setInAppImportName] = useState('');
  const [inAppImportError, setInAppImportError] = useState<string | null>(null);
  const [pinChangeForm, setPinChangeForm] = useState({ currentPin: '', newPin: '', confirmPin: '' });
  const [pinChangeStatus, setPinChangeStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [etherscanKeyInput, setEtherscanKeyInput] = useState(() => getSavedEtherscanApiKey());
  const [antiPhishEmoji, setAntiPhishEmoji] = useState(() => localStorage.getItem('antiPhishEmoji') || '🛡️');
  const [antiPhishPhrase, setAntiPhishPhrase] = useState(
    () => localStorage.getItem('antiPhishPhrase') || 'Secure Session'
  );

  // BIP-85 and SSS States
  const [bip85Index, setBip85Index] = useState(0);
  const [bip85WordCount, setBip85WordCount] = useState<12 | 24>(12);
  const [bip85ChildSeed, setBip85ChildSeed] = useState('');
  const [bip85Error, setBip85Error] = useState<string | null>(null);
  const [sssShares, setSssShares] = useState<string[]>([]);
  const [sssInputShares, setSssInputShares] = useState<string[]>(['', '']);
  const [reconstructedSeed, setReconstructedSeed] = useState('');

  // Transaction states
  const [sending, setSending] = useState(false);
  const [estimatedGas, setEstimatedGas] = useState<string>('0');
  const [gasSpeed, setGasSpeed] = useState<'slow' | 'standard' | 'fast'>('standard');
  const [txError, setTxError] = useState<string | null>(null);
  const [decodedTx, setDecodedTx] = useState<{ method: string; explanation: string } | null>(null);

  // Staking & Swapping states
  const [staking, setStaking] = useState(false);
  const [swapping, setSwapping] = useState(false);
  const [torError, setTorError] = useState<string | null>(null);
  const [togglingTor, setTogglingTor] = useState(false);

  // Data states
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [nfts, setNfts] = useState<NFTItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadingNFTs, setLoadingNFTs] = useState(false);
  const [backupAuthPin, setBackupAuthPin] = useState('');
  const [backupAuthError, setBackupAuthError] = useState<string | null>(null);
  const [backupUnlocked, setBackupUnlocked] = useState(false);

  // Receive QR & Camera QR Scanner refs/states
  const [receiveQrDataUrl, setReceiveQrDataUrl] = useState<string>('');
  const [receiveAmount, setReceiveAmount] = useState<string>('');
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanActive, setScanActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Anchor menus & tabs
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [chainAnchorEl, setChainAnchorEl] = useState<null | HTMLElement>(null);
  const [tabValue, setTabValue] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');

  const loadTransactions = useCallback(async () => {
    if (!activeWallet) return;
    setLoadingHistory(true);
    try {
      const txs = await getTransactionHistory(activeWallet.address, selectedChain, 1, useTor);
      setTransactions(txs);
    } catch {
      setTransactions([]);
    } finally {
      setLoadingHistory(false);
    }
  }, [activeWallet, selectedChain, useTor]);

  useEffect(() => {
    if (activeWallet && showHistory) {
      void loadTransactions();
    }
  }, [activeWallet, showHistory, loadTransactions]);

  // Load staking options when Stake dialog opens
  useEffect(() => {
    if (!showStake) return;
    let cancelled = false;
    void getStakeInfo(selectedChain).then((info) => {
      if (!cancelled) {
        setStakeOptions(info);
        setStakeForm((prev) => ({
          ...prev,
          validator: info[0]?.validator || '',
        }));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [showStake, selectedChain]);

  // Generate a chain-aware EIP-681 receive request whenever the modal or amount changes
  useEffect(() => {
    if (!showReceive || !activeWallet?.address) return;
    let cancelled = false;
    let payload = activeWallet.address;
    if (activeChain?.isEvm) {
      const query: string[] = [];
      const amt = parseFloat(receiveAmount);
      if (!isNaN(amt) && amt > 0 && activeChain.decimals >= 0) {
        try {
          query.push(`value=${ethersUtils.parseUnits(receiveAmount, activeChain.decimals).toString()}`);
        } catch {
          // Ignore amounts with too many decimals for the URI and encode the address only.
        }
      }
      payload = `ethereum:${activeWallet.address}@${activeChain.chainId}${query.length ? `?${query.join('&')}` : ''}`;
    }
    void QRCode.toDataURL(payload, {
      width: 220,
      margin: 2,
      color: { dark: '#0C1636', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setReceiveQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setReceiveQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [
    showReceive,
    activeWallet?.address,
    selectedChain,
    activeChain?.chainId,
    activeChain?.isEvm,
    activeChain?.decimals,
    receiveAmount,
  ]);

  // Debounced live Swap quote
  useEffect(() => {
    if (!showSwap || !swapForm.fromToken || !swapForm.toToken || !swapForm.amount) {
      setSwapQuote(null);
      return;
    }
    const amt = parseFloat(swapForm.amount);
    if (isNaN(amt) || amt <= 0) {
      setSwapQuote(null);
      return;
    }

    let cancelled = false;
    setLoadingQuote(true);
    const timer = setTimeout(() => {
      void getSwapQuote(
        swapForm.fromToken,
        swapForm.toToken,
        swapForm.amount,
        selectedChain,
        useTor,
        slippageBps,
        activeWallet?.address
      ).then((q) => {
        if (!cancelled) {
          setSwapQuote(q);
          setLoadingQuote(false);
        }
      });
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [showSwap, swapForm, selectedChain, useTor, slippageBps, activeWallet?.address]);

  // Live Camera QR scanner lifecycle
  useEffect(() => {
    if (!showScanModal) {
      setScanActive(false);
      return;
    }
    let stream: MediaStream | null = null;
    let rafId = 0;
    let stopped = false;

    const startScanner = async () => {
      setScanError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setScanError('Camera access is not available in this browser. Upload a QR image instead.');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (stopped) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setScanActive(true);
        }

        const tick = () => {
          if (stopped) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const decoded = jsQR(imgData.data, imgData.width, imgData.height);
              if (decoded?.data) {
                const parsed = parseQRCode(decoded.data);
                if (parsed) {
                  setSendForm((prev) => ({
                    ...prev,
                    to: parsed.address,
                    amount: parsed.amount || prev.amount,
                  }));
                  setShowScanModal(false);
                  return;
                }
              }
            }
          }
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch {
        setScanError('Camera permission denied or unavailable. Upload a QR code image below.');
      }
    };

    void startScanner();

    return () => {
      stopped = true;
      cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [showScanModal]);

  const handleQrImageUpload = (file: File) => {
    setScanError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setScanError('Unable to decode image');
          return;
        }
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (!code?.data) {
          setScanError('No valid QR code found in image');
          return;
        }
        const parsed = parseQRCode(code.data);
        if (!parsed) {
          setScanError('QR code does not contain a valid EVM address');
          return;
        }
        setSendForm((prev) => ({
          ...prev,
          to: parsed.address,
          amount: parsed.amount || prev.amount,
        }));
        setShowScanModal(false);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const copyAddress = () => {
    if (!activeWallet?.address) return;
    void navigator.clipboard.writeText(activeWallet.address);
    setCopied(true);
    setClipboardAlert(true);
    setTimeout(() => {
      void navigator.clipboard.writeText('');
      setClipboardAlert(false);
    }, 30000);
    setTimeout(() => setCopied(false), 2000);
  };

  const tokens = useMemo(() => getAllTokens(selectedChain), [selectedChain]);
  const chainTokenBalances = useMemo(() => tokenBalances[selectedChain] || {}, [tokenBalances, selectedChain]);

  const tokensWithPrices: TokenWithPrice[] = useMemo(() => {
    return tokens.map((token) => {
      const isNative = isNativeTokenAddress(token.address);
      const balance = isNative
        ? balances[selectedChain] || '0'
        : chainTokenBalances[token.symbol] || '0';

      const tokenPrice = prices[token.symbol]?.usd || (isNative ? prices[activeChain?.symbol]?.usd || 0 : 0);
      const change24h = prices[token.symbol]?.change24h || (isNative ? prices[activeChain?.symbol]?.change24h || 0 : 0);
      const numericBal = parseFloat(balance) || 0;
      const value = numericBal * tokenPrice;

      return {
        symbol: token.symbol,
        name: token.name,
        address: token.address,
        decimals: token.decimals,
        balance,
        price: tokenPrice,
        change24h,
        value,
        isNative,
      };
    });
  }, [tokens, balances, selectedChain, chainTokenBalances, prices, activeChain?.symbol]);

  const totalPortfolioValue = useMemo(() => {
    if (tokensWithPrices.length > 0) {
      return tokensWithPrices.reduce((sum, token) => sum + token.value, 0);
    }
    const nativeBal = parseFloat(balances[selectedChain] || '0') || 0;
    const nativePrice = prices[activeChain?.symbol]?.usd || 0;
    return nativeBal * nativePrice;
  }, [tokensWithPrices, balances, selectedChain, prices, activeChain?.symbol]);

  const portfolio24hChange = useMemo(() => {
    if (totalPortfolioValue <= 0) {
      return prices[activeChain?.symbol]?.change24h ?? null;
    }
    const weighted = tokensWithPrices.reduce((acc, t) => acc + t.value * t.change24h, 0);
    return weighted / totalPortfolioValue;
  }, [totalPortfolioValue, tokensWithPrices, prices, activeChain?.symbol]);

  const selectedSendToken = useMemo(() => {
    return (
      tokens.find((t) => t.symbol === sendForm.tokenSymbol) || {
        symbol: activeChain?.symbol || 'ETH',
        name: activeChain?.name || 'Ethereum',
        address: '0x0000000000000000000000000000000000000000',
        decimals: activeChain?.decimals || 18,
      }
    );
  }, [tokens, sendForm.tokenSymbol, activeChain]);

  const sendFeeBreakdown = useMemo(() => {
    return calculateFeeBreakdown(
      sendForm.amount || '0',
      selectedSendToken.decimals,
      selectedChain,
      'send',
      activeWallet?.address
    );
  }, [sendForm.amount, selectedSendToken.decimals, selectedChain, activeWallet?.address]);

  const handleSend = async () => {
    if (!activeWallet || !isEvm) {
      setTxError(`Sending is not yet supported on ${activeChain?.name}`);
      return;
    }
    if (!validateAddress(sendForm.to)) {
      setTxError('Invalid recipient EVM address');
      return;
    }

    const amountNum = parseFloat(sendForm.amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      setTxError('Enter an amount greater than zero');
      return;
    }

    const isNative = isNativeTokenAddress(selectedSendToken.address);
    const availableBal = parseFloat(
      isNative ? balances[selectedChain] || '0' : chainTokenBalances[selectedSendToken.symbol] || '0'
    );
    const totalNeeded = parseFloat(sendFeeBreakdown.grossAmount) || amountNum;
    if (totalNeeded > availableBal) {
      setTxError(`Insufficient ${selectedSendToken.symbol} balance (${formatBalance(String(availableBal))} available)`);
      return;
    }

    setSending(true);
    setTxError(null);

    try {
      const gas = await estimateGas(
        activeWallet.address,
        sendForm.to,
        sendForm.amount,
        selectedChain,
        useTor,
        isNative ? undefined : selectedSendToken.address
      );
      setEstimatedGas(gas);

      if (isNative) {
        setDecodedTx({
          method: `Transfer Native ${activeChain?.symbol}`,
          explanation: `Send ${sendForm.amount} ${activeChain?.symbol} to ${formatAddress(sendForm.to)} on ${activeChain?.name} (Chain ID ${activeChain?.chainId}).`,
        });
      } else {
        setDecodedTx({
          method: 'ERC20: transfer(address to, uint256 value)',
          explanation: `Call ${selectedSendToken.symbol} contract (${formatAddress(selectedSendToken.address)}) to transfer ${sendForm.amount} ${selectedSendToken.symbol} to ${formatAddress(sendForm.to)}.`,
        });
      }
      setShowConfirmTx(true);
    } catch {
      setEstimatedGas('0.001');
      setShowConfirmTx(true);
    } finally {
      setSending(false);
    }
  };

  const handleConfirmSend = async () => {
    if (!activeWallet) return;
    setSending(true);
    setTxError(null);

    try {
      const isNative = isNativeTokenAddress(selectedSendToken.address);
      const result = isNative
        ? await sendTransaction(
            activeWallet.privateKey,
            sendForm.to,
            sendForm.amount,
            selectedChain,
            gasSpeed,
            useTor
          )
        : await sendTokenTransaction(
            activeWallet.privateKey,
            selectedSendToken.address,
            sendForm.to,
            sendForm.amount,
            selectedChain,
            gasSpeed,
            useTor
          );

      const localTx: Transaction = {
        hash: result.hash,
        from: activeWallet.address,
        to: sendForm.to,
        value: sendForm.amount,
        symbol: isNative ? activeChain.symbol : selectedSendToken.symbol,
        timestamp: Date.now(),
        status: result.status,
        chain: selectedChain,
        feeHash: result.feeHash,
        feeAmount: result.feeAmount,
      };
      saveLocalTransaction(localTx);

      setLastTxBanner({
        title: `${sendForm.amount} ${localTx.symbol} sent`,
        result,
        explorerUrl: activeChain.explorer,
      });
      setShowConfirmTx(false);
      setShowSend(false);
      setSendForm({ to: '', amount: '', tokenSymbol: activeChain.symbol });
      await refreshBalances();
    } catch (e) {
      setTxError(e instanceof Error ? e.message : 'Transaction failed');
    } finally {
      setSending(false);
    }
  };

  const handleBIP85Generate = async () => {
    if (!activeWallet?.mnemonic) {
      setBip85Error('BIP-85 child seed derivation requires a mnemonic-backed wallet.');
      return;
    }
    setBip85Error(null);
    try {
      const seed = await deriveBIP85Seed(activeWallet.mnemonic, bip85Index, bip85WordCount);
      setBip85ChildSeed(seed);
    } catch (e) {
      setBip85Error(e instanceof Error ? e.message : 'Failed to derive BIP-85 child seed');
    }
  };

  const handleSSSSplit = () => {
    if (!activeWallet?.mnemonic) return;
    try {
      const shares = splitMnemonic(activeWallet.mnemonic, 2, 3);
      setSssShares(shares);
    } catch {
      setSssShares([]);
    }
  };

  const handleSSSReconstruct = () => {
    try {
      const seed = reconstructMnemonic(sssInputShares.filter((s) => s.trim() !== ''));
      setReconstructedSeed(seed);
    } catch (e) {
      setReconstructedSeed(e instanceof Error ? e.message : 'Reconstruction failed. Verify share validity.');
    }
  };

  const detectAddressPoisoning = (tx: Transaction): boolean => {
    const currentAddr = activeWallet?.address || '';
    if (!currentAddr) return false;

    const isFromMatching =
      tx.from.toLowerCase() !== currentAddr.toLowerCase() &&
      tx.from.slice(0, 4).toLowerCase() === currentAddr.slice(0, 4).toLowerCase() &&
      tx.from.slice(-4).toLowerCase() === currentAddr.slice(-4).toLowerCase();

    const isToMatching =
      tx.to.toLowerCase() !== currentAddr.toLowerCase() &&
      tx.to.slice(0, 4).toLowerCase() === currentAddr.slice(0, 4).toLowerCase() &&
      tx.to.slice(-4).toLowerCase() === currentAddr.slice(-4).toLowerCase();

    return isFromMatching || isToMatching;
  };

  const priceFeedAvailable = Object.keys(prices).length > 0;
  const currentGasInfo = gasPrices[selectedChain];
  const swapSupported = SUPPORTED_SWAP_CHAINS.includes(selectedChain);

  return (
    <Box
      sx={{
        minHeight: '100vh',
        background: pageBackground,
        color: COLORS.text,
        pb: { xs: 14, sm: 12 },
        position: 'relative',
      }}
    >
      <Box sx={{ px: { xs: 2, sm: 3 }, pt: { xs: 2, sm: 3 }, pb: 1, maxWidth: 980, mx: 'auto' }}>
        {clipboardAlert && (
          <Alert
            severity="info"
            icon={<Shield sx={{ color: '#5BE0A0' }} />}
            sx={{
              mb: 2,
              borderRadius: '12px',
              background: 'rgba(91, 224, 160, 0.1)',
              border: '1px solid rgba(91, 224, 160, 0.2)',
              color: '#5BE0A0',
            }}
          >
            Address copied. Clipboard will automatically clear in 30 seconds.
          </Alert>
        )}

        {syncError && (
          <Alert
            severity="warning"
            sx={{ mb: 2, borderRadius: '16px' }}
            action={
              <Button
                color="inherit"
                size="small"
                onClick={async () => {
                  setRefreshing(true);
                  await refreshBalances();
                  setRefreshing(false);
                }}
              >
                Retry
              </Button>
            }
          >
            {syncError}
          </Alert>
        )}

        {lastTxBanner && (
          <Alert
            severity={lastTxBanner.result.status === 'failed' ? 'error' : 'success'}
            onClose={() => setLastTxBanner(null)}
            sx={{ mb: 2, borderRadius: '12px' }}
            action={
              lastTxBanner.explorerUrl ? (
                <Button
                  color="inherit"
                  size="small"
                  endIcon={<OpenInNew sx={{ fontSize: 14 }} />}
                  href={`${lastTxBanner.explorerUrl}/tx/${lastTxBanner.result.hash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Explorer
                </Button>
              ) : undefined
            }
          >
            <Typography variant="body2" sx={{ fontWeight: 700 }}>
              {lastTxBanner.title} ({lastTxBanner.result.status})
            </Typography>
            <Typography variant="caption" sx={{ fontFamily: 'monospace', display: 'block' }}>
              Tx: {formatAddress(lastTxBanner.result.hash)}
              {lastTxBanner.result.feeHash &&
                ` • Fee (${lastTxBanner.result.feeAmount}): ${formatAddress(lastTxBanner.result.feeHash)}`}
            </Typography>
            {lastTxBanner.result.feeError && (
              <Typography variant="caption" sx={{ color: '#FFC65C', display: 'block' }}>
                Fee note: {lastTxBanner.result.feeError}
              </Typography>
            )}
          </Alert>
        )}

        {!isEvm && (
          <Alert
            severity="warning"
            sx={{ mb: 2, borderRadius: '12px' }}
            action={
              <Button color="inherit" size="small" onClick={() => setSelectedChain('ethereum')}>
                Switch to Ethereum
              </Button>
            }
          >
            {activeChain?.name} native signing is not yet active. Switch to an EVM network to send, swap, or stake.
          </Alert>
        )}

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2.5, gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
            <Box sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>
              <HolloBrand size={38} />
            </Box>
            <Box sx={{ display: { xs: 'inline-flex', sm: 'none' } }}>
              <HolloMark size={36} />
            </Box>
            <Button
              onClick={(e) => setAnchorEl(e.currentTarget)}
              startIcon={<WalletIcon sx={{ fontSize: 17 }} />}
              endIcon={<ExpandMore sx={{ fontSize: 18 }} />}
              sx={{
                color: COLORS.text,
                borderRadius: '999px',
                px: { xs: 1.4, sm: 1.8 },
                py: 0.85,
                minWidth: 0,
                maxWidth: { xs: 138, sm: 230 },
                background: 'rgba(143, 169, 255, 0.1)',
                textTransform: 'none',
                fontWeight: 700,
                fontSize: '0.82rem',
                border: isDecoy ? '1px solid rgba(255, 125, 136, 0.5)' : `1px solid ${COLORS.border}`,
                '& .MuiButton-startIcon': { mr: 0.7, ml: 0 },
                '& .MuiButton-endIcon': { ml: 0.4, mr: 0 },
                '&:hover': { background: 'rgba(143, 169, 255, 0.17)', borderColor: COLORS.borderStrong },
              }}
            >
              <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {activeWallet?.name || 'Select Wallet'}
              </Box>
              {isDecoy && <Chip label="DECOY" size="small" color="error" sx={{ height: 16, ml: 0.75, fontSize: '0.58rem' }} />}
            </Button>
          </Box>

          <Box sx={{ display: 'flex', gap: { xs: 0.6, sm: 0.9 }, alignItems: 'center', flexShrink: 0 }}>
            <Button
              aria-label="Open privacy center"
              onClick={() => {
                void refreshTorStatus();
                setShowPrivacyCenter(true);
              }}
              startIcon={<Shield sx={{ fontSize: 17 }} />}
              sx={{
                color: useTor ? COLORS.green : COLORS.muted,
                borderRadius: '999px',
                background: useTor ? 'rgba(91, 224, 160, 0.14)' : 'rgba(143, 169, 255, 0.08)',
                border: useTor ? '1px solid rgba(91, 224, 160, 0.45)' : `1px solid ${COLORS.border}`,
                textTransform: 'none',
                px: { xs: 1.2, sm: 1.7 },
                py: 0.9,
                minWidth: 0,
                fontSize: '0.78rem',
                fontWeight: 700,
                '& .MuiButton-startIcon': { mr: { xs: 0, sm: 0.6 }, ml: 0 },
              }}
            >
              <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                {useTor ? 'Tor Active' : 'Privacy'}
              </Box>
            </Button>
            <IconButton
              aria-label="Refresh balances"
              onClick={async () => {
                setRefreshing(true);
                await refreshBalances();
                setRefreshing(false);
              }}
              sx={{
                display: { xs: 'none', sm: 'inline-flex' },
                color: COLORS.text,
                background: 'rgba(143, 169, 255, 0.08)',
                border: `1px solid ${COLORS.border}`,
                borderRadius: '50%',
                width: 38,
                height: 38,
              }}
            >
              <Refresh sx={{ fontSize: 19, animation: refreshing ? 'spin 1s linear infinite' : 'none' }} />
            </IconButton>
            <IconButton
              aria-label="Open settings"
              onClick={() => setShowSettings(true)}
              sx={{
                color: COLORS.text,
                background: 'rgba(143, 169, 255, 0.08)',
                border: `1px solid ${COLORS.border}`,
                borderRadius: '50%',
                width: 38,
                height: 38,
              }}
            >
              <Settings sx={{ fontSize: 19 }} />
            </IconButton>
            <IconButton
              aria-label="Lock wallet"
              onClick={disconnect}
              sx={{
                color: COLORS.red,
                background: 'rgba(255, 125, 136, 0.1)',
                border: '1px solid rgba(255, 125, 136, 0.22)',
                borderRadius: '50%',
                width: 38,
                height: 38,
              }}
            >
              <Logout sx={{ fontSize: 19 }} />
            </IconButton>
          </Box>
        </Box>

        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={() => setAnchorEl(null)}
          PaperProps={{
            sx: {
              background: 'linear-gradient(180deg, #1C2E5E 0%, #152347 100%)',
              backdropFilter: 'blur(20px)',
              borderRadius: '16px',
              minWidth: 260,
              border: '1px solid rgba(143, 169, 255, 0.16)',
              color: '#fff',
            },
          }}
        >
          {wallets.map((wallet) => (
            <MenuItem
              key={wallet.id}
              onClick={() => {
                setActiveWallet(wallet);
                setAnchorEl(null);
              }}
              selected={activeWallet?.id === wallet.id}
            >
              <ListItemIcon>
                <WalletIcon sx={{ color: '#6E8DF3' }} />
              </ListItemIcon>
              <ListItemText
                primary={wallet.name}
                secondary={formatAddress(wallet.address)}
                secondaryTypographyProps={{ color: '#8D9EC9' }}
              />
            </MenuItem>
          ))}
          <Divider sx={{ borderColor: 'rgba(143, 169, 255, 0.16)' }} />
          <MenuItem
            onClick={() => {
              setAnchorEl(null);
              void createWallet();
            }}
          >
            <ListItemIcon>
              <Add sx={{ color: '#6E8DF3' }} />
            </ListItemIcon>
            <ListItemText primary="Create New Wallet" />
          </MenuItem>
          <MenuItem
            onClick={() => {
              setAnchorEl(null);
              setShowInAppImport(true);
            }}
          >
            <ListItemIcon>
              <KeyIcon sx={{ color: '#5BE0A0' }} />
            </ListItemIcon>
            <ListItemText primary="Import Existing Wallet" />
          </MenuItem>
          <MenuItem
            onClick={() => {
              setAnchorEl(null);
              setShowManageWallets(true);
            }}
          >
            <ListItemIcon>
              <Edit sx={{ color: '#FFC65C' }} />
            </ListItemIcon>
            <ListItemText primary="Manage / Rename Wallets" />
          </MenuItem>
        </Menu>

        <Card
          sx={{
            position: 'relative',
            overflow: 'hidden',
            borderRadius: '28px',
            p: { xs: 2.5, sm: 3.25 },
            mb: 2.5,
            background: 'linear-gradient(135deg, #FF9A4D 0%, #F1662B 46%, #D74417 100%)',
            border: '1px solid rgba(255, 255, 255, 0.18)',
            boxShadow: '0 24px 56px rgba(215, 68, 23, 0.28)',
            backgroundImage: 'linear-gradient(135deg, #FF9A4D 0%, #F1662B 46%, #D74417 100%)',
          }}
        >
          <Box
            component="svg"
            viewBox="0 0 420 240"
            aria-hidden="true"
            sx={{
              position: 'absolute',
              right: { xs: -110, sm: -40 },
              bottom: { xs: -120, sm: -70 },
              width: { xs: 320, sm: 460 },
              height: 'auto',
              pointerEvents: 'none',
            }}
          >
            <circle cx="290" cy="130" r="170" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" />
            <circle cx="290" cy="130" r="126" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="1.5" />
            <circle cx="290" cy="130" r="82" fill="none" stroke="rgba(255,255,255,0.13)" strokeWidth="1.5" />
            <circle cx="290" cy="130" r="40" fill="rgba(255,255,255,0.07)" />
            <path
              d="M-20 205 C 70 150, 150 225, 250 160 S 420 128, 520 172 V 280 H -20 Z"
              fill="rgba(12, 22, 54, 0.12)"
            />
            <path
              d="M-20 228 C 90 178, 175 242, 280 186 S 430 160, 530 196 V 290 H -20 Z"
              fill="rgba(12, 22, 54, 0.16)"
            />
          </Box>

          <Box sx={{ position: 'relative', zIndex: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1.5, mb: 1.25 }}>
              <Box>
                <Typography
                  variant="caption"
                  sx={{
                    color: 'rgba(255,255,255,0.84)',
                    fontWeight: 700,
                    letterSpacing: '0.09em',
                    textTransform: 'uppercase',
                    fontSize: '0.68rem',
                  }}
                >
                  Total Portfolio Value
                </Typography>
                <Typography
                  variant="h3"
                  sx={{
                    color: '#fff',
                    fontWeight: 800,
                    letterSpacing: '-0.03em',
                    mt: 0.5,
                    fontSize: { xs: '2rem', sm: '2.55rem' },
                    lineHeight: 1.1,
                    textShadow: '0 2px 18px rgba(120, 30, 0, 0.22)',
                  }}
                >
                  {priceFeedAvailable
                    ? formatUSD(totalPortfolioValue, 1)
                    : `${formatBalance(balances[selectedChain] || '0')} ${activeChain?.symbol}`}
                </Typography>
              </Box>
              <Button
                onClick={(e) => setChainAnchorEl(e.currentTarget)}
                size="small"
                endIcon={<ExpandMore />}
                sx={{
                  color: '#fff',
                  textTransform: 'none',
                  background: 'rgba(12, 22, 54, 0.34)',
                  border: '1px solid rgba(255,255,255,0.24)',
                  borderRadius: '999px',
                  px: 1.75,
                  py: 0.75,
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  backdropFilter: 'blur(8px)',
                  '&:hover': { background: 'rgba(12, 22, 54, 0.48)' },
                }}
              >
                {activeChain?.name}
              </Button>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
              <Box
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 0.75,
                  background: 'rgba(12, 22, 54, 0.22)',
                  borderRadius: '999px',
                  px: 1.25,
                  py: 0.45,
                }}
              >
                {portfolio24hChange !== null ? (
                  <>
                    {portfolio24hChange >= 0 ? (
                      <TrendingUp sx={{ color: '#fff', fontSize: 16 }} />
                    ) : (
                      <TrendingDown sx={{ color: '#fff', fontSize: 16 }} />
                    )}
                    <Typography variant="caption" sx={{ color: '#fff', fontWeight: 700 }}>
                      {portfolio24hChange >= 0 ? '+' : ''}
                      {portfolio24hChange.toFixed(2)}% (24h)
                    </Typography>
                  </>
                ) : (
                  <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.9)', fontWeight: 600 }}>
                    Live USD price feed unavailable
                  </Typography>
                )}
              </Box>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)', fontWeight: 600 }}>
                {activeWallet ? formatAddress(activeWallet.address) : ''}
                {lastSyncedAt ? ` · Synced ${formatTimestamp(lastSyncedAt)}` : ''}
              </Typography>
            </Box>

            {/* Real holdings allocation bar */}
            {totalPortfolioValue > 0 && (
              <Box sx={{ mt: 2.25 }}>
                <Box
                  sx={{
                    display: 'flex',
                    height: 8,
                    borderRadius: 999,
                    overflow: 'hidden',
                    background: 'rgba(12, 22, 54, 0.26)',
                  }}
                >
                  {tokensWithPrices
                    .filter((t) => t.value > 0)
                    .map((t, idx) => {
                      const pct = Math.max(2, (t.value / totalPortfolioValue) * 100);
                      return (
                        <Box
                          key={t.symbol}
                          title={`${t.symbol}: ${pct.toFixed(1)}%`}
                          sx={{
                            width: `${pct}%`,
                            background: PORTFOLIO_BAR_COLORS[idx % PORTFOLIO_BAR_COLORS.length],
                          }}
                        />
                      );
                    })}
                </Box>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 0.75, sm: 1.5 }, mt: 1.1 }}>
                  {tokensWithPrices
                    .filter((t) => t.value > 0)
                    .slice(0, 5)
                    .map((t, idx) => (
                      <Box key={t.symbol} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
                        <Box
                          sx={{
                            width: 7,
                            height: 7,
                            borderRadius: '50%',
                            background: PORTFOLIO_BAR_COLORS[idx % PORTFOLIO_BAR_COLORS.length],
                          }}
                        />
                        <Typography
                          variant="caption"
                          sx={{ color: 'rgba(255,255,255,0.88)', fontWeight: 600, fontSize: '0.68rem' }}
                        >
                          {t.symbol} {((t.value / totalPortfolioValue) * 100).toFixed(1)}%
                        </Typography>
                      </Box>
                    ))}
                </Box>
              </Box>
            )}
          </Box>
        </Card>

        <Menu
          anchorEl={chainAnchorEl}
          open={Boolean(chainAnchorEl)}
          onClose={() => setChainAnchorEl(null)}
          PaperProps={{
            sx: {
              background: 'linear-gradient(180deg, #1C2E5E 0%, #152347 100%)',
              backdropFilter: 'blur(20px)',
              borderRadius: '16px',
              maxHeight: 420,
              overflowY: 'auto',
              border: '1px solid rgba(143, 169, 255, 0.16)',
              color: '#fff',
              minWidth: 260,
            },
          }}
        >
          {Object.entries(allChains).map(([key, chain]) => (
            <MenuItem
              key={key}
              onClick={() => {
                setSelectedChain(key);
                setChainAnchorEl(null);
              }}
              selected={selectedChain === key}
              sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}
            >
              <Typography variant="body2">
                {chain.name} ({chain.symbol})
              </Typography>
              {chain.isCustom && (
                <IconButton
                  size="small"
                  aria-label={`Remove ${chain.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    removeChain(key);
                  }}
                  sx={{ color: '#FF7D88', p: 0.3 }}
                >
                  <DeleteOutline fontSize="small" />
                </IconButton>
              )}
            </MenuItem>
          ))}
          <Divider sx={{ borderColor: 'rgba(143, 169, 255, 0.16)' }} />
          <MenuItem
            onClick={() => {
              setChainAnchorEl(null);
              setShowAddChain(true);
            }}
          >
            <Add sx={{ mr: 1, fontSize: 18 }} /> Add Custom EVM Network
          </MenuItem>
        </Menu>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: { xs: 1, sm: 1.5 },
            mb: 2.75,
            p: { xs: 1.5, sm: 2 },
            borderRadius: '24px',
            background: 'linear-gradient(180deg, rgba(29, 46, 94, 0.72) 0%, rgba(21, 35, 71, 0.78) 100%)',
            border: `1px solid ${COLORS.border}`,
            boxShadow: '0 12px 34px rgba(3, 8, 24, 0.24)',
          }}
        >
          {[
            {
              icon: <SendIcon />,
              label: 'Send',
              disabled: !isEvm,
              action: () => {
                setTxError(null);
                setSendForm({ to: '', amount: '', tokenSymbol: activeChain?.symbol || 'ETH' });
                setShowSend(true);
              },
            },
            {
              icon: <QrCode />,
              label: 'Receive',
              disabled: !isEvm,
              action: () => {
                setReceiveAmount('');
                setShowReceive(true);
              },
            },
            {
              icon: <SwapHoriz />,
              label: 'Swap',
              disabled: !isEvm,
              action: () => {
                setTxError(null);
                setSwapForm({ fromToken: activeChain?.symbol || '', toToken: '', amount: '' });
                setShowSwap(true);
              },
            },
            {
              icon: <Savings />,
              label: 'Stake',
              disabled: !isEvm,
              action: () => {
                setTxError(null);
                setShowStake(true);
              },
            },
          ].map((item) => (
            <Box
              key={item.label}
              component="button"
              type="button"
              onClick={item.action}
              disabled={item.disabled}
              sx={{
                background: 'transparent',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 1,
                p: 0,
                opacity: item.disabled ? 0.4 : 1,
                cursor: item.disabled ? 'not-allowed' : 'pointer',
                '&:hover .action-circle': {
                  transform: 'translateY(-2px)',
                  borderColor: COLORS.accent,
                  boxShadow: '0 14px 30px rgba(111, 141, 243, 0.34)',
                },
              }}
            >
              <Box
                className="action-circle"
                sx={{
                  width: { xs: 54, sm: 62 },
                  height: { xs: 54, sm: 62 },
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  color: '#0B1535',
                  background: 'linear-gradient(160deg, #B9CBFF 0%, #8FA9FF 52%, #6E8DF3 100%)',
                  border: '1px solid rgba(255, 255, 255, 0.24)',
                  boxShadow: '0 12px 26px rgba(111, 141, 243, 0.24)',
                  transition: 'all 0.18s ease',
                  '& svg': { fontSize: { xs: 23, sm: 26 } },
                }}
              >
                {item.icon}
              </Box>
              <Typography variant="caption" sx={{ color: COLORS.text, fontWeight: 700, fontSize: '0.78rem' }}>
                {item.label}
              </Typography>
            </Box>
          ))}
        </Box>

        <Tabs
          value={tabValue}
          onChange={(_, v) => setTabValue(v)}
          sx={{
            mb: 2.25,
            minHeight: 44,
            p: 0.5,
            borderRadius: '999px',
            background: 'rgba(8, 17, 41, 0.45)',
            border: `1px solid ${COLORS.border}`,
            '& .MuiTabs-indicator': { display: 'none' },
            '& .MuiTabs-flexContainer': { gap: 0.5 },
            '& .MuiTab-root': {
              color: COLORS.muted,
              textTransform: 'none',
              fontWeight: 700,
              fontSize: { xs: '0.76rem', sm: '0.84rem' },
              minHeight: 38,
              minWidth: 0,
              flex: 1,
              borderRadius: '999px',
              px: 1,
              transition: 'all 0.18s ease',
            },
            '& .Mui-selected': { color: COLORS.text, background: 'rgba(143, 169, 255, 0.18)' },
          }}
        >
          <Tab label="Assets" />
          <Tab label="NFTs" />
          <Tab label="DApps" />
        </Tabs>

        {tabValue === 0 && (
          <Box>
            <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
              <TextField
                fullWidth
                size="small"
                placeholder="Search holdings..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                InputProps={{
                  startAdornment: <Search sx={{ color: '#8D9EC9', mr: 1 }} />,
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    borderRadius: '999px',
                    background: 'rgba(8, 17, 41, 0.45)',
                    '& fieldset': { borderColor: COLORS.border },
                    '&:hover fieldset': { borderColor: COLORS.borderStrong },
                    '&.Mui-focused fieldset': { borderColor: COLORS.accent },
                  },
                  '& .MuiInputBase-input': { color: COLORS.text, py: 1.1 },
                }}
              />
              <Button
                variant="outlined"
                onClick={() => {
                  setTokenImportError(null);
                  setShowImportToken(true);
                }}
                disabled={!isEvm}
                sx={{
                  ...softButtonSx,
                  borderRadius: '999px',
                  px: 2,
                  whiteSpace: 'nowrap',
                }}
              >
                Import Token
              </Button>
            </Box>

            {/* Native Asset */}
            <ListItem
              sx={{
                background: 'linear-gradient(180deg, rgba(29, 46, 94, 0.86) 0%, rgba(23, 37, 80, 0.9) 100%)',
                borderRadius: '18px',
                mb: 1.25,
                px: 1.5,
                py: 1.35,
                border: `1px solid ${COLORS.border}`,
                boxShadow: '0 10px 26px rgba(3, 8, 24, 0.18)',
              }}
            >
              <ListItemAvatar>
                <Avatar sx={{ background: 'linear-gradient(140deg, #FF954A 0%, #F1662B 58%, #D74417 100%)', color: '#fff', fontWeight: 800 }}>
                  {activeChain?.symbol.charAt(0)}
                </Avatar>
              </ListItemAvatar>
              <ListItemText
                primary={activeChain?.symbol}
                secondary={activeChain?.name}
                primaryTypographyProps={{ color: COLORS.text, fontWeight: 700 }}
                secondaryTypographyProps={{ color: COLORS.muted }}
              />
              <Box sx={{ textAlign: 'right' }}>
                <Typography variant="body2" sx={{ color: COLORS.text, fontWeight: 700 }}>
                  {formatBalance(balances[selectedChain] || '0')} {activeChain?.symbol}
                </Typography>
                <Typography variant="body2" sx={{ color: COLORS.muted, fontSize: '0.8rem' }}>
                  {priceFeedAvailable
                    ? formatUSD(parseFloat(balances[selectedChain] || '0'), prices[activeChain?.symbol]?.usd || 0)
                    : '—'}
                </Typography>
              </Box>
            </ListItem>

            {/* ERC20 / Custom Tokens */}
            {tokensWithPrices
              .filter((t) => !t.isNative)
              .filter(
                (t) =>
                  t.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  t.name.toLowerCase().includes(searchQuery.toLowerCase())
              )
              .map((token) => (
                <ListItem
                  key={token.address}
                  sx={{
                    background: 'linear-gradient(180deg, rgba(29, 46, 94, 0.86) 0%, rgba(23, 37, 80, 0.9) 100%)',
                    borderRadius: '18px',
                    mb: 1.25,
                    px: 1.5,
                    py: 1.35,
                    border: `1px solid ${COLORS.border}`,
                    boxShadow: '0 10px 26px rgba(3, 8, 24, 0.18)',
                    transition: 'border-color 0.18s ease, transform 0.18s ease',
                    '&:hover': { borderColor: COLORS.borderStrong, transform: 'translateY(-1px)' },
                  }}
                >
                  <ListItemAvatar>
                    <Avatar sx={{ background: 'linear-gradient(150deg, #2A4185 0%, #1A2C60 100%)', color: COLORS.accentText, fontWeight: 800, border: '1px solid rgba(143, 169, 255, 0.22)' }}>
                      {token.symbol.charAt(0)}
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={token.symbol}
                    secondary={`${token.name}${token.price > 0 ? ` · ${formatUSD(1, token.price)}` : ''}`}
                    primaryTypographyProps={{ color: COLORS.text, fontWeight: 700 }}
                    secondaryTypographyProps={{ color: COLORS.muted, noWrap: true }}
                  />
                  <Box sx={{ textAlign: 'right', mr: 1 }}>
                    <Typography variant="body2" sx={{ color: COLORS.text, fontWeight: 700 }}>
                      {formatBalance(token.balance)} {token.symbol}
                    </Typography>
                    <Typography variant="body2" sx={{ color: COLORS.muted, fontSize: '0.8rem' }}>
                      {priceFeedAvailable ? formatUSD(parseFloat(token.balance), token.price) : '—'}
                    </Typography>
                  </Box>
                  <IconButton
                    size="small"
                    aria-label={`Remove ${token.symbol}`}
                    onClick={() => deleteCustomToken(token.address)}
                    sx={{ color: COLORS.muted, '&:hover': { color: COLORS.red } }}
                  >
                    <DeleteOutline fontSize="small" />
                  </IconButton>
                </ListItem>
              ))}
          </Box>
        )}

        {tabValue === 1 && (
          <Box>
            <Button
              fullWidth
              disabled={loadingNFTs || !isEvm}
              startIcon={loadingNFTs ? <CircularProgress size={16} color="inherit" /> : <Collections />}
              onClick={async () => {
                if (!activeWallet) return;
                setLoadingNFTs(true);
                const nftsData = await getNFTs(activeWallet.address, selectedChain, useTor);
                setNfts(nftsData);
                setLoadingNFTs(false);
              }}
              sx={{
                mb: 2,
                py: 1.5,
                borderRadius: '12px',
                background: 'rgba(143, 169, 255, 0.12)',
                color: '#fff',
                textTransform: 'none',
              }}
            >
              {loadingNFTs ? 'Scanning NFTs...' : 'Scan for NFTs'}
            </Button>
            {nfts.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 6 }}>
                <Collections sx={{ fontSize: 45, color: '#4C5F90', mb: 2 }} />
                <Typography sx={{ color: '#8D9EC9' }}>No NFTs found on {activeChain?.name}</Typography>
              </Box>
            ) : (
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                {nfts.map((nft) => (
                  <Card
                    key={`${nft.contractAddress}-${nft.tokenId}`}
                    sx={{
                      background: 'linear-gradient(180deg, rgba(29, 46, 94, 0.86) 0%, rgba(23, 37, 80, 0.9) 100%)',
                      borderRadius: '18px',
                      border: `1px solid ${COLORS.border}`,
                      overflow: 'hidden',
                    }}
                  >
                    <Box
                      sx={{
                        height: 120,
                        background: 'rgba(143, 169, 255, 0.12)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {nft.imageUrl ? (
                        <img
                          src={nft.imageUrl}
                          alt={nft.name}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        <Collections sx={{ fontSize: 35, color: '#4C5F90' }} />
                      )}
                    </Box>
                    <CardContent sx={{ p: 1.5 }}>
                      <Typography variant="body2" sx={{ color: '#fff', fontWeight: 600 }}>
                        {nft.name}
                      </Typography>
                    </CardContent>
                  </Card>
                ))}
              </Box>
            )}
          </Box>
        )}

        {tabValue === 2 && (
          <List>
            {(DAPPS[selectedChain] || DAPPS.ethereum).map((dapp, index) => (
              <ListItem
                key={index}
                component="a"
                href={dapp.url}
                target="_blank"
                rel="noopener noreferrer"
                sx={{
                  background: 'linear-gradient(180deg, rgba(29, 46, 94, 0.86) 0%, rgba(23, 37, 80, 0.9) 100%)',
                  borderRadius: '18px',
                  mb: 1.25,
                  px: 1.5,
                  py: 1.1,
                  border: `1px solid ${COLORS.border}`,
                  color: COLORS.text,
                  textDecoration: 'none',
                  transition: 'border-color 0.18s ease, transform 0.18s ease',
                  '&:hover': { borderColor: COLORS.borderStrong, transform: 'translateY(-1px)' },
                }}
              >
                <ListItemAvatar>
                  <Avatar
                    sx={{
                      background: 'rgba(143, 169, 255, 0.14)',
                      width: 42,
                      height: 42,
                      border: '1px solid rgba(143, 169, 255, 0.26)',
                    }}
                  >
                    {dapp.logo}
                  </Avatar>
                </ListItemAvatar>
                <ListItemText
                  primary={dapp.name}
                  secondary={dapp.category}
                  primaryTypographyProps={{ color: COLORS.text, fontWeight: 700 }}
                  secondaryTypographyProps={{ color: COLORS.muted }}
                />
                <Language sx={{ color: COLORS.muted }} />
              </ListItem>
            ))}
          </List>
        )}
      </Box>

      {/* Cake-style floating bottom navigation pill */}
      <Box
        component="nav"
        aria-label="Primary navigation"
        sx={{
          position: 'fixed',
          left: '50%',
          bottom: { xs: 12, sm: 18 },
          transform: 'translateX(-50%)',
          zIndex: 30,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 0.5,
          px: 1,
          py: 0.75,
          borderRadius: '999px',
          width: { xs: 'calc(100% - 24px)', sm: 'auto' },
          maxWidth: 520,
          background: 'rgba(18, 31, 68, 0.92)',
          border: `1px solid ${COLORS.borderStrong}`,
          boxShadow: '0 18px 44px rgba(2, 6, 20, 0.55)',
          backdropFilter: 'blur(18px)',
        }}
      >
        {[
          {
            label: 'Home',
            icon: <WalletIcon sx={{ fontSize: 20 }} />,
            active: tabValue === 0,
            disabled: false,
            action: () => {
              setTabValue(0);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            },
          },
          {
            label: 'Activity',
            icon: <History sx={{ fontSize: 20 }} />,
            active: showHistory,
            disabled: false,
            action: () => setShowHistory(true),
          },
          {
            label: 'Swap',
            icon: <SwapHoriz sx={{ fontSize: 20 }} />,
            active: showSwap,
            disabled: !isEvm,
            action: () => {
              setTxError(null);
              setSwapForm({ fromToken: activeChain?.symbol || '', toToken: '', amount: '' });
              setShowSwap(true);
            },
          },
          {
            label: 'Privacy',
            icon: <Shield sx={{ fontSize: 20 }} />,
            active: showPrivacyCenter,
            disabled: false,
            action: () => {
              void refreshTorStatus();
              setShowPrivacyCenter(true);
            },
          },
          {
            label: 'Settings',
            icon: <Settings sx={{ fontSize: 20 }} />,
            active: showSettings,
            disabled: false,
            action: () => setShowSettings(true),
          },
        ].map((item) => (
          <Box
            key={item.label}
            component="button"
            type="button"
            onClick={item.action}
            disabled={item.disabled}
            aria-label={item.label}
            sx={{
              flex: { xs: 1, sm: '0 0 auto' },
              display: 'flex',
              flexDirection: { xs: 'column', sm: 'row' },
              alignItems: 'center',
              justifyContent: 'center',
              gap: { xs: 0.3, sm: 0.75 },
              px: { xs: 0.5, sm: 1.5 },
              py: 0.75,
              borderRadius: '999px',
              background: item.active ? 'rgba(143, 169, 255, 0.18)' : 'transparent',
              color: item.active ? COLORS.accentText : COLORS.muted,
              opacity: item.disabled ? 0.4 : 1,
              transition: 'all 0.18s ease',
              '&:hover': { background: 'rgba(143, 169, 255, 0.12)', color: COLORS.text },
            }}
          >
            {item.icon}
            <Typography component="span" sx={{ fontSize: { xs: '0.62rem', sm: '0.74rem' }, fontWeight: 700 }}>
              {item.label}
            </Typography>
          </Box>
        ))}
      </Box>

      {/* Send Modal */}
      <Dialog
        open={showSend}
        onClose={() => setShowSend(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', fontWeight: 700 }}>Send Crypto Assets</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: 1.5 }}>
            <FormControl fullWidth>
              <InputLabel sx={{ color: '#8D9EC9' }}>Select Asset</InputLabel>
              <Select
                value={sendForm.tokenSymbol}
                label="Select Asset"
                MenuProps={DARK_MENU_PROPS}
                onChange={(e) => setSendForm({ ...sendForm, tokenSymbol: e.target.value })}
                sx={{ borderRadius: '12px', color: '#fff', '& fieldset': { borderColor: 'rgba(143, 169, 255, 0.19)' } }}
              >
                <MenuItem value={activeChain?.symbol}>{activeChain?.symbol} (Native)</MenuItem>
                {tokensWithPrices
                  .filter((t) => !t.isNative)
                  .map((t) => (
                    <MenuItem key={t.symbol} value={t.symbol}>
                      {t.symbol} (Bal: {formatBalance(t.balance)})
                    </MenuItem>
                  ))}
              </Select>
            </FormControl>

            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField
                label="Recipient Address"
                value={sendForm.to}
                onChange={(e) => setSendForm({ ...sendForm, to: e.target.value })}
                fullWidth
                autoComplete="off"
                inputProps={{ autoComplete: 'off', 'data-lpignore': 'true' }}
                placeholder="0x..."
                sx={{
                  '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                  '& .MuiInputBase-input': { color: '#fff' },
                  '& .MuiInputLabel-root': { color: '#8D9EC9' },
                }}
              />
              <IconButton
                aria-label="Scan QR Code"
                onClick={() => setShowScanModal(true)}
                sx={{ background: 'rgba(143, 169, 255, 0.11)', color: '#fff', borderRadius: '12px', width: 56 }}
              >
                <CameraAlt />
              </IconButton>
            </Box>

            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
              <TextField
                label="Amount"
                type="number"
                value={sendForm.amount}
                onChange={(e) => setSendForm({ ...sendForm, amount: e.target.value })}
                fullWidth
                autoComplete="off"
                inputProps={{ autoComplete: 'off', 'data-lpignore': 'true', min: 0, step: 'any' }}
                sx={{
                  '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                  '& .MuiInputBase-input': { color: '#fff' },
                  '& .MuiInputLabel-root': { color: '#8D9EC9' },
                }}
              />
              <Button
                variant="outlined"
                onClick={() => {
                  const isNative = isNativeTokenAddress(selectedSendToken.address);
                  const rawBal = isNative
                    ? balances[selectedChain] || '0'
                    : chainTokenBalances[selectedSendToken.symbol] || '0';
                  const bal = parseFloat(rawBal) || 0;
                  const maxAmount = isNative ? Math.max(0, bal - 0.001) : bal;
                  setSendForm((prev) => ({ ...prev, amount: maxAmount > 0 ? String(maxAmount) : '0' }));
                }}
                sx={{ borderRadius: '12px', color: '#B9CBFF', borderColor: 'rgba(143, 169, 255, 0.3)', height: 56 }}
              >
                Max
              </Button>
            </Box>

            <Box>
              <Typography variant="caption" sx={{ color: '#8D9EC9', display: 'block', mb: 1 }}>
                Transaction Priority ({currentGasInfo?.isEip1559 ? 'EIP-1559' : 'Legacy'})
              </Typography>
              <ToggleButtonGroup
                value={gasSpeed}
                exclusive
                onChange={(_, v) => v && setGasSpeed(v)}
                fullWidth
                size="small"
                sx={{
                  '& .MuiToggleButton-root': {
                    color: '#8D9EC9',
                    borderColor: 'rgba(143, 169, 255, 0.19)',
                    textTransform: 'none',
                    '&.Mui-selected': {
                      color: '#fff',
                      background: 'rgba(143, 169, 255, 0.30)',
                      borderColor: '#8FA9FF',
                    },
                  },
                }}
              >
                <ToggleButton value="slow">
                  Slow ({currentGasInfo?.slow || '—'} Gwei)
                </ToggleButton>
                <ToggleButton value="standard">
                  Standard ({currentGasInfo?.standard || '—'} Gwei)
                </ToggleButton>
                <ToggleButton value="fast">
                  Fast ({currentGasInfo?.fast || '—'} Gwei)
                </ToggleButton>
              </ToggleButtonGroup>
            </Box>

            {sendFeeBreakdown.enabled && (
              <Alert severity="info" sx={{ borderRadius: '12px' }}>
                Platform Service Fee ({sendFeeBreakdown.feePercent}): {sendFeeBreakdown.feeAmount}{' '}
                {selectedSendToken.symbol} to {formatAddress(sendFeeBreakdown.recipient)}
              </Alert>
            )}

            {txError && (
              <Alert severity="error" sx={{ borderRadius: '12px' }}>
                {txError}
              </Alert>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setShowSend(false)} sx={{ borderRadius: '12px', color: '#8D9EC9' }}>
            Cancel
          </Button>
          <Button
            onClick={() => void handleSend()}
            disabled={sending}
            variant="contained"
            sx={{ borderRadius: '12px', background: 'linear-gradient(135deg, #8FA9FF, #6E8DF3)', px: 4 }}
          >
            {sending ? 'Estimating...' : 'Review Transaction'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Confirm Transaction Modal (ABI Decoder + Transparent Fee Summary) */}
      <Dialog
        open={showConfirmTx}
        onClose={() => !sending && setShowConfirmTx(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', fontWeight: 700 }}>Confirm &amp; Sign Transaction</DialogTitle>
        <DialogContent>
          <Alert severity="warning" icon={<PriorityHigh />} sx={{ borderRadius: '12px', mb: 2.5 }}>
            Verify every detail below. Signed blockchain transactions cannot be reversed.
          </Alert>

          <Box
            sx={{
              background: 'rgba(8, 17, 41, 0.42)',
              borderRadius: '16px',
              p: 2,
              mb: 2,
              border: '1px solid rgba(143, 169, 255, 0.09)',
            }}
          >
            <Typography variant="caption" sx={{ color: '#8D9EC9', display: 'block', mb: 0.5 }}>
              Decoded Call / Action
            </Typography>
            <Typography sx={{ color: '#B9CBFF', fontFamily: 'monospace', fontWeight: 'bold', fontSize: '0.9rem' }}>
              {decodedTx?.method}
            </Typography>
            <Divider sx={{ my: 1.5, borderColor: 'rgba(143, 169, 255, 0.12)' }} />
            <Typography sx={{ color: '#fff', fontSize: '0.88rem' }}>{decodedTx?.explanation}</Typography>
          </Box>

          <Box sx={{ background: 'rgba(8, 17, 41, 0.34)', borderRadius: '12px', p: 2, mb: 1.5 }}>
            <Typography variant="caption" sx={{ color: '#8D9EC9' }}>
              Destination Address
            </Typography>
            <Typography sx={{ color: '#fff', fontFamily: 'monospace', fontSize: '0.85rem', wordBreak: 'break-all' }}>
              {sendForm.to}
            </Typography>
          </Box>
          <Box sx={{ background: 'rgba(8, 17, 41, 0.34)', borderRadius: '12px', p: 2, mb: 1.5 }}>
            <Typography variant="caption" sx={{ color: '#8D9EC9' }}>
              Recipient Receives
            </Typography>
            <Typography sx={{ color: '#fff', fontSize: 18, fontWeight: 'bold' }}>
              {sendForm.amount} {sendForm.tokenSymbol}
            </Typography>
          </Box>

          {sendFeeBreakdown.enabled && (
            <Box sx={{ background: 'rgba(143, 169, 255, 0.12)', borderRadius: '12px', p: 2, mb: 1.5 }}>
              <Typography variant="caption" sx={{ color: '#B9CBFF', display: 'block' }}>
                Platform Fee ({sendFeeBreakdown.feePercent}) → {formatAddress(sendFeeBreakdown.recipient)}
              </Typography>
              <Typography sx={{ color: '#fff', fontWeight: 600 }}>
                {sendFeeBreakdown.feeAmount} {sendForm.tokenSymbol} (Total: {sendFeeBreakdown.grossAmount}{' '}
                {sendForm.tokenSymbol})
              </Typography>
            </Box>
          )}

          <Box sx={{ background: 'rgba(8, 17, 41, 0.34)', borderRadius: '12px', p: 2 }}>
            <Typography variant="caption" sx={{ color: '#8D9EC9' }}>
              Estimated Network Gas ({gasSpeed})
            </Typography>
            <Typography sx={{ color: '#FFC65C', fontWeight: 600 }}>
              ~{estimatedGas} {activeChain?.symbol}
            </Typography>
          </Box>

          {txError && (
            <Alert severity="error" sx={{ mt: 2, borderRadius: '12px' }}>
              {txError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setShowConfirmTx(false)} disabled={sending} sx={{ borderRadius: '12px', color: '#8D9EC9' }}>
            Reject
          </Button>
          <Button
            onClick={() => void handleConfirmSend()}
            disabled={sending}
            variant="contained"
            sx={{ borderRadius: '12px', background: 'linear-gradient(135deg, #8FA9FF, #6E8DF3)', px: 4 }}
          >
            {sending ? 'Signing & Broadcasting...' : 'Sign & Broadcast'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Receive Modal with Client-Side QR Code */}
      <Dialog
        open={showReceive}
        onClose={() => setShowReceive(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', fontWeight: 700 }}>Receive on {activeChain?.name}</DialogTitle>
        <DialogContent sx={{ textAlign: 'center' }}>
          <Chip
            size="small"
            label={`${activeChain?.name} · Chain ID ${activeChain?.chainId}`}
            sx={{
              display: 'flex',
              width: 'fit-content',
              mx: 'auto',
              mb: 2,
              background: 'rgba(143, 169, 255, 0.14)',
              color: '#B9CBFF',
              border: '1px solid rgba(143, 169, 255, 0.24)',
            }}
          />
          <Box
            sx={{
              display: 'flex',
              width: 'fit-content',
              mx: 'auto',
              p: 2,
              background: '#fff',
              borderRadius: '24px',
              mb: 2.5,
              boxShadow: '0 18px 40px rgba(3, 8, 24, 0.35)',
            }}
          >
            {receiveQrDataUrl ? (
              <img src={receiveQrDataUrl} alt="Wallet Receive QR Code" width={200} height={200} />
            ) : (
              <CircularProgress />
            )}
          </Box>
          <TextField
            label={`Request Amount (${activeChain?.symbol}, optional)`}
            type="number"
            value={receiveAmount}
            onChange={(e) => setReceiveAmount(e.target.value)}
            fullWidth
            inputProps={{ min: 0, step: 'any' }}
            sx={{ mb: 2 }}
          />
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              background: 'rgba(8, 17, 41, 0.42)',
              borderRadius: '16px',
              p: 2,
              border: '1px solid rgba(143, 169, 255, 0.16)',
            }}
          >
            <Typography
              sx={{
                color: '#fff',
                flex: 1,
                fontFamily: 'monospace',
                fontSize: '0.85rem',
                wordBreak: 'break-all',
                textAlign: 'left',
              }}
            >
              {activeWallet?.address}
            </Typography>
            <IconButton onClick={copyAddress} aria-label="Copy address" sx={{ color: '#fff', background: 'rgba(143, 169, 255, 0.1)' }}>
              {copied ? <Check sx={{ color: '#5BE0A0' }} /> : <ContentCopy />}
            </IconButton>
          </Box>
          <Typography variant="caption" sx={{ color: '#8D9EC9', display: 'block', mt: 1.5 }}>
            Only send {activeChain?.symbol} and assets on {activeChain?.name} to this address. Deposits from other chains
            may be lost.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setShowReceive(false)} variant="contained" fullWidth sx={{ borderRadius: '16px' }}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Swap Modal (DEX V2 with Live Quote, Slippage & Transparent Fee Breakdown) */}
      <Dialog
        open={showSwap}
        onClose={() => !swapping && setShowSwap(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', fontWeight: 700 }}>DEX Token Swap ({activeChain?.name})</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1.5 }}>
            {!swapSupported ? (
              <Alert severity="warning" sx={{ borderRadius: '12px' }}>
                On-chain swaps are available on {SUPPORTED_SWAP_CHAINS.join(', ')}. Switch to a supported EVM network
                to swap tokens.
              </Alert>
            ) : (
              <>
                <FormControl fullWidth>
                  <InputLabel sx={{ color: '#8D9EC9' }}>Sell Asset</InputLabel>
                  <Select
                    value={swapForm.fromToken}
                    label="Sell Asset"
                    MenuProps={DARK_MENU_PROPS}
                    onChange={(e) => setSwapForm({ ...swapForm, fromToken: e.target.value })}
                    sx={{ borderRadius: '12px', color: '#fff', '& fieldset': { borderColor: 'rgba(143, 169, 255, 0.19)' } }}
                  >
                    {tokens.map((t) => (
                      <MenuItem key={t.symbol} value={t.symbol}>
                        {t.symbol} — {t.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <FormControl fullWidth>
                  <InputLabel sx={{ color: '#8D9EC9' }}>Buy Asset</InputLabel>
                  <Select
                    value={swapForm.toToken}
                    label="Buy Asset"
                    MenuProps={DARK_MENU_PROPS}
                    onChange={(e) => setSwapForm({ ...swapForm, toToken: e.target.value })}
                    sx={{ borderRadius: '12px', color: '#fff', '& fieldset': { borderColor: 'rgba(143, 169, 255, 0.19)' } }}
                  >
                    {tokens
                      .filter((t) => t.symbol !== swapForm.fromToken)
                      .map((t) => (
                        <MenuItem key={t.symbol} value={t.symbol}>
                          {t.symbol} — {t.name}
                        </MenuItem>
                      ))}
                  </Select>
                </FormControl>

                <TextField
                  label="Sell Amount"
                  type="number"
                  value={swapForm.amount}
                  onChange={(e) => setSwapForm({ ...swapForm, amount: e.target.value })}
                  fullWidth
                  inputProps={{ min: 0, step: 'any' }}
                  sx={{
                    '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                    '& .MuiInputBase-input': { color: '#fff' },
                    '& .MuiInputLabel-root': { color: '#8D9EC9' },
                  }}
                />

                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Typography variant="caption" sx={{ color: '#8D9EC9' }}>
                    Max Slippage Tolerance
                  </Typography>
                  <ToggleButtonGroup
                    size="small"
                    value={slippageBps}
                    exclusive
                    onChange={(_, v) => v && setSlippageBps(v)}
                    sx={{
                      '& .MuiToggleButton-root': {
                        color: '#8D9EC9',
                        borderColor: 'rgba(143, 169, 255, 0.19)',
                        px: 1.5,
                        '&.Mui-selected': { color: '#fff', background: 'rgba(255, 198, 92, 0.2)' },
                      },
                    }}
                  >
                    <ToggleButton value={50}>0.5%</ToggleButton>
                    <ToggleButton value={100}>1%</ToggleButton>
                    <ToggleButton value={200}>2%</ToggleButton>
                  </ToggleButtonGroup>
                </Box>

                {loadingQuote && (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: '#8D9EC9' }}>
                    <CircularProgress size={16} />
                    <Typography variant="caption">Fetching on-chain DEX quote...</Typography>
                  </Box>
                )}

                {!loadingQuote &&
                  !swapQuote &&
                  swapForm.fromToken &&
                  swapForm.toToken &&
                  parseFloat(swapForm.amount) > 0 && (
                    <Alert severity="warning" sx={{ borderRadius: '12px' }}>
                      No liquidity route found for {swapForm.fromToken} → {swapForm.toToken} on {activeChain?.name} at
                      this amount. Try a different pair or network.
                    </Alert>
                  )}

                {swapQuote && !loadingQuote && (
                  <Box
                    sx={{
                      background: 'rgba(8, 17, 41, 0.42)',
                      borderRadius: '16px',
                      p: 2,
                      border: '1px solid rgba(143, 169, 255, 0.14)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 0.9,
                    }}
                  >
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="caption" sx={{ color: '#8D9EC9' }}>
                        Estimated Output
                      </Typography>
                      <Typography variant="body2" sx={{ color: '#5BE0A0', fontWeight: 700 }}>
                        {formatBalance(swapQuote.toAmount)} {swapQuote.toToken}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="caption" sx={{ color: '#8D9EC9' }}>
                        Minimum Received
                      </Typography>
                      <Typography variant="caption" sx={{ color: '#fff' }}>
                        {formatBalance(swapQuote.minReceived)} {swapQuote.toToken}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="caption" sx={{ color: '#8D9EC9' }}>
                        Route
                      </Typography>
                      <Typography variant="caption" sx={{ color: '#B9CBFF' }}>
                        {swapQuote.route.join(' → ')}
                        {swapQuote.engine === 'v3'
                          ? ` · Uniswap V3 (${(swapQuote.feeTier || 0) / 10000}%)`
                          : swapQuote.engine === 'traderjoe'
                            ? ' · Trader Joe'
                            : ' · Uniswap V2'}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="caption" sx={{ color: '#8D9EC9' }}>
                        Estimated Network Fee
                      </Typography>
                      <Typography variant="caption" sx={{ color: '#fff' }}>
                        ~{swapQuote.estimatedGas} {activeChain?.symbol}
                      </Typography>
                    </Box>
                    {swapQuote.feeRecipient && (
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
                        <Typography variant="caption" sx={{ color: '#B9CBFF' }}>
                          Platform Fee ({swapQuote.feePercent}) → {formatAddress(swapQuote.feeRecipient)}
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#B9CBFF' }}>
                          {swapQuote.feeAmount} {swapQuote.fromToken}
                        </Typography>
                      </Box>
                    )}
                  </Box>
                )}
              </>
            )}

            {txError && (
              <Alert severity="error" sx={{ borderRadius: '12px' }}>
                {txError}
              </Alert>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setShowSwap(false)} disabled={swapping} sx={{ borderRadius: '12px', color: '#8D9EC9' }}>
            Cancel
          </Button>
          <Button
            onClick={async () => {
              if (!activeWallet || !swapForm.amount) return;
              setSwapping(true);
              setTxError(null);
              try {
                const result = await executeSwap(
                  activeWallet.privateKey,
                  swapForm.fromToken,
                  swapForm.toToken,
                  swapForm.amount,
                  selectedChain,
                  useTor,
                  slippageBps
                );

                saveLocalTransaction({
                  hash: result.hash,
                  from: activeWallet.address,
                  to: result.routerAddress || SWAP_ROUTERS[selectedChain] || 'DEX Router',
                  value: swapForm.amount,
                  symbol: `${swapForm.fromToken} -> ${swapForm.toToken}`,
                  timestamp: Date.now(),
                  status: result.status,
                  chain: selectedChain,
                  feeHash: result.feeHash,
                  feeAmount: result.feeAmount,
                });

                setLastTxBanner({
                  title: `Swapped ${swapForm.amount} ${swapForm.fromToken} -> ${swapForm.toToken}`,
                  result,
                  explorerUrl: activeChain.explorer,
                });
                setShowSwap(false);
                setSwapForm({ fromToken: '', toToken: '', amount: '' });
                await refreshBalances();
              } catch (e) {
                setTxError(e instanceof Error ? e.message : 'Swap execution failed');
              } finally {
                setSwapping(false);
              }
            }}
            disabled={
              !swapSupported ||
              swapping ||
              loadingQuote ||
              !swapQuote ||
              !swapForm.amount ||
              !swapForm.fromToken ||
              !swapForm.toToken
            }
            variant="contained"
            sx={{ ...orangeButtonSx, borderRadius: '16px', px: 4 }}
          >
            {swapping ? 'Swapping...' : 'Confirm Swap'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Staking Modal (Verified Lido stETH on Ethereum) */}
      <Dialog
        open={showStake}
        onClose={() => !staking && setShowStake(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', fontWeight: 700 }}>Liquid Staking</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1.5 }}>
            {stakeOptions.length === 0 ? (
              <Alert severity="info" sx={{ borderRadius: '12px' }}>
                Verified on-chain staking is currently available on Ethereum via Lido (stETH). Switch to Ethereum to
                stake ETH.
              </Alert>
            ) : (
              <>
                <FormControl fullWidth>
                  <InputLabel sx={{ color: '#8D9EC9' }}>Staking Protocol</InputLabel>
                  <Select
                    value={stakeForm.validator}
                    label="Staking Protocol"
                    MenuProps={DARK_MENU_PROPS}
                    onChange={(e) => setStakeForm({ ...stakeForm, validator: e.target.value })}
                    sx={{ borderRadius: '12px', color: '#fff', '& fieldset': { borderColor: 'rgba(143, 169, 255, 0.19)' } }}
                  >
                    {stakeOptions.map((opt) => (
                      <MenuItem key={opt.validator} value={opt.validator}>
                        {opt.protocol} — ~{opt.apy}% APY (Min {opt.minStake})
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <TextField
                  label="Stake Amount (ETH)"
                  type="number"
                  value={stakeForm.amount}
                  onChange={(e) => setStakeForm({ ...stakeForm, amount: e.target.value })}
                  fullWidth
                  inputProps={{ min: 0, step: 'any' }}
                  sx={{
                    '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                    '& .MuiInputBase-input': { color: '#fff' },
                    '& .MuiInputLabel-root': { color: '#8D9EC9' },
                  }}
                />
              </>
            )}
            {txError && (
              <Alert severity="error" sx={{ borderRadius: '12px' }}>
                {txError}
              </Alert>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setShowStake(false)} disabled={staking} sx={{ borderRadius: '12px', color: '#8D9EC9' }}>
            Cancel
          </Button>
          <Button
            onClick={async () => {
              if (!activeWallet || !stakeForm.amount) return;
              setStaking(true);
              setTxError(null);
              try {
                const result = await stakeTokens(
                  activeWallet.privateKey,
                  stakeForm.validator,
                  stakeForm.amount,
                  selectedChain,
                  useTor
                );

                saveLocalTransaction({
                  hash: result.hash,
                  from: activeWallet.address,
                  to: stakeOptions[0]?.contractAddress || 'Lido stETH',
                  value: stakeForm.amount,
                  symbol: activeChain.symbol,
                  timestamp: Date.now(),
                  status: result.status,
                  chain: selectedChain,
                });

                setLastTxBanner({
                  title: `Staked ${stakeForm.amount} ETH with ${stakeForm.validator}`,
                  result,
                  explorerUrl: activeChain.explorer,
                });
                setShowStake(false);
                setStakeForm({ validator: stakeOptions[0]?.validator || '', amount: '' });
                await refreshBalances();
              } catch (e) {
                setTxError(e instanceof Error ? e.message : 'Staking failed');
              } finally {
                setStaking(false);
              }
            }}
            disabled={stakeOptions.length === 0 || staking || !stakeForm.amount || !stakeForm.validator}
            variant="contained"
            sx={{ borderRadius: '12px', background: 'linear-gradient(135deg, #5BE0A0, #35B97E)', px: 4 }}
          >
            {staking ? 'Submitting...' : 'Stake ETH'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Import Custom ERC20 Token */}
      <Dialog
        open={showImportToken}
        onClose={() => setShowImportToken(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', fontWeight: 700 }}>Import Custom ERC-20 Token</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1.5 }}>
            <TextField
              label="Token Contract Address"
              value={customTokenForm.address}
              onChange={(e) => setCustomTokenForm({ ...customTokenForm, address: e.target.value })}
              fullWidth
              placeholder="0x..."
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
            <TextField
              label="Token Symbol"
              value={customTokenForm.symbol}
              onChange={(e) => setCustomTokenForm({ ...customTokenForm, symbol: e.target.value })}
              fullWidth
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
            <TextField
              label="Decimals"
              type="number"
              value={customTokenForm.decimals}
              onChange={(e) => setCustomTokenForm({ ...customTokenForm, decimals: e.target.value })}
              fullWidth
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
            <TextField
              label="Token Name"
              value={customTokenForm.name}
              onChange={(e) => setCustomTokenForm({ ...customTokenForm, name: e.target.value })}
              fullWidth
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
            {tokenImportError && <Alert severity="error">{tokenImportError}</Alert>}
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setShowImportToken(false)} sx={{ borderRadius: '12px', color: '#8D9EC9' }}>
            Cancel
          </Button>
          <Button
            onClick={async () => {
              if (!validateAddress(customTokenForm.address)) {
                setTokenImportError('Invalid ERC-20 contract address');
                return;
              }
              if (!customTokenForm.symbol.trim() || !customTokenForm.name.trim()) {
                setTokenImportError('Symbol and name are required');
                return;
              }
              try {
                await importCustomToken(
                  customTokenForm.address.trim(),
                  customTokenForm.symbol.trim().toUpperCase(),
                  parseInt(customTokenForm.decimals, 10) || 18,
                  customTokenForm.name.trim()
                );
                setShowImportToken(false);
                setCustomTokenForm({ address: '', symbol: '', decimals: '18', name: '' });
                await refreshBalances();
              } catch (e) {
                setTokenImportError(e instanceof Error ? e.message : 'Failed to import token');
              }
            }}
            variant="contained"
            sx={{ borderRadius: '12px', background: 'linear-gradient(135deg, #8FA9FF, #6E8DF3)' }}
          >
            Import Token
          </Button>
        </DialogActions>
      </Dialog>

      {/* Settings & Security Center */}
      <Dialog
        open={showSettings}
        onClose={() => setShowSettings(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', fontWeight: 700 }}>Settings &amp; Security Center</DialogTitle>
        <DialogContent>
          <List>
            <ListItem
              onClick={() => {
                setShowSettings(false);
                setBackupAuthError(null);
                setShowBackup(true);
              }}
              sx={{ borderRadius: '12px', cursor: 'pointer', mb: 1, '&:hover': { background: 'rgba(143, 169, 255, 0.11)' } }}
            >
              <ListItemIcon>
                <WalletIcon sx={{ color: '#6E8DF3' }} />
              </ListItemIcon>
              <ListItemText
                primary="Backup Recovery Seed & Key"
                secondary="View mnemonic phrase & private key hex"
                primaryTypographyProps={{ color: '#fff' }}
                secondaryTypographyProps={{ color: '#8D9EC9' }}
              />
            </ListItem>
            <ListItem
              onClick={() => {
                setShowSettings(false);
                setShowHistory(true);
              }}
              sx={{ borderRadius: '12px', cursor: 'pointer', mb: 1, '&:hover': { background: 'rgba(143, 169, 255, 0.11)' } }}
            >
              <ListItemIcon>
                <History sx={{ color: '#8FA9FF' }} />
              </ListItemIcon>
              <ListItemText
                primary="Transaction History"
                secondary="View explorer & local transaction records"
                primaryTypographyProps={{ color: '#fff' }}
                secondaryTypographyProps={{ color: '#8D9EC9' }}
              />
            </ListItem>
            <ListItem
              onClick={() => {
                setShowSettings(false);
                setBip85Error(null);
                setShowBIP85(true);
              }}
              sx={{ borderRadius: '12px', cursor: 'pointer', mb: 1, '&:hover': { background: 'rgba(143, 169, 255, 0.11)' } }}
            >
              <ListItemIcon>
                <Autorenew sx={{ color: '#5BE0A0' }} />
              </ListItemIcon>
              <ListItemText
                primary="BIP-85 Child Seed Generator"
                secondary="Derive standard BIP-85 child mnemonics"
                primaryTypographyProps={{ color: '#fff' }}
                secondaryTypographyProps={{ color: '#8D9EC9' }}
              />
            </ListItem>
            <ListItem
              onClick={() => {
                setShowSettings(false);
                setShowSSS(true);
              }}
              sx={{ borderRadius: '12px', cursor: 'pointer', mb: 1, '&:hover': { background: 'rgba(143, 169, 255, 0.11)' } }}
            >
              <ListItemIcon>
                <CallMerge sx={{ color: '#FFC65C' }} />
              </ListItemIcon>
              <ListItemText
                primary="Shamir's Secret Sharing (SSS)"
                secondary="Split mnemonic into 2-of-3 recovery shares"
                primaryTypographyProps={{ color: '#fff' }}
                secondaryTypographyProps={{ color: '#8D9EC9' }}
              />
            </ListItem>
            <ListItem
              onClick={() => {
                setShowSettings(false);
                setPinChangeStatus(null);
                setShowChangePin(true);
              }}
              sx={{ borderRadius: '12px', cursor: 'pointer', mb: 1, '&:hover': { background: 'rgba(143, 169, 255, 0.11)' } }}
            >
              <ListItemIcon>
                <KeyIcon sx={{ color: '#FF8A3D' }} />
              </ListItemIcon>
              <ListItemText
                primary="Change Master PIN"
                secondary="Re-encrypt vault with a new 4-6 digit PIN"
                primaryTypographyProps={{ color: '#fff' }}
                secondaryTypographyProps={{ color: '#8D9EC9' }}
              />
            </ListItem>
          </List>

          <Divider sx={{ my: 2, borderColor: 'rgba(143, 169, 255, 0.16)' }} />

          <FormControl fullWidth size="small" sx={{ mb: 2 }}>
            <InputLabel sx={{ color: '#8D9EC9' }}>Idle Auto-Lock Timeout</InputLabel>
            <Select
              value={autoLockMinutes}
              label="Idle Auto-Lock Timeout"
              MenuProps={DARK_MENU_PROPS}
              onChange={(e) => setAutoLockMinutes(Number(e.target.value))}
              sx={{ color: '#fff', borderRadius: '12px', '& fieldset': { borderColor: 'rgba(143, 169, 255, 0.19)' } }}
            >
              <MenuItem value={5}>5 minutes</MenuItem>
              <MenuItem value={15}>15 minutes</MenuItem>
              <MenuItem value={30}>30 minutes</MenuItem>
              <MenuItem value={0}>Disabled (manual lock)</MenuItem>
            </Select>
          </FormControl>

          <TextField
            label="Optional Etherscan V2 API Key (for BSC/Avalanche History)"
            size="small"
            fullWidth
            type="password"
            value={etherscanKeyInput}
            onChange={(e) => {
              setEtherscanKeyInput(e.target.value);
              saveEtherscanApiKey(e.target.value);
            }}
            sx={{
              '& .MuiOutlinedInput-root': { borderRadius: '12px' },
              '& .MuiInputBase-input': { color: '#fff' },
              '& .MuiInputLabel-root': { color: '#8D9EC9' },
            }}
          />
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setShowSettings(false)} variant="contained" fullWidth sx={{ borderRadius: '16px' }}>
            Done
          </Button>
        </DialogActions>
      </Dialog>

      {/* Manage Wallets Dialog */}
      <Dialog
        open={showManageWallets}
        onClose={() => {
          setShowManageWallets(false);
          setRenameTargetId(null);
        }}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', fontWeight: 700 }}>Manage Wallets</DialogTitle>
        <DialogContent>
          <List>
            {wallets.map((w) => (
              <ListItem
                key={w.id}
                sx={{
                  background: 'rgba(143, 169, 255, 0.07)',
                  borderRadius: '14px',
                  mb: 1,
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 1,
                }}
              >
                {renameTargetId === w.id ? (
                  <Box sx={{ display: 'flex', gap: 1, flex: 1 }}>
                    <TextField
                      size="small"
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      fullWidth
                      sx={{ '& .MuiInputBase-input': { color: '#fff' } }}
                    />
                    <Button
                      size="small"
                      variant="contained"
                      onClick={async () => {
                        await renameWallet(w.id, renameValue);
                        setRenameTargetId(null);
                      }}
                    >
                      Save
                    </Button>
                  </Box>
                ) : (
                  <>
                    <ListItemText
                      primary={w.name}
                      secondary={formatAddress(w.address)}
                      primaryTypographyProps={{ color: '#fff', fontWeight: 600 }}
                      secondaryTypographyProps={{ color: '#8D9EC9', fontFamily: 'monospace' }}
                    />
                    <Box>
                      <IconButton
                        size="small"
                        aria-label={`Rename ${w.name}`}
                        onClick={() => {
                          setRenameTargetId(w.id);
                          setRenameValue(w.name);
                        }}
                        sx={{ color: '#B9CBFF' }}
                      >
                        <Edit fontSize="small" />
                      </IconButton>
                      <IconButton
                        size="small"
                        aria-label={`Delete ${w.name}`}
                        disabled={wallets.length <= 1}
                        onClick={() => void removeWallet(w.id)}
                        sx={{ color: '#FF7D88', '&.Mui-disabled': { opacity: 0.3 } }}
                      >
                        <DeleteOutline fontSize="small" />
                      </IconButton>
                    </Box>
                  </>
                )}
              </ListItem>
            ))}
          </List>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setShowManageWallets(false)} variant="contained" fullWidth sx={{ borderRadius: '14px' }}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* In-Dashboard Import Wallet Dialog */}
      <Dialog
        open={showInAppImport}
        onClose={() => {
          setShowInAppImport(false);
          setInAppImportError(null);
        }}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', fontWeight: 700 }}>Import Wallet</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <ToggleButtonGroup
              value={inAppImportMode}
              exclusive
              onChange={(_, v) => v && setInAppImportMode(v)}
              fullWidth
              size="small"
              sx={{
                '& .MuiToggleButton-root': {
                  color: '#8D9EC9',
                  borderColor: 'rgba(143, 169, 255, 0.19)',
                  '&.Mui-selected': { color: '#fff', background: 'rgba(143, 169, 255, 0.30)' },
                },
              }}
            >
              <ToggleButton value="mnemonic">BIP-39 Mnemonic</ToggleButton>
              <ToggleButton value="privateKey">Private Key Hex</ToggleButton>
            </ToggleButtonGroup>
            <TextField
              label="Wallet Label (Optional)"
              size="small"
              value={inAppImportName}
              onChange={(e) => setInAppImportName(e.target.value)}
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
            <TextField
              label={inAppImportMode === 'mnemonic' ? '12 or 24-word Mnemonic' : 'Private Key Hex'}
              multiline={inAppImportMode === 'mnemonic'}
              rows={inAppImportMode === 'mnemonic' ? 3 : 1}
              type={inAppImportMode === 'privateKey' ? 'password' : 'text'}
              value={inAppImportInput}
              onChange={(e) => setInAppImportInput(e.target.value)}
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
            {inAppImportError && <Alert severity="error">{inAppImportError}</Alert>}
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setShowInAppImport(false)} sx={{ color: '#8D9EC9' }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={async () => {
              setInAppImportError(null);
              try {
                if (inAppImportMode === 'mnemonic') {
                  if (!isValidMnemonic(inAppImportInput)) {
                    setInAppImportError('Invalid BIP-39 mnemonic phrase');
                    return;
                  }
                  await importWallet(inAppImportInput, inAppImportName.trim() || undefined);
                } else {
                  await importFromPrivateKey(inAppImportInput, inAppImportName.trim() || undefined);
                }
                setShowInAppImport(false);
                setInAppImportInput('');
                setInAppImportName('');
              } catch (e) {
                setInAppImportError(e instanceof Error ? e.message : 'Import failed');
              }
            }}
            sx={{ borderRadius: '12px', background: 'linear-gradient(135deg, #8FA9FF, #6E8DF3)' }}
          >
            Import
          </Button>
        </DialogActions>
      </Dialog>

      {/* Change PIN Modal */}
      <Dialog
        open={showChangePin}
        onClose={() => setShowChangePin(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', fontWeight: 700 }}>Change Master PIN</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField
              type="password"
              label="Current PIN"
              value={pinChangeForm.currentPin}
              onChange={(e) => setPinChangeForm({ ...pinChangeForm, currentPin: e.target.value.replace(/\D/g, '') })}
              inputProps={{ maxLength: 6 }}
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
            <TextField
              type="password"
              label="New PIN (4-6 digits)"
              value={pinChangeForm.newPin}
              onChange={(e) => setPinChangeForm({ ...pinChangeForm, newPin: e.target.value.replace(/\D/g, '') })}
              inputProps={{ maxLength: 6 }}
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
            <TextField
              type="password"
              label="Confirm New PIN"
              value={pinChangeForm.confirmPin}
              onChange={(e) => setPinChangeForm({ ...pinChangeForm, confirmPin: e.target.value.replace(/\D/g, '') })}
              inputProps={{ maxLength: 6 }}
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
            {pinChangeStatus && (
              <Alert severity={pinChangeStatus.ok ? 'success' : 'error'}>{pinChangeStatus.msg}</Alert>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setShowChangePin(false)} sx={{ color: '#8D9EC9' }}>
            Close
          </Button>
          <Button
            variant="contained"
            onClick={async () => {
              if (pinChangeForm.newPin.length < 4) {
                setPinChangeStatus({ ok: false, msg: 'New PIN must be 4-6 digits' });
                return;
              }
              if (pinChangeForm.newPin !== pinChangeForm.confirmPin) {
                setPinChangeStatus({ ok: false, msg: 'New PINs do not match' });
                return;
              }
              const ok = await changePin(pinChangeForm.currentPin, pinChangeForm.newPin);
              if (ok) {
                setPinChangeStatus({ ok: true, msg: 'Master PIN updated and vault re-encrypted.' });
                setPinChangeForm({ currentPin: '', newPin: '', confirmPin: '' });
              } else {
                setPinChangeStatus({ ok: false, msg: 'Current PIN is incorrect.' });
              }
            }}
            sx={{ borderRadius: '12px' }}
          >
            Update PIN
          </Button>
        </DialogActions>
      </Dialog>

      {/* BIP-85 Seed Generator Modal */}
      <Dialog
        open={showBIP85}
        onClose={() => setShowBIP85(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', fontWeight: 700 }}>BIP-85 Child Seed Derivation</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1.5 }}>
            <Typography variant="body2" sx={{ color: '#8D9EC9' }}>
              Derive deterministic standard BIP-85 child mnemonics (m/83696968&apos;/39&apos;/0&apos;/{bip85WordCount}
              &apos;/{bip85Index}&apos;) from your wallet&apos;s master mnemonic.
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
              <TextField
                label="Child Index"
                type="number"
                value={bip85Index}
                onChange={(e) => setBip85Index(Math.max(0, parseInt(e.target.value, 10) || 0))}
                fullWidth
                sx={{
                  '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                  '& .MuiInputBase-input': { color: '#fff' },
                  '& .MuiInputLabel-root': { color: '#8D9EC9' },
                }}
              />
              <FormControl fullWidth>
                <InputLabel sx={{ color: '#8D9EC9' }}>Word Count</InputLabel>
                <Select
                  value={bip85WordCount}
                  label="Word Count"
                  MenuProps={DARK_MENU_PROPS}
                  onChange={(e) => setBip85WordCount(e.target.value as 12 | 24)}
                  sx={{ color: '#fff', borderRadius: '12px', '& fieldset': { borderColor: 'rgba(143, 169, 255, 0.19)' } }}
                >
                  <MenuItem value={12}>12 Words</MenuItem>
                  <MenuItem value={24}>24 Words</MenuItem>
                </Select>
              </FormControl>
            </Box>
            {bip85Error && <Alert severity="error">{bip85Error}</Alert>}
            {bip85ChildSeed && (
              <Box
                sx={{
                  background: 'rgba(8, 17, 41, 0.42)',
                  borderRadius: '12px',
                  p: 2,
                  border: '1px solid rgba(143, 169, 255, 0.12)',
                }}
              >
                <Typography variant="caption" sx={{ color: '#8D9EC9', display: 'block', mb: 0.5 }}>
                  Derived BIP-85 Mnemonic (Index {bip85Index})
                </Typography>
                <Typography sx={{ color: '#5BE0A0', fontFamily: 'monospace', wordBreak: 'break-word' }}>
                  {bip85ChildSeed}
                </Typography>
              </Box>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button
            onClick={() => {
              setShowBIP85(false);
              setBip85ChildSeed('');
              setBip85Error(null);
            }}
            sx={{ color: '#8D9EC9' }}
          >
            Close
          </Button>
          <Button
            onClick={() => void handleBIP85Generate()}
            variant="contained"
            sx={{ borderRadius: '12px', background: 'linear-gradient(135deg, #5BE0A0, #35B97E)' }}
          >
            Derive Mnemonic
          </Button>
        </DialogActions>
      </Dialog>

      {/* SSS Split & Reconstruct Modal */}
      <Dialog
        open={showSSS}
        onClose={() => setShowSSS(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', fontWeight: 700 }}>Shamir&apos;s Secret Sharing (SSS)</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, pt: 1.5 }}>
            <Box>
              <Typography variant="caption" sx={{ color: '#8D9EC9', fontWeight: 'bold' }}>
                1. Split Active Mnemonic into 3 Shares (Threshold: 2-of-3)
              </Typography>
              <Button
                onClick={handleSSSSplit}
                disabled={!activeWallet?.mnemonic}
                fullWidth
                variant="outlined"
                sx={{ mt: 1, borderRadius: '12px', textTransform: 'none', color: '#fff', borderColor: 'rgba(143, 169, 255, 0.19)' }}
              >
                {activeWallet?.mnemonic ? 'Generate 3 Cryptographic Shares' : 'Mnemonic unavailable (Private-Key wallet)'}
              </Button>
              {sssShares.length > 0 && (
                <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {sssShares.map((share, idx) => (
                    <Box
                      key={idx}
                      sx={{
                        background: 'rgba(8, 17, 41, 0.42)',
                        borderRadius: '12px',
                        p: 1.5,
                        border: '1px solid rgba(143, 169, 255, 0.11)',
                        display: 'flex',
                        alignItems: 'center',
                      }}
                    >
                      <Typography
                        sx={{
                          color: '#fff',
                          fontFamily: 'monospace',
                          fontSize: '0.75rem',
                          flex: 1,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Share {idx + 1}: {share}
                      </Typography>
                      <IconButton
                        aria-label={`Copy share ${idx + 1}`}
                        onClick={() => void navigator.clipboard.writeText(share)}
                        size="small"
                        sx={{ color: '#fff' }}
                      >
                        <FileCopy sx={{ fontSize: 16 }} />
                      </IconButton>
                    </Box>
                  ))}
                </Box>
              )}
            </Box>

            <Divider sx={{ borderColor: 'rgba(143, 169, 255, 0.12)' }} />

            <Box>
              <Typography variant="caption" sx={{ color: '#8D9EC9', fontWeight: 'bold' }}>
                2. Test / Reconstruct Mnemonic from 2 Shares
              </Typography>
              <TextField
                label="Share A (Hex)"
                value={sssInputShares[0]}
                onChange={(e) => setSssInputShares([e.target.value, sssInputShares[1]])}
                fullWidth
                size="small"
                sx={{
                  mt: 1.5,
                  mb: 1,
                  '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                  '& .MuiInputBase-input': { color: '#fff' },
                  '& .MuiInputLabel-root': { color: '#8D9EC9' },
                }}
              />
              <TextField
                label="Share B (Hex)"
                value={sssInputShares[1]}
                onChange={(e) => setSssInputShares([sssInputShares[0], e.target.value])}
                fullWidth
                size="small"
                sx={{
                  mb: 1.5,
                  '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                  '& .MuiInputBase-input': { color: '#fff' },
                  '& .MuiInputLabel-root': { color: '#8D9EC9' },
                }}
              />
              <Button
                onClick={handleSSSReconstruct}
                fullWidth
                variant="contained"
                sx={{ borderRadius: '12px', textTransform: 'none', background: 'linear-gradient(135deg, #FFC65C, #F1662B)' }}
              >
                Reconstruct Seed
              </Button>
              {reconstructedSeed && (
                <Box
                  sx={{
                    mt: 2,
                    background: 'rgba(8, 17, 41, 0.42)',
                    borderRadius: '12px',
                    p: 1.5,
                    border: '1px solid rgba(143, 169, 255, 0.12)',
                  }}
                >
                  <Typography variant="caption" sx={{ color: '#8D9EC9' }}>
                    Reconstructed Result
                  </Typography>
                  <Typography sx={{ color: '#5BE0A0', fontFamily: 'monospace', fontSize: '0.9rem' }}>
                    {reconstructedSeed}
                  </Typography>
                </Box>
              )}
            </Box>
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button
            onClick={() => {
              setShowSSS(false);
              setSssShares([]);
              setSssInputShares(['', '']);
              setReconstructedSeed('');
            }}
            sx={{ color: '#8D9EC9' }}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Backup Keyphrase Modal */}
      <Dialog
        open={showBackup}
        onClose={() => {
          setShowBackup(false);
          setBackupUnlocked(false);
          setBackupAuthPin('');
          setBackupAuthError(null);
        }}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', fontWeight: 700 }}>Recovery Credentials Backup</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ borderRadius: '12px', mb: 2 }}>
            Never reveal or export your private key or mnemonic on untrusted devices.
          </Alert>
          {!backupUnlocked ? (
            <Box sx={{ mt: 2 }}>
              <Typography sx={{ color: '#fff', mb: 2 }}>Enter your PIN to reveal secrets:</Typography>
              <TextField
                type="password"
                value={backupAuthPin}
                onChange={(e) => setBackupAuthPin(e.target.value.replace(/\D/g, ''))}
                fullWidth
                autoComplete="off"
                inputProps={{ maxLength: 6, autoComplete: 'off', 'data-lpignore': 'true' }}
                sx={{
                  '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                  '& .MuiInputBase-input': { color: '#fff', textAlign: 'center', letterSpacing: '0.5em', fontSize: '1.5rem' },
                }}
              />
              {backupAuthError && (
                <Alert severity="error" sx={{ mt: 2 }}>
                  {backupAuthError}
                </Alert>
              )}
              <Button
                variant="contained"
                fullWidth
                sx={{ mt: 3, borderRadius: '12px', background: 'linear-gradient(135deg, #8FA9FF, #6E8DF3)' }}
                onClick={async () => {
                  const targetHash = isDecoy
                    ? localStorage.getItem('decoyPinHash')
                    : localStorage.getItem('walletPinHash');
                  if (targetHash && (await verifyPin(backupAuthPin, targetHash))) {
                    setBackupUnlocked(true);
                    setBackupAuthError(null);
                  } else {
                    setBackupAuthError('Incorrect PIN');
                  }
                }}
              >
                Authenticate
              </Button>
            </Box>
          ) : (
            <>
              <Typography variant="caption" sx={{ color: '#8D9EC9' }}>
                Address
              </Typography>
              <Box
                sx={{
                  background: 'rgba(8, 17, 41, 0.42)',
                  borderRadius: '12px',
                  p: 2,
                  mb: 2,
                  wordBreak: 'break-all',
                  fontFamily: 'monospace',
                  color: '#fff',
                }}
              >
                {activeWallet?.address}
              </Box>
              {activeWallet?.mnemonic && (
                <>
                  <Typography variant="caption" sx={{ color: '#8D9EC9' }}>
                    Mnemonic Phrase
                  </Typography>
                  <Box
                    sx={{
                      background: 'rgba(8, 17, 41, 0.42)',
                      borderRadius: '12px',
                      p: 2,
                      mb: 2,
                      wordBreak: 'break-word',
                      fontFamily: 'monospace',
                      color: '#fff',
                    }}
                  >
                    {activeWallet.mnemonic}
                  </Box>
                </>
              )}
              <Typography variant="caption" sx={{ color: '#8D9EC9' }}>
                Private Key (Hex)
              </Typography>
              <Box
                sx={{
                  background: 'rgba(8, 17, 41, 0.42)',
                  borderRadius: '12px',
                  p: 2,
                  wordBreak: 'break-all',
                  fontFamily: 'monospace',
                  color: '#fff',
                }}
              >
                {activeWallet?.privateKey}
              </Box>
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button
            onClick={() => {
              setShowBackup(false);
              setBackupUnlocked(false);
              setBackupAuthPin('');
              setBackupAuthError(null);
            }}
            variant="contained"
            fullWidth
            sx={{ borderRadius: '16px' }}
          >
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Transaction History Modal */}
      <Dialog
        open={showHistory}
        onClose={() => setShowHistory(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', fontWeight: 700, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Transaction History ({activeChain?.name})</span>
          <IconButton aria-label="Reload history" onClick={() => void loadTransactions()} sx={{ color: '#B9CBFF' }}>
            <Refresh />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {loadingHistory ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <CircularProgress size={28} />
            </Box>
          ) : transactions.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <Typography sx={{ color: '#8D9EC9' }}>No transactions found on {activeChain?.name}</Typography>
            </Box>
          ) : (
            <List>
              {transactions.map((tx) => {
                const isPoison = detectAddressPoisoning(tx);
                return (
                  <ListItem
                    key={tx.hash}
                    sx={{
                      background: isPoison ? 'rgba(255, 125, 136, 0.08)' : 'rgba(143, 169, 255, 0.07)',
                      borderRadius: '12px',
                      mb: 1,
                      border: isPoison ? '1px solid rgba(255, 125, 136, 0.25)' : 'none',
                    }}
                  >
                    <ListItemText
                      primary={`${tx.value} ${tx.symbol}`}
                      secondary={
                        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                          <Typography variant="caption" sx={{ fontFamily: 'monospace', color: '#8D9EC9' }}>
                            To: {formatAddress(tx.to)}
                          </Typography>
                          {activeChain?.explorer && (
                            <Typography
                              component="a"
                              href={`${activeChain.explorer}/tx/${tx.hash}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              variant="caption"
                              sx={{ color: '#B9CBFF', textDecoration: 'underline', mt: 0.3 }}
                            >
                              {formatAddress(tx.hash)}
                            </Typography>
                          )}
                          {isPoison && (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5, color: '#FF7D88' }}>
                              <PriorityHigh sx={{ fontSize: 12 }} />
                              <Typography component="span" sx={{ fontSize: '0.65rem', fontWeight: 'bold' }}>
                                Address Poisoning Alert: Prefix/Suffix spoof detected!
                              </Typography>
                            </Box>
                          )}
                        </Box>
                      }
                      primaryTypographyProps={{ color: '#fff', fontWeight: 'bold' }}
                    />
                    <Box sx={{ textAlign: 'right' }}>
                      <Chip
                        label={tx.status}
                        size="small"
                        color={tx.status === 'confirmed' ? 'success' : tx.status === 'failed' ? 'error' : 'warning'}
                        sx={{ height: 20 }}
                      />
                      <Typography variant="caption" sx={{ display: 'block', color: '#8D9EC9', mt: 0.5 }}>
                        {formatTimestamp(tx.timestamp)}
                      </Typography>
                    </Box>
                  </ListItem>
                );
              })}
            </List>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setShowHistory(false)} variant="contained" fullWidth sx={{ borderRadius: '16px' }}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Add Custom EVM Network */}
      <Dialog
        open={showAddChain}
        onClose={() => setShowAddChain(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', fontWeight: 700 }}>Add Custom EVM Network</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1.5 }}>
            <TextField
              label="Network Name"
              value={customChainForm.name}
              onChange={(e) => setCustomChainForm({ ...customChainForm, name: e.target.value })}
              fullWidth
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
            <TextField
              label="Native Currency Symbol"
              value={customChainForm.symbol}
              onChange={(e) => setCustomChainForm({ ...customChainForm, symbol: e.target.value })}
              fullWidth
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
            <TextField
              label="RPC URL (https://...)"
              value={customChainForm.rpcUrl}
              onChange={(e) => setCustomChainForm({ ...customChainForm, rpcUrl: e.target.value })}
              fullWidth
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
            <TextField
              label="Chain ID"
              type="number"
              value={customChainForm.chainId}
              onChange={(e) => setCustomChainForm({ ...customChainForm, chainId: e.target.value })}
              fullWidth
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
            <TextField
              label="Block Explorer URL (Optional)"
              value={customChainForm.explorer}
              onChange={(e) => setCustomChainForm({ ...customChainForm, explorer: e.target.value })}
              fullWidth
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setShowAddChain(false)} sx={{ borderRadius: '12px', color: '#8D9EC9' }}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (customChainForm.name && customChainForm.symbol && customChainForm.rpcUrl) {
                addChain({
                  name: customChainForm.name,
                  symbol: customChainForm.symbol,
                  rpcUrl: customChainForm.rpcUrl,
                  chainId: parseInt(customChainForm.chainId, 10) || 1,
                  explorer: customChainForm.explorer,
                  decimals: parseInt(customChainForm.decimals, 10) || 18,
                  isEvm: true,
                  isCustom: true,
                });
                setShowAddChain(false);
                setCustomChainForm({ name: '', symbol: '', rpcUrl: '', chainId: '', explorer: '', decimals: '18' });
              }
            }}
            variant="contained"
            sx={{ borderRadius: '12px', background: 'linear-gradient(135deg, #8FA9FF, #6E8DF3)', px: 4 }}
          >
            Add Network
          </Button>
        </DialogActions>
      </Dialog>

      {/* Privacy Shield Control Center */}
      <Dialog
        open={showPrivacyCenter}
        onClose={() => setShowPrivacyCenter(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh', border: '1px solid rgba(91, 224, 160, 0.3)' } }}
      >
        <DialogTitle sx={{ color: '#fff', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Shield sx={{ color: '#5BE0A0' }} /> Privacy &amp; Security Controls
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, pt: 1.5 }}>
            <Box
              sx={{
                background: 'rgba(91, 224, 160, 0.05)',
                border: '1px solid rgba(91, 224, 160, 0.15)',
                borderRadius: '16px',
                p: 2,
              }}
            >
              <FormControlLabel
                control={
                  <Switch
                    disabled={togglingTor}
                    checked={useTor}
                    onChange={async () => {
                      setTorError(null);
                      setTogglingTor(true);
                      if (selectedVpn === 'none') {
                        try {
                          const res = await fetch(apiUrl('/api/vpn/connect'), {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ provider: 'tor' }),
                          });
                          const data = (await res.json()) as { success?: boolean; error?: string };
                          if (res.ok && data.success) {
                            setSelectedVpn('tor');
                          } else {
                            setTorError(data.error || 'Tor SOCKS5 proxy is unreachable on server');
                          }
                        } catch {
                          setTorError('Backend Tor proxy endpoint unreachable');
                        }
                      } else {
                        try {
                          await fetch(apiUrl('/api/vpn/disconnect'), { method: 'POST' });
                        } catch {
                          // allow toggling off even if server unreachable
                        }
                        setSelectedVpn('none');
                      }
                      setTogglingTor(false);
                    }}
                    color="success"
                  />
                }
                label={
                  <Box sx={{ textAlign: 'left' }}>
                    <Typography sx={{ color: '#fff', fontWeight: 600 }}>Tor SOCKS5 Proxy Routing</Typography>
                    <Typography variant="caption" sx={{ color: '#8D9EC9', display: 'block' }}>
                      Routes RPC, price, and explorer queries through the server-side Tor SOCKS5h daemon.
                    </Typography>
                  </Box>
                }
              />
              {torError && (
                <Alert severity="warning" sx={{ mt: 1, borderRadius: '10px' }}>
                  {torError}
                </Alert>
              )}
            </Box>

            <Box
              sx={{
                background: 'rgba(143, 169, 255, 0.05)',
                border: '1px solid rgba(143, 169, 255, 0.12)',
                borderRadius: '16px',
                p: 2,
              }}
            >
              <FormControlLabel
                control={
                  <Switch
                    checked={incognitoMode}
                    onChange={(e) => setIncognitoMode(e.target.checked)}
                    color="primary"
                  />
                }
                label={
                  <Box sx={{ textAlign: 'left' }}>
                    <Typography sx={{ color: '#fff', fontWeight: 600 }}>Volatile Incognito Session</Typography>
                    <Typography variant="caption" sx={{ color: '#8D9EC9', display: 'block' }}>
                      Avoids writing new/imported wallets to persistent localStorage during this session.
                    </Typography>
                  </Box>
                }
              />
            </Box>

            <Box
              sx={{
                background: 'rgba(143, 169, 255, 0.05)',
                border: '1px solid rgba(143, 169, 255, 0.12)',
                borderRadius: '16px',
                p: 2,
              }}
            >
              <Typography variant="caption" sx={{ color: '#8D9EC9', fontWeight: 600, display: 'block', mb: 1 }}>
                Anti-Phishing Unlock Shield
              </Typography>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1.5 }}>
                {EMOJIS.map((em) => (
                  <IconButton
                    key={em}
                    size="small"
                    onClick={() => {
                      setAntiPhishEmoji(em);
                      localStorage.setItem('antiPhishEmoji', em);
                    }}
                    sx={{
                      border: antiPhishEmoji === em ? '1px solid #8FA9FF' : '1px solid rgba(143, 169, 255, 0.12)',
                      borderRadius: '10px',
                    }}
                  >
                    {em}
                  </IconButton>
                ))}
              </Box>
              <TextField
                size="small"
                fullWidth
                label="Anti-Phishing Phrase"
                value={antiPhishPhrase}
                onChange={(e) => {
                  setAntiPhishPhrase(e.target.value);
                  localStorage.setItem('antiPhishPhrase', e.target.value || 'Secure Session');
                }}
                sx={{
                  '& .MuiOutlinedInput-root': { borderRadius: '10px' },
                  '& .MuiInputBase-input': { color: '#fff' },
                  '& .MuiInputLabel-root': { color: '#8D9EC9' },
                }}
              />
            </Box>

            <Box
              sx={{
                background: 'rgba(8, 17, 41, 0.34)',
                borderRadius: '16px',
                p: 2,
                border: '1px solid rgba(143, 169, 255, 0.09)',
                display: 'flex',
                flexDirection: 'column',
                gap: 1.2,
              }}
            >
              <Typography sx={{ color: '#fff', fontWeight: 'bold', fontSize: '0.9rem' }}>
                Verified Security Status
              </Typography>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="body2" sx={{ color: '#8D9EC9' }}>
                  Vault Encryption
                </Typography>
                <Chip label="AES-256-GCM (PBKDF2 600k)" size="small" color="success" sx={{ fontSize: '0.65rem' }} />
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="body2" sx={{ color: '#8D9EC9' }}>
                  Backend Tor Daemon
                </Typography>
                <Chip
                  label={torBackendActive ? 'Reachable' : 'Not Detected'}
                  size="small"
                  color={torBackendActive ? 'success' : 'warning'}
                  sx={{ fontSize: '0.65rem' }}
                />
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="body2" sx={{ color: '#8D9EC9' }}>
                  Clipboard Auto-Clear
                </Typography>
                <Chip label="30s Timeout" size="small" color="success" sx={{ fontSize: '0.65rem' }} />
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="body2" sx={{ color: '#8D9EC9' }}>
                  Idle Auto-Lock
                </Typography>
                <Chip
                  label={autoLockMinutes > 0 ? `${autoLockMinutes} min` : 'Manual'}
                  size="small"
                  color={autoLockMinutes > 0 ? 'success' : 'warning'}
                  sx={{ fontSize: '0.65rem' }}
                />
              </Box>
            </Box>
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button
            onClick={() => setShowPrivacyCenter(false)}
            variant="contained"
            color="success"
            fullWidth
            sx={{ borderRadius: '16px' }}
          >
            Done
          </Button>
        </DialogActions>
      </Dialog>

      {/* Real Camera & Image Upload QR Scanner Modal */}
      <Dialog
        open={showScanModal}
        onClose={() => setShowScanModal(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', fontWeight: 700 }}>Scan Recipient QR Code</DialogTitle>
        <DialogContent sx={{ textAlign: 'center' }}>
          <Box
            sx={{
              position: 'relative',
              height: 240,
              background: 'rgba(3, 8, 24, 0.5)',
              borderRadius: '16px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid rgba(143, 169, 255, 0.19)',
              overflow: 'hidden',
              mb: 2,
            }}
          >
            <video
              ref={videoRef}
              muted
              playsInline
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: scanActive ? 'block' : 'none',
              }}
            />
            {!scanActive && (
              <>
                <CameraAlt sx={{ fontSize: 40, color: '#8D9EC9', mb: 1 }} />
                <Typography variant="body2" sx={{ color: '#8D9EC9', px: 2 }}>
                  {scanError || 'Starting camera feed...'}
                </Typography>
              </>
            )}
            <canvas ref={canvasRef} style={{ display: 'none' }} />
          </Box>

          <Button
            component="label"
            variant="outlined"
            startIcon={<UploadFile />}
            fullWidth
            sx={{ borderRadius: '12px', borderColor: 'rgba(143, 169, 255, 0.28)', color: '#fff', textTransform: 'none' }}
          >
            Upload QR Code Image
            <input
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleQrImageUpload(file);
              }}
            />
          </Button>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setShowScanModal(false)} variant="contained" fullWidth sx={{ borderRadius: '16px' }}>
            Cancel
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
