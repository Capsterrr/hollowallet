import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Buffer } from 'buffer';
import { ThemeProvider, CssBaseline } from '@mui/material';
import '@fontsource-variable/plus-jakarta-sans';
import './index.css';
import App from './App.tsx';
import { appTheme } from './theme.ts';

if (typeof globalThis.Buffer === 'undefined') {
  globalThis.Buffer = Buffer;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={appTheme}>
      <CssBaseline />
      <App />
    </ThemeProvider>
  </StrictMode>
);
