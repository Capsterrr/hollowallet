import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { utils as ethersUtils, constants as ethersConstants } from 'ethers';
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
  getAmountValidationError,
  isZeroAddress,
  isContractAddress,
  getTransactionHistory,
  estimateGas,
  getNFTs,
  DAPPS,
  getAllChains,
  getAllTokens,
  POPULAR_TOKENS,
  safeExplorerTxUrl,
  verifyCustomChainRpc,
  SWAP_QUOTE_TTL_MS,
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
  type WalletData,
} from '../utils/crypto';

interface SendSnapshot {
  walletAddress: string;
  recipient: string;
  amount: string;
  tokenSymbol: string;
  tokenAddress: string;
  tokenDecimals: number;
  isNative: boolean;
  chainKey: string;
  chainName: string;
  chainId: number;
  chainSymbol: string;
  explorer: string;
  feeBreakdown: ReturnType<typeof calculateFeeBreakdown>;
  decoded: { method: string; explanation: string };
  isLookalike: boolean;
  isContract: boolean;
  estimatedGas: string;
  gasSpeed: 'slow' | 'standard' | 'fast';
}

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
  const [sendSnapshot, setSendSnapshot] = useState<SendSnapshot | null>(null);
  const [chainAddError, setChainAddError] = useState<string | null>(null);
  const [addingChain, setAddingChain] = useState(false);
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
  const [swapQuoteKey, setSwapQuoteKey] = useState<string | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [stakeForm, setStakeForm] = useState({ validator: 'Lido', amount: '' });
  const [stakeOptions, setStakeOptions] = useState<StakeInfo[]>([]);

  // Wallet rename / import / PIN change states
  const [renameTargetId, setRenameTargetId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<WalletData | null>(null);
  const [manageError, setManageError] = useState<string | null>(null);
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
  const [bip85Pin, setBip85Pin] = useState('');
  const [sssPin, setSssPin] = useState('');
  const [sssSplitError, setSssSplitError] = useState<string | null>(null);
  const [sssReconstructError, setSssReconstructError] = useState<string | null>(null);
  const [sssShares, setSssShares] = useState<string[]>([]);
  const [sssInputShares, setSssInputShares] = useState<string[]>(['', '']);
  const [reconstructedSeed, setReconstructedSeed] = useState('');

  // Transaction states
  const [sending, setSending] = useState(false);
  const [estimatedGas, setEstimatedGas] = useState<string>('0');
  const [gasSpeed, setGasSpeed] = useState<'slow' | 'standard' | 'fast'>('standard');
  const [txError, setTxError] = useState<string | null>(null);
  const [decodedTx, setDecodedTx] = useState<{ method: string; explanation: string } | null>(null);
  const [recipientIsContract, setRecipientIsContract] = useState(false);
  const [recipientIsLookalike, setRecipientIsLookalike] = useState(false);

  // Staking & Swapping states
  const [staking, setStaking] = useState(false);
  const [swapping, setSwapping] = useState(false);
  const [stakeSnapshot, setStakeSnapshot] = useState<{
    walletAddress: string;
    validator: string;
    amount: string;
    contractAddress: string;
    chainKey: string;
    chainName: string;
    chainId: number;
  } | null>(null);
  const sendingRef = useRef(false);
  const reviewingRef = useRef(false);
  const swappingRef = useRef(false);
  const stakingRef = useRef(false);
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
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [scanActive, setScanActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const clipboardTimerRef = useRef<number | null>(null);

  // Anchor menus & tabs
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [chainAnchorEl, setChainAnchorEl] = useState<null | HTMLElement>(null);
  const [tabValue, setTabValue] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');

  const showSendRef = useRef(false);
  showSendRef.current = showSend;
  const activeWalletRef = useRef(activeWallet?.address);
  activeWalletRef.current = activeWallet?.address;

  // Reset chain-bound form selections whenever the active network changes so a token
  // selected on one chain can never silently resolve to another asset (or native gas).
  useEffect(() => {
    const nextChain = getAllChains()[selectedChain];
    const nativeSymbol = nextChain?.symbol || 'ETH';
    setSendForm((prev) => {
      if (prev.tokenSymbol === nativeSymbol) return prev;
      if (!showSendRef.current) return { ...prev, to: '', amount: '', tokenSymbol: nativeSymbol };
      // Keep recipient/amount only when a QR flow just populated them for the new chain's native asset.
      return { ...prev, amount: '', tokenSymbol: nativeSymbol };
    });
    setSwapForm({ fromToken: '', toToken: '', amount: '' });
    setSwapQuote(null);
    setSwapQuoteKey(null);
    setLoadingQuote(false);
    setRecipientIsContract(false);
    setRecipientIsLookalike(false);
    setTxError(null);
  }, [selectedChain]);

  useEffect(() => {
    return () => {
      if (clipboardTimerRef.current) window.clearTimeout(clipboardTimerRef.current);
    };
  }, []);

  const swapQuoteRequestKey = useMemo(
    () =>
      JSON.stringify({
        chain: selectedChain,
        fromToken: swapForm.fromToken,
        toToken: swapForm.toToken,
        amount: swapForm.amount.trim(),
        slippageBps,
        useTor,
        sender: activeWallet?.address || '',
      }),
    [
      selectedChain,
      swapForm.fromToken,
      swapForm.toToken,
      swapForm.amount,
      slippageBps,
      useTor,
      activeWallet?.address,
    ]
  );

  const activeSwapQuote = swapQuote && swapQuoteKey === swapQuoteRequestKey ? swapQuote : null;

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

  const receiveAmountError = useMemo(() => {
    if (!receiveAmount.trim() || !activeChain?.isEvm) return null;
    return getAmountValidationError(receiveAmount, activeChain.decimals);
  }, [receiveAmount, activeChain?.isEvm, activeChain?.decimals]);

  // Generate a chain-aware EIP-681 receive request whenever the modal or amount changes.
  // If a requested amount is invalid, never silently emit an address-only QR for that amount.
  useEffect(() => {
    if (!showReceive || !activeWallet?.address) return;
    let cancelled = false;
    if (!activeChain?.isEvm || receiveAmountError) {
      setReceiveQrDataUrl('');
      return;
    }
    let payload = activeWallet.address;
    const query: string[] = [];
    if (receiveAmount.trim()) {
      try {
        query.push(`value=${ethersUtils.parseUnits(receiveAmount.trim(), activeChain.decimals).toString()}`);
      } catch {
        setReceiveQrDataUrl('');
        return;
      }
    }
    payload = `ethereum:${activeWallet.address}@${activeChain.chainId}${query.length ? `?${query.join('&')}` : ''}`;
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
    receiveAmountError,
  ]);

  // Debounced live Swap quote. Any input change immediately invalidates the prior quote.
  useEffect(() => {
    setSwapQuote(null);
    setSwapQuoteKey(null);

    if (!showSwap || !swapForm.fromToken || !swapForm.toToken || !swapForm.amount.trim()) {
      setLoadingQuote(false);
      return;
    }
    if (swapForm.fromToken === swapForm.toToken) {
      setLoadingQuote(false);
      return;
    }
    const chainTokens = POPULAR_TOKENS[selectedChain] || [];
    const fromToken = chainTokens.find((t) => t.symbol === swapForm.fromToken);
    const toToken = chainTokens.find((t) => t.symbol === swapForm.toToken);
    if (!fromToken || !toToken) {
      setLoadingQuote(false);
      return;
    }
    if (getAmountValidationError(swapForm.amount, fromToken.decimals)) {
      setLoadingQuote(false);
      return;
    }

    let cancelled = false;
    setLoadingQuote(true);
    const requestKey = swapQuoteRequestKey;
    const timer = setTimeout(() => {
      void getSwapQuote(
        swapForm.fromToken,
        swapForm.toToken,
        swapForm.amount,
        selectedChain,
        useTor,
        slippageBps,
        activeWallet?.address
      )
        .then((q) => {
          if (!cancelled && requestKey === swapQuoteRequestKey) {
            setSwapQuote(q);
            setSwapQuoteKey(q ? requestKey : null);
            setLoadingQuote(false);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setSwapQuote(null);
            setSwapQuoteKey(null);
            setLoadingQuote(false);
          }
        });
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    showSwap,
    swapForm,
    selectedChain,
    useTor,
    slippageBps,
    activeWallet?.address,
    swapQuoteRequestKey,
  ]);

  // Applies a scanned payment QR. Network mismatches are resolved explicitly (or blocked),
  // never silently ignored, and the send asset is reset to the target network's native coin.
  const applyScannedQr = useCallback(
    (raw: string): string | null => {
      const parsed = parseQRCode(raw);
      if (!parsed) return 'QR code does not contain a valid EVM address or payment request';
      if (isZeroAddress(parsed.address)) return 'QR code points to the zero address and cannot be used';

      const chains = getAllChains();
      let targetChainKey = selectedChain;
      let targetChain = chains[selectedChain];
      let switchedFrom: string | null = null;

      if (parsed.chainId !== undefined) {
        const match = Object.entries(chains).find(
          ([, chain]) => chain.isEvm && chain.chainId === parsed.chainId
        );
        if (!match) {
          return `QR code specifies unsupported Chain ID ${parsed.chainId}. No asset was filled in.`;
        }
        targetChainKey = match[0];
        targetChain = match[1];
        if (targetChainKey !== selectedChain) {
          switchedFrom = chains[selectedChain]?.name || selectedChain;
        }
      }
      if (!targetChain || !targetChain.isEvm) return 'Selected network configuration is unavailable';

      if (switchedFrom) {
        setSelectedChain(targetChainKey);
        setScanNotice(
          `QR payment request is for ${targetChain.name} (Chain ID ${parsed.chainId}). Switched from ${switchedFrom} to ${targetChain.name} and reset the asset to ${targetChain.symbol}. Review every detail before sending.`
        );
      } else {
        setScanNotice(null);
      }

      // Always replace the amount (never retain a stale amount from an earlier form) and
      // reset the asset to the target chain's native coin.
      setSendForm((prev) => ({
        ...prev,
        to: parsed.address,
        amount: parsed.amount !== undefined ? parsed.amount : '',
        tokenSymbol: targetChain.symbol,
      }));
      return null;
    },
    [selectedChain, setSelectedChain]
  );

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
                const qrError = applyScannedQr(decoded.data);
                if (!qrError) {
                  setShowScanModal(false);
                  return;
                }
                stopped = true;
                if (stream) stream.getTracks().forEach((track) => track.stop());
                setScanActive(false);
                setScanError(qrError);
                return;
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
  }, [showScanModal, applyScannedQr]);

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
        const qrError = applyScannedQr(code.data);
        if (qrError) {
          setScanError(qrError);
          return;
        }
        setShowScanModal(false);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const copyAddress = () => {
    if (!activeWallet?.address) return;
    const addressToCopy = activeWallet.address;
    void navigator.clipboard.writeText(addressToCopy);
    if (clipboardTimerRef.current) window.clearTimeout(clipboardTimerRef.current);
    setCopied(true);
    setClipboardAlert(true);
    clipboardTimerRef.current = window.setTimeout(() => {
      clipboardTimerRef.current = null;
      void (async () => {
        try {
          // Only clear the clipboard if it still holds the address we copied.
          const current = await navigator.clipboard.readText();
          if (current.trim().toLowerCase() === addressToCopy.toLowerCase()) {
            await navigator.clipboard.writeText('');
          }
        } catch {
          // Clipboard permission unavailable: never overwrite the user's unrelated clipboard contents.
        }
        setClipboardAlert(false);
      })();
    }, 30000);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const tokens = useMemo(() => getAllTokens(selectedChain), [selectedChain]);
  const swapTokens = useMemo(() => POPULAR_TOKENS[selectedChain] || [], [selectedChain]);
  const chainTokenBalances = useMemo(() => tokenBalances[selectedChain] || {}, [tokenBalances, selectedChain]);

  const swapAmountError = useMemo(() => {
    const fromToken = swapTokens.find((tok) => tok.symbol === swapForm.fromToken);
    if (!fromToken || !swapForm.amount.trim()) return null;
    return getAmountValidationError(swapForm.amount, fromToken.decimals);
  }, [swapTokens, swapForm.fromToken, swapForm.amount]);

  const tokensWithPrices: TokenWithPrice[] = useMemo(() => {
    return tokens.map((token) => {
      const isNative = isNativeTokenAddress(token.address);
      const balance = isNative
        ? balances[selectedChain] || '0'
        : chainTokenBalances[token.address.toLowerCase()] || '0';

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

  const selectedSendToken = useMemo(
    () => tokens.find((t) => t.symbol === sendForm.tokenSymbol) || null,
    [tokens, sendForm.tokenSymbol]
  );

  const sendFeeBreakdown = useMemo(() => {
    return calculateFeeBreakdown(
      sendForm.amount || '0',
      selectedSendToken?.decimals ?? activeChain?.decimals ?? 18,
      selectedChain,
      'send',
      activeWallet?.address
    );
  }, [sendForm.amount, selectedSendToken?.decimals, activeChain?.decimals, selectedChain, activeWallet?.address]);

  const isLookalikeRecipient = useCallback(
    (recipient: string): boolean => {
      const own = activeWallet?.address?.toLowerCase();
      const target = recipient.trim().toLowerCase();
      if (!own || !target || target === own) return false;
      return (
        target.length === own.length &&
        target.slice(0, 4) === own.slice(0, 4) &&
        target.slice(-4) === own.slice(-4)
      );
    },
    [activeWallet?.address]
  );

  const handleSend = async () => {
    if (reviewingRef.current || sendingRef.current) return;
    if (!activeWallet || !isEvm || !activeChain) {
      setTxError(`Sending is not yet supported on ${activeChain?.name}`);
      return;
    }
    const recipient = sendForm.to.trim();
    if (isZeroAddress(recipient)) {
      setTxError('Recipient cannot be the zero address');
      return;
    }
    if (!validateAddress(recipient)) {
      setTxError('Invalid recipient EVM address');
      return;
    }
    if (!selectedSendToken) {
      setTxError(`Selected asset is not available on ${activeChain?.name}. Choose an asset.`);
      return;
    }
    const amountError = getAmountValidationError(sendForm.amount, selectedSendToken.decimals);
    if (amountError) {
      setTxError(amountError);
      return;
    }

    const isNative = isNativeTokenAddress(selectedSendToken.address);
    const availableBal =
      parseFloat(
        isNative
          ? balances[selectedChain] || '0'
          : chainTokenBalances[selectedSendToken.address.toLowerCase()] || '0'
      ) || 0;
    const totalNeeded = parseFloat(sendFeeBreakdown.grossAmount) || 0;
    if (totalNeeded > availableBal) {
      setTxError(`Insufficient ${selectedSendToken.symbol} balance (${formatBalance(String(availableBal))} available)`);
      return;
    }

    const chainSnapshot = {
      chainKey: selectedChain,
      chainName: activeChain.name,
      chainId: activeChain.chainId,
      chainSymbol: activeChain.symbol,
      explorer: activeChain.explorer,
    };
    const decoded = isNative
      ? {
          method: `Transfer Native ${chainSnapshot.chainSymbol}`,
          explanation: `Send ${sendForm.amount} ${chainSnapshot.chainSymbol} to ${recipient} on ${chainSnapshot.chainName} (Chain ID ${chainSnapshot.chainId}).`,
        }
      : {
          method: 'ERC20: transfer(address to, uint256 value)',
          explanation: `Call ${selectedSendToken.symbol} contract (${selectedSendToken.address}) to transfer ${sendForm.amount} ${selectedSendToken.symbol} to ${recipient} on ${chainSnapshot.chainName} (Chain ID ${chainSnapshot.chainId}).`,
        };
    const lookalike = isLookalikeRecipient(recipient);

    reviewingRef.current = true;
    setSending(true);
    setTxError(null);
    setDecodedTx(decoded);
    setRecipientIsLookalike(lookalike);

    try {
      const [gas, contractRecipient] = await Promise.all([
        estimateGas(
          activeWallet.address,
          recipient,
          sendForm.amount,
          chainSnapshot.chainKey,
          useTor,
          isNative ? undefined : selectedSendToken.address
        ),
        isContractAddress(recipient, chainSnapshot.chainKey, useTor),
      ]);
      // Abort review if the user switched networks or wallets while checks were in flight.
      if (activeWallet.address !== (activeWalletRef.current || activeWallet.address)) {
        setTxError('Wallet changed during review. Re-open Send to review the transfer again.');
        return;
      }
      setEstimatedGas(gas);
      setRecipientIsContract(contractRecipient);
      setSendSnapshot({
        walletAddress: activeWallet.address,
        recipient,
        amount: sendForm.amount,
        tokenSymbol: selectedSendToken.symbol,
        tokenAddress: selectedSendToken.address,
        tokenDecimals: selectedSendToken.decimals,
        isNative,
        ...chainSnapshot,
        feeBreakdown: sendFeeBreakdown,
        decoded,
        isLookalike: lookalike,
        isContract: contractRecipient,
        estimatedGas: gas,
        gasSpeed,
      });
      setShowConfirmTx(true);
    } catch (e) {
      // Fail closed: never open a confirmation screen with guessed gas or unverified contract status.
      setShowConfirmTx(false);
      setTxError(
        `Pre-send simulation failed (${e instanceof Error ? e.message : 'RPC error'}). No transaction was created. Check connectivity and try again.`
      );
    } finally {
      setSending(false);
      reviewingRef.current = false;
    }
  };

  const handleConfirmSend = async () => {
    if (sendingRef.current || !sendSnapshot || !activeWallet) return;
    if (
      activeWallet.address.toLowerCase() !== sendSnapshot.walletAddress.toLowerCase() ||
      selectedChain !== sendSnapshot.chainKey
    ) {
      setShowConfirmTx(false);
      setSendSnapshot(null);
      setTxError('Network or active wallet changed since review. Please review the transaction again.');
      return;
    }
    const snap = sendSnapshot;

    sendingRef.current = true;
    setSending(true);
    setTxError(null);

    try {
      const result = snap.isNative
        ? await sendTransaction(
            activeWallet.privateKey,
            snap.recipient,
            snap.amount,
            snap.chainKey,
            snap.gasSpeed,
            useTor
          )
        : await sendTokenTransaction(
            activeWallet.privateKey,
            snap.tokenAddress,
            snap.recipient,
            snap.amount,
            snap.chainKey,
            snap.gasSpeed,
            useTor,
            snap.tokenDecimals
          );

      const localTx: Transaction = {
        hash: result.hash,
        from: snap.walletAddress,
        to: snap.recipient,
        value: snap.feeBreakdown.netAmount,
        symbol: snap.tokenSymbol,
        timestamp: Date.now(),
        status: result.status,
        chain: snap.chainKey,
        feeHash: result.feeHash,
        feeAmount: result.feeAmount,
      };
      saveLocalTransaction(localTx);

      const action = `${snap.feeBreakdown.netAmount} ${snap.tokenSymbol}`;
      const title =
        result.status === 'failed'
          ? `${action} transfer failed`
          : result.status === 'pending'
            ? `${action} submitted (pending confirmation)`
            : `${action} sent`;
      setLastTxBanner({
        title,
        result,
        explorerUrl: snap.explorer,
      });
      setShowConfirmTx(false);
      setSendSnapshot(null);
      setShowSend(false);
      setRecipientIsContract(false);
      setRecipientIsLookalike(false);
      setSendForm({ to: '', amount: '', tokenSymbol: activeChain?.symbol || 'ETH' });
      await refreshBalances();
    } catch (e) {
      setTxError(e instanceof Error ? e.message : 'Transaction failed');
    } finally {
      setSending(false);
      sendingRef.current = false;
    }
  };

  const verifyCurrentVaultPin = async (pin: string): Promise<boolean> => {
    if (!pin) return false;
    const storedHash = localStorage.getItem(isDecoy ? 'decoyPinHash' : 'walletPinHash') || '';
    if (!storedHash) return false;
    return verifyPin(pin, storedHash);
  };

  const handleBIP85Generate = async () => {
    if (!activeWallet?.mnemonic) {
      setBip85Error('BIP-85 child seed derivation requires a mnemonic-backed wallet.');
      return;
    }
    setBip85Error(null);
    try {
      if (!(await verifyCurrentVaultPin(bip85Pin))) {
        setBip85Error('Incorrect or missing wallet PIN. Enter your current vault PIN to derive a child seed.');
        return;
      }
      const seed = await deriveBIP85Seed(activeWallet.mnemonic, bip85Index, bip85WordCount);
      setBip85ChildSeed(seed);
      setBip85Pin('');
    } catch (e) {
      setBip85Error(e instanceof Error ? e.message : 'Failed to derive BIP-85 child seed');
    }
  };

  const handleSSSSplit = async () => {
    if (!activeWallet?.mnemonic) return;
    setSssSplitError(null);
    try {
      if (!(await verifyCurrentVaultPin(sssPin))) {
        setSssSplitError('Incorrect or missing wallet PIN. Enter your current vault PIN to split your mnemonic.');
        return;
      }
      const shares = splitMnemonic(activeWallet.mnemonic, 2, 3);
      setSssShares(shares);
      setSssPin('');
    } catch (e) {
      setSssShares([]);
      setSssSplitError(e instanceof Error ? e.message : 'Failed to split mnemonic');
    }
  };

  const handleSSSReconstruct = () => {
    setSssReconstructError(null);
    try {
      const seed = reconstructMnemonic(sssInputShares.filter((s) => s.trim() !== '')).trim();
      if (!isValidMnemonic(seed)) {
        throw new Error(
          'Reconstructed phrase is not a valid BIP-39 mnemonic (checksum failed). Shares may be mistyped, mismatched, or from different splits.'
        );
      }
      setReconstructedSeed(seed);
    } catch (e) {
      setReconstructedSeed('');
      setSssReconstructError(e instanceof Error ? e.message : 'Reconstruction failed. Verify share validity.');
    }
  };

  const handleAddCustomChain = async () => {
    if (addingChain) return;
    setChainAddError(null);
    const rawChainId = customChainForm.chainId.trim();
    if (!/^[0-9]+$/.test(rawChainId) || Number(rawChainId) <= 0 || !Number.isSafeInteger(Number(rawChainId))) {
      setChainAddError('Chain ID must be a positive integer (it is never defaulted to Ethereum mainnet).');
      return;
    }
    const chainId = Number(rawChainId);
    const decimals = Number(customChainForm.decimals.trim() || '18');
    const rpcUrl = customChainForm.rpcUrl.trim();
    try {
      const parsedRpc = new URL(rpcUrl);
      if (parsedRpc.protocol !== 'https:' || parsedRpc.username || parsedRpc.password) {
        throw new Error('RPC URL must be https:// and must not contain embedded credentials.');
      }
    } catch (e) {
      setChainAddError(e instanceof Error ? e.message : 'Invalid RPC URL');
      return;
    }

    setAddingChain(true);
    try {
      await verifyCustomChainRpc(rpcUrl, chainId);
      addChain({
        name: customChainForm.name.trim(),
        symbol: customChainForm.symbol.trim(),
        rpcUrl,
        chainId,
        explorer: customChainForm.explorer.trim(),
        decimals,
        isEvm: true,
        isCustom: true,
      });
      setShowAddChain(false);
      setCustomChainForm({ name: '', symbol: '', rpcUrl: '', chainId: '', explorer: '', decimals: '18' });
    } catch (e) {
      setChainAddError(e instanceof Error ? e.message : 'Failed to verify or add custom network');
    } finally {
      setAddingChain(false);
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
            severity={
              lastTxBanner.result.status === 'failed'
                ? 'error'
                : lastTxBanner.result.status === 'pending'
                  ? 'warning'
                  : 'success'
            }
            onClose={() => setLastTxBanner(null)}
            sx={{ mb: 2, borderRadius: '12px' }}
            action={
              safeExplorerTxUrl(lastTxBanner.explorerUrl, lastTxBanner.result.hash) ? (
                <Button
                  color="inherit"
                  size="small"
                  endIcon={<OpenInNew sx={{ fontSize: 14 }} />}
                  href={safeExplorerTxUrl(lastTxBanner.explorerUrl, lastTxBanner.result.hash) || ''}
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

        {isDecoy && (
          <Alert severity="error" sx={{ mb: 2, borderRadius: '12px' }}>
            Decoy vault active (duress session). This vault is completely separate from your master vault — verify you
            are in the intended vault before sending or receiving funds.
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
              void (async () => {
                const created = await createWallet();
                if (created) {
                  setBackupAuthPin('');
                  setBackupUnlocked(false);
                  setBackupAuthError(null);
                  setShowBackup(true);
                }
              })();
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
                  {incognitoMode
                    ? '••••••'
                    : priceFeedAvailable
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
                {incognitoMode ? (
                  <Typography variant="caption" sx={{ color: '#fff', fontWeight: 700 }}>
                    Incognito: values hidden
                  </Typography>
                ) : portfolio24hChange !== null ? (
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
            {totalPortfolioValue > 0 && !incognitoMode && (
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
              setChainAddError(null);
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
                setScanNotice(null);
                setScanError(null);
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
                setStakeSnapshot(null);
                setStakeForm({ validator: '', amount: '' });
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
                  {incognitoMode ? '••••' : formatBalance(balances[selectedChain] || '0')} {activeChain?.symbol}
                </Typography>
                <Typography variant="body2" sx={{ color: COLORS.muted, fontSize: '0.8rem' }}>
                  {!incognitoMode && priceFeedAvailable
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
                      {incognitoMode ? '••••' : formatBalance(token.balance)} {token.symbol}
                    </Typography>
                    <Typography variant="body2" sx={{ color: COLORS.muted, fontSize: '0.8rem' }}>
                      {!incognitoMode && priceFeedAvailable ? formatUSD(parseFloat(token.balance), token.price) : '—'}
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
            {scanNotice && (
              <Alert severity="info" sx={{ borderRadius: '12px' }} onClose={() => setScanNotice(null)}>
                {scanNotice}
              </Alert>
            )}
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
                  const isNative = selectedSendToken
                    ? isNativeTokenAddress(selectedSendToken.address)
                    : true;
                  const rawBal = selectedSendToken && !isNative
                    ? chainTokenBalances[selectedSendToken.address.toLowerCase()] || '0'
                    : balances[selectedChain] || '0';
                  const decimals = selectedSendToken?.decimals ?? activeChain?.decimals ?? 18;
                  try {
                    const balWei = ethersUtils.parseUnits(rawBal || '0', decimals);
                    let maxWei = balWei;
                    if (isNative) {
                      const gwei = currentGasInfo?.[gasSpeed] || currentGasInfo?.standard || '30';
                      const gasReserve = ethersUtils.parseUnits(String(gwei), 'gwei').mul(21000).mul(130).div(100);
                      maxWei = balWei.gt(gasReserve) ? balWei.sub(gasReserve) : ethersConstants.Zero;
                    }
                    setSendForm((prev) => ({ ...prev, amount: ethersUtils.formatUnits(maxWei, decimals) }));
                  } catch {
                    setTxError('Could not compute maximum spendable amount from current balance. Enter an amount manually.');
                  }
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

            {selectedSendToken && sendFeeBreakdown.enabled && (
              <Alert severity="info" sx={{ borderRadius: '12px' }}>
                Platform Service Fee ({sendFeeBreakdown.feePercent}): {sendFeeBreakdown.feeAmount}{' '}
                {selectedSendToken.symbol} to {sendFeeBreakdown.recipient}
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
        onClose={() => {
          if (!sending) {
            setShowConfirmTx(false);
            setSendSnapshot(null);
          }
        }}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', fontWeight: 700 }}>Confirm &amp; Sign Transaction</DialogTitle>
        <DialogContent>
          <Alert severity="warning" icon={<PriorityHigh />} sx={{ borderRadius: '12px', mb: 2.5 }}>
            Verify every detail below. Signed blockchain transactions cannot be reversed.
          </Alert>

          {(sendSnapshot ? sendSnapshot.isLookalike : recipientIsLookalike) && (
            <Alert severity="error" sx={{ borderRadius: '12px', mb: 2 }}>
              Address Poisoning Warning: this recipient shares the same first 4 and last 4 characters as your own
              wallet address. Verify the FULL address character-by-character before sending.
            </Alert>
          )}

          {(sendSnapshot ? sendSnapshot.isContract : recipientIsContract) && (
            <Alert severity="warning" sx={{ borderRadius: '12px', mb: 2 }}>
              Recipient is a smart contract. Confirm that the contract can receive and withdraw this asset, otherwise
              funds may become permanently stuck.
            </Alert>
          )}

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
              {sendSnapshot?.decoded.method || decodedTx?.method}
            </Typography>
            <Divider sx={{ my: 1.5, borderColor: 'rgba(143, 169, 255, 0.12)' }} />
            <Typography sx={{ color: '#fff', fontSize: '0.88rem' }}>
              {sendSnapshot?.decoded.explanation || decodedTx?.explanation}
            </Typography>
          </Box>

          <Box sx={{ background: 'rgba(8, 17, 41, 0.34)', borderRadius: '12px', p: 2, mb: 1.5 }}>
            <Typography variant="caption" sx={{ color: '#8D9EC9' }}>
              Destination Address
            </Typography>
            <Typography sx={{ color: '#fff', fontFamily: 'monospace', fontSize: '0.85rem', wordBreak: 'break-all' }}>
              {sendSnapshot?.recipient || sendForm.to.trim()}
            </Typography>
          </Box>
          <Box sx={{ background: 'rgba(8, 17, 41, 0.34)', borderRadius: '12px', p: 2, mb: 1.5 }}>
            <Typography variant="caption" sx={{ color: '#8D9EC9' }}>
              Recipient Receives
            </Typography>
            <Typography sx={{ color: '#fff', fontSize: 18, fontWeight: 'bold' }}>
              {sendSnapshot?.amount || sendForm.amount} {sendSnapshot?.tokenSymbol || sendForm.tokenSymbol}
            </Typography>
            <Typography variant="caption" sx={{ color: '#8D9EC9', display: 'block', mt: 0.5 }}>
              Network: {sendSnapshot?.chainName || activeChain?.name} (Chain ID{' '}
              {sendSnapshot?.chainId || activeChain?.chainId}) · Asset: {sendSnapshot?.tokenSymbol || selectedSendToken?.symbol || sendForm.tokenSymbol}
              {sendSnapshot
                ? sendSnapshot.isNative
                  ? ' (native)'
                  : ` contract ${sendSnapshot.tokenAddress}`
                : selectedSendToken && !isNativeTokenAddress(selectedSendToken.address)
                  ? ` contract ${selectedSendToken.address}`
                  : ' (native)'}
            </Typography>
          </Box>

          {(sendSnapshot ? sendSnapshot.feeBreakdown.enabled : sendFeeBreakdown.enabled) && (
            <Box sx={{ background: 'rgba(143, 169, 255, 0.12)', borderRadius: '12px', p: 2, mb: 1.5 }}>
              {(() => {
                const fb = sendSnapshot?.feeBreakdown || sendFeeBreakdown;
                const sym = sendSnapshot?.tokenSymbol || sendForm.tokenSymbol;
                return (
                  <>
                    <Typography variant="caption" sx={{ color: '#B9CBFF', display: 'block', wordBreak: 'break-all' }}>
                      Platform Fee ({fb.feePercent}) → {fb.recipient}
                    </Typography>
                    <Typography sx={{ color: '#fff', fontWeight: 600 }}>
                      {fb.feeAmount} {sym} (Total: {fb.grossAmount} {sym})
                    </Typography>
                  </>
                );
              })()}
            </Box>
          )}

          <Box sx={{ background: 'rgba(8, 17, 41, 0.34)', borderRadius: '12px', p: 2 }}>
            <Typography variant="caption" sx={{ color: '#8D9EC9' }}>
              Estimated Network Gas ({sendSnapshot?.gasSpeed || gasSpeed})
            </Typography>
            <Typography sx={{ color: '#FFC65C', fontWeight: 600 }}>
              ~{sendSnapshot?.estimatedGas || estimatedGas} {sendSnapshot?.chainSymbol || activeChain?.symbol}
            </Typography>
          </Box>

          {txError && (
            <Alert severity="error" sx={{ mt: 2, borderRadius: '12px' }}>
              {txError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button
            onClick={() => {
              setShowConfirmTx(false);
              setSendSnapshot(null);
            }}
            disabled={sending}
            sx={{ borderRadius: '12px', color: '#8D9EC9' }}
          >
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
          {!isEvm ? (
            <Alert severity="error" sx={{ mb: 2.5, borderRadius: '12px', textAlign: 'left' }}>
              Do NOT send {activeChain?.symbol} ({activeChain?.name}) to this address. HOLLO only generates EVM (0x)
              addresses and {activeChain?.name} native deposits are not supported. Sending non-EVM funds to an EVM
              address will permanently lose them. Switch to an EVM network (e.g. Ethereum, BNB Chain, Polygon) to receive.
            </Alert>
          ) : (
            <>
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
                value={receiveAmount}
                onChange={(e) => setReceiveAmount(e.target.value)}
                error={!!receiveAmountError}
                helperText={receiveAmountError || ' ' }
                fullWidth
                sx={{ mb: 2, '& input': { color: '#fff' }, '& label': { color: '#8D9EC9' } }}
              />
            </>
          )}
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
          {isEvm && (
            <Typography variant="caption" sx={{ color: '#8D9EC9', display: 'block', mt: 1.5 }}>
              Only send {activeChain?.symbol} and assets on {activeChain?.name} to this address. Deposits from other chains
              may be lost.
            </Typography>
          )}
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
                    {swapTokens.map((t) => (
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
                    {swapTokens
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

                {swapAmountError && (
                  <Alert severity="error" sx={{ borderRadius: '12px' }}>
                    {swapAmountError}
                  </Alert>
                )}

                {!loadingQuote &&
                  !swapAmountError &&
                  !activeSwapQuote &&
                  swapForm.fromToken &&
                  swapForm.toToken &&
                  parseFloat(swapForm.amount) > 0 && (
                    <Alert severity="warning" sx={{ borderRadius: '12px' }}>
                      No liquidity route found for {swapForm.fromToken} → {swapForm.toToken} on {activeChain?.name} at
                      this amount. Try a different pair or network.
                    </Alert>
                  )}

                {activeSwapQuote && !loadingQuote && (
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
                        {formatBalance(activeSwapQuote.toAmount)} {activeSwapQuote.toToken}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="caption" sx={{ color: '#8D9EC9' }}>
                        Minimum Received
                      </Typography>
                      <Typography variant="caption" sx={{ color: '#fff' }}>
                        {formatBalance(activeSwapQuote.minReceived)} {activeSwapQuote.toToken}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="caption" sx={{ color: '#8D9EC9' }}>
                        Route
                      </Typography>
                      <Typography variant="caption" sx={{ color: '#B9CBFF' }}>
                        {activeSwapQuote.route.join(' → ')}
                        {activeSwapQuote.engine === 'v3'
                          ? ` · Uniswap V3 (${(activeSwapQuote.feeTier || 0) / 10000}%)`
                          : activeSwapQuote.engine === 'traderjoe'
                            ? ' · Trader Joe'
                            : ' · Uniswap V2'}
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="caption" sx={{ color: '#8D9EC9' }}>
                        Estimated Network Fee
                      </Typography>
                      <Typography variant="caption" sx={{ color: '#fff' }}>
                        {activeSwapQuote.estimatedGas !== null
                          ? `~${activeSwapQuote.estimatedGas} ${activeChain?.symbol}`
                          : 'Estimated from network gas at signing'}
                      </Typography>
                    </Box>
                    {activeSwapQuote.feeRecipient && (
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.3 }}>
                        <Typography variant="caption" sx={{ color: '#B9CBFF', wordBreak: 'break-all' }}>
                          Platform Fee ({activeSwapQuote.feePercent}) → {activeSwapQuote.feeRecipient}
                        </Typography>
                        <Typography variant="caption" sx={{ color: '#B9CBFF' }}>
                          {activeSwapQuote.feeAmount} {activeSwapQuote.fromToken}
                        </Typography>
                      </Box>
                    )}
                  </Box>
                )}

                {swapSupported && (
                  <Alert severity="info" sx={{ borderRadius: '12px' }}>
                    Confirm Swap executes the exact route and Minimum Received shown above (valid for 90 seconds).
                    If the quote expires or market output falls below your confirmed minimum, the swap is rejected
                    before token approval fees are spent. Quotes only apply to curated tokens.
                  </Alert>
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
              if (swappingRef.current || !activeWallet || !swapForm.amount) return;
              if (
                !activeSwapQuote ||
                !swapQuote ||
                swapQuoteKey !== swapQuoteRequestKey ||
                activeSwapQuote.fromToken !== swapForm.fromToken ||
                activeSwapQuote.toToken !== swapForm.toToken ||
                Date.now() - activeSwapQuote.createdAt > SWAP_QUOTE_TTL_MS ||
                swapAmountError
              ) {
                setTxError('Swap quote is outdated (or expired after 90 seconds) or does not match the current form. Wait for a fresh quote.');
                return;
              }
              const confirmedQuote = activeSwapQuote;
              const fromAmount = confirmedQuote.fromAmount;
              const fromToken = confirmedQuote.fromToken;
              const toToken = confirmedQuote.toToken;
              const chainKeySnapshot = selectedChain;
              const chainExplorerSnapshot = activeChain.explorer;
              swappingRef.current = true;
              setSwapping(true);
              setTxError(null);
              try {
                const result = await executeSwap(
                  activeWallet.privateKey,
                  fromToken,
                  toToken,
                  fromAmount,
                  chainKeySnapshot,
                  useTor,
                  slippageBps,
                  confirmedQuote
                );

                saveLocalTransaction({
                  hash: result.hash,
                  from: activeWallet.address,
                  to: result.routerAddress || SWAP_ROUTERS[chainKeySnapshot] || 'DEX Router',
                  value: fromAmount,
                  symbol: `${fromToken} -> ${toToken}`,
                  timestamp: Date.now(),
                  status: result.status,
                  chain: chainKeySnapshot,
                  feeHash: result.feeHash,
                  feeAmount: result.feeAmount,
                });

                const swapLabel = `${fromAmount} ${fromToken} -> ${toToken}`;
                setLastTxBanner({
                  title:
                    result.status === 'failed'
                      ? `Swap failed: ${swapLabel}`
                      : result.status === 'pending'
                        ? `Swap submitted (pending confirmation): ${swapLabel}`
                        : `Swapped ${swapLabel}`,
                  result,
                  explorerUrl: chainExplorerSnapshot,
                });
                setShowSwap(false);
                setSwapQuote(null);
                setSwapQuoteKey(null);
                setSwapForm({ fromToken: '', toToken: '', amount: '' });
                await refreshBalances();
              } catch (e) {
                setTxError(e instanceof Error ? e.message : 'Swap execution failed');
              } finally {
                setSwapping(false);
                swappingRef.current = false;
              }
            }}
            disabled={
              !swapSupported ||
              swapping ||
              loadingQuote ||
              !activeSwapQuote ||
              !swapQuoteKey ||
              swapQuoteKey !== swapQuoteRequestKey ||
              !!swapAmountError ||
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
        onClose={() => {
          if (!staking) {
            setShowStake(false);
            setStakeSnapshot(null);
          }
        }}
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
                <FormControl fullWidth disabled={!!stakeSnapshot}>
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
                        {opt.protocol} — Variable protocol rewards ({opt.minStake === 'None' ? 'no minimum' : `Min ${opt.minStake}`})
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <TextField
                  label="Stake Amount (ETH)"
                  value={stakeForm.amount}
                  disabled={!!stakeSnapshot}
                  onChange={(e) => {
                    setStakeForm({ ...stakeForm, amount: e.target.value });
                    setStakeSnapshot(null);
                    setTxError(null);
                  }}
                  fullWidth
                  sx={{
                    '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                    '& .MuiInputBase-input': { color: '#fff' },
                    '& .MuiInputLabel-root': { color: '#8D9EC9' },
                  }}
                />
                <Alert severity="warning" sx={{ borderRadius: '12px' }}>
                  Staking rewards are variable and set by the Lido protocol — they are not a guaranteed APY. You receive
                  stETH, which carries Lido smart-contract, oracle, validator slashing, and secondary-market peg risks.
                </Alert>
                {stakeSnapshot && (
                  <Box sx={{ background: 'rgba(8, 17, 41, 0.42)', borderRadius: '12px', p: 2 }}>
                    <Typography variant="caption" sx={{ color: '#8D9EC9', display: 'block' }}>
                      Confirm Staking Details
                    </Typography>
                    <Typography sx={{ color: '#fff', fontWeight: 700, mt: 0.5 }}>
                      {stakeSnapshot.amount} ETH → {stakeSnapshot.validator} stETH
                    </Typography>
                    <Typography variant="caption" sx={{ color: '#B9CBFF', display: 'block', wordBreak: 'break-all', mt: 0.5 }}>
                      Network: {stakeSnapshot.chainName} (Chain ID {stakeSnapshot.chainId})
                      <br />
                      Lido Contract: {stakeSnapshot.contractAddress}
                      <br />
                      From Wallet: {stakeSnapshot.walletAddress}
                    </Typography>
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
          <Button
            onClick={() => {
              setShowStake(false);
              setStakeSnapshot(null);
            }}
            disabled={staking}
            sx={{ borderRadius: '12px', color: '#8D9EC9' }}
          >
            Cancel
          </Button>
          {!stakeSnapshot ? (
            <Button
              onClick={() => {
                if (!activeWallet) return;
                const stakeAmountError = getAmountValidationError(stakeForm.amount, 18);
                if (stakeAmountError) {
                  setTxError(stakeAmountError);
                  return;
                }
                if (selectedChain !== 'ethereum') {
                  setTxError('Lido staking is only supported on Ethereum mainnet (Chain ID 1).');
                  return;
                }
                const option = stakeOptions.find((o) => o.validator === stakeForm.validator) || stakeOptions[0];
                if (!option) return;
                setTxError(null);
                setStakeSnapshot({
                  walletAddress: activeWallet.address,
                  validator: option.validator,
                  amount: stakeForm.amount.trim(),
                  contractAddress: option.contractAddress,
                  chainKey: selectedChain,
                  chainName: activeChain.name,
                  chainId: activeChain.chainId,
                });
              }}
              disabled={stakeOptions.length === 0 || staking || !stakeForm.amount || !stakeForm.validator}
              variant="contained"
              sx={{ borderRadius: '12px', background: 'linear-gradient(135deg, #5BE0A0, #35B97E)', px: 4 }}
            >
              Review Stake
            </Button>
          ) : (
            <Button
              onClick={async () => {
                if (stakingRef.current || !activeWallet || !stakeSnapshot) return;
                if (
                  activeWallet.address.toLowerCase() !== stakeSnapshot.walletAddress.toLowerCase() ||
                  selectedChain !== stakeSnapshot.chainKey
                ) {
                  setStakeSnapshot(null);
                  setTxError('Wallet or network changed since review. Review the stake again.');
                  return;
                }
                const snap = stakeSnapshot;
                stakingRef.current = true;
                setStaking(true);
                setTxError(null);
                try {
                  const result = await stakeTokens(
                    activeWallet.privateKey,
                    snap.validator,
                    snap.amount,
                    snap.chainKey,
                    useTor
                  );

                  saveLocalTransaction({
                    hash: result.hash,
                    from: snap.walletAddress,
                    to: snap.contractAddress || 'Lido stETH',
                    value: snap.amount,
                    symbol: 'ETH',
                    timestamp: Date.now(),
                    status: result.status,
                    chain: snap.chainKey,
                  });

                  const stakeLabel = `${snap.amount} ETH with ${snap.validator}`;
                  setLastTxBanner({
                    title:
                      result.status === 'failed'
                        ? `Staking failed: ${stakeLabel}`
                        : result.status === 'pending'
                          ? `Stake submitted (pending confirmation): ${stakeLabel}`
                          : `Staked ${stakeLabel}`,
                    result,
                    explorerUrl: activeChain.explorer,
                  });
                  setShowStake(false);
                  setStakeSnapshot(null);
                  setStakeForm({ validator: stakeOptions[0]?.validator || '', amount: '' });
                  await refreshBalances();
                } catch (e) {
                  setTxError(e instanceof Error ? e.message : 'Staking failed');
                } finally {
                  setStaking(false);
                  stakingRef.current = false;
                }
              }}
              disabled={staking}
              variant="contained"
              sx={{ borderRadius: '12px', background: 'linear-gradient(135deg, #5BE0A0, #35B97E)', px: 4 }}
            >
              {staking ? 'Submitting...' : 'Confirm & Stake ETH'}
            </Button>
          )}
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
              const decimalsValue = Number(customTokenForm.decimals);
              if (
                !/^\d+$/.test(customTokenForm.decimals.trim()) ||
                !Number.isInteger(decimalsValue) ||
                decimalsValue < 0 ||
                decimalsValue > 36
              ) {
                setTokenImportError('Decimals must be an integer between 0 and 36');
                return;
              }
              try {
                await importCustomToken(
                  customTokenForm.address.trim(),
                  customTokenForm.symbol.trim().toUpperCase(),
                  decimalsValue,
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
                setBip85ChildSeed('');
                setBip85Pin('');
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
                setSssPin('');
                setSssSplitError(null);
                setSssReconstructError(null);
                setSssShares([]);
                setReconstructedSeed('');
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
                primary={isDecoy ? 'Change Decoy PIN' : 'Change Master PIN'}
                secondary="Re-encrypt vault with a new 6-digit PIN"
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
              <MenuItem value={60}>60 minutes</MenuItem>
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
          setDeleteTarget(null);
          setManageError(null);
        }}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', fontWeight: 700 }}>Manage Wallets</DialogTitle>
        <DialogContent>
          {manageError && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: '12px' }}>
              {manageError}
            </Alert>
          )}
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
                        setManageError(null);
                        try {
                          await renameWallet(w.id, renameValue);
                          setRenameTargetId(null);
                        } catch (e) {
                          setManageError(e instanceof Error ? e.message : 'Failed to rename wallet');
                        }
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
                        onClick={() => {
                          setManageError(null);
                          setDeleteTarget(w);
                        }}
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

      {/* Delete Wallet Confirmation Dialog */}
      <Dialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#FF7D88', fontWeight: 700 }}>Delete Wallet?</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ borderRadius: '12px', mb: 2 }}>
            This removes <strong>{deleteTarget?.name}</strong> ({deleteTarget?.address}) from this browser&apos;s
            encrypted vault. If you have not backed up its recovery phrase or private key, any funds in this wallet
            will be lost forever.
          </Alert>
        </DialogContent>
        <DialogActions sx={{ p: 2.5 }}>
          <Button onClick={() => setDeleteTarget(null)} sx={{ color: '#8D9EC9' }}>
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={async () => {
              if (!deleteTarget) return;
              setManageError(null);
              try {
                await removeWallet(deleteTarget.id);
                setDeleteTarget(null);
              } catch (e) {
                setManageError(e instanceof Error ? e.message : 'Failed to delete wallet');
                setDeleteTarget(null);
              }
            }}
            sx={{ borderRadius: '12px' }}
          >
            Delete Wallet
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
        <DialogTitle sx={{ color: '#fff', fontWeight: 700 }}>
          {isDecoy ? 'Change Decoy PIN' : 'Change Master PIN'}
        </DialogTitle>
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
              label="New PIN (6 digits)"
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
              if (!/^\d{6}$/.test(pinChangeForm.newPin)) {
                setPinChangeStatus({ ok: false, msg: 'New PIN must be exactly 6 digits' });
                return;
              }
              if (pinChangeForm.newPin !== pinChangeForm.confirmPin) {
                setPinChangeStatus({ ok: false, msg: 'New PINs do not match' });
                return;
              }
              try {
                await changePin(pinChangeForm.currentPin, pinChangeForm.newPin);
                setPinChangeStatus({
                  ok: true,
                  msg: isDecoy
                    ? 'Decoy PIN updated and decoy vault re-encrypted.'
                    : 'Master PIN updated and master vault re-encrypted.',
                });
                setPinChangeForm({ currentPin: '', newPin: '', confirmPin: '' });
              } catch (e) {
                setPinChangeStatus({
                  ok: false,
                  msg: e instanceof Error ? e.message : 'Failed to update PIN.',
                });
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
        onClose={() => {
          setShowBIP85(false);
          setBip85Pin('');
          setBip85ChildSeed('');
          setBip85Error(null);
        }}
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
            <TextField
              label={`Current ${isDecoy ? 'Decoy' : 'Wallet'} PIN`}
              type="password"
              value={bip85Pin}
              onChange={(e) => setBip85Pin(e.target.value)}
              fullWidth
              autoComplete="off"
              placeholder="Required to derive a child seed"
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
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
              setBip85Pin('');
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
        onClose={() => {
          setShowSSS(false);
          setSssShares([]);
          setSssPin('');
          setSssInputShares(['', '']);
          setReconstructedSeed('');
          setSssSplitError(null);
          setSssReconstructError(null);
        }}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', fontWeight: 700 }}>Shamir&apos;s Secret Sharing (SSS)</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, pt: 1.5 }}>
            <Alert severity="info" sx={{ borderRadius: '12px' }}>
              HOLLO shares use a custom hex format over GF(256) (unauthenticated, not SLIP-39). They are incompatible
              with hardware wallets and other SLIP-39 tools. Always verify reconstruction before relying on shares for
              recovery, and store each share separately.
            </Alert>
            <Box>
              <Typography variant="caption" sx={{ color: '#8D9EC9', fontWeight: 'bold' }}>
                1. Split Active Mnemonic into 3 Shares (Threshold: 2-of-3)
              </Typography>
              {activeWallet?.mnemonic && (
                <TextField
                  label={`Current ${isDecoy ? 'Decoy' : 'Wallet'} PIN`}
                  type="password"
                  value={sssPin}
                  onChange={(e) => setSssPin(e.target.value)}
                  fullWidth
                  size="small"
                  autoComplete="off"
                  sx={{
                    mt: 1,
                    '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                    '& .MuiInputBase-input': { color: '#fff' },
                    '& .MuiInputLabel-root': { color: '#8D9EC9' },
                  }}
                />
              )}
              {sssSplitError && (
                <Alert severity="error" sx={{ mt: 1.5, borderRadius: '12px' }}>
                  {sssSplitError}
                </Alert>
              )}
              <Button
                onClick={() => void handleSSSSplit()}
                disabled={!activeWallet?.mnemonic || !sssPin}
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
              {sssReconstructError && (
                <Alert severity="error" sx={{ mb: 1.5, borderRadius: '12px' }}>
                  {sssReconstructError}
                </Alert>
              )}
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
              setSssPin('');
              setSssInputShares(['', '']);
              setReconstructedSeed('');
              setSssSplitError(null);
              setSssReconstructError(null);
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
                          {activeChain?.explorer && safeExplorerTxUrl(activeChain.explorer, tx.hash) && (
                            <Typography
                              component="a"
                              href={safeExplorerTxUrl(activeChain.explorer, tx.hash) || ''}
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
        onClose={() => {
          if (!addingChain) {
            setShowAddChain(false);
            setChainAddError(null);
          }
        }}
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
              label="Block Explorer URL (Optional, https:// only)"
              value={customChainForm.explorer}
              onChange={(e) => setCustomChainForm({ ...customChainForm, explorer: e.target.value })}
              fullWidth
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
            <TextField
              label="Currency Decimals (0-36)"
              type="number"
              value={customChainForm.decimals}
              onChange={(e) => setCustomChainForm({ ...customChainForm, decimals: e.target.value })}
              fullWidth
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
            <Alert severity="info" sx={{ borderRadius: '12px' }}>
              The RPC endpoint is contacted live and its reported Chain ID must exactly match the Chain ID you enter.
              Only HTTPS RPC endpoints are accepted.
            </Alert>
            {chainAddError && (
              <Alert severity="error" sx={{ borderRadius: '12px' }}>
                {chainAddError}
              </Alert>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button
            onClick={() => {
              setShowAddChain(false);
              setChainAddError(null);
            }}
            disabled={addingChain}
            sx={{ borderRadius: '12px', color: '#8D9EC9' }}
          >
            Cancel
          </Button>
          <Button
            onClick={() => void handleAddCustomChain()}
            disabled={addingChain || !customChainForm.name.trim() || !customChainForm.symbol.trim() || !customChainForm.rpcUrl.trim() || !customChainForm.chainId.trim()}
            variant="contained"
            sx={{ borderRadius: '12px', background: 'linear-gradient(135deg, #8FA9FF, #6E8DF3)', px: 4 }}
          >
            {addingChain ? 'Verifying RPC...' : 'Verify & Add Network'}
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
                    <Typography sx={{ color: '#fff', fontWeight: 600 }}>Incognito Display Mode</Typography>
                    <Typography variant="caption" sx={{ color: '#8D9EC9', display: 'block' }}>
                      Masks portfolio value, token balances, and 24h change on screen for this session. Wallet changes
                      are still encrypted and saved normally so funds are never lost on reload.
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
