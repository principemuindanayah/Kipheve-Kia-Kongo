import { useEffect, useState, useRef } from 'react';
import { trackVisitAndInstallation, subscribeToPrivateStats } from './firebase';
import { GoldenDustCanvas } from './GoldenDustCanvas';
import { initAudioOnUserInteraction, play432HzSacredChime } from './audio';
import { calculateNtu, getOrdinal, obterLuaKongo } from './kongoCalendar';
import { CalendarModal } from './CalendarModal';

export { obterLuaKongo };

export type TemaOverride = 'claro' | 'escuro' | null;

declare global {
  interface Window {
    modoTemaOverride?: TemaOverride;
  }
}

const THEME_STORAGE_KEY = 'kongo_tema_override';

function safeReadThemeOverride(): TemaOverride {
  try {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return null;
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'claro' || saved === 'escuro') return saved;
    return null;
  } catch {
    return null;
  }
}

function safeSaveThemeOverride(val: TemaOverride): void {
  try {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
    if (val === 'claro' || val === 'escuro') {
      localStorage.setItem(THEME_STORAGE_KEY, val);
    } else {
      localStorage.removeItem(THEME_STORAGE_KEY);
    }
  } catch {
    // Silencia bloqueios de localStorage (ex: navegação privada no iOS)
  }
}

// Temas Dinâmicos Diurnos, Noturnos e Manuais (Adaptação Cósmica):
// Modo Claro ('claro'): pergaminho marfim #F6F1E3 com dourado profundo #8A6508 e contraste #1A1508
// Modo Escuro ('escuro'): basalto profundo #050505 e ouro imperial #D4AF37
// Automático (null): Horas Diurnas (1ª a 6ª hora) #0c0a00/#FFD700 vs Horas Noturnas (7ª a 12ª e 0ª) #050505/#D4AF37
function applyCosmicTheme(hourNumber: number, override: TemaOverride) {
  try {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const body = document.body;
    if (!root || !body) return;

    if (override === 'claro') {
      body.classList.add('light-mode');
      root.setAttribute('data-fase-kongo', 'claro');
      body.setAttribute('data-fase-kongo', 'claro');
      root.style.setProperty('--bg-color', '#F6F1E3');
      root.style.setProperty('--text-gold', '#8A6508');
      root.style.setProperty('--sub-gold', '#6E4F05');
      root.style.setProperty('--glow-intensity', '0.08');
      root.style.setProperty('--gold-primary', '#8A6508');
      root.style.setProperty('--gold-secondary', '#6E4F05');
      root.style.setProperty('--text-mins', '#4A3E22');
      root.style.setProperty('--line-color', '#C9B98E');
      root.style.setProperty('--date-color', '#1A1508');
      root.style.setProperty('--credit-color', '#5E5132');
      return;
    }

    body.classList.remove('light-mode');

    if (override === 'escuro') {
      root.setAttribute('data-fase-kongo', 'escuro');
      body.setAttribute('data-fase-kongo', 'escuro');
      root.style.setProperty('--bg-color', '#050505');
      root.style.setProperty('--text-gold', '#D4AF37');
      root.style.setProperty('--sub-gold', '#C5A059');
      root.style.setProperty('--glow-intensity', '0.35');
      root.style.setProperty('--gold-primary', '#D4AF37');
      root.style.setProperty('--gold-secondary', '#C5A059');
      root.style.setProperty('--text-mins', '#DFBE91');
      root.style.setProperty('--line-color', '#4A3B18');
      root.style.setProperty('--date-color', '#FFF1C2');
      root.style.setProperty('--credit-color', '#8A784E');
      return;
    }

    // Regra temporal cósmica automática (apenas quando modoTemaOverride === null)
    const isDiurna = hourNumber >= 1 && hourNumber <= 6;

    if (isDiurna) {
      root.setAttribute('data-fase-kongo', 'diurna');
      body.setAttribute('data-fase-kongo', 'diurna');
      root.style.setProperty('--bg-color', '#0c0a00');
      root.style.setProperty('--text-gold', '#FFD700');
      root.style.setProperty('--sub-gold', '#FFE57F');
      root.style.setProperty('--glow-intensity', '0.55');
      root.style.setProperty('--gold-primary', '#FFD700');
      root.style.setProperty('--gold-secondary', '#FFE57F');
      root.style.setProperty('--text-mins', '#FFE082');
      root.style.setProperty('--line-color', '#7A6218');
      root.style.setProperty('--date-color', '#FFF8DC');
      root.style.setProperty('--credit-color', '#9E8645');
    } else {
      root.setAttribute('data-fase-kongo', 'noturna');
      body.setAttribute('data-fase-kongo', 'noturna');
      root.style.setProperty('--bg-color', '#050505');
      root.style.setProperty('--text-gold', '#D4AF37');
      root.style.setProperty('--sub-gold', '#C5A059');
      root.style.setProperty('--glow-intensity', '0.35');
      root.style.setProperty('--gold-primary', '#D4AF37');
      root.style.setProperty('--gold-secondary', '#C5A059');
      root.style.setProperty('--text-mins', '#DFBE91');
      root.style.setProperty('--line-color', '#4A3B18');
      root.style.setProperty('--date-color', '#FFF1C2');
      root.style.setProperty('--credit-color', '#8A784E');
    }
  } catch {
    // Nunca propaga falha de estilo
  }
}

export default function App() {
  const [alertaKongoTexto, setAlertaKongoTexto] = useState<string | null>(null);
  const [ntuData, setNtuData] = useState(() => calculateNtu());
  const [modoTemaOverride, setModoTemaOverride] = useState<TemaOverride>(() => safeReadThemeOverride());
  const modoTemaOverrideRef = useRef<TemaOverride>(modoTemaOverride);

  // Função Global de Mensagens / Caixa de Diálogo Flutuante 3D (#popupAlerta3D)
  function mostrarAlertaKongo(mensagem: string) {
    setAlertaKongoTexto(mensagem);
  }
  const [isStandbyActive, setIsStandbyActive] = useState(false);
  const [standbyClockType, setStandbyClockType] = useState<'digital' | 'analog'>('digital');
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [isCharging, setIsCharging] = useState(true);
  const [nowDate, setNowDate] = useState(() => new Date());

  // Sensor de Movimentos de Rotação e Giroscópio
  const [autoLandscapeStandby, setAutoLandscapeStandby] = useState(true);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  // Modal de Widgets para o Ecrã Principal
  const [showWidgetModal, setShowWidgetModal] = useState(false);
  const [selectedWidgetType, setSelectedWidgetType] = useState<'4x2' | '2x2'>('4x2');
  const [widgetInstalledToast, setWidgetInstalledToast] = useState(false);

  // Modal do Saber (Geometria Sagrada)
  const [showSacredGeometryModal, setShowSacredGeometryModal] = useState(false);

  // Modal do Calendário Mensal Kongo
  const [showCalendarModal, setShowCalendarModal] = useState(false);

  // Painel Privado de Administrador (Triplo clique rápido no título)
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [adminStats, setAdminStats] = useState<{ visitas: string | number; instalacoes: string | number }>({
    visitas: "A carregar...",
    instalacoes: "A carregar..."
  });
  const adminClickRef = useRef({ count: 0, lastTime: 0 });

  const handleTitleClick = () => {
    const now = Date.now();
    if (now - adminClickRef.current.lastTime > 1500) {
      adminClickRef.current.count = 1;
    } else {
      adminClickRef.current.count += 1;
    }
    adminClickRef.current.lastTime = now;

    if (adminClickRef.current.count === 3) {
      setShowAdminPanel(true);
      adminClickRef.current.count = 0;
    }
  };

  // Registo automático e silencioso de visitas e instalações no Firebase
  useEffect(() => {
    trackVisitAndInstallation();
  }, []);

  // Escuta estatísticas privadas quando o painel de administrador está aberto
  useEffect(() => {
    if (showAdminPanel) {
      const unsubscribe = subscribeToPrivateStats((stats) => {
        setAdminStats(stats);
      });
      return () => unsubscribe();
    }
  }, [showAdminPanel]);

  // Inicializa o contexto Web Audio com base na primeira interação do utilizador
  useEffect(() => {
    initAudioOnUserInteraction();
  }, []);

  // Aplica o tema conforme escolha manual ou adaptação cósmica automática
  useEffect(() => {
    modoTemaOverrideRef.current = modoTemaOverride;
    window.modoTemaOverride = modoTemaOverride;
    applyCosmicTheme(ntuData.hourNumber, modoTemaOverride);
  }, [modoTemaOverride, ntuData.hourNumber]);

  // Sensor de Rotação (Landscape) e Giroscópio (Movimento de Inclinação 3D)
  useEffect(() => {
    // 1. Deteção de Orientação Paisagem (Landscape) para acionar StandBy automático na transição retrato -> paisagem
    let wasLandscape = window.innerWidth > window.innerHeight;
    const checkOrientation = () => {
      try {
        const isLandscapeMode = window.innerWidth > window.innerHeight;
        if (isLandscapeMode && !wasLandscape && autoLandscapeStandby) {
          setIsStandbyActive(true);
        }
        wasLandscape = isLandscapeMode;
      } catch {
        // Silencia
      }
    };

    try {
      window.addEventListener('resize', checkOrientation);
      window.addEventListener('orientationchange', checkOrientation);
    } catch {
      // Silencia
    }

    // 2. Sensor de Movimento / Giroscópio (DeviceOrientation) com filtro contra jitter
    let lastTiltX = 0;
    let lastTiltY = 0;
    let rAFId: number | null = null;

    const handleOrientationMotion = (e: DeviceOrientationEvent) => {
      try {
        if (e.beta !== null && e.gamma !== null) {
          const rawTargetX = -Math.max(-10, Math.min(10, (e.beta - 45) * 0.2));
          const rawTargetY = Math.max(-10, Math.min(10, e.gamma * 0.2));

          const deltaX = Math.abs(rawTargetX - lastTiltX);
          const deltaY = Math.abs(rawTargetY - lastTiltY);

          if (deltaX > 0.2 || deltaY > 0.2) {
            if (rAFId !== null) cancelAnimationFrame(rAFId);
            rAFId = requestAnimationFrame(() => {
              lastTiltX = rawTargetX;
              lastTiltY = rawTargetY;
              setTilt({ x: rawTargetX, y: rawTargetY });
            });
          }
        }
      } catch {
        // Silencia restrições de sensor no iOS/Desktop
      }
    };

    try {
      if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
        window.addEventListener('deviceorientation', handleOrientationMotion);
      }
    } catch {
      // Silencia
    }

    return () => {
      try {
        window.removeEventListener('resize', checkOrientation);
        window.removeEventListener('orientationchange', checkOrientation);
        window.removeEventListener('deviceorientation', handleOrientationMotion);
        if (rAFId !== null) cancelAnimationFrame(rAFId);
      } catch {
        // Silencia
      }
    };
  }, [autoLandscapeStandby]);

  // Deteção da Bateria para o Modo StandBy (com proteção para iOS/Safari que não expõe getBattery)
  useEffect(() => {
    try {
      const nav = navigator as unknown as {
        getBattery?: () => Promise<{
          charging: boolean;
          level: number;
          addEventListener: (type: string, listener: () => void) => void;
        }>;
      };
      if (nav && typeof nav.getBattery === 'function') {
        nav
          .getBattery()
          .then((bat) => {
            try {
              setIsCharging(bat.charging);
              setBatteryLevel(bat.level);
              if (typeof bat.addEventListener === 'function') {
                bat.addEventListener('chargingchange', () => setIsCharging(bat.charging));
                bat.addEventListener('levelchange', () => setBatteryLevel(bat.level));
              }
            } catch {
              // Silencia
            }
          })
          .catch(() => {});
      }
    } catch {
      // Silencia em navegadores sem Battery Status API (ex: Safari/iOS)
    }
  }, []);

  useEffect(() => {
    const currentNtu = calculateNtu();
    setNtuData(currentNtu);

    // Apresenta hora, data NTU e ciclo dos dias da semana na caixa de diálogo flutuante 3D
    const timer = setTimeout(() => {
      try {
        const msg = `Relógio Kongo • Sabedoria Ancestral\n\nHora NTU: ${currentNtu.horaNtu}\nData NTU: ${currentNtu.dataNtu}\nCiclo Semanal: ${currentNtu.diaSemanaUpper}\n\nBaseado no conhecimento do N'tothila TadiDiambuisu Evô TadiDiantedimisi\nDesenvolvido por Príncipe Muinda Na'Yah com ajuda da OpenAi é do Gemini`;

        mostrarAlertaKongo(msg);

        // Notificação nativa do sistema / Android / Safari PWA (com proteção para APIs legadas/bloqueadas)
        if (typeof window !== 'undefined' && 'Notification' in window && typeof Notification !== 'undefined') {
          const sendLocalNotification = () => {
            try {
              new Notification("Relógio Kongo • Tempo NTU", {
                body: `${currentNtu.horaNtu}\n${currentNtu.dataNtu}\n${currentNtu.diaSemanaUpper}`,
                icon: './icon.png'
              });
            } catch {
              // Silencia em iOS/browsers onde construtor Notification requer ServiceWorkerRegistration
            }
          };

          if (Notification.permission === 'granted') {
            sendLocalNotification();
          } else if (Notification.permission !== 'denied' && typeof Notification.requestPermission === 'function') {
            const permResult = Notification.requestPermission((permission) => {
              if (permission === 'granted') sendLocalNotification();
            });
            if (permResult && typeof permResult.then === 'function') {
              permResult.then((permission) => {
                if (permission === 'granted') sendLocalNotification();
              }).catch(() => {});
            }
          }
        }
      } catch {
        // Silencia erros de notificação sem afetar a UI
      }
    }, 300);

    let lastHour = -1;
    let lastMinute = -1;
    let lastNtuHour = -1;

    function updateClock() {
      const now = new Date();
      setNowDate(now);
      const currentHour = now.getHours();
      const currentMinute = now.getMinutes();
      const ntu = calculateNtu(now);
      setNtuData(ntu);

      // Adaptação Cósmica Automática apenas quando modoTemaOverride === null
      if (modoTemaOverrideRef.current === null) {
        applyCosmicTheme(ntu.hourNumber, null);
      }

      // Detetor de Transição de Hora N'TU (comparando ciclo de 0 a 12 com a hora anterior registada)
      if (lastNtuHour !== -1 && ntu.hourNumber !== lastNtuHour) {
        const mainHourEl = document.getElementById("txtHoraNtu") || document.getElementById("hourDisplay");
        if (mainHourEl) {
          mainHourEl.classList.remove("pulso-sagrado");
          void mainHourEl.offsetWidth; // trigger reflow
          mainHourEl.classList.add("pulso-sagrado");
        }
        play432HzSacredChime();
      }
      lastNtuHour = ntu.hourNumber;

      const hourEl = document.getElementById("txtHoraNtu") || document.getElementById("hourDisplay");
      if (hourEl) {
        const newHourText = getOrdinal(ntu.hourNumber) + " HORA " + ntu.period;
        if (hourEl.innerText !== newHourText) {
          hourEl.innerText = newHourText;
        }
        if (lastHour !== -1 && currentHour !== lastHour) {
          hourEl.classList.remove("fade-update");
          void hourEl.offsetWidth; // trigger reflow
          hourEl.classList.add("fade-update");
        }
      }

      const nomeEl = document.getElementById("txtNomeNtu");
      if (nomeEl) {
        if (nomeEl.innerText !== ntu.nomeNtu) {
          nomeEl.innerText = ntu.nomeNtu;
        }
        if (lastHour !== -1 && currentHour !== lastHour) {
          nomeEl.classList.remove("fade-update");
          void nomeEl.offsetWidth;
          nomeEl.classList.add("fade-update");
        }
      }

      const minEl = document.getElementById("txtContadorMinSec") || document.getElementById("minDisplay");
      if (minEl) {
        minEl.innerText = String(now.getMinutes()).padStart(2, '0') + " minutos • " + String(now.getSeconds()).padStart(2, '0') + " segundos";
        if (lastMinute !== -1 && currentMinute !== lastMinute) {
          minEl.classList.remove("fade-update");
          void minEl.offsetWidth; // trigger reflow
          minEl.classList.add("fade-update");
        }
      }

      const luaEl = document.getElementById("txtLuaKongo");
      if (luaEl && luaEl.innerText !== ntu.luaKongo) {
        luaEl.innerText = ntu.luaKongo;
      }

      const jornadaEl = document.getElementById("txtJornadaKongo");
      if (jornadaEl) {
        const jornadaText = ntu.jornadaOrdinal + " JORNADA";
        if (jornadaEl.innerText !== jornadaText) {
          jornadaEl.innerText = jornadaText;
        }
      }

      const dateEl = document.getElementById("dateDisplay");
      if (dateEl) {
        const newDateText = "NVULA " + ntu.nvula + "\n" + ntu.luaKongo + " • " + ntu.jornadaOrdinal + " JORNADA";
        if (dateEl.innerText !== newDateText) {
          dateEl.innerText = newDateText;
          if (lastHour !== -1) {
            dateEl.classList.remove("fade-update");
            void dateEl.offsetWidth;
            dateEl.classList.add("fade-update");
          }
        }
      }

      const weekDayEl = document.getElementById("txtDiaSemana") || document.getElementById("weekdayDisplay");
      if (weekDayEl && weekDayEl.innerText !== ntu.diaSemanaLower) {
        weekDayEl.innerText = ntu.diaSemanaLower;
        if (lastHour !== -1) {
          weekDayEl.classList.remove("fade-update");
          void weekDayEl.offsetWidth;
          weekDayEl.classList.add("fade-update");
        }
      }

      lastHour = currentHour;
      lastMinute = currentMinute;

      const d = String(now.getDate()).padStart(2, '0');
      const m = String(now.getMonth() + 1).padStart(2, '0');
      const y = now.getFullYear();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const ss = String(now.getSeconds()).padStart(2, '0');

      const gregEl = document.getElementById("txtRelogioGregoriano") || document.getElementById("gregorianDisplay");
      if (gregEl) {
        gregEl.innerText = hh + ":" + mm + ":" + ss + "\n" + d + "/" + m + "/" + y;
      }
    }

    updateClock();
    const interval = setInterval(updateClock, 1000);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, []);

  function toggleTheme() {
    try {
      const next: TemaOverride = modoTemaOverrideRef.current === 'claro' ? 'escuro' : 'claro';
      modoTemaOverrideRef.current = next;
      window.modoTemaOverride = next;
      safeSaveThemeOverride(next);
      setModoTemaOverride(next);
      applyCosmicTheme(ntuData.hourNumber, next);
    } catch {
      // Silencia erros de armazenamento/DOM sem travar o botão
    }
  }

  function resetThemeToAuto() {
    try {
      modoTemaOverrideRef.current = null;
      window.modoTemaOverride = null;
      safeSaveThemeOverride(null);
      setModoTemaOverride(null);
      applyCosmicTheme(ntuData.hourNumber, null);
    } catch {
      // Silencia erros sem travar
    }
  }

  function closeApp() {
    try {
      const nav = window.navigator as unknown as { app?: { exitApp?: () => void } };
      if (nav && nav.app && typeof nav.app.exitApp === 'function') {
        nav.app.exitApp();
        return;
      }
    } catch {
      // Silencia
    }

    try {
      window.close();
    } catch {
      // Silencia bloqueio de window.close() em iOS/Desktop
    }

    setTimeout(() => {
      try {
        if (!document.hidden) {
          mostrarAlertaKongo(
            "Para sair do Relógio Kongo neste dispositivo, feche a janela ou utilize o gesto/botão inicial do sistema."
          );
        }
      } catch {
        // Silencia
      }
    }, 180);
  }

  // Cálculos para os mostradores
  const sec = nowDate.getSeconds();
  const min = nowDate.getMinutes();
  const secDeg = sec * 6;
  const minDeg = min * 6 + sec * 0.1;
  // Ponteiro das Horas do Mostrador Dikenga calculado estritamente pelo Tempo N'TU (ciclo de 13 horas, de 0 a 12)
  const ntuHrDeg = (ntuData.hourNumber % 12) * 30 + min * 0.5;

  const digitalHh = String(nowDate.getHours()).padStart(2, '0');
  const digitalMm = String(nowDate.getMinutes()).padStart(2, '0');

  // Adicionar widget / atalho ao ecrã inicial
  function handleAddWidget() {
    try {
      setWidgetInstalledToast(true);
      setTimeout(() => setWidgetInstalledToast(false), 4000);
    } catch {
      // Silencia
    }
  }

  return (
    <>
      {/* Canvas animado de partículas de ouro imperial flutuantes que reagem ao giroscópio */}
      <GoldenDustCanvas />

      <div
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          position: 'relative',
          zIndex: 10
        }}
      >
        <h1
          id="tituloKongo"
          className="titulo-topo"
          onClick={(e) => {
            e.stopPropagation();
            handleTitleClick();
          }}
          style={{
            cursor: 'pointer',
            userSelect: 'none',
            position: 'relative',
            zIndex: 25,
            touchAction: 'manipulation',
            WebkitTapHighlightColor: 'transparent',
            padding: '4px 10px'
          }}
          title="Toque 3 vezes rápido para abrir o Painel Privado"
        >
          RELÓGIO KONGO
        </h1>

        {/* Bloco visual decorativo com inclinação 3D isolada (pointer-events: none) */}
        <div
          className="gyro-interactive"
          style={{
            transform: `perspective(800px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            pointerEvents: 'none',
            position: 'relative',
            zIndex: 5
          }}
        >
          {/* Bloco 1 (Topo): Secção Astronómica / Lunar Kongo (NVULA -> Lua -> Jornada -> Dia da Semana) */}
          <div className="info-astro">NVULA {ntuData.nvula}</div>
          <div className="jornada-texto" id="txtLuaKongo">{ntuData.luaKongo}</div>
          <div className="jornada-numero" id="txtJornadaKongo">
            {ntuData.jornadaOrdinal} JORNADA
          </div>
          <div className="dia-semana" id="txtDiaSemana">{ntuData.diaSemanaLower}</div>

          <hr className="linha-divisorias" />

          {/* Bloco 2: Relógio N'TU com Alerta Visual (Pulso Sagrado) e Som Harmónico 432 Hz Automático */}
          <div className="hora-destaque" id="txtHoraNtu">
            {ntuData.horaNtu}
          </div>
          <div className="sub-hora" id="txtNomeNtu">{ntuData.nomeNtu}</div>
          <div className="tempo-detalhe" id="txtContadorMinSec">
            {String(nowDate.getMinutes()).padStart(2, '0')} minutos • {String(nowDate.getSeconds()).padStart(2, '0')} segundos
          </div>

          <hr className="linha-divisorias" />

          {/* Bloco 3: Identificação e Exibição do Calendário Gregoriano */}
          <div className="gregorian-label">Calendário Gregoriano</div>
          <div id="txtRelogioGregoriano">
            {String(nowDate.getHours()).padStart(2, '0')}:{String(nowDate.getMinutes()).padStart(2, '0')}:{String(nowDate.getSeconds()).padStart(2, '0')}<br />
            {String(nowDate.getDate()).padStart(2, '0')}/{String(nowDate.getMonth() + 1).padStart(2, '0')}/{nowDate.getFullYear()}
          </div>
        </div>

        <div className="buttons-grid" style={{ position: 'relative', zIndex: 20 }}>
          <button type="button" onClick={toggleTheme}>Mudar Tema</button>
          <button type="button" onClick={() => setIsStandbyActive(true)}>Modo StandBy ⚡</button>
          <button type="button" onClick={() => setShowCalendarModal(true)}>Calendário 📅</button>
          <button type="button" onClick={() => setShowWidgetModal(true)}>Widgets 📱</button>
          <button type="button" onClick={() => setShowSacredGeometryModal(true)}>Saber ✦</button>
          <button type="button" onClick={closeApp}>Fechar App</button>
        </div>

        {/* Indicador Visual do Tema & Fase Cósmica */}
        <div
          style={{
            marginTop: '10px',
            fontSize: '11px',
            color: 'var(--text-gold)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            justifyContent: 'center',
            flexWrap: 'wrap',
            cursor: modoTemaOverride !== null ? 'pointer' : 'default',
            position: 'relative',
            zIndex: 20,
            touchAction: 'manipulation',
            WebkitTapHighlightColor: 'transparent',
            transition: 'color 1.5s ease'
          }}
          onClick={modoTemaOverride !== null ? resetThemeToAuto : undefined}
          title={modoTemaOverride !== null ? 'Clique para regressar ao modo automático por hora N\'TU' : undefined}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
            <span>
              {modoTemaOverride === 'claro'
                ? '☀️'
                : modoTemaOverride === 'escuro'
                ? '🌙'
                : ntuData.hourNumber >= 1 && ntuData.hourNumber <= 6
                ? '☀️'
                : '🌙'}
            </span>
            <span style={{ color: 'var(--text-gold)', fontWeight: 600 }}>
              {modoTemaOverride === 'claro'
                ? 'Modo Claro • Pergaminho Imperial (Toque p/ Automático)'
                : modoTemaOverride === 'escuro'
                ? 'Modo Escuro • Basalto Imperial (Toque p/ Automático)'
                : ntuData.hourNumber >= 1 && ntuData.hourNumber <= 6
                ? 'Fase Diurna • Dourado Vibrante'
                : 'Fase Noturna • Ouro Místico'}
            </span>
          </span>
        </div>

        {/* Indicador de Sensor de Rotação */}
        <div
          style={{
            marginTop: '8px',
            fontSize: '11px',
            color: 'var(--text-gold)',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            cursor: 'pointer',
            position: 'relative',
            zIndex: 20,
            touchAction: 'manipulation',
            WebkitTapHighlightColor: 'transparent',
            transition: 'color 1.5s ease'
          }}
          onClick={() => setAutoLandscapeStandby(p => !p)}
          title="Clique para ativar/desativar ativação automática ao rodar o telemóvel"
        >
          <span>🔄 Sensor de Rotação:</span>
          <span style={{ color: 'var(--text-gold)', fontWeight: 'bold' }}>
            {autoLandscapeStandby ? 'StandBy em Paisagem Ativo' : 'Manual'}
          </span>
        </div>

        <div className="rodape-credito">
          Baseado no conhecimento do N'tothila TadiDiambuisu Evô TadiDiantedimisi<br />
          Desenvolvido por Príncipe Muinda Na'Yah com ajuda da OpenAi e do Gemini
        </div>
      </div>

      {/* ====================================================================
          MODO STANDBY (CARREGAMENTO / EXIBIÇÃO EM PAISAGEM) ANIMADO
          ==================================================================== */}
      {isStandbyActive && (
        <div className="standby-container">
          <button
            className="standby-close-btn"
            onClick={() => setIsStandbyActive(false)}
            title="Sair do Modo StandBy"
          >
            ✕
          </button>

          <div
            className="standby-card gyro-interactive"
            style={{
              transform: `perspective(800px) rotateX(${tilt.x * 0.8}deg) rotateY(${tilt.y * 0.8}deg)`
            }}
          >
            {/* Indicador de Carregamento / Bateria */}
            <div className="standby-charging-badge">
              <span className="standby-bolt">⚡</span>
              <span>
                {isCharging ? 'A Carregar' : 'Bateria'} • {batteryLevel !== null ? `${Math.round(batteryLevel * 100)}%` : '100%'}
              </span>
            </div>

            {/* Visualização 1: Digital Grande Estilo StandBy com Hora e Data NTU Exclusivas */}
            {standbyClockType === 'digital' && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div
                  style={{
                    fontSize: '11px',
                    color: 'var(--text-mins)',
                    letterSpacing: '2.5px',
                    textTransform: 'uppercase',
                    fontWeight: 700,
                    marginBottom: '8px'
                  }}
                >
                  TEMPO CÓSMICO NTU
                </div>

                <div className="standby-digital-time">
                  <span>{String(ntuData.hourNumber).padStart(2, '0')}</span>
                  <span style={{ opacity: sec % 2 === 0 ? 1 : 0.35, margin: '0 4px', transition: 'opacity 0.2s', color: 'var(--gold-secondary)' }}>:</span>
                  <span>{String(min).padStart(2, '0')}</span>
                  <span style={{ fontSize: '24px', opacity: 0.85, marginLeft: '6px', color: 'var(--text-mins)', verticalAlign: 'middle' }}>
                    :{String(sec).padStart(2, '0')}
                  </span>
                </div>

                <div
                  style={{
                    fontSize: '22px',
                    color: 'var(--gold-secondary)',
                    letterSpacing: '1.5px',
                    marginTop: '10px',
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    textShadow: '0 0 16px rgba(212, 175, 55, 0.45)'
                  }}
                >
                  {ntuData.horaNtu}
                </div>
                <div style={{ fontSize: '16px', color: '#C5A059', fontWeight: 600, letterSpacing: '1px', marginTop: '4px' }}>
                  {ntuData.nomeNtu}
                </div>

                {/* Sincronização Total com a Tela Principal: NVULA -> Lua com Número -> Jornada -> Dia da Semana */}
                <div
                  style={{
                    marginTop: '12px',
                    padding: '10px 24px',
                    background: 'rgba(212, 175, 55, 0.08)',
                    borderRadius: '20px',
                    border: '1px solid var(--line-color)',
                    fontSize: '14px',
                    color: 'var(--date-color)',
                    textAlign: 'center',
                    fontWeight: 600,
                    letterSpacing: '1px'
                  }}
                >
                  <div style={{ fontSize: '12px', color: 'var(--text-mins)', letterSpacing: '1.5px' }}>NVULA {ntuData.nvula}</div>
                  <div style={{ fontSize: '15px', color: 'var(--gold-primary)', fontWeight: 700, margin: '4px 0' }}>{ntuData.luaKongo}</div>
                  <div style={{ fontSize: '14px', color: 'var(--date-color)', fontWeight: 600, letterSpacing: '1px' }}>{ntuData.jornadaOrdinal} JORNADA</div>
                  <div style={{ fontSize: '14px', color: 'var(--gold-secondary)', fontWeight: 700, letterSpacing: '1.5px', marginTop: '6px', textTransform: 'lowercase' }}>
                    {ntuData.diaSemanaLower}
                  </div>
                </div>
              </div>
            )}

            {/* Visualização 2: Mostrador Analógico Dikenga Estilo StandBy com Hora e Data NTU */}
            {standbyClockType === 'analog' && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '32px',
                  flexWrap: 'wrap',
                  width: '100%',
                  padding: '10px 0'
                }}
              >
                {/* Mostrador Redondo Dikenga com Ponteiros Animados calculados com base no Tempo N'TU */}
                <div style={{ position: 'relative', width: '180px', height: '180px', pointerEvents: 'none' }}>
                  <svg viewBox="0 0 200 200" width="180" height="180" style={{ filter: 'drop-shadow(0 0 12px rgba(212, 175, 55, 0.35))', pointerEvents: 'none' }}>
                    <circle cx="100" cy="100" r="94" fill="#060606" stroke="var(--gold-secondary)" strokeWidth="2.5" />
                    <circle cx="100" cy="100" r="88" fill="none" stroke="var(--line-color)" strokeWidth="1" strokeDasharray="3 3" />

                    {/* Geometria Sagrada Saber: Kalunga e Mwamba */}
                    <line x1="100" y1="16" x2="100" y2="184" stroke="rgba(212, 175, 55, 0.35)" strokeWidth="1.2" />
                    <line x1="16" y1="100" x2="184" y2="100" stroke="rgba(212, 175, 55, 0.35)" strokeWidth="1.2" />

                    <text x="100" y="32" fill="var(--gold-primary)" fontSize="10" fontWeight="bold" textAnchor="middle">12 • TUKULA</text>
                    <text x="180" y="104" fill="var(--gold-primary)" fontSize="9" fontWeight="bold" textAnchor="end">LUVEMBA</text>
                    <text x="100" y="174" fill="var(--gold-primary)" fontSize="10" fontWeight="bold" textAnchor="middle">6 • MUSONI</text>
                    <text x="20" y="104" fill="var(--gold-primary)" fontSize="9" fontWeight="bold" textAnchor="start">KALA</text>

                    {/* Ponteiro das Horas Dikenga: Rotação calculada estritamente pelo Tempo N'TU (ciclo de 13 horas, de 0 a 12) */}
                    <line
                      x1="100"
                      y1="100"
                      x2="100"
                      y2="50"
                      stroke="var(--gold-primary)"
                      strokeWidth="4"
                      strokeLinecap="round"
                      transform={`rotate(${ntuHrDeg} 100 100)`}
                    />

                    {/* Ponteiro dos Minutos */}
                    <line
                      x1="100"
                      y1="100"
                      x2="100"
                      y2="34"
                      stroke="var(--gold-secondary)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      transform={`rotate(${minDeg} 100 100)`}
                    />

                    {/* Ponteiro dos Segundos */}
                    <line
                      x1="100"
                      y1="115"
                      x2="100"
                      y2="28"
                      stroke="#FCEEBA"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                      transform={`rotate(${secDeg} 100 100)`}
                    />

                    <circle cx="100" cy="100" r="5" fill="var(--gold-secondary)" stroke="#050505" strokeWidth="1.5" />
                  </svg>
                </div>

                {/* Painel Lateral Cósmico com Sincronização Total das mesmas variáveis da tela principal */}
                <div style={{ textAlign: 'left', minWidth: '190px' }}>
                  <div style={{ fontSize: '11px', color: 'var(--text-mins)', letterSpacing: '2px', textTransform: 'uppercase', fontWeight: 700 }}>
                    TEMPO CÓSMICO NTU
                  </div>
                  <div style={{ fontSize: '20px', fontWeight: 'bold', color: 'var(--gold-secondary)', margin: '4px 0 2px', lineHeight: 1.2 }}>
                    {ntuData.horaNtu}
                  </div>
                  <div style={{ fontSize: '15px', color: '#C5A059', fontWeight: 600, marginBottom: '4px' }}>
                    {ntuData.nomeNtu}
                  </div>
                  <div style={{ fontSize: '13px', color: 'var(--text-mins)', marginBottom: '8px' }}>
                    {String(min).padStart(2, '0')} minutos • {String(sec).padStart(2, '0')} segundos
                  </div>
                  <div style={{ fontSize: '13px', color: 'var(--date-color)', fontWeight: 600, borderTop: '1px solid var(--line-color)', paddingTop: '8px', lineHeight: 1.4 }}>
                    <div style={{ fontSize: '12px', color: 'var(--text-mins)' }}>NVULA {ntuData.nvula}</div>
                    <div style={{ fontSize: '14px', color: 'var(--gold-primary)', fontWeight: 700, margin: '2px 0' }}>{ntuData.luaKongo}</div>
                    <div style={{ fontSize: '13px', color: 'var(--date-color)' }}>{ntuData.jornadaOrdinal} JORNADA</div>
                    <div style={{ fontSize: '13px', color: 'var(--gold-secondary)', fontWeight: 700, letterSpacing: '1.5px', marginTop: '4px', textTransform: 'lowercase' }}>
                      {ntuData.diaSemanaLower}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Alternador de Estilos StandBy */}
            <div className="standby-switch-bar">
              <button
                className={`standby-tab-btn ${standbyClockType === 'digital' ? 'active' : ''}`}
                onClick={() => setStandbyClockType('digital')}
              >
                Digital Imperial
              </button>
              <button
                className={`standby-tab-btn ${standbyClockType === 'analog' ? 'active' : ''}`}
                onClick={() => setStandbyClockType('analog')}
              >
                Mostrador Dikenga
              </button>
            </div>

            {/* Créditos Obrigatórios no Modo StandBy */}
            <div style={{ fontSize: '9px', color: 'var(--credit-color)', textAlign: 'center', marginTop: '14px', lineHeight: 1.45 }}>
              <div>Baseado no conhecimento do N'tothila TadiDiambuisu Evô TadiDiantedimisi</div>
              <div style={{ marginTop: '2px', opacity: 0.9 }}>
                Desenvolvido por Príncipe Muinda Na'Yah com ajuda da OpenAi é do Gemini
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          MODAL DE WIDGETS PARA O ECRÃ PRINCIPAL DO TELEMÓVEL
          ==================================================================== */}
      {showWidgetModal && (
        <div className="widget-modal-overlay">
          <div className="widget-modal-content">
            <button
              className="standby-close-btn"
              onClick={() => setShowWidgetModal(false)}
            >
              ✕
            </button>

            <h2 style={{ fontSize: '17px', color: 'var(--gold-secondary)', fontWeight: 'bold', marginBottom: '6px' }}>
              WIDGETS NO ECRÃ PRINCIPAL
            </h2>
            <p style={{ fontSize: '12px', color: 'var(--text-mins)', marginBottom: '14px' }}>
              Exiba o tempo cósmico Kongo diretamente no ecrã de início do seu telemóvel.
            </p>

            {/* Seletor de Modelo de Widget */}
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginBottom: '14px' }}>
              <button
                className={`standby-tab-btn ${selectedWidgetType === '4x2' ? 'active' : ''}`}
                onClick={() => setSelectedWidgetType('4x2')}
              >
                Widget Panorâmico (4x2)
              </button>
              <button
                className={`standby-tab-btn ${selectedWidgetType === '2x2' ? 'active' : ''}`}
                onClick={() => setSelectedWidgetType('2x2')}
              >
                Widget Quadrado (2x2)
              </button>
            </div>

            {/* Pré-visualização do Widget 4x2 */}
            {selectedWidgetType === '4x2' && (
              <div className="widget-preview-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontSize: '11px', color: 'var(--gold-secondary)', fontWeight: 'bold', letterSpacing: '1px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <img src="./icon.png" alt="Ícone" style={{ width: '16px', height: '16px', borderRadius: '4px', verticalAlign: 'middle' }} />
                    RELÓGIO KONGO
                  </span>
                  <span style={{ fontSize: '10px', color: 'var(--text-mins)' }}>
                    ⚡ {batteryLevel !== null ? `${Math.round(batteryLevel * 100)}%` : '100%'}
                  </span>
                </div>

                <div style={{ fontSize: '28px', fontWeight: 'bold', color: 'var(--gold-primary)', lineHeight: 1 }}>
                  {digitalHh}:{digitalMm}
                </div>

                <div style={{ fontSize: '14px', fontWeight: 'bold', color: 'var(--gold-secondary)', margin: '6px 0 2px' }}>
                  {ntuData.horaNtu}
                </div>

                <div style={{ fontSize: '11px', color: 'var(--date-color)' }}>
                  {ntuData.dataNtu}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--gold-secondary)', fontWeight: 'bold', marginTop: '3px' }}>
                  {ntuData.diaSemanaUpper}
                </div>
              </div>
            )}

            {/* Pré-visualização do Widget 2x2 */}
            {selectedWidgetType === '2x2' && (
              <div className="widget-preview-card" style={{ maxWidth: '200px', margin: '12px auto', textAlign: 'center' }}>
                <div style={{ fontSize: '10px', color: 'var(--gold-secondary)', fontWeight: 'bold', marginBottom: '6px' }}>
                  R. KONGO • NVULA {ntuData.nvula}
                </div>
                <div style={{ fontSize: '24px', fontWeight: 'bold', color: 'var(--gold-primary)' }}>
                  {digitalHh}:{digitalMm}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--gold-secondary)', fontWeight: 'bold' }}>
                  {ntuData.hourNumber}ª HORA
                </div>
                <div style={{ fontSize: '9px', color: 'var(--gold-primary)', fontWeight: 'bold', marginTop: '4px' }}>
                  {ntuData.luaKongo}
                </div>
                <div style={{ fontSize: '9px', color: 'var(--date-color)', marginTop: '2px' }}>
                  {ntuData.jornadaOrdinal} JORNADA
                </div>
                <div style={{ fontSize: '9px', color: 'var(--gold-secondary)', fontWeight: 'bold', marginTop: '2px' }}>
                  {ntuData.diaSemanaUpper}
                </div>
              </div>
            )}

            {/* Ações e Instruções */}
            <div style={{ marginTop: '16px' }}>
              <button
                onClick={handleAddWidget}
                style={{
                  backgroundColor: '#D4AF37',
                  color: '#050505',
                  width: '100%',
                  padding: '12px',
                  borderRadius: '10px',
                  fontWeight: 'bold',
                  fontSize: '13px',
                  marginBottom: '10px'
                }}
              >
                📌 Adicionar Widget ao Ecrã Inicial
              </button>

              {widgetInstalledToast && (
                <div
                  style={{
                    background: 'rgba(212, 175, 55, 0.15)',
                    border: '1px solid var(--gold-secondary)',
                    borderRadius: '8px',
                    padding: '10px',
                    fontSize: '12px',
                    color: 'var(--gold-primary)',
                    marginBottom: '10px'
                  }}
                >
                  ✓ No Android: Toque sem soltar no seu ecrã inicial &gt; Escolha <strong>Widgets</strong> &gt; Selecione <strong>Relógio Kongo</strong>.
                </div>
              )}

              <p style={{ fontSize: '11px', color: 'var(--text-mins)', lineHeight: 1.4 }}>
                Ao instalar como aplicação ou gerar o APK final, o widget nativo de tempo cósmico fica permanentemente disponível no seletor de widgets do telemóvel.
              </p>

              {/* Créditos Obrigatórios no Modal de Widgets */}
              <div style={{ fontSize: '10px', color: 'var(--credit-color)', textAlign: 'center', marginTop: '14px', lineHeight: 1.45 }}>
                <div>Baseado no conhecimento do N'tothila TadiDiambuisu Evô TadiDiantedimisi</div>
                <div style={{ marginTop: '2px', opacity: 0.9 }}>
                  Desenvolvido por Príncipe Muinda Na'Yah com ajuda da OpenAi é do Gemini
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          MODAL DA GEOMETRIA SAGRADA SABER (DIKENGA DIA KONGO)
          ==================================================================== */}
      {showSacredGeometryModal && (
        <div className="widget-modal-overlay">
          <div className="widget-modal-content" style={{ maxWidth: '440px' }}>
            <button
              className="standby-close-btn"
              onClick={() => setShowSacredGeometryModal(false)}
            >
              ✕
            </button>

            <div style={{ textAlign: 'center', marginBottom: '12px' }}>
              <img
                src="./icon-192.png"
                alt="Emblema Sagrado Kongo"
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '16px',
                  border: '1.5px solid var(--gold-secondary)',
                  boxShadow: '0 4px 16px rgba(212, 175, 55, 0.35)',
                  display: 'inline-block'
                }}
              />
            </div>

            <h2 style={{ fontSize: '16px', color: 'var(--gold-secondary)', fontWeight: 'bold', marginBottom: '4px', letterSpacing: '1px' }}>
              GEOMETRIA SAGRADA • SABER
            </h2>
            <p style={{ fontSize: '12px', color: 'var(--text-mins)', marginBottom: '14px' }}>
              Cosmograma Dikenga Dia Kongo & Contagem Temporal N'TU (Ciclo de 0 a 12 Horas)
            </p>

            {/* Representação Gráfica Sacra do Cosmograma Saber */}
            <div style={{ margin: '0 auto 14px', maxWidth: '240px', pointerEvents: 'none' }}>
              <svg viewBox="0 0 240 240" width="100%" height="auto" style={{ filter: 'drop-shadow(0 0 16px rgba(212, 175, 55, 0.3))', pointerEvents: 'none' }}>
                {/* Círculo Cósmico Sagrado (Ndingi / Kalunga) */}
                <circle cx="120" cy="120" r="110" fill="var(--bg-color)" stroke="var(--gold-secondary)" strokeWidth="2.5" />
                <circle cx="120" cy="120" r="102" fill="none" stroke="var(--line-color)" strokeWidth="1" strokeDasharray="4 3" />
                <circle cx="120" cy="120" r="72" fill="none" stroke="rgba(212, 175, 55, 0.25)" strokeWidth="1" />

                {/* Eixo Kalunga (Horizontal) - Limiar entre Ku Nseke (físico) e Ku Mpemba (ancestral) */}
                <line x1="10" y1="120" x2="230" y2="120" stroke="var(--gold-secondary)" strokeWidth="2" strokeDasharray="6 3" />
                {/* Eixo Mwamba (Vertical) - Caminho do Poder Espiritual */}
                <line x1="120" y1="10" x2="120" y2="230" stroke="rgba(212, 175, 55, 0.4)" strokeWidth="1.5" />

                {/* Marcadores dos 4 Quadrantes Sagrados do Saber */}
                {/* 1. TUKULA (Zénite / 12h do ciclo N'TU / Meio-dia) */}
                <circle cx="120" cy="22" r="8" fill="#F0C63E" stroke="var(--bg-color)" strokeWidth="2" />
                <text x="120" y="42" fill="var(--gold-primary)" fontSize="10" fontWeight="bold" textAnchor="middle">TUKULA (12H / 6ª DIA)</text>

                {/* 2. LUVEMBA (Ocaso / 18h / 0ª Hora da Noite) */}
                <circle cx="218" cy="120" r="8" fill="#D4AF37" stroke="var(--bg-color)" strokeWidth="2" />
                <text x="175" y="136" fill="var(--gold-primary)" fontSize="9" fontWeight="bold" textAnchor="middle">LUVEMBA (0H N)</text>

                {/* 3. MUSONI (Nadir / 00h / 6ª Hora da Noite) */}
                <circle cx="120" cy="218" r="8" fill="#8A6508" stroke="var(--bg-color)" strokeWidth="2" />
                <text x="120" y="206" fill="var(--gold-primary)" fontSize="10" fontWeight="bold" textAnchor="middle">MUSONI (6ª NOITE)</text>

                {/* 4. KALA (Alvorada / 06h / 0ª Hora do Dia) */}
                <circle cx="22" cy="120" r="8" fill="#C5A059" stroke="var(--bg-color)" strokeWidth="2" />
                <text x="65" y="136" fill="var(--gold-primary)" fontSize="9" fontWeight="bold" textAnchor="middle">KALA (0H D)</text>

                {/* Espiral Sagrada de Concepção e Renascimento */}
                <path
                  d="M 120 120 C 135 105, 150 90, 160 120 C 170 150, 140 180, 100 170 C 60 160, 50 110, 80 80 C 105 55, 165 55, 190 95"
                  fill="none"
                  stroke="var(--gold-secondary)"
                  strokeWidth="1.5"
                  strokeDasharray="3 2"
                  opacity="0.8"
                />

                {/* Centro Sagrado (V-Cross / Ponto N'TU) */}
                <circle cx="120" cy="120" r="5" fill="var(--gold-primary)" stroke="var(--bg-color)" strokeWidth="1.5" />
              </svg>
            </div>

            {/* Explicação da Geometria Sagrada e Temporalidade */}
            <div style={{ textAlign: 'left', fontSize: '11px', color: 'var(--text-mins)', lineHeight: 1.5, background: 'rgba(212, 175, 55, 0.05)', padding: '12px', borderRadius: '8px', border: '1px solid var(--line-color)' }}>
              <div style={{ color: 'var(--gold-secondary)', fontWeight: 'bold', marginBottom: '4px' }}>
                ✦ A Contagem Temporal N'TU (0 a 12 Horas):
              </div>
              <p style={{ marginBottom: '8px' }}>
                O dia cósmico divide-se em dois ciclos de 0 a 12 horas: a <strong>Hora da Noite</strong> (iniciada às 18:00 no Luvemba) e a <strong>Hora do Dia</strong> (iniciada às 06:00 no Kala).
              </p>
              <div style={{ color: 'var(--gold-secondary)', fontWeight: 'bold', marginBottom: '4px' }}>
                ✦ O Ciclo Sagrado dos Dias da Semana:
              </div>
              <p>
                Apresentado logo abaixo da Lua e da jornada cósmica, segue a tradição ancestral do <strong>Primeiro Dia</strong> (Domingo) ao <strong>Sétimo Dia</strong> (Sábado).
              </p>
            </div>

            {/* Créditos Obrigatórios */}
            <div style={{ fontSize: '10px', color: 'var(--credit-color)', textAlign: 'center', marginTop: '16px', lineHeight: 1.5 }}>
              <div>Baseado no conhecimento do N'tothila TadiDiambuisu Evô TadiDiantedimisi</div>
              <div style={{ marginTop: '2px', opacity: 0.9 }}>
                Desenvolvido por Príncipe Muinda Na'Yah com ajuda da OpenAi é do Gemini
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          MODAL DO CALENDÁRIO MENSAL KONGO
          ==================================================================== */}
      <CalendarModal
        isOpen={showCalendarModal}
        onClose={() => setShowCalendarModal(false)}
        currentNvula={ntuData.nvula}
        currentLuaIndex0={ntuData.luaIndex0}
        currentJornada={ntuData.jornada}
        nowDate={nowDate}
      />

      {/* ====================================================================
          CAIXA DE DIÁLOGO FLUTUANTE 3D CUSTOMIZADA (#popupAlerta3D)
          Eliminação total de alert() nativo - Estilo 3D, Dourado & Ngueta!
          ==================================================================== */}
      {alertaKongoTexto && (
        <div className="popup-alerta-overlay" onClick={() => setAlertaKongoTexto(null)}>
          <div
            id="popupAlerta3D"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '8px' }}>
              <span style={{ fontSize: '18px', color: 'var(--text-gold)' }}>✦</span>
              <h3 style={{ margin: 0, fontSize: '16px', color: 'var(--text-gold)', letterSpacing: '1.5px', textTransform: 'uppercase', fontWeight: 800 }}>
                Relógio Kongo
              </h3>
              <span style={{ fontSize: '18px', color: 'var(--text-gold)' }}>✦</span>
            </div>

            <div className="popup-conteudo-texto" id="popupAlertaTexto">
              {alertaKongoTexto}
            </div>

            <div style={{ fontSize: '10px', color: 'var(--credit-color)', margin: '14px 0 18px', lineHeight: 1.45, borderTop: '1px solid rgba(212, 175, 55, 0.25)', paddingTop: '10px' }}>
              <div>Baseado no conhecimento do N'tothila TadiDiambuisu Evô TadiDiantedimisi</div>
              <div style={{ marginTop: '3px', opacity: 0.9 }}>
                Desenvolvido por Príncipe Muinda Na'Yah com ajuda da OpenAi é do Gemini
              </div>
            </div>

            <button className="popup-botao-ngueta" onClick={() => setAlertaKongoTexto(null)}>
              Ngueta! ✦
            </button>
          </div>
        </div>
      )}

      {/* ====================================================================
          PAINEL PRIVADO DE ADMINISTRADOR (ACESSO POR TRIPLO CLIQUE NO TÍTULO)
          ==================================================================== */}
      {showAdminPanel && (
        <div id="painelAdminModal" className="widget-modal-overlay" style={{ display: 'flex' }}>
          <div
            id="painelAdmin"
            className="widget-modal-content"
            style={{
              maxWidth: '460px',
              border: '2px solid var(--gold-primary)',
              boxShadow: '0 0 25px rgba(212, 175, 55, 0.35)',
              textAlign: 'left'
            }}
          >
            <button
              className="standby-close-btn"
              onClick={() => setShowAdminPanel(false)}
              title="Fechar Painel Privado"
            >
              ✕
            </button>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '8px', borderBottom: '1px solid rgba(212, 175, 55, 0.3)', paddingBottom: '10px' }}>
              <span style={{ fontSize: '18px' }}>🔒</span>
              <h3 style={{ margin: 0, color: 'var(--gold-secondary)', fontSize: '16px', letterSpacing: '1.5px', textAlign: 'center' }}>
                PAINEL DE CONTROLO PRIVADO
              </h3>
            </div>
            <p style={{ fontSize: '11px', color: 'var(--text-mins)', marginBottom: '16px', textAlign: 'center' }}>
              Métricas exclusivas em tempo real sincronizadas via Firebase Realtime Database.
            </p>

            <div
              className="dado-estatistica"
              style={{
                margin: '14px 0',
                fontSize: '15px',
                color: 'var(--gold-primary)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: 'rgba(212, 175, 55, 0.08)',
                padding: '12px 16px',
                borderRadius: '10px',
                border: '1px solid rgba(212, 175, 55, 0.25)'
              }}
            >
              <span>📊 Total de Acessos:</span>
              <strong id="contadorVisitas" style={{ fontSize: '20px', color: 'var(--gold-secondary)', fontVariantNumeric: 'tabular-nums' }}>
                {adminStats.visitas}
              </strong>
            </div>

            <div
              className="dado-estatistica"
              style={{
                margin: '14px 0',
                fontSize: '15px',
                color: 'var(--gold-primary)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: 'rgba(212, 175, 55, 0.08)',
                padding: '12px 16px',
                borderRadius: '10px',
                border: '1px solid rgba(212, 175, 55, 0.25)'
              }}
            >
              <span>📱 Instalações WebApp (PWA):</span>
              <strong id="contadorInstalacoes" style={{ fontSize: '20px', color: 'var(--gold-secondary)', fontVariantNumeric: 'tabular-nums' }}>
                {adminStats.instalacoes}
              </strong>
            </div>

            <div style={{ background: 'rgba(212, 175, 55, 0.06)', border: '1px solid var(--line-color)', borderRadius: '10px', padding: '12px', marginBottom: '16px', fontSize: '11px', color: 'var(--text-mins)', lineHeight: 1.5 }}>
              <div style={{ color: 'var(--gold-secondary)', fontWeight: 'bold', marginBottom: '4px' }}>
                📡 Estado da Conexão Firebase:
              </div>
              <div>• Projeto: <strong>muindanayah-relogio-kongo</strong></div>
              <div>• Realtime DB: <strong>muindanayah-relogio-kongo-default-rtdb.firebaseio.com</strong></div>
              <div>• Modo de Registo: Silencioso e assíncrono com tolerância offline.</div>
            </div>

            <div style={{ textAlign: 'center', marginTop: '15px' }}>
              <button
                className="botao-fechar"
                onClick={() => setShowAdminPanel(false)}
                style={{
                  backgroundColor: '#D4AF37',
                  color: '#050505',
                  width: '100%',
                  padding: '12px',
                  borderRadius: '8px',
                  fontWeight: 'bold',
                  fontSize: '14px',
                  margin: 0,
                  cursor: 'pointer'
                }}
              >
                Fechar Painel
              </button>
            </div>

            {/* Créditos Obrigatórios */}
            <div style={{ fontSize: '10px', color: 'var(--credit-color)', textAlign: 'center', marginTop: '14px', lineHeight: 1.45 }}>
              <div>Baseado no conhecimento do N'tothila TadiDiambuisu Evô TadiDiantedimisi</div>
              <div style={{ marginTop: '2px', opacity: 0.9 }}>
                Desenvolvido por Príncipe Muinda Na'Yah com ajuda da OpenAi é do Gemini
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
