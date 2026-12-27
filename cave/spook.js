export const GAPS = { chainsHere: [30, 95], chainsElsewhere: [90, 220], odd: [80, 200], firstOdd: [45, 90], after: 7 };
const LASTS = { stone: 6, groan: 8, wind: 8, hush: 17 };
export function makeSpook(chains, { haste = 1, dice = Math.random } = {}) {
  const roll = (a, b) => a + (b - a) * dice(), gap = r => roll(...r) / haste, log = []; let t = 0, wait = gap([14, 40]), odd = gap(GAPS.firstOdd), busy = -5, rest = 0, bag = [], last = '', gust = -1, lean = 1, hush = 0, live = null;
  for (const c of chains) { const a = roll(0, 6.283); Object.assign(c, { dir: [Math.sin(a), Math.cos(a)], pace: Math.sqrt(9.8 / c.long) * 0.8, turn: roll(0, 6), wild: 0, side: [0, 0] }); }
  const pick = () => { if (!bag.length) { bag = Object.keys(LASTS).sort(() => dice() - 0.5); if (bag[bag.length - 1] === last) bag.unshift(bag.pop()); } return last = bag.pop(); };
  const pan = (at, who, yaw) => { const x = at[0] - who.x, z = at[2] - who.z, d = Math.hypot(x, z) || 1; return (x * Math.cos(yaw) - z * Math.sin(yaw)) / d * 0.85; }, around = (who, a, b) => { const g = roll(0, 6.283), far = roll(a, b); return { at: [who.x + Math.sin(g) * far, 0, who.z + Math.cos(g) * far], far }; };
  function tick(dt, who, yaw, here, sound, voice) {
    t += dt; busy -= dt; hush -= dt; if (voice) rest = GAPS.after; else rest -= dt;
    for (const c of chains) { c.wild *= Math.exp(-dt / 8); const s = Math.sin(t * c.pace * 1 + c.turn), a = (0.010 + c.wild) * c.long; c.side[0] = c.dir[0] * a * s + c.dir[1] * a * 0.3 * Math.cos(t * c.pace * 0.83); c.side[1] = c.dir[1] * a * s - c.dir[0] * a * 0.3 * Math.cos(t * c.pace * 0.83); }
    if (gust >= 0 && (gust += dt) > 7) gust = -1; if (live) { live.p?.pan?.setTargetAtTime(pan(live.at, who, yaw), sound?.now() ?? 0, 0.12); if (busy < 0) live = null; }
    wait -= dt; odd -= dt; if (busy > 0 || rest > 0) return;
    if (wait < 0) {
      const near = chains.map(c => [Math.hypot(c.at[0] - who.x, c.at[2] - who.z), c]).filter(q => q[0] < 26 && Math.abs(q[1].at[1] - who.feet) < 30), brushed = near.length > 0 && dice() < 0.22, hit = near.length ? near[Math.floor(dice() * near.length)] : null, s = hit ? { at: hit[1].at, far: hit[0] } : around(who, 14, 34);
      if (hit) hit[1].wild = brushed ? 0.12 : 0.035; const p = sound?.dangle(pan(s.at, who, yaw), s.far, brushed); live = { at: s.at, p }; busy = brushed ? 8 : 6; rest = GAPS.after; wait = gap(here ? GAPS.chainsHere : GAPS.chainsElsewhere); log.push({ t, what: brushed ? 'brushed' : 'chain', far: s.far, lasts: busy }); return;
    }
    if (odd < 0) { const what = pick(), s = around(who, 25, 45); let p = null; if (what === 'hush') { hush = LASTS.hush; sound?.hold(LASTS.hush); } else p = sound?.[what](pan(s.at, who, yaw), s.far); if (what === 'wind') { gust = 0; lean = dice() < 0.5 ? -1 : 1; } live = { at: s.at, p }; busy = LASTS[what]; rest = GAPS.after; odd = gap(GAPS.odd); log.push({ t, what, far: s.far, lasts: busy }); }
  }
  const blow = () => gust < 0 ? 0 : Math.sin(Math.PI * gust / 7) ** 2;
  return { tick, log, chains, poke(c, how = 0.12) { c.wild = how; }, blow(k = 0) { gust = k; }, get busy() { return busy > -5; }, get hush() { return hush > 0; }, get wind() { return blow() * lean; }, get lamp() { const g = blow(); return 1 - g * (0.30 + 0.10 * Math.sin(t * 5.3)); } };
}
