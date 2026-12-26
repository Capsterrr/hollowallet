import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Container,
  Typography,
  Button,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Alert,
  IconButton,
  InputAdornment,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Checkbox,
  FormControlLabel,
  Card,
  Select,
  MenuItem,
  InputLabel,
  FormControl,
} from '@mui/material';
import {
  Key as KeyIcon,
  Visibility,
  VisibilityOff,
  Pin,
  HighlightOff,
  Casino,
  ContentCopy,
  Check,
} from '@mui/icons-material';
import { motion, AnimatePresence } from 'framer-motion';
import { useWallet } from '../context/useWallet';
import {
  generateMnemonic,
  walletFromMnemonic,
  walletFromPrivateKey,
  deriveBIP85Seed,
  reconstructMnemonic,
  isValidMnemonic,
  type WalletData,
} from '../utils/crypto';
import {
  COLORS,
  pageBackground,
  dialogPaperSx,
  orangeButtonSx,
  softButtonSx,
  selectSx,
} from '../theme';
import { HolloBrand } from './HolloLogo';

const EMOJIS = ['🛡️', '🧅', '🔑', '🔐', '🦁', '🦅', '🍀', '🌌', '🌋', '🛸', '🪐', '🦉'];

function createShuffledKeypad(): number[] {
  const numbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0];
  const rand = new Uint32Array(numbers.length);
  crypto.getRandomValues(rand);
  for (let i = numbers.length - 1; i > 0; i--) {
    const j = rand[i] % (i + 1);
    [numbers[i], numbers[j]] = [numbers[j], numbers[i]];
  }
  return numbers;
}

interface PendingImportPayload {
  kind: 'mnemonic' | 'privateKey';
  value: string;
  derivationPath?: string;
}

export function WelcomeScreen() {
  const {
    wallets,
    importWallet,
    importFromPrivateKey,
    unlockWallet,
    setupPin,
    wipeAllData,
    isLoading,
    error,
    isLocked,
    hasPinConfigured,
    clearError,
  } = useWallet();

  const [showImport, setShowImport] = useState(false);
  const [importMethod, setImportMethod] = useState<'mnemonic' | 'privateKey' | 'shamir'>('mnemonic');
  const [input, setInput] = useState('');
  const [showPrivateKey, setShowPrivateKey] = useState(false);

  // Custom Derivation Path
  const [useCustomPath, setUseCustomPath] = useState(false);
  const [customPath, setCustomPath] = useState("m/44'/60'/0'/0/0");

  // Wallet Creation Options
  const [createType, setCreateType] = useState<'standard' | 'bip85'>('standard');
  const [wordCount, setWordCount] = useState<12 | 24>(12);
  const [bip85Index, setBip85Index] = useState(0);
  const [bip85MasterInput, setBip85MasterInput] = useState('');

  // Shamir Secret Recovery State
  const [sssShare1, setSssShare1] = useState('');
  const [sssShare2, setSssShare2] = useState('');
  const [reconstructedSeed, setReconstructedSeed] = useState('');

  // PIN and Setup States
  const [showSeedPhrase, setShowSeedPhrase] = useState(false);
  const [showPinSetup, setShowPinSetup] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [duressPin, setDuressPin] = useState('');
  const [pinError, setPinError] = useState('');

  // Anti-phishing details
  const [phishEmoji, setPhishEmoji] = useState(() => localStorage.getItem('antiPhishEmoji') || '🛡️');
  const [phishPhrase, setPhishPhrase] = useState(() => localStorage.getItem('antiPhishPhrase') || '');

  // Seed backup & verification quiz
  const [seedCopied, setSeedCopied] = useState(false);
  const [seedPhraseConfirmed, setSeedPhraseConfirmed] = useState(false);
  const [verifyIndices, setVerifyIndices] = useState<[number, number]>([0, 1]);
  const [verifyWords, setVerifyWords] = useState<[string, string]>(['', '']);
  const [newWalletData, setNewWalletData] = useState<WalletData | null>(null);
  const [pendingImport, setPendingImport] = useState<PendingImportPayload | null>(null);

  // Keypad Shuffling state
  const [keypadOrder, setKeypadOrder] = useState<number[]>(() => createShuffledKeypad());

  const handleUnlock = useCallback(
    async (overridePin?: string) => {
      const pinToSubmit = overridePin ?? pin;
      if (pinToSubmit.length < 4) return;
      const success = await unlockWallet(pinToSubmit);
      if (!success) {
        setPinError('Incorrect PIN');
        setPin('');
        setKeypadOrder(createShuffledKeypad());
      } else {
        setPin('');
        setPinError('');
      }
    },
    [pin, unlockWallet]
  );

  const handleKeypadPress = useCallback(
    (num: number) => {
      setPinError('');
      setPin((prev) => {
        if (prev.length >= 6) return prev;
        const next = prev + num;
        if (next.length === 6 && isLocked) {
          void handleUnlock(next);
        }
        return next;
      });
    },
    [isLocked, handleUnlock]
  );

  const handleKeypadDelete = useCallback(() => {
    setPin((prev) => prev.slice(0, -1));
  }, []);

  // Desktop keyboard support when locked
  useEffect(() => {
    if (!isLocked || showResetConfirm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleKeypadPress(Number(e.key));
      } else if (e.key === 'Backspace') {
        handleKeypadDelete();
      } else if (e.key === 'Enter') {
        void handleUnlock();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLocked, showResetConfirm, handleKeypadPress, handleKeypadDelete, handleUnlock]);

  const prepareSeedVerification = (mnemonic: string) => {
    const words = mnemonic.trim().split(/\s+/);
    const idxA = Math.floor(Math.random() * Math.max(1, Math.floor(words.length / 2)));
    const idxB =
      Math.floor(words.length / 2) +
      Math.floor(Math.random() * Math.max(1, words.length - Math.floor(words.length / 2)));
    setVerifyIndices([idxA, Math.min(words.length - 1, idxB)]);
    setVerifyWords(['', '']);
    setSeedPhraseConfirmed(false);
    setSeedCopied(false);
  };

  const handleCreateWallet = async () => {
    setPinError('');
    clearError();
    try {
      let mnemonic = '';
      if (createType === 'standard') {
        mnemonic = generateMnemonic(wordCount);
      } else {
        if (!bip85MasterInput.trim()) {
          setPinError('Enter a parent BIP-39 mnemonic or 64-char hex master key');
          return;
        }
        mnemonic = await deriveBIP85Seed(bip85MasterInput, bip85Index, wordCount);
      }

      const nextWalletName = `Wallet ${wallets.length + 1}`;
      const walletData = walletFromMnemonic(mnemonic, nextWalletName);
      setNewWalletData(walletData);
      prepareSeedVerification(mnemonic);
      // Show the seed backup first. PIN setup and encrypted persistence happen only
      // after the user verifies the backup, so a cancelled setup never leaves a PIN
      // configured without a recoverable wallet.
      setShowSeedPhrase(true);
    } catch (e) {
      setPinError(e instanceof Error ? e.message : 'Generation failed');
    }
  };

  const resetPinSetupFields = () => {
    setPin('');
    setConfirmPin('');
    setDuressPin('');
    setPinError('');
  };

  const handleSetupPinAndContinue = async () => {
    if (!/^\d{6}$/.test(pin)) {
      setPinError('Master PIN must be exactly 6 digits');
      return;
    }
    if (pin !== confirmPin) {
      setPinError('PINs do not match');
      return;
    }
    if (duressPin && !/^\d{6}$/.test(duressPin)) {
      setPinError('Duress PIN must be exactly 6 digits if provided');
      return;
    }
    if (duressPin && duressPin === pin) {
      setPinError('Duress PIN cannot be the same as Master PIN');
      return;
    }

    let initialWallet: WalletData | null = null;
    try {
      if (pendingImport) {
        if (pendingImport.kind === 'mnemonic') {
          initialWallet = walletFromMnemonic(
            pendingImport.value,
            `Wallet ${wallets.length + 1}`,
            pendingImport.derivationPath
          );
        } else {
          initialWallet = walletFromPrivateKey(pendingImport.value, `Wallet ${wallets.length + 1}`);
        }
      } else if (newWalletData) {
        initialWallet = newWalletData;
      } else {
        setPinError('No pending wallet to secure. Start again.');
        return;
      }

      const antiPhishEmojiValue = phishEmoji;
      const antiPhishPhraseValue = phishPhrase.trim() || 'Secure Session';

      // Persist encrypted vault + PIN hashes atomically before committing any UI state.
      await setupPin(pin, duressPin || undefined, [initialWallet]);

      // Anti-phishing display hints are cosmetic; never report PIN setup as failed if only these writes fail.
      try {
        localStorage.setItem('antiPhishEmoji', antiPhishEmojiValue);
        localStorage.setItem('antiPhishPhrase', antiPhishPhraseValue);
      } catch {
        // Ignore: the PIN and encrypted vault are already safely persisted.
      }

      resetPinSetupFields();
      setShowPinSetup(false);
      setPendingImport(null);
      setNewWalletData(null);
      setShowSeedPhrase(false);
      setSeedPhraseConfirmed(false);
    } catch (e) {
      // setupPin rolls back on storage failure; keep the dialog open and the pending wallet intact for retry.
      setPinError(e instanceof Error ? e.message : 'Failed to configure PIN');
    }
  };

  const handleConfirmSeedPhrase = async () => {
    if (!newWalletData?.mnemonic) return;
    const words = newWalletData.mnemonic.trim().split(/\s+/);
    const expectedA = words[verifyIndices[0]]?.toLowerCase();
    const expectedB = words[verifyIndices[1]]?.toLowerCase();
    if (
      verifyWords[0].trim().toLowerCase() !== expectedA ||
      verifyWords[1].trim().toLowerCase() !== expectedB
    ) {
      setPinError(
        `Please enter the matching words for #${verifyIndices[0] + 1} and #${verifyIndices[1] + 1} to verify backup`
      );
      return;
    }

    if (!hasPinConfigured) {
      // Defer PIN setup until after backup verification; complete both atomically.
      setShowSeedPhrase(false);
      setShowPinSetup(true);
      setPinError('');
      return;
    }

    try {
      await importWallet(newWalletData.mnemonic, newWalletData.name);
      setShowSeedPhrase(false);
      setNewWalletData(null);
      setSeedPhraseConfirmed(false);
      setPinError('');
    } catch (e) {
      setPinError(e instanceof Error ? e.message : 'Failed to activate wallet');
    }
  };

  const handleImport = async () => {
    setPinError('');
    clearError();

    let payload: PendingImportPayload | null = null;
    try {
      if (importMethod === 'mnemonic') {
        const cleaned = input.trim().toLowerCase().replace(/\s+/g, ' ');
        if (!isValidMnemonic(cleaned)) {
          setPinError('Invalid 12 or 24-word BIP-39 mnemonic phrase');
          return;
        }
        payload = {
          kind: 'mnemonic',
          value: cleaned,
          derivationPath: useCustomPath ? customPath : undefined,
        };
      } else if (importMethod === 'privateKey') {
        const trimmed = input.trim();
        const hex = trimmed.startsWith('0x') ? trimmed.slice(2) : trimmed;
        if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
          setPinError('Private key must be a 64-character hex string');
          return;
        }
        payload = { kind: 'privateKey', value: trimmed };
      } else if (importMethod === 'shamir') {
        if (!reconstructedSeed || !isValidMnemonic(reconstructedSeed)) {
          setPinError('Please reconstruct a valid mnemonic phrase first');
          return;
        }
        payload = {
          kind: 'mnemonic',
          value: reconstructedSeed,
          derivationPath: useCustomPath ? customPath : undefined,
        };
      }

      if (!payload) return;

      if (!hasPinConfigured) {
        setNewWalletData(null);
        setPendingImport(payload);
        setShowPinSetup(true);
        return;
      }

      if (payload.kind === 'mnemonic') {
        await importWallet(payload.value, undefined, payload.derivationPath);
      } else {
        await importFromPrivateKey(payload.value);
      }
    } catch (e) {
      setPinError(e instanceof Error ? e.message : 'Import failed');
    }
  };

  const handleShamirReconstruct = () => {
    setPinError('');
    try {
      const phrase = reconstructMnemonic([sssShare1.trim(), sssShare2.trim()]);
      setReconstructedSeed(phrase);
    } catch (e) {
      setPinError(e instanceof Error ? e.message : 'Reconstruction failed. Verify share hex strings.');
    }
  };

  const savedAntiPhishEmoji = localStorage.getItem('antiPhishEmoji') || '🛡️';
  const savedAntiPhishPhrase = localStorage.getItem('antiPhishPhrase') || 'Secure Session';

  if (isLocked) {
    return (
      <Box
        sx={{
          minHeight: '100vh',
          background: pageBackground,
          color: COLORS.text,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          py: 4,
          px: 2,
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <Box
          aria-hidden="true"
          sx={{
            position: 'absolute',
            width: 420,
            height: 420,
            borderRadius: '50%',
            top: -180,
            right: -120,
            background: 'radial-gradient(circle, rgba(241, 102, 43, 0.24) 0%, rgba(241, 102, 43, 0) 68%)',
            pointerEvents: 'none',
          }}
        />
        <Container maxWidth="xs" sx={{ position: 'relative', zIndex: 1 }}>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2.5 }}>
              <HolloBrand size={46} />
            </Box>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 1.5,
                background: 'rgba(29, 46, 94, 0.72)',
                border: `1px solid ${COLORS.border}`,
                borderRadius: '999px',
                py: 1,
                px: 2.5,
                mb: 3.5,
                boxShadow: '0 10px 30px rgba(3, 8, 24, 0.28)',
                width: 'fit-content',
                mx: 'auto',
              }}
            >
              <Typography sx={{ fontSize: '1.5rem', lineHeight: 1 }}>{savedAntiPhishEmoji}</Typography>
              <Box sx={{ textAlign: 'left' }}>
                <Typography
                  variant="caption"
                  sx={{
                    color: COLORS.muted,
                    display: 'block',
                    fontSize: '0.64rem',
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                  }}
                >
                  Anti-Phish Verification
                </Typography>
                <Typography variant="body2" sx={{ color: COLORS.text, fontWeight: 700, fontSize: '0.82rem' }}>
                  {savedAntiPhishPhrase}
                </Typography>
              </Box>
            </Box>

            <Box sx={{ textAlign: 'center', mb: 3 }}>
              <Typography variant="h4" sx={{ fontWeight: 800, color: COLORS.text, mb: 1 }}>
                Welcome Back
              </Typography>
              <Typography variant="body2" sx={{ color: COLORS.muted }}>
                Enter your 4-6 digit PIN to decrypt keys
              </Typography>
            </Box>

            <Card
              sx={{
                background: 'linear-gradient(180deg, rgba(29, 46, 94, 0.94) 0%, rgba(21, 35, 71, 0.96) 100%)',
                backdropFilter: 'blur(20px)',
                borderRadius: '28px',
                border: `1px solid ${COLORS.border}`,
                boxShadow: '0 24px 60px rgba(2, 6, 20, 0.5)',
                p: { xs: 2.5, sm: 3.25 },
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1.5, my: 2 }}>
                {[0, 1, 2, 3, 4, 5].map((idx) => (
                  <Box
                    key={idx}
                    sx={{
                      width: 16,
                      height: 16,
                      borderRadius: '50%',
                      background:
                        pin.length > idx
                          ? 'linear-gradient(135deg, #8FA9FF, #6E8DF3)'
                          : 'rgba(143, 169, 255, 0.22)',
                      border: pin.length > idx ? 'none' : '1px solid rgba(143, 169, 255, 0.19)',
                      boxShadow: pin.length > idx ? '0 0 10px rgba(143, 169, 255, 0.40)' : 'none',
                      transition: 'all 0.2s ease',
                    }}
                  />
                ))}
              </Box>

              {(pinError || error) && (
                <Alert
                  severity="error"
                  sx={{
                    mb: 2,
                    borderRadius: '12px',
                    background: 'rgba(255, 125, 136, 0.1)',
                    border: '1px solid rgba(255, 125, 136, 0.2)',
                    color: '#FF7D88',
                  }}
                >
                  {pinError || error}
                </Alert>
              )}

              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.25, justifyContent: 'center' }}>
                {keypadOrder.map((num) => (
                  <Button
                    key={num}
                    onClick={() => handleKeypadPress(num)}
                    sx={{
                      py: 1.9,
                      fontSize: '1.45rem',
                      fontWeight: 700,
                      color: COLORS.text,
                      borderRadius: '18px',
                      background: 'rgba(143, 169, 255, 0.08)',
                      border: `1px solid ${COLORS.border}`,
                      transition: 'all 0.15s ease',
                      '&:hover': {
                        background: 'rgba(241, 102, 43, 0.16)',
                        borderColor: 'rgba(241, 102, 43, 0.5)',
                        transform: 'translateY(-1px)',
                      },
                      '&:active': { transform: 'scale(0.96)' },
                    }}
                  >
                    {num}
                  </Button>
                ))}
                <Button
                  onClick={() => setPin('')}
                  sx={{ color: COLORS.red, fontSize: '0.88rem', borderRadius: '18px', textTransform: 'none', fontWeight: 700 }}
                >
                  Clear
                </Button>
                <IconButton
                  onClick={handleKeypadDelete}
                  aria-label="Delete digit"
                  sx={{
                    color: COLORS.muted,
                    background: 'rgba(143, 169, 255, 0.06)',
                    border: `1px solid ${COLORS.border}`,
                    borderRadius: '18px',
                    py: 1.6,
                    '&:hover': { color: COLORS.text, background: 'rgba(143, 169, 255, 0.12)' },
                  }}
                >
                  <HighlightOff />
                </IconButton>
              </Box>

              <Button
                onClick={() => void handleUnlock()}
                disabled={pin.length < 4 || isLoading}
                fullWidth
                variant="contained"
                sx={{ ...orangeButtonSx, mt: 2.5, py: 1.7, fontSize: '1rem' }}
              >
                {isLoading ? 'Decrypting...' : 'Unlock Secure Session'}
              </Button>

              <Button
                onClick={() => setShowResetConfirm(true)}
                fullWidth
                sx={{ mt: 1.25, color: COLORS.muted, fontSize: '0.78rem', textTransform: 'none' }}
              >
                Forgot PIN? Reset local vault &amp; restore from seed
              </Button>
            </Card>
          </motion.div>
        </Container>

        <Dialog
          open={showResetConfirm}
          onClose={() => setShowResetConfirm(false)}
          maxWidth="xs"
          fullWidth
          PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
        >
          <DialogTitle sx={{ color: '#FF7D88', fontWeight: 700 }}>Reset Encrypted Vault?</DialogTitle>
          <DialogContent>
            <Alert severity="warning" sx={{ borderRadius: '12px', mb: 2 }}>
              This removes all locally stored encrypted wallets and PIN hashes from this browser. Make sure you have your
              12/24-word seed phrase or private key backed up before continuing.
            </Alert>
          </DialogContent>
          <DialogActions sx={{ p: 2.5 }}>
            <Button onClick={() => setShowResetConfirm(false)} sx={{ color: '#8D9EC9' }}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                wipeAllData();
                setShowResetConfirm(false);
                setPin('');
                setPinError('');
              }}
              color="error"
              variant="contained"
              sx={{ borderRadius: '12px' }}
            >
              Wipe &amp; Reset Vault
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    );
  }

  const displayError = pinError || error;
  const seedWordsList = newWalletData?.mnemonic ? newWalletData.mnemonic.trim().split(/\s+/) : [];

  return (
    <Box
      sx={{
        minHeight: '100vh',
        background: pageBackground,
        color: COLORS.text,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        py: { xs: 4, sm: 6 },
        px: 2,
        position: 'relative',
        overflowY: 'auto',
        overflowX: 'hidden',
      }}
    >
      <Box
        aria-hidden="true"
        sx={{
          position: 'absolute',
          width: 520,
          height: 520,
          borderRadius: '50%',
          top: -240,
          left: -140,
          background: 'radial-gradient(circle, rgba(143, 169, 255, 0.22) 0%, rgba(143, 169, 255, 0) 68%)',
          pointerEvents: 'none',
        }}
      />
      <Box
        aria-hidden="true"
        sx={{
          position: 'absolute',
          width: 440,
          height: 440,
          borderRadius: '50%',
          bottom: -200,
          right: -140,
          background: 'radial-gradient(circle, rgba(241, 102, 43, 0.22) 0%, rgba(241, 102, 43, 0) 68%)',
          pointerEvents: 'none',
        }}
      />
      <Container maxWidth="sm" sx={{ position: 'relative', zIndex: 1 }}>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <Box sx={{ textAlign: 'center', mb: 3.5 }}>
            <Box sx={{ display: 'inline-flex', mb: 2 }}>
              <HolloBrand size={64} />
            </Box>
            <Typography variant="h5" sx={{ fontWeight: 800, color: COLORS.text, mb: 0.5 }}>
              Your keys. Your crypto.
            </Typography>
            <Typography variant="body2" sx={{ color: COLORS.muted }}>
              Private, non-custodial multi-chain wallet
            </Typography>
          </Box>

          <Card
            sx={{
              background: 'linear-gradient(180deg, rgba(29, 46, 94, 0.94) 0%, rgba(21, 35, 71, 0.96) 100%)',
              backdropFilter: 'blur(20px)',
              borderRadius: '28px',
              border: `1px solid ${COLORS.border}`,
              p: { xs: 2.5, sm: 3.5 },
              boxShadow: '0 24px 60px rgba(2, 6, 20, 0.5)',
            }}
          >
            <AnimatePresence mode="wait">
              {!showImport ? (
                <motion.div
                  key="create"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                >
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                    <Box
                      sx={{
                        background: 'rgba(8, 17, 41, 0.34)',
                        p: 2,
                        borderRadius: '16px',
                        border: '1px solid rgba(143, 169, 255, 0.07)',
                      }}
                    >
                      <Typography variant="caption" sx={{ color: '#8D9EC9', fontWeight: 'bold', mb: 1.5, display: 'block' }}>
                        Choose Generation Method
                      </Typography>
                      <ToggleButtonGroup
                        value={createType}
                        exclusive
                        onChange={(_, v) => v && setCreateType(v)}
                        fullWidth
                        sx={{
                          mb: 2,
                          '& .MuiToggleButton-root': {
                            py: 1,
                            fontSize: '0.8rem',
                            color: '#8D9EC9',
                            textTransform: 'none',
                            fontWeight: 600,
                            border: '1px solid rgba(143, 169, 255, 0.16)',
                            '&.Mui-selected': {
                              background: 'rgba(143, 169, 255, 0.22)',
                              color: '#B9CBFF',
                              borderColor: '#8FA9FF',
                            },
                          },
                        }}
                      >
                        <ToggleButton value="standard">Standard BIP-39 Mnemonic</ToggleButton>
                        <ToggleButton value="bip85">BIP-85 Child Seed</ToggleButton>
                      </ToggleButtonGroup>

                      <FormControl fullWidth size="small" sx={{ mb: createType === 'bip85' ? 1.5 : 0 }}>
                        <InputLabel sx={{ color: '#8D9EC9' }}>Mnemonic Word Count</InputLabel>
                        <Select
                          value={wordCount}
                          label="Mnemonic Word Count"
                          onChange={(e) => setWordCount(e.target.value as 12 | 24)}
                          sx={selectSx}
                        >
                          <MenuItem value={12}>12 Words (128-bit entropy)</MenuItem>
                          <MenuItem value={24}>24 Words (256-bit entropy)</MenuItem>
                        </Select>
                      </FormControl>

                      {createType === 'bip85' && (
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                          <TextField
                            label="Parent BIP-39 Mnemonic or 64-char Master Hex"
                            type="password"
                            size="small"
                            value={bip85MasterInput}
                            onChange={(e) => setBip85MasterInput(e.target.value)}
                            fullWidth
                            placeholder="Enter master mnemonic or 64-char hex key"
                            sx={{
                              '& .MuiOutlinedInput-root': { borderRadius: '10px' },
                              '& .MuiInputBase-input': { color: '#fff' },
                              '& .MuiInputLabel-root': { color: '#8D9EC9' },
                            }}
                          />
                          <TextField
                            label="BIP-85 Child Index"
                            type="number"
                            size="small"
                            value={bip85Index}
                            onChange={(e) => setBip85Index(Math.max(0, parseInt(e.target.value, 10) || 0))}
                            fullWidth
                            sx={{
                              '& .MuiOutlinedInput-root': { borderRadius: '10px' },
                              '& .MuiInputBase-input': { color: '#fff' },
                              '& .MuiInputLabel-root': { color: '#8D9EC9' },
                            }}
                          />
                        </Box>
                      )}
                    </Box>

                    {displayError && (
                      <Alert severity="error" sx={{ borderRadius: '12px' }}>
                        {displayError}
                      </Alert>
                    )}

                    <Button
                      onClick={() => void handleCreateWallet()}
                      disabled={isLoading}
                      variant="contained"
                      size="large"
                      startIcon={<Casino />}
                      fullWidth
                      sx={{ ...orangeButtonSx, py: 1.8, fontSize: '1rem' }}
                    >
                      Generate Encrypted Wallet
                    </Button>

                    <Button
                      onClick={() => {
                        setShowImport(true);
                        setPinError('');
                        clearError();
                      }}
                      variant="outlined"
                      size="large"
                      startIcon={<KeyIcon />}
                      fullWidth
                      sx={{ ...softButtonSx, py: 1.8, fontSize: '1rem' }}
                    >
                      Restore / Import Wallet
                    </Button>
                  </Box>
                </motion.div>
              ) : (
                <motion.div
                  key="import"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                >
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
                    <ToggleButtonGroup
                      value={importMethod}
                      exclusive
                      onChange={(_, v) => {
                        if (v) {
                          setImportMethod(v);
                          setPinError('');
                          clearError();
                        }
                      }}
                      fullWidth
                      sx={{
                        mb: 1,
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, 1fr)',
                        gap: 1,
                        '& .MuiToggleButton-root': {
                          py: 1,
                          fontSize: '0.8rem',
                          borderRadius: '10px !important',
                          border: '1px solid rgba(143, 169, 255, 0.16)',
                          color: '#8D9EC9',
                          textTransform: 'none',
                          fontWeight: 600,
                          '&.Mui-selected': {
                            background: 'linear-gradient(135deg, #8FA9FF 0%, #6E8DF3 100%)',
                            color: '#fff',
                            borderColor: 'transparent',
                          },
                        },
                      }}
                    >
                      <ToggleButton value="mnemonic">Mnemonic Seed</ToggleButton>
                      <ToggleButton value="privateKey">Private Key</ToggleButton>
                      <ToggleButton value="shamir">Shamir Backup</ToggleButton>
                    </ToggleButtonGroup>

                    {importMethod === 'mnemonic' && (
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <TextField
                          value={input}
                          onChange={(e) => setInput(e.target.value)}
                          placeholder="Enter 12 or 24 word BIP-39 mnemonic seed phrase..."
                          fullWidth
                          variant="outlined"
                          multiline
                          rows={3}
                          autoComplete="off"
                          inputProps={{ autoComplete: 'off', 'data-lpignore': 'true' }}
                          sx={{
                            '& .MuiOutlinedInput-root': { borderRadius: '16px', background: 'rgba(8, 17, 41, 0.55)' },
                            '& .MuiInputBase-input': { color: '#fff' },
                          }}
                        />

                        <FormControlLabel
                          control={
                            <Checkbox
                              checked={useCustomPath}
                              onChange={(e) => setUseCustomPath(e.target.checked)}
                              sx={{ color: '#8D9EC9' }}
                            />
                          }
                          label={<Typography variant="body2" sx={{ color: '#8D9EC9' }}>Use Custom Derivation Path</Typography>}
                        />
                        {useCustomPath && (
                          <TextField
                            label="BIP-32/44 Derivation Path"
                            value={customPath}
                            onChange={(e) => setCustomPath(e.target.value)}
                            fullWidth
                            size="small"
                            placeholder="m/44'/60'/0'/0/0"
                            sx={{
                              '& .MuiOutlinedInput-root': { borderRadius: '10px' },
                              '& .MuiInputBase-input': { color: '#fff' },
                              '& .MuiInputLabel-root': { color: '#8D9EC9' },
                            }}
                          />
                        )}
                      </Box>
                    )}

                    {importMethod === 'privateKey' && (
                      <TextField
                        type={showPrivateKey ? 'text' : 'password'}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Enter hex private key (e.g. 0x...)"
                        fullWidth
                        variant="outlined"
                        autoComplete="off"
                        inputProps={{ autoComplete: 'off', 'data-lpignore': 'true' }}
                        InputProps={{
                          endAdornment: (
                            <InputAdornment position="end">
                              <IconButton onClick={() => setShowPrivateKey(!showPrivateKey)} sx={{ color: '#8D9EC9' }}>
                                {showPrivateKey ? <VisibilityOff /> : <Visibility />}
                              </IconButton>
                            </InputAdornment>
                          ),
                        }}
                        sx={{
                          '& .MuiOutlinedInput-root': { borderRadius: '16px', background: 'rgba(8, 17, 41, 0.55)' },
                          '& .MuiInputBase-input': { color: '#fff' },
                        }}
                      />
                    )}

                    {importMethod === 'shamir' && (
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <Alert
                          severity="info"
                          sx={{
                            borderRadius: '10px',
                            background: 'rgba(255, 198, 92, 0.05)',
                            color: '#FFC65C',
                            border: '1px solid rgba(255, 198, 92, 0.1)',
                          }}
                        >
                          Enter any 2 recovery shares to reconstruct your master seed phrase.
                        </Alert>
                        <TextField
                          label="Recovery Share A (Hex)"
                          value={sssShare1}
                          onChange={(e) => setSssShare1(e.target.value)}
                          fullWidth
                          size="small"
                          sx={{
                            '& .MuiOutlinedInput-root': { borderRadius: '10px' },
                            '& .MuiInputBase-input': { color: '#fff' },
                            '& .MuiInputLabel-root': { color: '#8D9EC9' },
                          }}
                        />
                        <TextField
                          label="Recovery Share B (Hex)"
                          value={sssShare2}
                          onChange={(e) => setSssShare2(e.target.value)}
                          fullWidth
                          size="small"
                          sx={{
                            '& .MuiOutlinedInput-root': { borderRadius: '10px' },
                            '& .MuiInputBase-input': { color: '#fff' },
                            '& .MuiInputLabel-root': { color: '#8D9EC9' },
                          }}
                        />
                        <Button
                          onClick={handleShamirReconstruct}
                          disabled={!sssShare1 || !sssShare2}
                          variant="outlined"
                          sx={{ borderRadius: '12px', color: '#fff', borderColor: 'rgba(143, 169, 255, 0.19)' }}
                        >
                          Reconstruct Mnemonic
                        </Button>
                        {reconstructedSeed && (
                          <Box
                            sx={{
                              background: 'rgba(91, 224, 160, 0.05)',
                              border: '1px solid rgba(91, 224, 160, 0.15)',
                              borderRadius: '12px',
                              p: 1.5,
                            }}
                          >
                            <Typography variant="caption" sx={{ color: '#5BE0A0', fontWeight: 'bold', display: 'block' }}>
                              Reconstructed Seed Phrase
                            </Typography>
                            <Typography sx={{ color: '#fff', fontSize: '0.85rem', fontFamily: 'monospace' }}>
                              {reconstructedSeed}
                            </Typography>
                          </Box>
                        )}
                      </Box>
                    )}

                    {displayError && (
                      <Alert severity="error" sx={{ borderRadius: '12px' }}>
                        {displayError}
                      </Alert>
                    )}

                    <Box sx={{ display: 'flex', gap: 2 }}>
                      <Button
                        onClick={() => {
                          setShowImport(false);
                          setPinError('');
                          clearError();
                        }}
                        variant="outlined"
                        fullWidth
                        sx={{ ...softButtonSx, py: 1.8 }}
                      >
                        Back
                      </Button>
                      <Button
                        onClick={() => void handleImport()}
                        disabled={
                          isLoading ||
                          (importMethod === 'mnemonic' && !input.trim()) ||
                          (importMethod === 'privateKey' && !input.trim()) ||
                          (importMethod === 'shamir' && !reconstructedSeed)
                        }
                        variant="contained"
                        fullWidth
                        sx={{ ...orangeButtonSx, py: 1.8 }}
                      >
                        {isLoading ? 'Importing...' : hasPinConfigured ? 'Restore Assets' : 'Continue & Set PIN'}
                      </Button>
                    </Box>
                  </Box>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>
        </motion.div>
      </Container>

      {/* Seed phrase backup & word-check verification */}
      <Dialog
        open={showSeedPhrase}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', textAlign: 'center', fontSize: '1.4rem', fontWeight: 700 }}>
          Cryptographic Seed Backup
        </DialogTitle>
        <DialogContent>
          <Alert
            severity="warning"
            sx={{
              borderRadius: '12px',
              mb: 2.5,
              background: 'rgba(255, 198, 92, 0.1)',
              border: '1px solid rgba(255, 198, 92, 0.2)',
              color: '#FFC65C',
            }}
          >
            Write down these words in exact order. Anyone with this phrase controls your funds.
          </Alert>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 1,
              background: 'rgba(13,17,23,0.85)',
              borderRadius: '16px',
              p: 2,
              mb: 2,
              border: '1px solid rgba(143, 169, 255, 0.16)',
            }}
          >
            {seedWordsList.map((word, index) => (
              <Box
                key={`${index}-${word}`}
                sx={{
                  px: 1.2,
                  py: 0.8,
                  borderRadius: '10px',
                  background: 'rgba(143, 169, 255, 0.09)',
                  border: '1px solid rgba(143, 169, 255, 0.11)',
                  display: 'flex',
                  gap: 1,
                }}
              >
                <Typography variant="caption" sx={{ color: '#8D9EC9', minWidth: 18 }}>
                  {index + 1}.
                </Typography>
                <Typography variant="body2" sx={{ color: '#fff', fontFamily: 'monospace', fontWeight: 600 }}>
                  {word}
                </Typography>
              </Box>
            ))}
          </Box>

          <Button
            size="small"
            startIcon={seedCopied ? <Check /> : <ContentCopy />}
            onClick={() => {
              if (!newWalletData?.mnemonic) return;
              const mnemonicToCopy = newWalletData.mnemonic;
              void navigator.clipboard.writeText(mnemonicToCopy);
              setSeedCopied(true);
              setTimeout(() => {
                void (async () => {
                  try {
                    const current = await navigator.clipboard.readText();
                    if (current.trim().toLowerCase() === mnemonicToCopy.trim().toLowerCase()) {
                      await navigator.clipboard.writeText('');
                    }
                  } catch {
                    // Do not clear the clipboard if its contents cannot be verified.
                  }
                  setSeedCopied(false);
                })();
              }, 30000);
            }}
            sx={{ color: '#B9CBFF', textTransform: 'none', mb: 2 }}
          >
            {seedCopied ? 'Copied (auto-clears in 30s)' : 'Copy Seed Phrase Temporarily'}
          </Button>

          <Typography variant="caption" sx={{ color: '#8D9EC9', display: 'block', mb: 1 }}>
            Verify backup: confirm Word #{verifyIndices[0] + 1} and Word #{verifyIndices[1] + 1}
          </Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5, mb: 2 }}>
            <TextField
              size="small"
              label={`Word #${verifyIndices[0] + 1}`}
              value={verifyWords[0]}
              onChange={(e) => setVerifyWords([e.target.value, verifyWords[1]])}
              autoComplete="off"
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '10px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
            <TextField
              size="small"
              label={`Word #${verifyIndices[1] + 1}`}
              value={verifyWords[1]}
              onChange={(e) => setVerifyWords([verifyWords[0], e.target.value])}
              autoComplete="off"
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '10px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
          </Box>

          <FormControlLabel
            control={
              <Checkbox
                checked={seedPhraseConfirmed}
                onChange={(e) => setSeedPhraseConfirmed(e.target.checked)}
                sx={{ color: '#8D9EC9' }}
              />
            }
            label={
              <Typography sx={{ color: '#8D9EC9', fontSize: '0.9rem' }}>
                I have stored my recovery phrase safely offline
              </Typography>
            }
          />

          {pinError && (
            <Alert severity="error" sx={{ mt: 1.5, borderRadius: '12px' }}>
              {pinError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 3, gap: 1.5 }}>
          <Button
            onClick={() => {
              setShowSeedPhrase(false);
              setNewWalletData(null);
              setSeedPhraseConfirmed(false);
              setPinError('');
            }}
            sx={{ color: '#8D9EC9', borderRadius: '12px' }}
          >
            Cancel
          </Button>
          <Button
            onClick={() => void handleConfirmSeedPhrase()}
            disabled={!seedPhraseConfirmed || !verifyWords[0].trim() || !verifyWords[1].trim()}
            variant="contained"
            fullWidth
            sx={{ ...orangeButtonSx, py: 1.8 }}
          >
            Activate Wallet
          </Button>
        </DialogActions>
      </Dialog>

      {/* PIN, Duress PIN & Anti-Phishing Setup */}
      <Dialog
        open={showPinSetup}
        onClose={() => {
          setShowPinSetup(false);
          setPendingImport(null);
          setNewWalletData(null);
          setSeedPhraseConfirmed(false);
          resetPinSetupFields();
        }}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { ...dialogPaperSx, maxHeight: '92vh' } }}
      >
        <DialogTitle sx={{ color: '#fff', textAlign: 'center' }}>
          <Pin sx={{ fontSize: 38, color: '#6E8DF3', mb: 1 }} />
          <Typography variant="h5" component="span" sx={{ fontWeight: 700, display: 'block' }}>
            Security Configuration
          </Typography>
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <Typography variant="caption" sx={{ color: '#8D9EC9' }}>
              1. Master Unlock PIN (encrypts your local AES-256-GCM vault)
            </Typography>
            <TextField
              type="password"
              label="Master PIN (6 digits)"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              fullWidth
              autoComplete="off"
              inputProps={{ maxLength: 6, autoComplete: 'off', 'data-lpignore': 'true' }}
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
            <TextField
              type="password"
              label="Confirm Master PIN"
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
              fullWidth
              autoComplete="off"
              inputProps={{ maxLength: 6, autoComplete: 'off', 'data-lpignore': 'true' }}
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />

            <Typography variant="caption" sx={{ color: '#8D9EC9', mt: 1 }}>
              2. Duress / Decoy PIN (Optional)
            </Typography>
            <TextField
              type="password"
              label="Decoy Unlock PIN (6 digits)"
              value={duressPin}
              onChange={(e) => setDuressPin(e.target.value.replace(/\D/g, ''))}
              fullWidth
              autoComplete="off"
              inputProps={{ maxLength: 6, autoComplete: 'off', 'data-lpignore': 'true' }}
              helperText="Entering this PIN unlocks a separate decoy vault."
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
                '& .MuiFormHelperText-root': { color: '#8D9EC9' },
              }}
            />

            <Typography variant="caption" sx={{ color: '#8D9EC9', mt: 1 }}>
              3. Anti-Phishing Visual Verification
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {EMOJIS.map((emoji) => (
                <IconButton
                  key={emoji}
                  onClick={() => setPhishEmoji(emoji)}
                  sx={{
                    fontSize: '1.4rem',
                    background: phishEmoji === emoji ? 'rgba(143, 169, 255, 0.30)' : 'transparent',
                    border: phishEmoji === emoji ? '1px solid #8FA9FF' : '1px solid rgba(143, 169, 255, 0.12)',
                    borderRadius: '12px',
                    p: 1,
                  }}
                >
                  {emoji}
                </IconButton>
              ))}
            </Box>

            <TextField
              label="Secret Anti-Phishing Greeting Phrase"
              placeholder="e.g. Wali's Sanctuary"
              value={phishPhrase}
              onChange={(e) => setPhishPhrase(e.target.value)}
              fullWidth
              sx={{
                '& .MuiOutlinedInput-root': { borderRadius: '12px' },
                '& .MuiInputBase-input': { color: '#fff' },
                '& .MuiInputLabel-root': { color: '#8D9EC9' },
              }}
            />
          </Box>
          {pinError && (
            <Alert severity="error" sx={{ mt: 2, borderRadius: '12px' }}>
              {pinError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 3, gap: 1.5 }}>
          <Button
            onClick={() => {
              setShowPinSetup(false);
              setPendingImport(null);
              setNewWalletData(null);
              setSeedPhraseConfirmed(false);
              resetPinSetupFields();
            }}
            sx={{ color: '#8D9EC9', borderRadius: '12px' }}
          >
            Cancel
          </Button>
          <Button
            onClick={() => void handleSetupPinAndContinue()}
            variant="contained"
            fullWidth
            sx={{ ...orangeButtonSx, py: 1.8 }}
          >
            Save Security Credentials
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
