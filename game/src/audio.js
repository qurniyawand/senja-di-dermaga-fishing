// audio.js — tiny WebAudio synth for Senja di Dermaga. No audio files, no network.
// One job: every sound the game makes, generated from oscillators and noise.

let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startSeaAmbience();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, dur, type = "sine", vol = 0.25, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, vol, filterFreq, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

// Gentle looping surf: filtered noise swelling on a slow LFO.
function startSeaAmbience() {
  const len = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { last = last * 0.98 + (Math.random() * 2 - 1) * 0.02; data[i] = last * 3; }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 420;
  const gain = ctx.createGain();
  gain.gain.value = 0.1;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.05;
  lfo.connect(lfoGain).connect(gain.gain);
  src.connect(filter).connect(gain).connect(master);
  src.start();
  lfo.start();
}

export const sfx = {
  castCharge(power) { tone(180 + power * 3.2, 0.08, "triangle", 0.06); },
  castRelease() { noiseBurst(0.35, 0.18, 2400); tone(700, 0.3, "sine", 0.08, 240); },
  splash(big = false) { noiseBurst(big ? 0.5 : 0.28, big ? 0.4 : 0.22, 900); tone(320, 0.22, "sine", 0.1, 120); },
  nibble() { tone(880, 0.07, "sine", 0.12); tone(880, 0.07, "sine", 0.1, null, 0.1); },
  bite() { tone(1320, 0.16, "square", 0.14); tone(1760, 0.22, "square", 0.12, null, 0.09); },
  hook() { noiseBurst(0.18, 0.3, 1600); tone(520, 0.2, "triangle", 0.22, 980); },
  reelTick() { tone(1500 + Math.random() * 500, 0.03, "square", 0.045); },
  surgeWarn() { tone(220, 0.28, "sawtooth", 0.16, 160); },
  snap() { noiseBurst(0.22, 0.45, 3200); tone(1400, 0.35, "sawtooth", 0.2, 90); },
  escape() { tone(600, 0.5, "sine", 0.16, 180); noiseBurst(0.4, 0.2, 700, 0.05); },
  catchJingle(rare = false) {
    const notes = rare ? [523, 659, 784, 1047, 1319] : [523, 659, 784, 1047];
    notes.forEach((n, i) => tone(n, 0.34, "triangle", 0.22, null, i * 0.11));
    noiseBurst(0.45, 0.25, 1000);
  },
  coin() { tone(1568, 0.12, "square", 0.1); tone(2093, 0.24, "square", 0.1, null, 0.07); },
  buy() { tone(784, 0.14, "triangle", 0.2); tone(1175, 0.26, "triangle", 0.2, null, 0.1); },
  deny() { tone(196, 0.25, "square", 0.12, 147); },
  uiClick() { tone(990, 0.06, "sine", 0.1); },
  dayEnd() { [392, 330, 262, 392].forEach((n, i) => tone(n, 0.5, "triangle", 0.18, null, i * 0.22)); },
};
