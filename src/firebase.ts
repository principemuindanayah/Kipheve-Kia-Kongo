import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getDatabase, ref, runTransaction, onValue, type Database } from 'firebase/database';

export const firebaseConfig = {
  apiKey: "AIzaSyCy8u-i9ZzOnL_ZTO853zaONbKxRLdd0C4",
  authDomain: "muindanayah-relogio-kongo.firebaseapp.com",
  databaseURL: "https://muindanayah-relogio-kongo-default-rtdb.firebaseio.com",
  projectId: "muindanayah-relogio-kongo",
  storageBucket: "muindanayah-relogio-kongo.firebasestorage.app",
  messagingSenderId: "232829611514",
  appId: "1:232829611514:web:70fbf644f0910f16d58843",
  measurementId: "G-9JXHQ1YD7S"
};

let appInstance: FirebaseApp | null = null;
let dbInstance: Database | null = null;

try {
  appInstance = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  dbInstance = getDatabase(appInstance);
} catch {
  appInstance = null;
  dbInstance = null;
}

export const db = dbInstance;

const LOCAL_VISITAS_KEY = 'kongo_cache_visitas';
const LOCAL_INSTALACOES_KEY = 'kongo_cache_instalacoes';

function safeSessionGet(key: string): string | null {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSessionSet(key: string, value: string): void {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(key, value);
  } catch {
    // Silencia restrições de armazenamento (ex: iOS privado)
  }
}

function safeLocalGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeLocalSet(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch {
    // Silencia restrições de armazenamento (ex: iOS privado)
  }
}

function isOfflineNow(): boolean {
  try {
    return typeof navigator !== 'undefined' && navigator.onLine === false;
  } catch {
    return false;
  }
}

/**
 * Registo automático e silencioso de visitas e instalações PWA no Firebase Realtime Database
 */
export function trackVisitAndInstallation(): void {
  try {
    if (typeof window === 'undefined') return;

    const isStandalone = (() => {
      try {
        return (
          (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) ||
          (window.navigator as unknown as { standalone?: boolean }).standalone === true
        );
      } catch {
        return false;
      }
    })();

    if (!db || isOfflineNow()) {
      return;
    }

    const hasRecordedVisit = safeSessionGet('kongo_session_visited');
    if (!hasRecordedVisit) {
      safeSessionSet('kongo_session_visited', 'true');
      try {
        const visitaRef = ref(db, 'estatisticas/visitasTotais');
        runTransaction(visitaRef, (current) => (current || 0) + 1).catch(() => {});
      } catch {
        // Silencia erros offline
      }
    }

    if (isStandalone) {
      const hasRecordedInstall = safeLocalGet('kongo_pwa_installed_recorded');
      if (!hasRecordedInstall) {
        safeLocalSet('kongo_pwa_installed_recorded', 'true');
        try {
          const instalacaoRef = ref(db, 'estatisticas/instalacoesPWA');
          runTransaction(instalacaoRef, (current) => (current || 0) + 1).catch(() => {});
        } catch {
          // Silencia erros offline
        }
      }
    }

    try {
      window.addEventListener(
        'appinstalled',
        () => {
          try {
            safeLocalSet('kongo_pwa_installed_recorded', 'true');
            if (!db || isOfflineNow()) return;
            const instalacaoRef = ref(db, 'estatisticas/instalacoesPWA');
            runTransaction(instalacaoRef, (current) => (current || 0) + 1).catch(() => {});
          } catch {
            // Silencia erros offline
          }
        },
        { once: true }
      );
    } catch {
      // Ignora browsers sem evento appinstalled
    }
  } catch {
    // Silencia qualquer erro para nunca bloquear o arranque
  }
}

/**
 * Escuta em tempo real as estatísticas privadas para o painel de administrador com fallback offline imediato
 */
export function subscribeToPrivateStats(
  callback: (data: { visitas: string | number; instalacoes: string | number }) => void
): () => void {
  const cachedVisitas = safeLocalGet(LOCAL_VISITAS_KEY);
  const cachedInstalacoes = safeLocalGet(LOCAL_INSTALACOES_KEY);
  const fallbackVisitas = cachedVisitas !== null ? Number(cachedVisitas) || 0 : 'Modo Offline';
  const fallbackInstalacoes = cachedInstalacoes !== null ? Number(cachedInstalacoes) || 0 : 'Modo Offline';

  if (!db || isOfflineNow()) {
    try {
      callback({ visitas: fallbackVisitas, instalacoes: fallbackInstalacoes });
    } catch {
      // Silencia
    }
    return () => {};
  }

  let visitas: number = cachedVisitas !== null ? Number(cachedVisitas) || 0 : 0;
  let instalacoes: number = cachedInstalacoes !== null ? Number(cachedInstalacoes) || 0 : 0;
  let receivedAny = false;

  const fallbackTimer = setTimeout(() => {
    if (!receivedAny) {
      try {
        callback({ visitas: fallbackVisitas, instalacoes: fallbackInstalacoes });
      } catch {
        // Silencia
      }
    }
  }, 2200);

  let unVisitas: (() => void) | null = null;
  let unInstalacoes: (() => void) | null = null;

  try {
    unVisitas = onValue(
      ref(db, 'estatisticas/visitasTotais'),
      (snapshot) => {
        try {
          receivedAny = true;
          clearTimeout(fallbackTimer);
          visitas = snapshot.val() || 0;
          safeLocalSet(LOCAL_VISITAS_KEY, String(visitas));
          callback({ visitas, instalacoes });
        } catch {
          // Silencia
        }
      },
      () => {
        clearTimeout(fallbackTimer);
        if (!receivedAny) {
          try {
            callback({ visitas: fallbackVisitas, instalacoes: fallbackInstalacoes });
          } catch {
            // Silencia
          }
        }
      }
    );

    unInstalacoes = onValue(
      ref(db, 'estatisticas/instalacoesPWA'),
      (snapshot) => {
        try {
          receivedAny = true;
          clearTimeout(fallbackTimer);
          instalacoes = snapshot.val() || 0;
          safeLocalSet(LOCAL_INSTALACOES_KEY, String(instalacoes));
          callback({ visitas, instalacoes });
        } catch {
          // Silencia
        }
      },
      () => {
        clearTimeout(fallbackTimer);
        if (!receivedAny) {
          try {
            callback({ visitas: fallbackVisitas, instalacoes: fallbackInstalacoes });
          } catch {
            // Silencia
          }
        }
      }
    );

    return () => {
      try {
        clearTimeout(fallbackTimer);
        if (unVisitas) unVisitas();
        if (unInstalacoes) unInstalacoes();
      } catch {
        // Silencia
      }
    };
  } catch {
    clearTimeout(fallbackTimer);
    try {
      callback({ visitas: fallbackVisitas, instalacoes: fallbackInstalacoes });
    } catch {
      // Silencia
    }
    return () => {};
  }
}
