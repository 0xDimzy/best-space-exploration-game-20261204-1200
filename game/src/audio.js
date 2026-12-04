// Ember Reach — all sound is synthesised with WebAudio: no audio files, no
// network, nothing to load. Each cue is one short oscillator phrase.

let ctx = null;
let muted = false;

function audio() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

// Unlock the context on the first gesture the browser allows.
export function unlockAudio() {
  const ac = audio();
  if (ac && ac.state === 'suspended') void ac.resume();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function blip(freqFrom, freqTo, seconds, type, gainValue, delay = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t0 + seconds);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(gainValue, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.05);
}

export function playThrust() {
  blip(90, 70, 0.12, 'sawtooth', 0.03);
}

export function playScan() {
  blip(520, 940, 0.28, 'sine', 0.09);
  blip(780, 1560, 0.22, 'sine', 0.05, 0.08);
}

export function playDock() {
  blip(330, 330, 0.1, 'triangle', 0.1);
  blip(495, 495, 0.14, 'triangle', 0.1, 0.1);
  blip(660, 660, 0.2, 'triangle', 0.1, 0.22);
}

export function playDiscovery() {
  blip(440, 440, 0.12, 'sine', 0.09);
  blip(554, 554, 0.12, 'sine', 0.09, 0.11);
  blip(659, 659, 0.12, 'sine', 0.09, 0.22);
  blip(880, 880, 0.26, 'sine', 0.09, 0.33);
}

export function playWin() {
  [523, 659, 784, 1047].forEach((f, i) => blip(f, f, 0.3, 'triangle', 0.09, i * 0.16));
}

export function playLose() {
  blip(392, 196, 0.7, 'sawtooth', 0.06);
}

export function playRefuel() {
  blip(220, 440, 0.3, 'sine', 0.06);
}

export function playDenied() {
  blip(160, 110, 0.18, 'square', 0.05);
}
