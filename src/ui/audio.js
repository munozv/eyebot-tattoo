// Lightweight Web Audio API sci-fi HUD synthesizer (muted by default until user enables SFX)
let ctx = null;
let enabled = false;

export function isSfxEnabled() {
  return enabled;
}

export function toggleSfx() {
  enabled = !enabled;
  if (enabled) {
    playTone(620, 0.06, 'triangle', 0.04);
    setTimeout(() => playTone(920, 0.08, 'sine', 0.04), 60);
  }
  return enabled;
}

export function playClick() {
  if (!enabled) return;
  playTone(760, 0.05, 'triangle', 0.035);
}

export function playScan() {
  if (!enabled) return;
  playTone(420, 0.07, 'sine', 0.035);
  setTimeout(() => playTone(680, 0.08, 'sine', 0.035), 55);
  setTimeout(() => playTone(980, 0.11, 'triangle', 0.03), 120);
}

function playTone(freq, duration, type = 'sine', gainVal = 0.03) {
  try {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(gainVal, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Ignore audio errors
  }
}
