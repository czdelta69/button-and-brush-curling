// Small synthesized rink sounds: stone rumble, granite clicks, brush hiss,
// and a soft chime when an end is scored. No audio files, all WebAudio.
let ctx = null;
let rumbleGain = null;
let brushGain = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  rumbleGain = loopedNoise(220, 0.0);
  brushGain = loopedNoise(2600, 0.0);
}

function loopedNoise(freq, level) {
  const len = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.04 * white) / 1.04;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.7;
  const gain = ctx.createGain(); gain.gain.value = level;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start();
  return gain;
}

export function setSlideSound(speed, sweeping) {
  if (!ctx) return;
  const t = ctx.currentTime;
  rumbleGain.gain.setTargetAtTime(Math.min(0.16, speed / 2600), t, 0.08);
  brushGain.gain.setTargetAtTime(sweeping && speed > 30 ? 0.05 : 0.0, t, 0.05);
}

export function stoneClick(strength) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1900 + strength * 900, t);
  osc.frequency.exponentialRampToValueAtTime(720, t + 0.07);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.05 + strength * 0.16, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.12);
}

export function releaseThump() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(150, t);
  osc.frequency.exponentialRampToValueAtTime(64, t + 0.16);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.14, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + 0.22);
}

export function endChime(won) {
  if (!ctx) return;
  const notes = won ? [523.25, 659.25, 783.99] : [392.0, 329.63, 261.63];
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.14;
    const osc = ctx.createOscillator();
    osc.type = 'sine'; osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.09, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + 0.6);
  });
}
