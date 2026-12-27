const close = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
export function makeMap(canvas, list, who, pins, onPin, onTap = () => false) {
  const c = canvas.getContext('2d'), rooms = list.order.filter(o => o[0] === 0).map(o => ({ at: o[1].slice(0, 3), r: o[1][3], area: o[1][5] })), parts = []; let ghost = null, zoom = 3, mid = [0, 0], turn = 0;
  for (const r of rooms) parts.push({ y: r.at[1], area: r.area, room: r });
  for (const [k, w] of list.order) if (k === 1) {
    const p = []; for (let i = 0; i < w.p.length; i += 3) p.push(w.p.slice(i, i + 3)); const a = rooms.find(r => close(r.at, p[0]) < 1.5), b = rooms.find(r => close(r.at, p[p.length - 1]) < 1.5);
    for (let i = 1; i < p.length; i++) { if (a && close(p[i], a.at) < a.r * 0.97 || b && close(p[i - 1], b.at) < b.r * 0.97) continue; parts.push({ y: (p[i][1] + p[i - 1][1]) / 2, from: p[i - 1], to: p[i], r: w.s[i * 3 - 3], area: w.s[i * 3 - 1] }); }
  }
  parts.sort((a, b) => a.y - (a.room ? 0.6 : 0) - b.y + (b.room ? 0.6 : 0)); const ys = parts.map(p => p.y), lowest = Math.min(...ys), highest = Math.max(...ys);
  const x0 = Math.min(...rooms.map(r => r.at[0] - r.r)), x1 = Math.max(...rooms.map(r => r.at[0] + r.r)), z0 = Math.min(0, ...rooms.map(r => r.at[2] - r.r)), z1 = Math.max(...rooms.map(r => r.at[2] + r.r));
  const tone = ({ y, area }) => { const t = 0.36 + 0.60 * (y - lowest) / (highest - lowest || 1), hue = list.tints?.[area] ?? [1, 1, 1], most = Math.max(...hue); return `rgb(${hue.map(v => Math.round(255 * t * (0.42 + 0.58 * v / most))).join()})`; }, X = x => canvas.clientWidth / 2 + (x - mid[0]) * zoom, Y = z => canvas.clientHeight / 2 - (z - mid[1]) * zoom;
  const least = () => Math.min(canvas.clientWidth / (x1 - x0 + 20), canvas.clientHeight / (z1 - z0 + 40));
  function whole() { zoom = least(); mid = [(x0 + x1) / 2, (z0 + z1) / 2]; }
  function draw(yaw = turn) {
    turn = yaw; const s = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return; if (canvas.width !== Math.round(w * s) || canvas.height !== Math.round(h * s)) { canvas.width = Math.round(w * s); canvas.height = Math.round(h * s); }
    c.setTransform(s, 0, 0, s, 0, 0); c.fillStyle = '#100e0d'; c.fillRect(0, 0, w, h);
    for (const p of parts) {
      c.lineCap = 'butt'; if (p.room) { const r = p.room; c.beginPath(); c.arc(X(r.at[0]), Y(r.at[2]), r.r * zoom, 0, 7); c.fillStyle = tone(p); c.fill(); continue; }
      const line = (wide, colour, cap) => { c.lineCap = cap; c.lineWidth = wide; c.strokeStyle = colour; c.beginPath(); c.moveTo(X(p.from[0]), Y(p.from[2])); c.lineTo(X(p.to[0]), Y(p.to[2])); c.stroke(); }, wide = Math.max(3, p.r * 2 * zoom); line(wide + 5, '#100e0d', 'butt'); line(wide, tone(p), 'round');
    }
    for (const q of list.water) { c.beginPath(); c.arc(X(q[0]), Y(q[2]), q[3] * zoom, 0, 7); c.fillStyle = '#2f6f8f'; c.fill(); }
    for (const p of ghost ? [...pins, { at: ghost, mine: true, ghost }] : pins) { const x = X(p.at[0]), y = Y(p.at[2]); if (p.ghost) { c.beginPath(); c.arc(x, y, 13, 0, 7); c.lineWidth = 3; c.strokeStyle = "#fff"; c.stroke(); } c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x - 20, y - 20, x - 11, y - 38, x, y - 38); c.bezierCurveTo(x + 11, y - 38, x + 20, y - 20, x, y); c.fillStyle = p.done ? '#7fd36b' : p.mine && !p.open ? '#9fd0ff' : '#ffb347'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#100e0d'; c.stroke(); c.beginPath(); c.arc(x, y - 26, 4.5, 0, 7); c.fillStyle = '#100e0d'; c.fill(); }
    c.save(); c.translate(X(who.x), Y(who.z)); c.rotate(yaw); c.beginPath(); c.moveTo(0, -15); c.lineTo(10, 11); c.lineTo(0, 5); c.lineTo(-10, 11); c.closePath(); c.fillStyle = '#fff'; c.strokeStyle = '#100e0d'; c.lineWidth = 3; c.stroke(); c.fill(); c.restore();
  }
  function grow(by, x, y) { const was = zoom; zoom = Math.max(least() * 0.8, Math.min(24, zoom * by)); const dx = x - canvas.clientWidth / 2, dy = y - canvas.clientHeight / 2; mid[0] += dx / was - dx / zoom; mid[1] -= dy / was - dy / zoom; draw(); }
  function spotAt(px, py) {
    const x = mid[0] + (px - canvas.clientWidth / 2) / zoom, z = mid[1] - (py - canvas.clientHeight / 2) / zoom; let best = null, n = Math.min(25, Math.max(3, 26 / zoom));
    for (const p of [...parts].reverse()) { const a = p.room ? p.room.at : p.from, b = p.room ? p.room.at : p.to, ux = b[0] - a[0], uz = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[2]) * uz) / (ux * ux + uz * uz || 1))), m = [a[0] + ux * t, a[1] + (b[1] - a[1]) * t, a[2] + uz * t], r = p.room ? p.room.r : p.r, far = Math.hypot(x - m[0], z - m[2]), out = far - r * 0.9, k = Math.min(1, r * 0.8 / (far || 1)), at = [m[0] + (x - m[0]) * k, m[1], m[2] + (z - m[2]) * k]; if (out <= 0) return at; if (out < n) { n = out; best = at; } }
    return best;
  }
  const pinNear = (x, y, room) => { let best = null, n = room; for (const p of pins) { const d = Math.hypot(X(p.at[0]) - x, Y(p.at[2]) - 24 - y); if (d < n) { n = d; best = p; } } return best; };
  const fingers = new Map(); let moved = 0, first = [0, 0]; const spot = e => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  canvas.addEventListener('pointerdown', e => { if (fingers.size === 0) { moved = 0; first = spot(e); } fingers.set(e.pointerId, spot(e)); if (fingers.size > 1) moved = 999; try { canvas.setPointerCapture(e.pointerId); } catch {} });
  canvas.addEventListener('pointermove', e => {
    const a = fingers.get(e.pointerId), b = spot(e); if (!a) return; const dx = b[0] - a[0], dy = b[1] - a[1]; moved = Math.max(moved, Math.hypot(b[0] - first[0], b[1] - first[1]));
    if (fingers.size === 1) { mid[0] -= dx / zoom; mid[1] += dy / zoom; draw(); } else { const o = [...fingers].find(f => f[0] !== e.pointerId)[1], was = Math.hypot(a[0] - o[0], a[1] - o[1]), now = Math.hypot(b[0] - o[0], b[1] - o[1]); mid[0] -= dx / 2 / zoom; mid[1] += dy / 2 / zoom; grow(now / Math.max(20, was), (b[0] + o[0]) / 2, (b[1] + o[1]) / 2); moved = 999; } fingers.set(e.pointerId, b);
  });
  canvas.addEventListener('pointerup', e => { if (!fingers.delete(e.pointerId) || moved > 12 || fingers.size) return; const [x, y] = spot(e), right = e.button === 2; if (right && e.pointerType !== "mouse" || onTap(x, y, right) || right) return; const best = pinNear(x, y, 26); if (best) onPin(best); });
  canvas.addEventListener('pointercancel', e => fingers.delete(e.pointerId)); canvas.addEventListener('wheel', e => { e.preventDefault(); grow(Math.exp(-e.deltaY * 0.0015), ...spot(e)); }, { passive: false });
  return { draw, whole, grow, spotAt, pinNear, set ghost(v) { ghost = v; }, get ghost() { return ghost; }, slide(dy) { mid[1] += dy / zoom; draw(); }, screen: at => [X(at[0]), Y(at[2])], get zoom() { return zoom; } };
}
