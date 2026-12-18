// Soft Web Audio API sound effects for kid-friendly quiz feedback (no external audio URLs).

let sharedAudioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(freq, startOffsetSec, durationSec, volume = 0.06, type = 'sine') {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/**
 * Play a gentle, cheerful two-note ascending chime on a correct answer.
 * @param {boolean} enabled
 */
export function playCorrectSound(enabled = true) {
  if (!enabled) return;
  try {
    playTone(523.25, 0, 0.14, 0.06, 'sine');     // C5
    playTone(659.25, 0.09, 0.22, 0.07, 'sine');  // E5
  } catch {
    // Ignore audio context restrictions
  }
}

/**
 * Play a soft, gentle muted tone on a wrong answer.
 * @param {boolean} enabled
 */
export function playWrongSound(enabled = true) {
  if (!enabled) return;
  try {
    playTone(261.63, 0, 0.14, 0.05, 'triangle'); // C4
    playTone(220.0, 0.1, 0.2, 0.045, 'triangle'); // A3
  } catch {
    // Ignore audio context restrictions
  }
}
