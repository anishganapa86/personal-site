import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'lenis/dist/lenis.css';
import './index.css';
import App from './App';
import { primeViewport } from './lib/scroll';
import { initQuality } from './lib/quality';
import '@fontsource/press-start-2p/latin-400.css';

primeViewport();
initQuality();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
