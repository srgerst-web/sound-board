const ADDRESS = 'https://script.google.com/macros/s/AKfycbwi8Shr8o-HWmVlB4MLP9D09N9c9YflBTCjXhmNSp4iYIJevgCYBzRGa3UJKAzEpTgGEQ/exec';
export const hash = new URLSearchParams(location.hash.slice(1).replace(/(^|&)(go)(?=&|$)/g, '$1$2=1'));
const keep = (k, v) => { try { if (v === undefined) return localStorage.getItem(k) || ''; localStorage.setItem(k, v); } catch { return ''; } }, hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(v => v.toString(16).padStart(2, '0')).join('');
addEventListener('hashchange', () => { const l = new URLSearchParams(location.hash.slice(1)).get('link'); if (l && l !== hash.get('link')) location.reload(); });
export const newId = () => 'i' + hex(12);
export async function connect(side) {
  const slot = side === 'owner' ? 'cave-board' : 'cave-link';
  if (hash.get('link')) keep(slot, hash.get('link')); const code = hash.get('link') || keep(slot); if (!ADDRESS || !code) return null; const post = async body => { const r = await fetch(ADDRESS, { method: 'POST', body: JSON.stringify(body), credentials: 'omit', referrerPolicy: 'no-referrer' }); return r.json(); };
  const slotMe = 'cave-me'; let me = keep(slotMe); if (!/^[a-f0-9]{32}$/.test(me)) keep(slotMe, me = hex(16));
  return { ask: (action, more = {}) => post({ code, me, action, ...more }) };
}
