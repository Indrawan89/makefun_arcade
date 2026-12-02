// Tiny WebAudio synth: every sound is generated, no audio files, no network.
// The context is created lazily on the first user gesture; headless runs and
// screenshot staging simply never initialise it and stay silent.
let ctx = null;
let enabled = true;

export function initAudio() {
  if (ctx || !enabled) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

export function setAudioEnabled(v) {
  enabled = v;
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || !enabled) return;
  try {
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur);
  } catch {
    // Audio is decoration; never break the game.
  }
}

function noiseBurst(dur, vol, lowpass) {
  if (!ctx || !enabled) return;
  try {
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t0);
  } catch {
    // Audio is decoration; never break the game.
  }
}

export const sfx = {
  shoot() { tone(880, 0.09, 'square', 0.08, 320); },
  boom() { noiseBurst(0.28, 0.22, 900); tone(140, 0.25, 'sine', 0.18, 40); },
  pickup(combo) { const base = 520 + Math.min(combo, 5) * 90; tone(base, 0.1, 'sine', 0.14); setTimeout(() => tone(base * 1.5, 0.12, 'sine', 0.12), 55); },
  graze() { tone(1320, 0.06, 'triangle', 0.1, 1760); },
  hurt() { noiseBurst(0.4, 0.25, 600); tone(220, 0.4, 'sawtooth', 0.14, 55); },
  wave() { tone(392, 0.12, 'triangle', 0.12); setTimeout(() => tone(523, 0.12, 'triangle', 0.12), 110); setTimeout(() => tone(659, 0.2, 'triangle', 0.12), 220); },
  over() { tone(392, 0.3, 'triangle', 0.14, 370); setTimeout(() => tone(311, 0.3, 'triangle', 0.14, 290), 280); setTimeout(() => tone(233, 0.6, 'triangle', 0.14, 110), 560); },
  click() { tone(660, 0.05, 'sine', 0.08); },
};
