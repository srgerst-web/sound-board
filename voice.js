// Small changes to a real voice: pitch, size of the throat, roughness, a second voice underneath, distance.
import { fft, N, HOP, HANN, RATE } from './takes.js';

// Where each character starts. Pitch is on top of the automatic pitch below. First numbers from Tools/voices/README.md.
export const SLIDERS = [
  ['pitch', 'Deeper', 'Higher', 0.82, 1.18, 1], ['size', 'Bigger', 'Smaller', 0.82, 1.18, 1],
  ['rough', 'Smooth', 'Rough', 0, 1, 0], ['haunt', 'Alive', 'Haunted', 0, 1, 0], ['far', 'Close', 'Far away', 0, 1, 0]];
const START = {
  helias: [1, 1.03, 0, 0, 0], keeper: [1, 0.96, 0.15, 0, 0.1], guards: [1, 1, 0.3, 0, 0.3], far: [1, 1, 0, 0, 0.8],
  raised: [0.95, 0.94, 0.1, 0.45, 0.1], dark: [1, 1, 0, 0, 0.45], jailer: [1, 0.9, 0.2, 0.1, 0], others: [1, 1, 0, 0, 0.15] };
const named = a => Object.fromEntries(SLIDERS.map((s, i) => [s[0], a[i]]));
export const startFor = id => named(START[id] || [1, 1, 0, 0, 0]);
export const pack = v => SLIDERS.map(s => +v[s[0]].toFixed(3)).join(' ');
export function unpack(words) {
  const a = String(words || '').split(' ').map(Number);
  return a.length === SLIDERS.length && a.every((n, i) => n >= SLIDERS[i][3] && n <= SLIDERS[i][4]) ? named(a) : null;
}

// Makes the sound longer or shorter without touching the pitch, by overlapping pieces where they line up best.
function stretch(x, by) {
  const W = 1440, H = 720, S = 480, count = Math.ceil(x.length * by / H) + 1, out = new Float32Array(count * H + W), at = i => i >= 0 && i < x.length ? x[i] : 0;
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

// Moves the shape of the voice (the throat) without moving its pitch. by > 1 is a smaller person.
function throat(x, by) {
  const pad = new Float32Array(x.length + 2 * N); pad.set(x, N);
  const out = new Float32Array(pad.length), half = N / 2, re = new Float64Array(N), im = new Float64Array(N), a = new Float64Array(N), b = new Float64Array(N);
  for (let p = 0; p + N <= pad.length; p += HOP) {
    for (let i = 0; i < N; i++) { re[i] = pad[p + i] * HANN[i]; im[i] = 0; }
    fft(re, im);
    for (let k = 0; k < N; k++) { a[k] = Math.log(Math.hypot(re[k], im[k]) + 1e-6); b[k] = 0; }
    fft(a, b, true); for (let q = 170; q <= N - 170; q++) a[q] = 0; b.fill(0); fft(a, b);
    for (let k = 0; k <= half; k++) {
      const w = Math.min(half - 1, k / by), i = Math.floor(w), g = Math.exp(Math.max(-2.3, Math.min(2.3, a[i] + (a[i + 1] - a[i]) * (w - i) - a[k])));
      re[k] *= g; im[k] *= g; if (k && k < half) { re[N - k] *= g; im[N - k] *= g; }
    }
    fft(re, im, true); for (let i = 0; i < N; i++) out[p + i] += re[i] * HANN[i] / 1.5;
  }
  return out.slice(N, N + x.length);
}

export function shift(x, pitch, size) {
  let y = x;
  if (Math.abs(pitch - 1) > 0.004) {
    const long = stretch(x, pitch); y = new Float32Array(x.length);
    for (let i = 0; i < y.length; i++) { const p = i * pitch, j = Math.floor(p); y[i] = (long[j] || 0) + ((long[j + 1] || 0) - (long[j] || 0)) * (p - j); }
  }
  // Playing it faster also moved the throat by the same amount, so take that back out here.
  return Math.abs(size / pitch - 1) > 0.004 ? throat(y, size / pitch) : y;
}

function growl(x, much) {
  if (!much) return x;
  let slow = 0, seed = 11, turn = 0; const out = new Float32Array(x.length), drive = 1 + 5 * much;
  for (let i = 0; i < x.length; i++) {
    seed = (seed * 16807) % 2147483647; slow += 0.004 * ((seed / 1073741823.5 - 1) * 8 - slow); turn += 2 * Math.PI * (52 + 18 * slow) / RATE;
    const shake = 1 - 0.45 * much * (0.5 + 0.5 * Math.sin(turn));
    out[i] = ((1 - 0.6 * much) * x[i] + 0.6 * much * Math.tanh(x[i] * drive * 2) / drive) * shake;
  }
  return out;
}

export function change(x, v) {
  const y = growl(shift(x, v.pitch, v.size), v.rough);
  if (!v.haunt) return y;
  const low = shift(x, v.pitch * 0.72, v.size * 0.82), late = Math.round(0.02 * RATE), out = Float32Array.from(y); let a = 0, b = 0;
  for (let i = 0; i + late < out.length; i++) { a += 0.16 * (low[i] - a); b += 0.16 * (a - b); out[i + late] += 0.8 * v.haunt * b; }
  return out;
}

// How deep each single character talks, in Hz. Crowds have none: there, everybody sounding different is the point.
export const TARGET = { helias: 125, keeper: 100, jailer: 85 };

// The pitch of every voiced moment in a take, in Hz. Whispers give an empty list.
export function pitches(x) {
  const y = new Float32Array(Math.floor(x.length / 6)), out = [], W = 400; let top = 0;
  for (let i = 0; i < y.length; i++) { let s = 0; for (let j = 0; j < 6; j++) s += x[i * 6 + j]; y[i] = s / 6; }
  const frames = []; for (let p = 0; p + W + 116 < y.length; p += 200) { let e = 0; for (let i = 0; i < W; i++) e += y[p + i] ** 2; frames.push([p, e]); top = Math.max(top, e); }
  for (const [p, e] of frames) {
    if (e < top * 0.02 || e < 0.004) continue;
    const c = new Float32Array(117); let best = 0;
    for (let l = 20; l <= 115; l++) { let s = 0, z = 0; for (let i = 0; i < W; i++) { s += y[p + i] * y[p + i + l]; z += y[p + i + l] ** 2; } c[l] = s / Math.sqrt(e * z + 1e-9); best = Math.max(best, c[l]); }
    if (best < 0.6) continue;
    for (let l = 21; l <= 114; l++) if (c[l] >= best * 0.92 && c[l] >= c[l - 1] && c[l] >= c[l + 1]) { out.push(8000 / l); break; }
  }
  return out;
}

// How far to move a person toward a character. All their takes together, so a shout stays higher than a whisper.
export function autoPitch(id, all) {
  if (!TARGET[id] || all.length < 12) return 1;
  const normal = [...all].sort((a, b) => a - b)[Math.floor(all.length / 2)];
  return Math.max(0.85, Math.min(1.15, TARGET[id] / normal));
}
