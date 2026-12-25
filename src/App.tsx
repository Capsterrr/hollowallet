import { Component, type ReactNode, lazy, Suspense } from 'react';
import { Box, Button, CircularProgress, Typography } from '@mui/material';
import { WalletProvider } from './context/WalletContext';
import { useWallet } from './context/useWallet';
import { WelcomeScreen } from './components/WelcomeScreen';
import { HolloBrand, HolloMark } from './components/HolloLogo';
import { COLORS, pageBackground, primaryButtonSx } from './theme';

const WalletDashboard = lazy(() =>
  import('./components/WalletDashboard').then((m) => ({ default: m.WalletDashboard }))
);

interface ErrorBoundaryState {
  hasError: boolean;
}

class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    // Intentionally omit stack logging so sensitive wallet state cannot leak to console
  }

  render() {
    if (this.state.hasError) {
      return (
        <Box
          sx={{
            minHeight: '100vh',
            background: pageBackground,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
          }}
        >
          <Box
            sx={{
              background: 'linear-gradient(180deg, #1C2E5E 0%, #152347 100%)',
              borderRadius: '28px',
              border: '1px solid rgba(255, 125, 136, 0.32)',
              padding: { xs: '36px 24px', sm: '48px 36px' },
              textAlign: 'center',
              maxWidth: '440px',
              width: '100%',
              boxShadow: '0 30px 80px rgba(2, 6, 20, 0.6)',
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2.5 }}>
              <HolloMark size={64} />
            </Box>
            <Typography variant="h5" sx={{ color: COLORS.text, fontWeight: 800, mb: 1.25 }}>
              Something went wrong
            </Typography>
            <Typography sx={{ color: COLORS.muted, fontSize: '0.95rem', lineHeight: 1.6, mb: 3.5 }}>
              The application encountered an unexpected error. For your security, error details are not displayed.
              Please reload the app to continue.
            </Typography>
            <Button variant="contained" onClick={() => window.location.reload()} sx={{ ...primaryButtonSx, px: 5, py: 1.5 }}>
              Reload App
            </Button>
          </Box>
        </Box>
      );
    }

    return this.props.children;
  }
}

function AppContent() {
  const { activeWallet, isLocked } = useWallet();

  return !isLocked && activeWallet ? (
    <Suspense
      fallback={
        <Box
          sx={{
            background: pageBackground,
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 2,
          }}
        >
          <HolloBrand size={48} />
          <CircularProgress size={26} sx={{ color: COLORS.accent }} />
          <Typography variant="caption" sx={{ color: COLORS.muted, letterSpacing: '0.08em' }}>
            Loading Secure Vault...
          </Typography>
        </Box>
      }
    >
      <WalletDashboard />
    </Suspense>
  ) : (
    <WelcomeScreen />
  );
}

function App() {
  return (
    <ErrorBoundary>
      <WalletProvider>
        <AppContent />
      </WalletProvider>
    </ErrorBoundary>
  );
}

export default App;
