const plain = (v, most) => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, most);
export const NAME = 30, WORDS = 300, cleanWords = v => plain(v, WORDS), MINE = 'Only you can see this yet', MOST = 40;
export function readMine(text) { try { return JSON.parse(text || '[]').filter(p => Array.isArray(p.at) && p.at.length === 3 && p.at.every(Number.isFinite) && p.words).map(p => ({ at: p.at, words: cleanWords(p.words), by: '', state: MINE, mine: true, from: p.from === 'map' ? 'map' : 'foot', ...(/^i[a-f0-9]{24}$/.test(p.id) ? { id: p.id, sent: !!p.sent, known: p.known || '' } : {}) })); } catch { return []; } }
export const writeMine = pins => JSON.stringify(pins.filter(p => p.mine).map(p => ({ at: p.at, words: p.own || p.words, from: p.from, id: p.id, sent: p.sent, known: p.known })));
export const cleanName = v => plain(v, NAME);
export async function loadPins(files) {
  const all = []; for (const f of files) try { const r = await fetch(f); if (!r.ok) continue; for (const p of (await r.json()).pins ?? []) { const at = Array.isArray(p.at) ? p.at.slice(0, 3).map(Number) : []; if (at.length === 3 && at.every(Number.isFinite) && all.length < 500) { const state = plain(p.state, 20) || 'Idea'; all.push({ at, words: plain(p.words, 800), by: cleanName(p.by) || 'a friend', state, done: state === 'In the game' }); } } } catch (e) { console.warn('pins', e.message); }
  return all;
}
