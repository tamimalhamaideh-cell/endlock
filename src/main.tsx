import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { LanguageProvider } from '@/i18n/LanguageContext';
import '@/services/zeroKeyBrainRouter';
import { LazyModuleStreamer } from '@/services/studioHyperScaleCore';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </StrictMode>
);

if (typeof window !== 'undefined') {
  requestAnimationFrame(() => {
    LazyModuleStreamer.markShellInteractive();
    LazyModuleStreamer.scheduleBackgroundWarmup();
  });
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Service worker registration skipped in unsupported/sandboxed contexts
    });
  });
}

