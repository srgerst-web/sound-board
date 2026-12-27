import { Ground } from './ground.js?v=12271649'; import { dress } from './look.js?v=12271649';
export async function openCave({ look, way, cell, fine, workers, onBlock, begin }) {
  const t0 = performance.now(), size = 32 * cell, info = { way, cell, workers, bytes: 0, triangles: 0, points: 0, blocks: 0, work: 0, firstWalk: 0, whole: 0 }, crew = [], waiting = new Map(); let list, stored, use;
  if (way === 'make') { const r = await fetch('data/list.json?v=12271649'), t = await r.text(); info.bytes = t.length; list = JSON.parse(t); }
  else {
    const r = await fetch(`data/cave-${Math.round(cell * 100)}.bin`), raw = await r.arrayBuffer(); info.bytes = raw.byteLength;
    const all = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new Uint32Array(all, 0, 1)[0]; list = { order: [], ...JSON.parse(new TextDecoder().decode(new Uint8Array(all, 4, n))) }; stored = new Map(); let at = 4 + n;
    for (const [key, points] of list.blocks) { stored.set(key, { n: points, signs: new Uint8Array(all, at, 4913), out: new Uint8Array(all, at + 4913, points * 9) }); at += 4913 + points * 9; }
  }
  list = dress(list, look); info.fetched = performance.now() - t0; const ground = new Ground(cell), who = { x: 0, y: 0, z: 0, feet: 0, eye: 1.62 }; [who.x, who.feet, who.z] = list.start;
  if (stored) for (const k of stored.keys()) waiting.set(k, 1); else { Rock.load(list, cell); use = Rock.blocks(); for (const k of use.keys()) waiting.set(k, 1); }
  for (const k of waiting.keys()) { ground.expected.add(k); waiting.set(k, k.split(',').map(v => (+v + 0.5) * ground.size)); }
  const solid = (x, y, z) => { if (!use) return false; const u = use.get([x, y, z].map(v => Math.floor(v / size)).join()); return !u || Rock.at(x, y, z, u, u.length) > 0; };
  if (begin && use) [who.x, who.feet, who.z] = begin(solid);
  let resolveWalk, resolveAll, left = waiting.size; info.asked = left; const walk = new Promise(r => resolveWalk = r), whole = new Promise(r => resolveAll = r);
  const next = w => { let best = null, n = 1e9; for (const [k, c] of waiting) { const d = Math.hypot(c[0] - who.x, (c[1] - who.feet) * 1.5, c[2] - who.z); if (d < n) { n = d; best = k; } } if (best === null) return; waiting.delete(best); if (stored) { const b = stored.get(best); w.postMessage({ key: best, n: b.n, signs: b.signs.slice(), out: b.out.slice() }); } else w.postMessage({ key: best, fine }); };
  const placed = () => { if (info.firstWalk || !ground.ready(who.x, who.feet, who.z)) return; info.firstWalk = performance.now() - t0; ground.place(who, who.x, who.feet, who.z); resolveWalk(); };
  for (let i = 0; i < workers; i++) {
    const w = new Worker('rock.js?v=12271649'); crew.push(w); if (!stored) w.postMessage({ list, cell });
    w.onmessage = e => { const { key, block, ms } = e.data; info.work += ms; ground.expected.delete(key); if (block) { ground.add(key, block.points, block.tri); info.blocks++; info.triangles += block.tri.length / 3; info.points += block.points.byteLength / 16; onBlock(key, block, ground); } placed(); next(w); if (--left === 0) { info.whole = performance.now() - t0; crew.forEach(c => c.terminate()); resolveAll(); } };
    next(w); next(w);
  }
  return { solid, ground, who, list, info, walk, whole, get left() { return left; } };
}
