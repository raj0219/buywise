import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { initTheme } from './lib/theme';

initTheme();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

if ('serviceWorker' in navigator && import.meta.env.PROD && import.meta.env.MODE !== 'preview-single') {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js', { type: 'module' }).catch(() => {}));
}
