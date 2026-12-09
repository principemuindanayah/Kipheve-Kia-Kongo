// Web Audio API - Alerta Sonoro Harmónico Sagrado de 432 Hz
// Reproduz um tom subtil, suave e meditativo de 432Hz (Frequência Harmónica Cósmica)
// sem necessidade de ficheiros de áudio externos, respeitando as políticas do navegador.

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioContext) {
      audioContext = new AudioCtx();
    }
    return audioContext;
  } catch {
    return null;
  }
}

// Desbloqueia o contexto de áudio na primeira interação do utilizador (política de autoplay dos navegadores, incluindo iOS Safari)
export function initAudioOnUserInteraction(): void {
  try {
    if (typeof window === 'undefined') return;
    const unlock = () => {
      try {
        const ctx = getAudioContext();
        if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
          ctx.resume().catch(() => {});
        }
      } catch {
        // Ignora bloqueios de áudio em dispositivos restritos
      } finally {
        try {
          window.removeEventListener('click', unlock);
          window.removeEventListener('touchstart', unlock);
          window.removeEventListener('keydown', unlock);
        } catch {
          // Silencia
        }
      }
    };
    window.addEventListener('click', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  } catch {
    // Nunca bloqueia o arranque
  }
}

/**
 * Toca o Tom Sagrado de 432 Hz com envelope harmónico suave (estilo sino ancestral / taça tibetana).
 * Frequência principal: 432 Hz
 * Sobretons suaves: 864 Hz (oitava harmónica) e 216 Hz (sub-harmónico reconfortante)
 */
export function play432HzSacredChime(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      ctx
        .resume()
        .then(() => {
          try {
            playChimeNodes(ctx);
          } catch {
            // Silencia
          }
        })
        .catch(() => {});
    } else {
      playChimeNodes(ctx);
    }
  } catch {
    // Silencia se o áudio for bloqueado no dispositivo
  }
}

function playChimeNodes(ctx: AudioContext): void {
  try {
    const now = ctx.currentTime;
    const duration = 2.2;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(0.09, now + 0.09);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    const lowPass = ctx.createBiquadFilter();
    lowPass.type = 'lowpass';
    lowPass.frequency.setValueAtTime(1400, now);
    lowPass.frequency.exponentialRampToValueAtTime(500, now + duration);

    masterGain.connect(lowPass);
    lowPass.connect(ctx.destination);

    // 1. Oscilador Fundamental Sagrado: 432 Hz
    const oscFundamental = ctx.createOscillator();
    oscFundamental.type = 'sine';
    oscFundamental.frequency.setValueAtTime(432, now);

    const gainFundamental = ctx.createGain();
    gainFundamental.gain.setValueAtTime(0.85, now);
    oscFundamental.connect(gainFundamental);
    gainFundamental.connect(masterGain);

    // 2. Oscilador Sub-harmónico: 216 Hz
    const oscSub = ctx.createOscillator();
    oscSub.type = 'sine';
    oscSub.frequency.setValueAtTime(216, now);

    const gainSub = ctx.createGain();
    gainSub.gain.setValueAtTime(0.25, now);
    oscSub.connect(gainSub);
    gainSub.connect(masterGain);

    // 3. Oscilador Oitava Cósmica: 864 Hz
    const oscHarmonic = ctx.createOscillator();
    oscHarmonic.type = 'sine';
    oscHarmonic.frequency.setValueAtTime(864, now);

    const gainHarmonic = ctx.createGain();
    gainHarmonic.gain.setValueAtTime(0.12, now);
    oscHarmonic.connect(gainHarmonic);
    gainHarmonic.connect(masterGain);

    oscFundamental.start(now);
    oscSub.start(now);
    oscHarmonic.start(now);

    oscFundamental.stop(now + duration);
    oscSub.stop(now + duration);
    oscHarmonic.stop(now + duration);
  } catch {
    // Nunca propaga erros de Web Audio API
  }
}
