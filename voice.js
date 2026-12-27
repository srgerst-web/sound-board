// Small changes to a real voice: pitch, size of the throat, roughness, something dead underneath, distance.
import { fft, N, HOP, HANN, RATE } from './takes.js?v=3';

// Where each character starts. Pitch is on top of the automatic pitch below. First numbers from Tools/voices/README.md.
export const SLIDERS = [
  ['pitch', 'Deeper', 'Higher', 0.82, 1.18, 1], ['size', 'Bigger', 'Smaller', 0.82, 1.18, 1],
  ['rough', 'Smooth', 'Rough', 0, 1, 0], ['haunt', 'Alive', 'Haunted', 0, 1, 0], ['far', 'Close', 'Far away', 0, 1, 0]];
const START = {
  helias: [1, 1.03, 0.1, 0, 0], keeper: [1, 0.95, 0.2, 0, 0.1], guards: [1, 1, 0.4, 0, 0.25], far: [1, 1, 0, 0, 0.8],
  raised: [0.92, 0.92, 0.4, 0.6, 0.15], dark: [1, 1.02, 0, 0, 0.4], jailer: [1, 0.88, 0.3, 0.15, 0], others: [1, 1, 0, 0, 0.15] };
// The tone that belongs to a character, whatever the sliders say. In dB: chest, middle, bite, air. Then breath, 0 to 1.
const TONE = {
  helias: [-2, 0, 2, 3, 0.25], keeper: [1.5, -1, 1.5, -3, 0], guards: [-3, 4, 3, -3, 0], far: [0, 0, 0, 0, 0],
  raised: [1, -4, 1, -4, 0.3], dark: [-1, 2, -2.5, -4, 0.4], jailer: [3, -3, 3, 1, 0], others: [0, 0, 0, 0, 0] };
export const toneFor = id => TONE[id] || [0, 0, 0, 0, 0];
const named = a => Object.fromEntries(SLIDERS.map((s, i) => [s[0], a[i]]));
export const startFor = id => named(START[id] || [1, 1, 0, 0, 0]);
export const pack = v => SLIDERS.map(s => +v[s[0]].toFixed(3)).join(' ');
export function unpack(words) {
  const a = String(words || '').split(' ').map(Number);
  return a.length === SLIDERS.length && a.every((n, i) => n >= SLIDERS[i][3] && n <= SLIDERS[i][4]) ? named(a) : null;
}

// The pitch along a take, in Hz, one number every 25 ms. 0 where there is no clear tone: whispers, breath, silence.
const STEP = 1200;
function track(x) {
  const y = new Float32Array(Math.floor(x.length / 6)), W = 400; let top = 0;
  for (let i = 0; i < y.length; i++) { let s = 0; for (let j = 0; j < 6; j++) s += x[i * 6 + j]; y[i] = s / 6; }
  const frames = []; for (let p = 0; p + W + 116 < y.length; p += 200) { let e = 0; for (let i = 0; i < W; i++) e += y[p + i] ** 2; frames.push([p, e]); top = Math.max(top, e); }
  return frames.map(([p, e]) => {
    if (e < top * 0.02 || e < 0.004) return 0;
    const c = new Float32Array(117); let best = 0;
    for (let l = 20; l <= 115; l++) { let s = 0, z = 0; for (let i = 0; i < W; i++) { s += y[p + i] * y[p + i + l]; z += y[p + i + l] ** 2; } c[l] = s / Math.sqrt(e * z + 1e-9); best = Math.max(best, c[l]); }
    if (best < 0.6) return 0;
    for (let l = 21; l <= 114; l++) if (c[l] >= best * 0.92 && c[l] >= c[l - 1] && c[l] >= c[l + 1]) return 8000 / l;
    return 0;
  });
}
export const pitches = x => track(x).filter(Boolean);
const middle = a => [...a].sort((p, q) => p - q)[Math.floor(a.length / 2)];

// Makes the sound longer or shorter without touching the pitch, by overlapping pieces where they line up best.
function stretch(x, by) {
  const W = 1920, H = 960, S = 640, count = Math.ceil(x.length * by / H) + 1, out = new Float32Array(count * H + W), at = i => i >= 0 && i < x.length ? x[i] : 0;
  let from = 0;
  for (let f = 0; f < count; f++) {
    const want = Math.round(f * H / by); let best = want;
    if (f) {
      const next = from + H, match = o => { let s = 0, e = 1e-6; for (let i = 0; i < W; i += 4) { const v = at(want + o + i); s += v * at(next + i); e += v * v; } return s / Math.sqrt(e); };
      let top = -Infinity, off = 0;
      for (let o = -S; o <= S; o += 6) { const m = match(o); if (m > top) { top = m; off = o; } }
      for (let o = off - 5, mid = off; o <= mid + 5; o++) { const m = match(o); if (m > top) { top = m; off = o; } }
      best = want + off;
    }
    for (let i = 0; i < W; i++) out[f * H + i] += at(best + i) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / W));
    from = best;
  }
  return out;
}

// Goes through a sound in small overlapping pieces. job(re, im, shape) may change them; shape is the throat, without the pitch, as a log.
function pieces(x, hz, job) {
  // The throat is the slow part of the spectrum. Where "slow" ends depends on how high this person talks.
  const cut = Math.round(Math.max(90, Math.min(200, 0.75 * RATE / (hz || 140))));
  const pad = new Float32Array(x.length + 2 * N); pad.set(x, N);
  const out = new Float32Array(pad.length), re = new Float64Array(N), im = new Float64Array(N), a = new Float64Array(N), b = new Float64Array(N);
  for (let p = 0; p + N <= pad.length; p += HOP) {
    for (let i = 0; i < N; i++) { re[i] = pad[p + i] * HANN[i]; im[i] = 0; }
    fft(re, im);
    for (let k = 0; k < N; k++) { a[k] = Math.log(Math.hypot(re[k], im[k]) + 1e-6); b[k] = 0; }
    const size = Float64Array.from(a);
    fft(a, b, true);
    for (let q = 1; q <= N / 2; q++) { const w = q <= cut * 0.8 ? 1 : q >= cut * 1.2 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * (q - cut * 0.8) / (cut * 0.4)); a[q] *= w; if (q < N / 2) a[N - q] *= w; }
    b.fill(0); fft(a, b);
    job(re, im, a, size);
    for (let k = 1; k < N / 2; k++) { re[N - k] = re[k]; im[N - k] = -im[k]; }
    im[0] = im[N / 2] = 0;
    fft(re, im, true); for (let i = 0; i < N; i++) out[p + i] += re[i] * HANN[i] / 1.5;
  }
  return out.slice(N, N + x.length);
}

// Moves the shape of the voice (the throat) without moving its pitch. by > 1 is a smaller person.
const throat = (x, by, hz) => pieces(x, hz, (re, im, shape, size) => {
  for (let k = 0; k <= N / 2; k++) {
    const w = Math.min(N / 2 - 1, k / by), i = Math.floor(w), g = Math.exp(Math.max(-2.3, Math.min(2.3, shape[i] + (shape[i + 1] - shape[i]) * (w - i) - shape[k])));
    re[k] *= g; im[k] *= g;
  }
});

// The same words by the same person with no voice in it, only breath: the throat stays, the tone goes.
function whisper(x, hz) {
  let seed = 5; const slow = new Float64Array(N / 2 + 1);
  const y = pieces(x, hz, (re, im, shape) => {
    for (let k = 0; k <= N / 2; k++) {
      const f = k * RATE / N, tilt = Math.min(1, (f / 900) ** 1.5) * (f > 7000 ? 7000 / f : 1), want = Math.exp(shape[k]) * tilt;
      slow[k] += (want > slow[k] ? 0.6 : 0.09) * (want - slow[k]);
      seed = (seed * 16807) % 2147483647; const t = 2 * Math.PI * seed / 2147483647; re[k] = slow[k] * Math.cos(t); im[k] = slow[k] * Math.sin(t);
    }
  });
  return matched(y, x);
}

const power = x => { let s = 0; for (const v of x) s += v * v; return s / (x.length || 1); };
// Gives y the same strength as x.
function matched(y, x) { const g = Math.sqrt(power(x) / (power(y) + 1e-12)); return y.map(v => v * g); }

export function shift(x, pitch, size, hz) {
  let y = x;
  if (Math.abs(pitch - 1) > 0.004) {
    const long = stretch(x, pitch), at = i => long[i] || 0; y = new Float32Array(x.length);
    for (let i = 0; i < y.length; i++) {
      const p = i * pitch, j = Math.floor(p), t = p - j, a = at(j - 1), b = at(j), c = at(j + 1), d = at(j + 2);
      y[i] = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    }
  }
  // Playing it faster also moved the throat by the same amount, so take that back out here.
  return Math.abs(size / pitch - 1) > 0.004 ? throat(y, size / pitch, (hz || 140) * pitch) : y;
}

// A rough throat: every second beat of the vocal cords comes out weaker, a little unevenly, with some breath through it.
// It follows the pitch of the voice, so it stays part of the voice. The lowest part is left alone and keeps its weight.
function growl(x, much) {
  if (!much) return x;
  const hz = track(x), out = new Float32Array(x.length), usual = middle(hz.filter(Boolean)) || 120; let seed = 11, turn = 0, deep = 0.8, off = 1, now = usual, on = 0, low = 0, low2 = 0, loud = 0, n1 = 0, n2 = 0;
  const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < x.length; i++) {
    const f = hz[Math.min(hz.length - 1, Math.max(0, Math.round(i / STEP - 1)))] || 0;
    if (f) now += 0.002 * (f - now); on += 0.0008 * ((f ? 1 : 0) - on);
    turn += now / 2 * off / RATE; if (turn >= 1) { turn -= 1; deep = 0.55 + 0.45 * dice(); off = 0.94 + 0.12 * dice(); }
    low += 0.03 * (x[i] - low); low2 += 0.03 * (low - low2);
    const high = x[i] - low2, beat = (0.5 - 0.5 * Math.cos(2 * Math.PI * turn)) ** 2, held = high * (1 - 0.8 * much * deep * on * beat);
    loud += 0.004 * (Math.abs(high) - loud); const r = dice() * 2 - 1; n1 += 0.45 * (r - n1); n2 += 0.12 * (n1 - n2);
    const edge = Math.tanh(held * (1 + 3 * much)) / (1 + 1.5 * much);
    out[i] = low2 + held + 0.5 * much * (edge - held) + 0.9 * much * loud * (n1 - n2) * (0.4 + 0.6 * (1 - beat));
  }
  return matched(out, x);
}

// breath: how much air is in the voice, part of the character.
export function change(x, v, breath = 0) {
  const hz = middle(pitches(x)) || 0, y = growl(shift(x, v.pitch, v.size, hz), v.rough), air = 0.35 * breath + 0.55 * v.haunt;
  if (!air) return y;
  // Haunted: the voice itself steps back, its own breath hangs on after the words, and the same voice an octave down lies under it.
  const out = y.map(s => s * (1 - 0.25 * v.haunt)), ghost = whisper(y, hz * v.pitch); for (let i = 0; i < out.length; i++) out[i] += air * ghost[i];
  if (v.haunt) { const under = shift(x, v.pitch * 0.5, v.size * 0.85, hz); let a = 0, b = 0; for (let i = 0; i < out.length; i++) { a += 0.12 * (under[i] - a); b += 0.12 * (a - b); out[i] += 0.6 * v.haunt * b; } }
  return out;
}

// How deep each single character talks, in Hz. Crowds have none: there, everybody sounding different is the point.
export const TARGET = { helias: 125, keeper: 100, jailer: 85 };

// How far to move a person toward a character. All their takes together, so a shout stays higher than a whisper.
export function autoPitch(id, all) {
  if (!TARGET[id] || all.length < 12) return 1;
  return Math.max(0.85, Math.min(1.15, TARGET[id] / middle(all)));
}
