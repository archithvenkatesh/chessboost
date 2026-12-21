/**
 * Small synthesised sounds (Web Audio, no files): move, capture, correct, wrong.
 * Off when Preferences > Sounds is off, and silent until the page has had a user gesture.
 */
import { get } from '../core/store.js';

let ac = null;
const ctx = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; } return ac; };

function tone(a, { f = 440, f2 = f, t = .08, type = 'sine', vol = .2, at = 0 }) {
  const o = a.createOscillator(), g = a.createGain(), t0 = a.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(f2, t0 + t);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + t);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + t + .02);
}
function knock(a, vol, len) {
  const n = Math.floor(a.sampleRate * len), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 6);
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  f.type = 'lowpass'; f.frequency.value = 1800; g.gain.value = vol;
  s.buffer = b; s.connect(f).connect(g).connect(a.destination); s.start();
}

export function play(kind) {
  if (get().settings.sounds === false || !navigator.userActivation?.hasBeenActive) return;
  const a = ctx(); if (!a) return;
  if (a.state === 'suspended') a.resume();
  if (kind === 'move') { knock(a, .55, .05); tone(a, { f: 220, f2: 140, t: .05, vol: .05 }); }
  if (kind === 'capture') { knock(a, .8, .08); tone(a, { f: 180, f2: 90, t: .08, vol: .09 }); }
  if (kind === 'good') { tone(a, { f: 660, t: .09, vol: .08 }); tone(a, { f: 990, t: .14, vol: .07, at: .07 }); }
  if (kind === 'bad') { tone(a, { f: 200, f2: 150, t: .18, type: 'triangle', vol: .1 }); }
}
