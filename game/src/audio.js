// Synthesized festival audio: engine hum, pentatonic plucks, item chimes.
// No assets; everything is WebAudio oscillators started on first input.

let ctx = null, engine = null, engineGain = null, musicTimer = 0, noteStep = 0;
const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
const TUNE = [0, 2, 4, 3, 2, 1, 2, 4, 5, 4, 3, 2, 1, 2, 0, -1];

export function startAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engine = ctx.createOscillator(); engine.type = 'sawtooth';
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 620;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
  } catch { ctx = null; }
}

export function engineSound(speedRatio, boosting, dt) {
  if (!ctx) return;
  engine.frequency.value = 55 + speedRatio * 165 + (boosting ? 42 : 0);
  engineGain.gain.value += ((speedRatio > 0.02 ? 0.028 : 0) - engineGain.gain.value) * Math.min(1, dt * 6);
  musicTimer -= dt;
  if (musicTimer <= 0) {
    musicTimer = 0.34;
    const n = TUNE[noteStep++ % TUNE.length];
    if (n >= 0) pluck(SCALE[n], 0.045);
    if (noteStep % 8 === 0) pluck(SCALE[0] / 2, 0.06);
  }
}

function pluck(freq, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'triangle'; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
  o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.55);
}

export function sfx(kind) {
  if (!ctx) return;
  const now = ctx.currentTime;
  const tone = (freq, dur, vol, type = 'square', slide = 0) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, now);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g).connect(ctx.destination); o.start(now); o.stop(now + dur);
  };
  if (kind === 'count') tone(440, 0.16, 0.09);
  if (kind === 'go') tone(880, 0.45, 0.12);
  if (kind === 'pickup') { tone(880, 0.1, 0.07, 'triangle'); setTimeout(() => tone(1318, 0.14, 0.07, 'triangle'), 70); }
  if (kind === 'boost') tone(300, 0.5, 0.08, 'sawtooth', 700);
  if (kind === 'hit') tone(220, 0.45, 0.11, 'square', -150);
  if (kind === 'blocked') tone(660, 0.25, 0.09, 'triangle', 330);
  if (kind === 'lap') { tone(784, 0.14, 0.09, 'triangle'); setTimeout(() => tone(1046, 0.22, 0.09, 'triangle'), 110); }
  if (kind === 'finish') [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.4, 0.1, 'triangle'), i * 150));
}
