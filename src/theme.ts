import { createTheme } from '@mui/material/styles';

export const COLORS = {
  bg: '#0C1636',
  bgDeep: '#081129',
  bgGlow: '#152756',
  surface: '#172550',
  surfaceElevated: '#1C2D5C',
  surfaceHover: '#243870',
  surfaceSoft: 'rgba(144, 168, 255, 0.08)',
  border: 'rgba(144, 168, 255, 0.16)',
  borderStrong: 'rgba(144, 168, 255, 0.28)',
  accent: '#8FA9FF',
  accentStrong: '#6E8DF3',
  accentSoft: 'rgba(143, 169, 255, 0.16)',
  accentText: '#B9CBFF',
  text: '#F5F8FF',
  muted: '#8D9EC9',
  mutedDark: '#6778A3',
  orange: '#F1662B',
  orangeLight: '#FF8A3D',
  orangeDeep: '#D74417',
  green: '#5BE0A0',
  red: '#FF7D88',
  yellow: '#FFC65C',
} as const;

export const pageBackground = [
  'radial-gradient(1100px 620px at 82% -12%, rgba(112, 142, 243, 0.22) 0%, rgba(12, 22, 54, 0) 62%)',
  'radial-gradient(720px 520px at 4% 12%, rgba(241, 102, 43, 0.12) 0%, rgba(12, 22, 54, 0) 58%)',
  `linear-gradient(180deg, #0E1A40 0%, ${COLORS.bg} 46%, ${COLORS.bgDeep} 100%)`,
].join(', ');

export const cardSx = {
  background: 'linear-gradient(180deg, rgba(29, 46, 94, 0.92) 0%, rgba(22, 36, 75, 0.94) 100%)',
  border: `1px solid ${COLORS.border}`,
  borderRadius: '22px',
  boxShadow: '0 14px 40px rgba(3, 8, 24, 0.32)',
} as const;

export const dialogPaperSx = {
  background: 'linear-gradient(180deg, #1C2E5E 0%, #152347 100%)',
  border: `1px solid ${COLORS.border}`,
  borderRadius: '28px',
  boxShadow: '0 30px 90px rgba(2, 6, 20, 0.7)',
  color: COLORS.text,
} as const;

export const fieldSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: '16px',
    background: 'rgba(8, 17, 41, 0.42)',
    color: COLORS.text,
    '& fieldset': { borderColor: COLORS.border },
    '&:hover fieldset': { borderColor: COLORS.borderStrong },
    '&.Mui-focused fieldset': { borderColor: COLORS.accent, borderWidth: '1.5px' },
  },
  '& .MuiInputBase-input': { color: COLORS.text },
  '& .MuiInputBase-input::placeholder': { color: COLORS.mutedDark, opacity: 1 },
  '& .MuiInputLabel-root': { color: COLORS.muted },
  '& .MuiInputLabel-root.Mui-focused': { color: COLORS.accent },
  '& .MuiFormHelperText-root': { color: COLORS.muted },
  '& .MuiSvgIcon-root': { color: COLORS.muted },
} as const;

export const selectSx = {
  borderRadius: '16px',
  color: COLORS.text,
  background: 'rgba(8, 17, 41, 0.42)',
  '& .MuiOutlinedInput-notchedOutline': { borderColor: COLORS.border },
  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: COLORS.borderStrong },
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: COLORS.accent },
  '& .MuiSvgIcon-root': { color: COLORS.muted },
} as const;

export const softButtonSx = {
  borderRadius: '16px',
  borderColor: COLORS.border,
  color: COLORS.text,
  background: 'rgba(143, 169, 255, 0.06)',
  '&:hover': {
    borderColor: COLORS.borderStrong,
    background: 'rgba(143, 169, 255, 0.12)',
  },
} as const;

export const primaryButtonSx = {
  borderRadius: '16px',
  background: `linear-gradient(135deg, ${COLORS.accent} 0%, ${COLORS.accentStrong} 100%)`,
  color: '#0B1535',
  fontWeight: 800,
  boxShadow: '0 10px 26px rgba(111, 141, 243, 0.28)',
  '&:hover': {
    background: 'linear-gradient(135deg, #A3B9FF 0%, #7E9BFA 100%)',
    boxShadow: '0 12px 30px rgba(111, 141, 243, 0.38)',
  },
  '&.Mui-disabled': {
    background: 'rgba(143, 169, 255, 0.18)',
    color: 'rgba(12, 22, 54, 0.65)',
    boxShadow: 'none',
  },
} as const;

export const orangeButtonSx = {
  borderRadius: '16px',
  background: `linear-gradient(135deg, ${COLORS.orangeLight} 0%, ${COLORS.orange} 52%, ${COLORS.orangeDeep} 100%)`,
  color: '#fff',
  fontWeight: 800,
  boxShadow: '0 12px 28px rgba(241, 102, 43, 0.3)',
  '&:hover': {
    background: 'linear-gradient(135deg, #FF9B52 0%, #F77536 52%, #E25020 100%)',
    boxShadow: '0 14px 32px rgba(241, 102, 43, 0.4)',
  },
  '&.Mui-disabled': {
    background: 'rgba(143, 169, 255, 0.18)',
    color: 'rgba(12, 22, 54, 0.65)',
    boxShadow: 'none',
  },
} as const;

export const darkMenuProps = {
  PaperProps: {
    sx: {
      background: 'linear-gradient(180deg, #1D2E5E 0%, #152347 100%)',
      border: `1px solid ${COLORS.border}`,
      color: COLORS.text,
      borderRadius: '18px',
      boxShadow: '0 20px 60px rgba(2, 6, 20, 0.6)',
      mt: 0.5,
      '& .MuiMenuItem-root': {
        borderRadius: '12px',
        mx: 0.75,
        my: 0.25,
        py: 1,
        '&:hover': { background: 'rgba(143, 169, 255, 0.1)' },
        '&.Mui-selected': { background: 'rgba(143, 169, 255, 0.16)' },
      },
      '& .MuiDivider-root': { borderColor: COLORS.border, my: 1 },
    },
  },
} as const;

export const appTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: COLORS.accent, light: '#B4C6FF', dark: COLORS.accentStrong, contrastText: '#0B1535' },
    secondary: { main: COLORS.orange, light: COLORS.orangeLight, dark: COLORS.orangeDeep, contrastText: '#FFFFFF' },
    success: { main: COLORS.green },
    error: { main: COLORS.red },
    warning: { main: COLORS.yellow },
    info: { main: COLORS.accent },
    background: { default: COLORS.bg, paper: COLORS.surface },
    text: { primary: COLORS.text, secondary: COLORS.muted },
    divider: COLORS.border,
  },
  shape: { borderRadius: 18 },
  typography: {
    fontFamily: "'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    h3: { fontWeight: 800, letterSpacing: '-0.03em' },
    h4: { fontWeight: 800, letterSpacing: '-0.025em' },
    h5: { fontWeight: 800, letterSpacing: '-0.02em' },
    h6: { fontWeight: 800, letterSpacing: '-0.015em' },
    button: { textTransform: 'none', fontWeight: 700, letterSpacing: 0 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          background: COLORS.bgDeep,
          color: COLORS.text,
          fontFamily: "'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        },
        '*': { boxSizing: 'border-box' },
        '*::-webkit-scrollbar': { width: 9, height: 9 },
        '*::-webkit-scrollbar-track': { background: 'transparent' },
        '*::-webkit-scrollbar-thumb': { background: 'rgba(143, 169, 255, 0.24)', borderRadius: 999 },
        '*::-webkit-scrollbar-thumb:hover': { background: 'rgba(143, 169, 255, 0.4)' },
        '::selection': { background: 'rgba(143, 169, 255, 0.35)' },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: 'none' },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 16,
          fontWeight: 700,
          textTransform: 'none',
          letterSpacing: 0,
        },
        containedPrimary: {
          background: `linear-gradient(135deg, ${COLORS.accent} 0%, ${COLORS.accentStrong} 100%)`,
          color: '#0B1535',
          '&:hover': { background: 'linear-gradient(135deg, #A3B9FF 0%, #7E9BFA 100%)' },
        },
        outlined: {
          borderColor: COLORS.borderStrong,
          '&:hover': { borderColor: COLORS.accent, background: 'rgba(143, 169, 255, 0.08)' },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          background: 'linear-gradient(180deg, #1C2E5E 0%, #152347 100%)',
          border: `1px solid ${COLORS.border}`,
          borderRadius: '28px',
          boxShadow: '0 30px 90px rgba(2, 6, 20, 0.7)',
          color: COLORS.text,
          '@media (max-width:600px)': {
            borderRadius: '28px 28px 0 0',
            borderBottomLeftRadius: 0,
            borderBottomRightRadius: 0,
            margin: 0,
            width: '100%',
            maxHeight: '92vh',
          },
        },
        container: {
          padding: '16px',
          '@media (max-width:600px)': {
            padding: 0,
            alignItems: 'flex-end',
          },
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          color: COLORS.text,
          fontWeight: 800,
          letterSpacing: '-0.01em',
          fontSize: '1.15rem',
          padding: '22px 24px 10px',
        },
      },
    },
    MuiDialogContent: {
      styleOverrides: {
        root: { padding: '12px 24px 8px' },
      },
    },
    MuiDialogActions: {
      styleOverrides: {
        root: { padding: '16px 24px 24px', gap: 10 },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          background: 'linear-gradient(180deg, #1D2E5E 0%, #152347 100%)',
          border: `1px solid ${COLORS.border}`,
          color: COLORS.text,
          borderRadius: '18px',
          boxShadow: '0 20px 60px rgba(2, 6, 20, 0.6)',
        },
        list: { padding: '6px 0' },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          marginLeft: 6,
          marginRight: 6,
          paddingTop: 9,
          paddingBottom: 9,
          '&:hover': { background: 'rgba(143, 169, 255, 0.1)' },
          '&.Mui-selected': { background: 'rgba(143, 169, 255, 0.16)' },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          background: 'rgba(8, 17, 41, 0.42)',
          color: COLORS.text,
          '& .MuiOutlinedInput-notchedOutline': { borderColor: COLORS.border },
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: COLORS.borderStrong },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: COLORS.accent },
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          color: COLORS.muted,
          '&.Mui-focused': { color: COLORS.accent },
        },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          borderColor: COLORS.border,
          color: COLORS.muted,
          fontWeight: 700,
          textTransform: 'none',
          '&.Mui-selected': {
            background: 'rgba(143, 169, 255, 0.18)',
            borderColor: COLORS.accent,
            color: COLORS.accentText,
          },
          '&.Mui-selected:hover': { background: 'rgba(143, 169, 255, 0.24)' },
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          color: COLORS.muted,
          fontWeight: 700,
          textTransform: 'none',
          '&.Mui-selected': { color: COLORS.text },
        },
      },
    },
    MuiTabs: {
      styleOverrides: {
        indicator: { backgroundColor: COLORS.accent, height: 3, borderRadius: 3 },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          border: '1px solid rgba(143, 169, 255, 0.14)',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: { borderRadius: 999, fontWeight: 700 },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: '#22345F',
          border: `1px solid ${COLORS.border}`,
          color: COLORS.text,
          borderRadius: 10,
          fontSize: '0.75rem',
        },
      },
    },
  },
});
