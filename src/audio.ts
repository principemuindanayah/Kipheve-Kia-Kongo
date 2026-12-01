// Web Audio API - Alerta Sonoro Harmónico Sagrado de 432 Hz
// Reproduz um tom subtil, suave e meditativo de 432Hz (Frequência Harmónica Cósmica)
// sem necessidade de ficheiros de áudio externos, respeitando as políticas do navegador.

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!audioContext) {
    audioContext = new AudioCtx();
  }
  return audioContext;
}

// Desbloqueia o contexto de áudio na primeira interação do utilizador (política de autoplay dos navegadores)
export function initAudioOnUserInteraction(): void {
  if (typeof window === 'undefined') return;
  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    window.removeEventListener('click', unlock);
    window.removeEventListener('touchstart', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('click', unlock, { passive: true });
  window.addEventListener('touchstart', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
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

    if (ctx.state === 'suspended') {
      ctx.resume().then(() => playChimeNodes(ctx)).catch(() => {});
    } else {
      playChimeNodes(ctx);
    }
  } catch (err) {
    console.warn('[Relógio Kongo] Áudio 432Hz não pôde ser reproduzido:', err);
  }
}

function playChimeNodes(ctx: AudioContext): void {
  const now = ctx.currentTime;
  const duration = 2.2; // Duração curta, suave e discreta sem sobressaltos

  // Master Gain com envelope suave (fade in e fade out orgânicos)
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0.0001, now);
  masterGain.gain.linearRampToValueAtTime(0.09, now + 0.09); // Ataque suave e discreto em 90ms
  masterGain.gain.exponentialRampToValueAtTime(0.0001, now + duration); // Fade out subtil e harmónico

  // Filtro passa-baixo para calor acústico basalto/ouro
  const lowPass = ctx.createBiquadFilter();
  lowPass.type = 'lowpass';
  lowPass.frequency.setValueAtTime(1400, now);
  lowPass.frequency.exponentialRampToValueAtTime(500, now + duration);

  masterGain.connect(lowPass);
  lowPass.connect(ctx.destination);

  // 1. Oscilador Fundamental Sagrado: 432 Hz (Onda Senoidal Pura)
  const oscFundamental = ctx.createOscillator();
  oscFundamental.type = 'sine';
  oscFundamental.frequency.setValueAtTime(432, now);

  const gainFundamental = ctx.createGain();
  gainFundamental.gain.setValueAtTime(0.85, now);
  oscFundamental.connect(gainFundamental);
  gainFundamental.connect(masterGain);

  // 2. Oscilador Sub-harmónico: 216 Hz (Profundidade e solidez)
  const oscSub = ctx.createOscillator();
  oscSub.type = 'sine';
  oscSub.frequency.setValueAtTime(216, now);

  const gainSub = ctx.createGain();
  gainSub.gain.setValueAtTime(0.25, now);
  oscSub.connect(gainSub);
  gainSub.connect(masterGain);

  // 3. Oscilador Oitava Cósmica: 864 Hz (Brilho dourado ancestral)
  const oscHarmonic = ctx.createOscillator();
  oscHarmonic.type = 'sine';
  oscHarmonic.frequency.setValueAtTime(864, now);

  const gainHarmonic = ctx.createGain();
  gainHarmonic.gain.setValueAtTime(0.12, now);
  oscHarmonic.connect(gainHarmonic);
  gainHarmonic.connect(masterGain);

  // Iniciar e finalizar os osciladores
  oscFundamental.start(now);
  oscSub.start(now);
  oscHarmonic.start(now);

  oscFundamental.stop(now + duration);
  oscSub.stop(now + duration);
  oscHarmonic.stop(now + duration);
}
