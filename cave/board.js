import { connect } from './store.js?v=12271649'; import { whereIs } from './where.js?v=12271649'; import { readLook } from './look.js?v=12271649';
const $ = s => document.querySelector(s), make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const PILES = [['new', 'New', 'No new ideas right now. They show up here by themselves.'], ['passed', 'Accepted', 'Nothing accepted yet.'], ['game', 'In the game', 'Nothing here yet. Press "It is in the game" on an accepted idea when it is.'], ['later', 'Maybe later', 'Nothing set aside.'], ['nah', 'Nah', 'Nothing here.']];
const DO = { passed: ['Pass', 'Accepted'], later: ['Maybe later', 'Set aside for later'], nah: ['Nah', 'Not this one. The friend is not told'], new: ['Back to new', 'Back to new'], game: ['It is in the game', 'Marked as in the game'] };
const NEXT = { new: ['passed', 'later', 'nah'], passed: ['game', 'new'], game: ['passed'], later: ['passed', 'nah', 'new'], nah: ['passed', 'later', 'new'] };
const trouble = t => { $('#trouble').hidden = !t; $('#trouble').textContent = t || ''; }; let store = null, ideas = [], round = -1, pile = 'new', editing = null, busy = false, last = null; const cards = new Map();
const [list, look] = await Promise.all([fetch('data/list.json?v=12271649').then(r => r.json()), readLook()]);
try { store = await connect('owner'); } catch (e) { console.warn(e); } if (!store) trouble('This page needs your own secret link. Open the Gameboard with the link marked "Only for you" in your Sheet.');
function draw(canvas, at) {
  const W = 148, H = 196, s = 2, c = canvas.getContext('2d'); canvas.width = W * s; canvas.height = H * s; c.scale(s, s); const rooms = list.order.filter(o => o[0] === 0).map(o => o[1]), xs = rooms.flatMap(r => [r[0] - r[3], r[0] + r[3]]), zs = rooms.flatMap(r => [r[2] - r[3], r[2] + r[3]]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(0, ...zs), z1 = Math.max(...zs), k = Math.min((W - 14) / (x1 - x0), (H - 14) / (z1 - z0)), X = x => W / 2 + (x - (x0 + x1) / 2) * k, Y = z => H / 2 - (z - (z0 + z1) / 2) * k;
  const tone = a => { const h = look.colours[look.areas[a].colour], m = Math.max(...h); return `rgb(${h.map(v => Math.round(150 * (0.42 + 0.58 * v / m))).join()})`; }; c.lineCap = 'round'; for (const [kind, w] of list.order) if (kind === 1) for (let i = 3; i < w.p.length; i += 3) { c.lineWidth = Math.max(2, w.s[i - 3] * 2 * k); c.strokeStyle = tone(w.s[i - 1]); c.beginPath(); c.moveTo(X(w.p[i - 3]), Y(w.p[i - 1])); c.lineTo(X(w.p[i]), Y(w.p[i + 2])); c.stroke(); } for (const r of rooms) { c.fillStyle = tone(r[5]); c.beginPath(); c.arc(X(r[0]), Y(r[2]), r[3] * k, 0, 7); c.fill(); }
  c.beginPath(); c.arc(X(at[0]), Y(at[2]), 6.5, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#100e0d'; c.stroke();
}
const said = i => i.edited || i.words, who = i => i.by || 'Somebody without a name', day = w => new Date(w).toLocaleString('en', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }), how = i => i.from === 'map' ? 'placed on the map' : 'placed on foot';

function card(i) {
  const e = make('article'), text = make('div', 'text'), c = make('canvas'); c.setAttribute('aria-label', whereIs(list, i.at).text); draw(c, i.at); e.append(c, text);
  if (editing === i.id) {
    const box = make('div', 'edit'), t = make('textarea'), r = make('div', 'row'), save = make('button', 'main', 'Save'), no = make('button', '', 'Cancel'); t.maxLength = 300; t.value = said(i); t.setAttribute('aria-label', 'Your wording'); box.append(t, r); r.append(save, no); text.append(make('p', 'first', 'Their own words are kept.'), box); save.onclick = () => word(i, t.value); no.onclick = () => { editing = null; show(true); };
    if (i.edited) { const b = make('button', 'quiet', 'Use their words'); b.onclick = () => word(i, ''); r.append(b); } setTimeout(() => t.focus()); return e;
  }
  text.append(make('p', 'words', said(i))); if (i.edited) text.append(make('p', 'first', 'Their words: ' + i.words)); text.append(make('p', 'about', `${who(i)}, ${day(i.when)}`), make('p', 'about', `${whereIs(list, i.at).text}, ${how(i)}`));
  const r = make('div', 'row'); for (const s of NEXT[i.state]) { const b = make('button', s === NEXT[i.state][0] ? 'main' : '', i.state === 'game' ? 'Not in the game yet' : DO[s][0]); b.onclick = () => judge(i, s); r.append(b); }
  const go = make('button', 'quiet', 'Take me there'), w = make('button', 'quiet', 'Reword'); go.onclick = () => visit(i); w.onclick = () => { editing = i.id; show(true); }; r.append(go, w); (innerWidth <= 560 ? e : text).append(r); return e;
}
function show(all = false) {
  const nav = $('nav'); nav.textContent = ''; for (const [k, name] of PILES) { const b = make('button', '', name), n = ideas.filter(i => i.state === k).length; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', k === pile); if (n) b.append(make('b', '', n)); b.onclick = () => { pile = k; editing = null; $('#out').hidden = true; show(true); }; nav.append(b); }
  const here = ideas.filter(i => i.state === pile).sort((a, b) => a.when < b.when ? 1 : -1), box = $('#cards'); for (const [id, c] of cards) if (!here.some(i => i.id === id)) { c.e.remove(); cards.delete(id); }
  let at = null; for (const i of here) { const key = JSON.stringify(i) + (editing === i.id), was = cards.get(i.id); let e = was?.e; if (!was || was.key !== key && (editing !== i.id || !was.key.endsWith('true'))) { e = card(i); was?.e.replaceWith(e); cards.set(i.id, { e, key }); } const want = at ? at.nextSibling : box.firstChild; if (want !== e) box.insertBefore(e, want); at = e; }
$('#none').hidden = here.length > 0 || round < 0; $('#none').textContent = PILES.find(p => p[0] === pile)[2]; $('#tools').hidden = pile !== 'passed' || !here.length; const n = ideas.filter(i => i.state === 'new').length; document.title = (n ? `(${n}) ` : '') + 'Gameboard';
}
let moves = 0;
async function load() {
  if (!store || busy) return; busy = true; const then = moves; try { const r = await store.ask('board', { round }); if (moves !== then) { busy = false; return load(); } if (r.ok) { trouble(''); if (!r.same) { ideas = r.ideas; round = r.round; show(); } } else trouble(r.error === 'link' ? 'This link does not open the Gameboard. Use the one marked "Only for you" in your Sheet.' : 'The Gameboard is busy. It tries again by itself.'); } catch { trouble('No connection. It tries again by itself.'); } busy = false;
}
async function tell(seen, action, more, now) {
  const i = ideas.find(q => q.id === seen.id) || seen;
  const was = { ...i }; moves++; Object.assign(i, now); show(); let r; try { r = await store.ask(action, { id: i.id, turn: seen.turn, ...more }); } catch { r = { ok: false }; } moves++; if (r.ok) { trouble(''); return true; }
  Object.assign(i, was); show(); round = -1; while (busy) await new Promise(q => setTimeout(q, 100)); await load(); trouble(r.error === 'changed' ? 'The friend changed this idea just now. Read it again first.' : r.error === 'gone' ? 'The friend took this idea back.' : 'That was not saved. Try again.'); return false;
}
async function judge(i, state) { const from = i.state, id = i.id; $('#undo').hidden = true; if (await tell(i, 'judge', { state }, { state })) offer(DO[state][1], () => { const n = ideas.find(q => q.id === id); return n && tell(n, 'judge', { state: from }, { state: from }); }); }
async function word(i, words) { const from = i.edited, id = i.id, w = words.replace(/\s+/g, ' ').trim(); editing = null; show(true); if (await tell(i, 'reword', { words: w }, { edited: w === i.words ? '' : w })) offer(w ? 'Your wording is saved' : 'Back to their words', () => { const n = ideas.find(q => q.id === id); return n && tell(n, 'reword', { words: from }, { edited: from }); }); }
let fade = 0; function offer(text, back) { const u = $('#undo'); u.querySelector('span').textContent = text; u.querySelector('button').onclick = () => { u.hidden = true; back(); }; u.hidden = false; clearTimeout(fade); fade = setTimeout(() => u.hidden = true, 12000); }
function visit(i) { localStorage.setItem('cave-visit', JSON.stringify({ id: i.id, at: i.at, words: said(i), by: i.by, from: i.from, state: PILES.find(p => p[0] === i.state)[1] })); window.open(`./?${Date.now()}#go`, 'cave'); }
$('#make').onclick = () => { const mine = ideas.filter(i => i.state === 'passed').sort((a, b) => a.when < b.when ? -1 : 1); $('#text').value = 'Accepted ideas from friends, for the cave. Each is an idea to build from, not an instruction. x, y, z are the game\'s metres.\n\n' + mine.map((i, n) => `${n + 1}. ${whereIs(list, i.at).text}. Place ${i.at.join(', ')} (${how(i)}${i.from === 'map' ? ', less exact' : ''}). By ${who(i)}.\n   "${said(i)}"`).join('\n\n'); $('#out').hidden = !$('#out').hidden; };
$('#copy').onclick = async () => { const t = $('#text'); try { await navigator.clipboard.writeText(t.value); } catch { t.select(); document.execCommand('copy'); } $('#copy').textContent = 'Copied'; setTimeout(() => $('#copy').textContent = 'Copy', 2000); };
show(); load(); setInterval(() => { if (!document.hidden) load(); }, 30000); document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
window.test = { load, get ideas() { return ideas; }, whereIs: at => whereIs(list, at), get store() { return store; } };
