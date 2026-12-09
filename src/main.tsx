import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Registo protegido do Service Worker para suporte 100% Offline (Android, iOS, Desktop e MacBook)
function registerOfflineServiceWorker(): void {
  try {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
    if (!('serviceWorker' in navigator) || !navigator.serviceWorker) return;

    window.addEventListener('load', () => {
      try {
        navigator.serviceWorker
          .register('/sw.js', { scope: '/' })
          .then((reg) => {
            try {
              if (reg && typeof reg.update === 'function' && navigator.onLine !== false) {
                reg.update().catch(() => {});
              }
            } catch {
              // Ignora erros de atualização offline
            }
          })
          .catch(() => {
            try {
              navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
            } catch {
              // Ignora fallback offline
            }
          });
      } catch {
        // Protege browsers com restrições de Service Worker
      }
    });
  } catch {
    // Nunca bloqueia o arranque da aplicação
  }
}

registerOfflineServiceWorker();

createRoot(document.getElementById('root')!).render(<App />);
