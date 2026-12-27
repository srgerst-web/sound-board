// The owner's side of the board: hear the recordings that came in, cleaned up, with the clearest one already picked.
// Nothing here changes a recording. The raw file stays as it is in Drive; the cleaning happens while you listen.
import { SLIDERS, startFor, toneFor, pack, unpack, change, pitches, autoPitch, TARGET } from './voice.js?v=3';
export const RATE = 48000, N = 1024, HOP = 256;
const FRAME = 960;
const db = v => 20 * Math.log10(v + 1e-9);

function levels(x) {
  const out = new Float32Array(Math.max(1, Math.floor(x.length / FRAME)));
  for (let i = 0; i < out.length; i++) { let s = 0; for (let j = i * FRAME, e = Math.min(j + FRAME, x.length); j < e; j++) s += x[j] * x[j]; out[i] = db(Math.sqrt(s / FRAME)); }
  return out;
}

// What can be measured. It cannot tell good acting from bad.
export function measure(x) {
  const l = levels(x), sorted = [...l].sort((a, b) => a - b), at = p => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
  const noise = Math.max(-90, at(0.1)), loud = at(0.95), gap = loud - noise, line = noise + Math.max(6, gap * 0.35);
  let first = l.findIndex(v => v > line), last = l.length - 1; while (last > 0 && l[last] <= line) last--;
  if (first < 0) { first = 0; last = l.length - 1; }
  let hot = 0; for (const v of x) if (Math.abs(v) > 0.985) hot++;
  const faults = []; let score = Math.min(gap, 45);
  if (loud < -50) { faults.push('almost silent'); score -= 100; }
  else if (loud < -35) { faults.push('quiet'); score -= -35 - loud; }
  if (hot / x.length > 0.0005) { faults.push('distorted'); score -= 15; }
  if (first < 2) { faults.push('start may be cut off'); score -= 10; }
  if (last > l.length - 3) { faults.push('end may be cut off'); score -= 8; }
  if (gap < 22) faults.push('noisy');
  // Words start and end softly. Reach out from the loud part to whatever still stands above the noise, across short gaps.
  const soft = noise + Math.min(6, gap * 0.2), reach = (i, way, most) => { let end = i; for (let k = 1, miss = 0; k <= most && miss < 6; k++) { const v = l[i + way * k]; if (v === undefined) break; if (v > soft) { end = i + way * k; miss = 0; } else miss++; } return end; };
  return { score, gap, noise, loud, from: reach(first, -1, 20) * FRAME, to: (reach(last, 1, 30) + 1) * FRAME, faults };
}

const COS = Float64Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N)), SIN = Float64Array.from({ length: N / 2 }, (_, i) => Math.sin(2 * Math.PI * i / N));
export const HANN = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
export function fft(re, im, back) {
  for (let i = 1, j = 0; i < N; i++) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= N; len <<= 1) for (let i = 0, half = len >> 1, step = N / len; i < N; i += len) for (let k = 0; k < half; k++) {
    const c = COS[k * step], s = back ? SIN[k * step] : -SIN[k * step], a = i + k, b = a + half, r = re[b] * c - im[b] * s, m = re[b] * s + im[b] * c;
    re[b] = re[a] - r; im[b] = im[a] - m; re[a] += r; im[a] += m;
  }
  if (back) for (let i = 0; i < N; i++) { re[i] /= N; im[i] /= N; }
}

// Learns the steady noise from the quietest moments and turns only that down.
export function denoise(x, gap) {
  const pad = new Float32Array(x.length + 2 * N); pad.set(x, N);
  const count = Math.floor((pad.length - N) / HOP) + 1, out = new Float32Array(pad.length), half = N / 2 + 1, energy = [];
  const re = new Float64Array(N), im = new Float64Array(N), power = new Float32Array(count * half);
  const load = f => { for (let i = 0; i < N; i++) { re[i] = pad[f * HOP + i] * HANN[i]; im[i] = 0; } fft(re, im); };
  for (let f = 0; f < count; f++) {
    load(f); let s = 0; for (let k = 0; k < half; k++) s += power[f * half + k] = re[k] * re[k] + im[k] * im[k];
    if (f >= 4 && f < count - 4) energy.push([s, f]);
  }
  energy.sort((a, b) => a[0] - b[0]);
  const quiet = energy.slice(0, Math.max(6, Math.floor(energy.length * 0.1))), noise = new Float64Array(half);
  for (const [, f] of quiet) for (let k = 0; k < half; k++) noise[k] += power[f * half + k] / quiet.length;
  // With no real pause in the take, the "quiet" moments are partly voice, so go easier.
  const least = gap > 15 ? 0.12 : 0.4, over = gap > 15 ? 1.6 : 1.2, near = new Float32Array(count * half), sum = new Float64Array(half + 1);
  // How far each spot stands above the noise, judged together with its neighbours. A single spot jumps about; a soft "s" or "f" fills a whole area.
  for (let f = 0; f < count; f++) {
    for (let k = 0; k < half; k++) sum[k + 1] = sum[k] + power[f * half + k] / (noise[k] + 1e-12);
    for (let k = 0; k < half; k++) { const w = 2 + (k >> 5), a = Math.max(0, k - w), b = Math.min(half, k + w + 1); near[f * half + k] = (sum[b] - sum[a]) / (b - a); }
  }
  const was = new Float64Array(half).fill(least);
  for (let f = 0; f < count; f++) {
    load(f); const row = i => Math.max(0, Math.min(count - 1, i)) * half, a = row(f - 1), b = row(f), c = row(f + 1);
    for (let k = 0; k < half; k++) {
      const above = 0.25 * near[a + k] + 0.5 * near[b + k] + 0.25 * near[c + k], want = Math.max(least, 1 - over / (above + 1e-9));
      was[k] += (want > was[k] ? 0.8 : 0.2) * (want - was[k]); re[k] *= was[k]; im[k] *= was[k]; if (k && k < N / 2) { re[N - k] *= was[k]; im[N - k] *= was[k]; }
    }
    fft(re, im, true);
    for (let i = 0; i < N; i++) out[f * HOP + i] += re[i] * HANN[i] / 1.5;
  }
  return out.slice(N, N + x.length);
}

// How loud the talking is, in dB. Pauses do not count, and neither does rumble, so every line can be set to the same strength.
export function loudness(x) {
  const y = new Float32Array(x.length); let a = 0, p = 0;
  for (let i = 0; i < x.length; i++) { a = 0.985 * (a + x[i] - p); p = x[i]; y[i] = a; }
  const l = levels(y); let top = -200, s = 0, n = 0; for (const v of l) top = Math.max(top, v);
  for (const v of l) if (v > top - 25) { s += 10 ** (v / 10); n++; }
  return 10 * Math.log10(s / n + 1e-12);
}

// Turns down only the short peaks, a moment before they arrive, instead of making the whole line quieter for them.
export function limit(parts, most = 0.89) {
  const B = 48, count = Math.ceil(parts[0].length / B), need = new Float32Array(count).fill(1), wide = 5;
  for (const d of parts) for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > most) { const b = Math.floor(i / B); need[b] = Math.min(need[b], most / v); } }
  const low = need.map((_, i) => { let m = 1; for (let j = Math.max(0, i - wide - 1); j <= Math.min(count - 1, i + wide + 1); j++) m = Math.min(m, need[j]); return m; });
  for (let i = 1; i < count; i++) low[i] = Math.min(low[i], low[i - 1] + 0.02);
  const g = low.map((_, i) => { let s = 0; for (let j = -wide; j <= wide; j++) s += low[Math.max(0, Math.min(count - 1, i + j))]; return s / (2 * wide + 1); });
  for (const d of parts) for (let i = 0; i < d.length; i++) { const p = i / B - 0.5, b = Math.floor(p), a = g[Math.max(0, b)], c = g[Math.min(count - 1, b + 1)]; d[i] = Math.max(-most, Math.min(most, d[i] * (a + (c - a) * (p - b)))); }
}

function level(x, target) {
  const y = Float32Array.from(x), gain = 10 ** (Math.min(45, target - loudness(x)) / 20);
  for (let i = 0; i < y.length; i++) y[i] *= gain;
  limit([y]); return y;
}

// A big stone room: a few clear bounces off the near rock, then a tail that thickens, and loses its highs before its lows.
let cave = null;
function caveEcho(ctx) {
  const long = 105600;
  if (!cave) {
    let seed = 7; const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    cave = [0, 1].map(() => {
      const d = new Float32Array(long); let a = 0, b = 0, soft = 0, slow = 0, all = 0;
      for (let i = 0; i < long; i++) {
        const t = i / RATE, r = dice() * 2 - 1; a += 0.33 * (r - a); b += 0.06 * (a - b);
        d[i] = t < 0.02 ? 0 : Math.min(1, (t - 0.02) / 0.07) * (2.2 * b * Math.exp(-t * 3.6) + (a - b) * Math.exp(-t * 5.2) + 0.25 * (r - a) * Math.exp(-t * 12));
      }
      for (let n = 0; n < 12; n++) { const t = 0.011 + 0.085 * ((n + dice()) / 12) ** 1.4, at = Math.round(t * RATE), s = (dice() < 0.5 ? -1 : 1) * 0.05 / (t + 0.012); for (let i = 0; i < 40; i++) d[at + i] += s * (1 - Math.cos(2 * Math.PI * i / 40)) / 6; }
      for (let i = 0; i < long; i++) { slow += 0.022 * (d[i] - slow); soft += 0.6 * (d[i] - slow - soft); d[i] = soft; all += soft * soft; }
      return d.map(v => v / Math.sqrt(all));
    });
  }
  const b = ctx.createBuffer(2, long, RATE); cave.forEach((d, c) => b.copyToChannel(d, c)); return b;
}

// how: 'clean' or 'cave'. tone belongs to the character: chest, middle, bite, air, breath.
export async function finish(raw, m, how, v = { pitch: 1, size: 1, rough: 0, haunt: 0, far: 0 }, tone = [0, 0, 0, 0, 0]) {
  const from = Math.max(0, m.from - 0.06 * RATE), to = Math.min(raw.length, m.to + 0.12 * RATE);
  const x = level(change(level(denoise(raw, m.gap).slice(from, to), -20), v, tone[4]), -20), fadeIn = 0.01 * RATE, fadeOut = Math.min(0.08 * RATE, x.length);
  for (let i = 0; i < fadeIn && i < x.length; i++) x[i] *= i / fadeIn;
  for (let i = 0; i < fadeOut; i++) x[x.length - 1 - i] *= i / fadeOut;
  const ctx = new OfflineAudioContext(how === 'cave' ? 2 : 1, x.length + (how === 'cave' ? 105600 : 0), RATE);
  const buf = ctx.createBuffer(1, x.length, RATE); buf.copyToChannel(x, 0);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = (type, f, gain = 0, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.gain.value = gain; n.Q.value = q; return n; };
  const press = ctx.createDynamicsCompressor(); press.threshold.value = -22; press.ratio.value = 2.5; press.attack.value = 0.005; press.release.value = 0.15;
  let end = src;
  for (const n of [filter('highpass', 75 + 170 * v.far), filter('peaking', 280, -2), filter('lowshelf', 220, tone[0]), filter('peaking', 750, tone[1]), filter('peaking', 3000, 1.5 + tone[2] - 2 * v.far), filter('highshelf', 6000, tone[3] - 5 * v.far), press, filter('lowpass', 18000 * (0.17 ** v.far))]) end = end.connect(n);
  // Far away is mostly this: less of the voice itself, more of the room.
  const near = ctx.createGain(); near.gain.value = how === 'cave' ? 1 - 0.65 * v.far : 1; end.connect(near).connect(ctx.destination);
  if (how === 'cave') { const room = ctx.createConvolver(); room.normalize = false; room.buffer = caveEcho(ctx); const wet = ctx.createGain(); wet.gain.value = 0.14 + 0.42 * v.far; end.connect(room).connect(wet).connect(ctx.destination); }
  src.start();
  const done = await ctx.startRendering(), parts = Array.from({ length: done.numberOfChannels }, (_, c) => done.getChannelData(c));
  // Every line ends up equally loud. Only distance makes it quieter, always by the same amount.
  const gain = 10 ** ((-20 - 5 * v.far - loudness(parts[0].subarray(0, x.length))) / 20);
  for (const d of parts) for (let i = 0; i < d.length; i++) d[i] *= gain;
  limit(parts); return done;
}

// A file carries "Name 123456": the name for the credits and the number of that phone. Older ones carry only "voice 1234".
// An old one gets a name only when the same phone has sent exactly one name since. Nothing is guessed.
export function nameTakes(takes) {
  const names = {}, phones = {};
  for (const t of takes) { const [, name, number] = /^(.*\S) (\d{4,6})$/.exec(t.who) || [null, t.who, '']; t.phone = number; t.name = name === 'voice' ? '' : name; if (t.name && number) (names[number] ??= new Set()).add(t.name); }
  for (const t of takes) { if (!t.name && names[t.phone]?.size === 1) t.name = [...names[t.phone]][0]; if (t.name) (phones[t.name] ??= new Set()).add(t.phone); }
  for (const t of takes) t.who = !t.name ? t.who : phones[t.name].size > 1 && t.phone ? t.name + ' (' + t.phone + ')' : t.name;
  return takes;
}

export function start({ code, api, el, bar }) {
  let takes = [], picks = {}, how = 'cave', now = null, ctx = null, source = null, playing = null, running = 0, turn = 0;
  let lastPlay = null, saving = null, ready = false;
  const waiting = [], heard = new Map(), get = q => fetch(api + '?code=' + encodeURIComponent(code) + q).then(r => r.json());
  const stop = () => { turn++; try { source?.stop(); } catch {} source = null; if (playing) playing.textContent = 'Play'; playing = null; };

  // A few at a time, so Google does not refuse.
  const queue = job => new Promise((yes, no) => { waiting.push(() => job().then(yes, no)); next(); });
  function next() { while (running < 4 && waiting.length) { running++; waiting.shift()().finally(() => { running--; next(); }); } }
  const hear = id => {
    if (!heard.has(id)) heard.set(id, queue(async () => {
      const r = await get('&take=' + encodeURIComponent(id)); if (!r.ok) throw new Error('take');
      const b = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(Uint8Array.from(atob(r.audio), c => c.charCodeAt(0)).buffer), x = new Float32Array(b.length);
      for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] += d[i] / b.numberOfChannels; }
      return { raw: x, m: measure(x), hz: pitches(x), made: {} };
    }).catch(() => { heard.delete(id); return null; }));
    return heard.get(id);
  };

  async function play(id, button, say) {
    const same = playing === button; stop(); if (same) return;
    ctx ??= new AudioContext(); ctx.resume();
    lastPlay = [id, button, say];
    const mine = turn; playing = button; button.textContent = 'Stop';
    const t = await hear(id); if (mine !== turn) return;
    if (!t) { stop(); say('Could not open that take. Try again.'); return; }
    let buf;
    if (how === 'raw') { buf = ctx.createBuffer(1, t.raw.length, RATE); buf.copyToChannel(t.raw, 0); }
    else { const part = now, by = await autoFor(part, id), base = voiceOf(part.id), v = { ...base, pitch: Math.max(0.78, Math.min(1.25, base.pitch * by)), size: base.size * by ** 0.4 }; if (mine !== turn) return; const key = how + ' ' + pack(v); if (t.made.key !== key) t.made = { key, buf: finish(t.raw, t.m, how, v, toneFor(part.id)) }; buf = await t.made.buf; }
    if (mine !== turn) return;
    source = ctx.createBufferSource(); source.buffer = buf; source.connect(ctx.destination);
    source.onended = () => { if (mine === turn) stop(); };
    source.start();
  }

  function rack(box, id) {
    box.querySelector('.rack')?.remove();
    const mine = takes.filter(t => t.line === id); if (!mine.length) return;
    const rack = el('div', 'rack'), row = el('div', 'row'), msg = el('p', 'msg'), main = el('button', 'send', 'Play'), auto = el('button', '', 'Pick for me');
    const list = el('div', 'row'), count = {}, say = t => { msg.textContent = t; };
    msg.setAttribute('role', 'status');
    let best = null, results = [];
    const label = t => t.label, chosen = () => mine.find(t => t.id === picks[id]) || best;
    for (const t of mine) { count[t.who] = (count[t.who] || 0) + 1; t.label = t.who + ', take ' + count[t.who]; }
    const buttons = mine.map(t => { const b = el('button', 'take', label(t)); b.addEventListener('click', () => pick(t)); return b; });
    const paint = () => {
      const c = chosen(), own = mine.some(t => t.id === picks[id]);
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', mine[i] === c)); auto.hidden = !own || mine.length < 2; main.disabled = !c;
      if (!c) return;
      const f = results[mine.indexOf(c)]?.m.faults || [];
      say((own ? 'Your pick: ' : mine.length > 1 ? 'Clearest: ' : 'Only take: ') + label(c) + (f.length ? ' (' + f.join(', ') + ')' : '') + '.');
    };
    const save = async take => { const old = picks[id]; if (take) picks[id] = take; else delete picks[id]; paint();
      try { const r = await fetch(api, { method: 'POST', body: JSON.stringify({ code, action: 'pick', line: id, take: take || '' }) }).then(r => r.json()); if (!r.ok) throw 0; }
      catch { if (old) picks[id] = old; else delete picks[id]; paint(); say('Could not save your pick. Try again.'); } };
    const pick = t => { if (picks[id] !== t.id) save(t.id); if (playing) stop(); play(t.id, main, say); };
    main.addEventListener('click', () => play(chosen().id, main, say)); auto.addEventListener('click', () => { stop(); save(null); });
    row.append(main, auto); list.append(...buttons); list.hidden = mine.length < 2;
    rack.append(el('p', 'dim', mine.length === 1 ? '1 recording came in' : mine.length + ' recordings came in'), list, row, msg); box.append(rack);
    paint(); if (!chosen()) say('Listening to them...');
    Promise.all(mine.map(t => hear(t.id))).then(r => { results = r; best = mine.reduce((a, t, i) => r[i] && (!a || r[i].m.score > r[mine.indexOf(a)].m.score) ? t : a, null); if (!chosen()) say('Could not open these. Press Check for new.'); else paint(); });
  }

  const modes = [['cave', 'In the cave'], ['clean', 'Clean'], ['raw', 'As recorded']].map(([id, words]) => { const b = el('button', 'take', words); b.setAttribute('aria-pressed', id === how); b.addEventListener('click', () => { stop(); how = id; modes.forEach(m => m.setAttribute('aria-pressed', m === b)); }); return b; });
  const fresh = el('button', '', 'Check for new'), note = el('p', 'msg'), row = el('div', 'row');
  const voice = el('div', 'voice');
  note.setAttribute('role', 'status'); row.append(...modes, fresh); bar.replaceChildren(el('p', 'dim', 'How the recordings sound when you press Play:'), row, note, voice); bar.hidden = false;
  // Voice settings are kept beside the picks, under the name "voice <character>".
  const voiceOf = id => unpack(picks['voice ' + id]) || startFor(id);
  const auto = el('p', 'dim');
  const byWho = async (part, who) => (await Promise.all(takes.filter(t => t.who === who && part.lines.some(l => l.id === t.line)).map(t => hear(t.id)))).flatMap(t => t ? t.hz : []);
  const autoFor = async (part, id) => autoPitch(part.id, await byWho(part, takes.find(t => t.id === id).who));
  async function tellAuto() {
    const part = now; auto.textContent = '';
    if (!TARGET[part.id]) { auto.textContent = 'This is a crowd, so everybody keeps their own pitch.'; return; }
    const whos = [...new Set(takes.filter(t => part.lines.some(l => l.id === t.line)).map(t => t.who))]; if (!whos.length) return;
    const said = await Promise.all(whos.map(async w => { const p = Math.round((autoPitch(part.id, await byWho(part, w)) - 1) * 100); return w + (p ? ' ' + Math.abs(p) + '% ' + (p < 0 ? 'deeper' : 'higher') : ' as is'); }));
    if (now === part) auto.textContent = 'Set by itself: ' + said.join(', ') + '. The first slider goes on top of that.';
  }
  function sliders() {
    if (!now) return;
    const id = now.id, v = voiceOf(id), key = 'voice ' + id, said = el('p', 'msg'), back = el('button', '', 'Back to my starting point');
    said.setAttribute('role', 'status');
    const keep = words => {
      if (words) picks[key] = words; else delete picks[key];
      clearTimeout(saving); said.textContent = 'Saving...';
      saving = setTimeout(async () => {
        try { const r = await fetch(api, { method: 'POST', body: JSON.stringify({ code, action: 'pick', line: key, take: words }) }).then(r => r.json()); if (!r.ok) throw 0; said.textContent = 'Saved.'; }
        catch { said.textContent = 'Could not save. Move a slider to try again.'; }
      }, 600);
    };
    const rows = SLIDERS.map(([name, low, high, min, max]) => {
      const l = el('label', 'slide'), i = el('input'); i.type = 'range'; i.min = min; i.max = max; i.step = 0.01; i.value = v[name];
      i.setAttribute('aria-label', low + ' to ' + high);
      i.addEventListener('change', () => { v[name] = Number(i.value); keep(pack(v)); again(); });
      l.append(el('span', '', low), i, el('span', '', high)); return l;
    });
    back.addEventListener('click', () => { keep(''); sliders(); again(); });
    const again = () => { if (how === 'raw') { modes[0].click(); } if (lastPlay) { const p = lastPlay; stop(); play(...p); } };
    const under = el('div', 'row'); under.append(back);
    voice.replaceChildren(el('h3', '', 'Voice: ' + now.title), el('p', 'dim', 'Play a line first. Then move a slider, and it plays again with the change.'), ...rows, under, said, auto); tellAuto();
  }
  async function load() {
    fresh.disabled = true; note.textContent = 'Looking for recordings...';
    try { const r = await get('&takes=1'); if (!r.ok) throw 0; takes = nameTakes(r.takes); picks = r.picks; ready = true; sliders(); draw(); }
    catch { note.textContent = 'Could not get the recordings. Press Check for new.'; }
    fresh.disabled = false;
  }
  function draw() {
    stop(); if (!now || !ready) return;
    const n = now.lines.reduce((s, l) => s + takes.filter(t => t.line === l.id).length, 0);
    note.textContent = n + (n === 1 ? ' recording' : ' recordings') + ' for ' + now.title + ', ' + takes.length + ' in all.';
    now.lines.forEach((l, i) => rack(now.box[i], l.id));
  }
  fresh.addEventListener('click', load); load();
  return { show(part) { now = part; lastPlay = null; sliders(); draw(); }, stop };
}
