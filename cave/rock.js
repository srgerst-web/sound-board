(function (root) {
'use strict';
const N = 32, S = N + 2, SS = S * S, S3 = S * S * S, floor = Math.floor, sqrt = Math.sqrt, abs = Math.abs, min = Math.min, max = Math.max;
const P = new Uint16Array(289 * 4), G3 = new Float64Array(289 * 3), G2 = new Float64Array(289 * 2);
for (let i = 0; i < P.length; i++) P[i] = ((34 * (i % 289) + 1) * (i % 289)) % 289;
for (let p = 0; p < 289; p++) {
  const j = p - 49 * floor(p / 49), x_ = floor(j / 7), y_ = floor(j - 7 * x_), x = x_ * (2 / 7) - 0.5 / 7 * 13, y = y_ * (2 / 7) - 0.5 / 7 * 13, h = 1 - abs(x) - abs(y);
  const sh = h <= 0 ? -1 : 0, gx = x + (floor(x) * 2 + 1) * sh, gy = y + (floor(y) * 2 + 1) * sh, n = 1.79284291400159 - 0.85373472095314 * (gx * gx + gy * gy + h * h);
  G3[p * 3] = gx * n; G3[p * 3 + 1] = gy * n; G3[p * 3 + 2] = h * n;
  const f = p * 0.024390243902439, xx = 2 * (f - floor(f)) - 1, hh = abs(xx) - 0.5, a = xx - floor(xx + 0.5), m = 1.79284291400159 - 0.85373472095314 * (a * a + hh * hh);
  G2[p * 2] = a * m; G2[p * 2 + 1] = hh * m;
}
const mod = v => { v = v % 289; return v < 0 ? v + 289 : v; };
function noise3(x, y, z) {
  const s = (x + y + z) / 3, i = floor(x + s), j = floor(y + s), k = floor(z + s), t = (i + j + k) / 6, x0 = x - i + t, y0 = y - j + t, z0 = z - k + t;
  const gx = x0 >= y0 ? 1 : 0, gy = y0 >= z0 ? 1 : 0, gz = z0 >= x0 ? 1 : 0, lx = 1 - gx, ly = 1 - gy, lz = 1 - gz;
  const i1 = min(gx, lz), j1 = min(gy, lx), k1 = min(gz, ly), i2 = max(gx, lz), j2 = max(gy, lx), k2 = max(gz, ly), I = mod(i), J = mod(j), K = mod(k);
  let out = 0;
  let m = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
  if (m > 0) { const p = P[P[P[K] + J] + I] * 3; m *= m; out += m * m * (G3[p] * x0 + G3[p + 1] * y0 + G3[p + 2] * z0); }
  let a = x0 - i1 + 1 / 6, b = y0 - j1 + 1 / 6, c = z0 - k1 + 1 / 6; m = 0.6 - a * a - b * b - c * c;
  if (m > 0) { const p = P[P[P[K + k1] + J + j1] + I + i1] * 3; m *= m; out += m * m * (G3[p] * a + G3[p + 1] * b + G3[p + 2] * c); }
  a = x0 - i2 + 1 / 3; b = y0 - j2 + 1 / 3; c = z0 - k2 + 1 / 3; m = 0.6 - a * a - b * b - c * c;
  if (m > 0) { const p = P[P[P[K + k2] + J + j2] + I + i2] * 3; m *= m; out += m * m * (G3[p] * a + G3[p + 1] * b + G3[p + 2] * c); }
  a = x0 - 0.5; b = y0 - 0.5; c = z0 - 0.5; m = 0.6 - a * a - b * b - c * c;
  if (m > 0) { const p = P[P[P[K + 1] + J + 1] + I + 1] * 3; m *= m; out += m * m * (G3[p] * a + G3[p + 1] * b + G3[p + 2] * c); }
  return 42 * out;
}
function noise2(x, y) {
  const C = 0.211324865405187, F = 0.366025403784439, s = (x + y) * F, i = floor(x + s), j = floor(y + s), t = (i + j) * C, x0 = x - i + t, y0 = y - j + t, i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1, I = mod(i), J = mod(j);
  let out = 0, m = 0.5 - x0 * x0 - y0 * y0;
  if (m > 0) { const p = P[P[J] + I] * 2; m *= m; out += m * m * (G2[p] * x0 + G2[p + 1] * y0); }
  let a = x0 + C - i1, b = y0 + C - j1; m = 0.5 - a * a - b * b;
  if (m > 0) { const p = P[P[J + j1] + I + i1] * 2; m *= m; out += m * m * (G2[p] * a + G2[p + 1] * b); }
  a = x0 + 2 * C - 1; b = y0 + 2 * C - 1; m = 0.5 - a * a - b * b;
  if (m > 0) { const p = P[P[J + 1] + I + 1] * 2; m *= m; out += m * m * (G2[p] * a + G2[p + 1] * b); }
  return 130 * out;
}
const W = 17; // a.xyz b.xyz r r2 tall low.xyz high.xyz area wet
let shapes, kinds, count, cell, shift, tints, lights, bake;
function load(list, size) {
  const all = [], kind = []; tints = list.tints; lights = list.lights; bake = list.bake; shift = list.shift; cell = size || list.cell;
  const put = (k, a, b, r, r2, tall, low, high, area, wet) => { kind.push(k); all.push(...a, ...b, r, r2, tall, ...low, ...high, area, wet); };
  for (const o of list.order) {
    const s = o[1];
    if (o[0] === 0) { const [x, y, z, r, tall, area, wet, flat] = s, pad = r + 3 + 3.2 * r / min(r, tall * 0.68); put(0, [x, y, z], [x, y, z], r, flat, tall, [x - pad, y - 4, z - pad], [x + pad, y + tall * 1.1 + 5, z + pad], area, wet > 0.5 ? bake.wetRoom : bake.dryRoom); }
    else if (o[0] === 3) { const [x, y, z, r, deep, m = 1, d = 1] = s; put(3, [x, y, z], [x, y, z], r, 0, deep, [x - r - m, y - deep - d, z - r - m], [x + r + m, y + 2, z + r + m], 0, 0); }
    else if (o[0] === 2) { const [a, b, c, d, e, f, r, r2, pad] = s, m = pad || max(r, r2) * 1.6 + 0.6; put(2, [a, b, c], [d, e, f], r, r2, 0, [min(a, d) - m, min(b, e) - m, min(c, f) - m], [max(a, d) + m, max(b, e) + m, max(c, f) + m], 0, 0); }
    else if (o[0] === 1) for (let i = 1; i * 3 < s.p.length; i++) {
      const a = s.p.slice(i * 3 - 3, i * 3), b = s.p.slice(i * 3, i * 3 + 3), [r, tall, area] = s.s.slice(i * 3 - 3, i * 3), m = r + 2.5;
      put(1, a, b, r, 0, tall, [min(a[0], b[0]) - m, min(a[1], b[1]) - 2.5, min(a[2], b[2]) - m], [max(a[0], b[0]) + m, max(a[1], b[1]) + s.h * 1.2 + 2.5, max(a[2], b[2]) + m], area, bake.way);
    }
    else { const [a, b, c, d, e, f, r, tall, k, area, wet, m] = s; put(k, [a, b, c], [d, e, f], r, 0, tall, [min(a, d) - m, min(b, e) - m, min(c, f) - m], [max(a, d) + m, max(b, e) + m, max(c, f) + m], area, wet); }
  }
  shapes = new Float64Array(all); kinds = new Uint8Array(kind); count = kind.length;
}
function blocks() {
  const size = N * cell, use = new Map();
  for (let i = 0; i < count; i++) { const o = i * W, lo = [], hi = []; for (let k = 0; k < 3; k++) { lo.push(floor(shapes[o + 9 + k] / size)); hi.push(floor(shapes[o + 12 + k] / size)); }
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const key = x + ',' + y + ',' + z; let l = use.get(key); if (!l) use.set(key, l = []); l.push(i); } }
  return use;
}
function rockAt(x, y, z) {
  const h = y * 0.62 + noise3(x * 0.09 + 31, y * 0.05 + 31, z * 0.09 + 31) * 1.3, f = h - floor(h);
  return noise3(x * 0.11, y * 0.11, z * 0.11) * 0.55 + (0.5 - abs(noise3(x * 0.27 + 9, y * 0.27 + 9, z * 0.27 + 9))) * 0.45 + noise3(x * 0.75, y * 0.75, z * 0.75) * 0.14 + (min(f / 0.78, (1 - f) / 0.22) - 0.5) * 0.42;
}
const groundAt = (x, z) => noise3(x * 0.32 + shift[0], shift[1], z * 0.32 + shift[2]) * 0.10 + noise3(x * 1.1 + shift[0], shift[1], z * 1.1 + shift[2]) * 0.035;
const bankAt = (x, z) => max(0, noise2(x * 0.075 + shift[0], z * 0.075 + shift[2]) + 0.15) * 0.12;
function field(px, py, pz, use, n, rock, ground, bank) {
  let air = 8, stone = 8;
  for (let u = 0; u < n; u++) {
    const i = use[u], o = i * W;
    if (py < shapes[o + 10] || py > shapes[o + 13] || px < shapes[o + 9] || px > shapes[o + 12] || pz < shapes[o + 11] || pz > shapes[o + 14]) continue;
    const kind = kinds[i], ax = shapes[o], ay = shapes[o + 1], az = shapes[o + 2], r = shapes[o + 6], tall = shapes[o + 8]; let d;
    if (kind === 0) {
      const ry = tall * 0.68, qx = (px - ax) / r, qy = (py - ay - tall * 0.32) / ry, qz = (pz - az) / r, flat = qx * qx + qz * qz; d = (sqrt(flat + qy * qy) - 1) * min(r, ry);
      let t = (sqrt(flat) - 0.3) / 0.55; t = t < 0 ? 0 : t > 1 ? 1 : t; d = max(d + rock * min(1.9, 0.17 * r), ay + ground + bank * r * t * t * (3 - 2 * t) * (1 - shapes[o + 7]) - py);
    } else if (kind === 3) { const dx = px - ax, dz = pz - az, q = sqrt(dx * dx + dz * dz) / r; d = max(ay - tall * (1 - q * q) + ground - py, py - ay - 1, (q - 1) * r); }
    else {
      const bx = shapes[o + 3] - ax, by = shapes[o + 4] - ay, bz = shapes[o + 5] - az;
      if (kind === 2) {
        let h = ((px - ax) * bx + (py - ay) * by + (pz - az) * bz) / (bx * bx + by * by + bz * bz); h = h < 0 ? 0 : h > 1 ? 1 : h; const x = px - ax - bx * h, y = py - ay - by * h, z = pz - az - bz * h;
        stone = min(stone, sqrt(x * x + y * y + z * z) - (r + (shapes[o + 7] - r) * h) * (1 + 0.35 * rock)); continue;
      }
      let h = ((px - ax) * bx + (pz - az) * bz) / max(1e-4, bx * bx + bz * bz); h = h < 0 ? 0 : h > 1 ? 1 : h; const x = px - ax - bx * h, z = pz - az - bz * h, fy = ay + by * h, q = sqrt(x * x + z * z) / r;
      if (kind === 1) { const high = tall * 0.62, v = (py - fy - tall * 0.4) / high; d = max((sqrt(q * q + v * v) - 1) * min(r, high) + rock * min(0.55, 0.22 * r), fy + ground - py); }
      else d = max(fy + tall * q * q + ground * 0.6 - py, py - fy - tall - 1.5, (q - 1) * r);
    }
    const k = max(0.7 - abs(air - d), 0) / 0.7; air = min(air, d) - k * k * 0.175;
  }
  if (pz < 3 && pz > -16 && abs(px) < 12) air = max(air, 0.2 - pz);
  return max(air, -stone);
}
const at = (x, y, z, use, n) => field(x, y, z, use, n, rockAt(x + shift[0], y + shift[1], z + shift[2]), groundAt(x, z), bankAt(x, z));

const D = new Float64Array(S3), sure = new Uint8Array(S3), ids = new Int32Array(S3), gs = new Float64Array(SS), bs = new Float64Array(SS), near = new Int32Array(4096);
function mixed(o) { let m = 0; for (let k = 0; k < 8; k++) if (D[o + (k & 1) + S * ((k >> 1 & 1) + S * (k >> 2))] < 0) m |= 1 << k; return m; }
function faces() {
  const out = [];
  for (let z = 1; z <= N; z++) for (let y = 1; y <= N; y++) for (let x = 1; x <= N; x++) {
    const o = x + S * (y + S * z), inside = D[o] < 0;
    if (inside !== D[o + 1] < 0) face(out, ids[o - S - SS], ids[o - SS], ids[o], ids[o - S], inside);
    if (inside !== D[o + S] < 0) face(out, ids[o - 1 - SS], ids[o - SS], ids[o], ids[o - 1], !inside);
    if (inside !== D[o + SS] < 0) face(out, ids[o - 1 - S], ids[o - S], ids[o], ids[o - 1], inside);
  }
  return new Uint16Array(out);
}
function face(out, a, b, c, e, turn) { if (turn) { const t = b; b = e; e = t; } out.push(a, b, c, a, c, e); }
function make(key, use, fine) {
  const [bx, by, bz] = key.split(',').map(v => v * N * cell); let some = false, none = false;
  for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) { const X = bx + (x - 1) * cell, Z = bz + (z - 1) * cell; gs[x + S * z] = groundAt(X, Z); bs[x + S * z] = bankAt(X, Z); }
  const B = 6;
  for (let cz = 0; cz < S; cz += B) for (let cy = 0; cy < S; cy += B) for (let cx = 0; cx < S; cx += B) {
    let n = 0; const x0 = bx + (cx - 1) * cell, y0 = by + (cy - 1) * cell, z0 = bz + (cz - 1) * cell, w = (B - 1) * cell;
    for (const i of use) { const o = i * W; if (x0 + w >= shapes[o + 9] && x0 <= shapes[o + 12] && y0 + w >= shapes[o + 10] && y0 <= shapes[o + 13] && z0 + w >= shapes[o + 11] && z0 <= shapes[o + 14]) near[n++] = i; }
    for (let z = cz; z < min(S, cz + B); z++) for (let y = cy; y < min(S, cy + B); y++) for (let x = cx; x < min(S, cx + B); x++) {
      const o = x + S * (y + S * z), X = bx + (x - 1) * cell, Y = by + (y - 1) * cell, Z = bz + (z - 1) * cell, g = gs[x + S * z], b = bs[x + S * z]; let v; sure[o] = 1;
      if (n === 0) v = 8; else { v = field(X, Y, Z, near, n, -1.2, g, b); if (v < 0) { v = field(X, Y, Z, near, n, 1.2, g, b); if (v >= 0) { v = field(X, Y, Z, near, n, rockAt(X + shift[0], Y + shift[1], Z + shift[2]), g, b); sure[o] = 0; } } }
      D[o] = v; if (v < 0) some = true; else none = true;
    }
  }
  if (!some || !none) return null; const size = N * cell, by_ = [bx, by, bz], lit = lights.filter(l => { let s = 0; for (let k = 0; k < 3; k++) { const o = max(by_[k] - l[k], 0, l[k] - by_[k] - size); s += o * o; } return s < l[4] * l[4]; });
  const n = use.length, exact = (o, x, y, z) => { if (sure[o]) { D[o] = at(bx + (x - 1) * cell, by + (y - 1) * cell, bz + (z - 1) * cell, use, n); sure[o] = 0; } };
  const pos = [], nor = [], col = [], more = [], c8 = new Float64Array(8);
  for (let z = 0; z < S - 1; z++) for (let y = 0; y < S - 1; y++) for (let x = 0; x < S - 1; x++) {
    const o = x + S * (y + S * z), mask = mixed(o); if (mask === 0 || mask === 255) continue;
    for (let k = 0; k < 8; k++) { const a = k & 1, b = k >> 1 & 1, c = k >> 2, q = o + a + S * (b + S * c); exact(q, x + a, y + b, z + c); c8[k] = D[q]; }
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (let k = 0; k < 8; k++) for (let axis = 0; axis < 3; axis++) { const e = k | 1 << axis; if (e === k || (mask >> k & 1) === (mask >> e & 1)) continue; const t = c8[k] / (c8[k] - c8[e]); sx += (k & 1) + (axis === 0 ? t : 0); sy += (k >> 1 & 1) + (axis === 1 ? t : 0); sz += (k >> 2) + (axis === 2 ? t : 0); m++; }
    sx /= m; sy /= m; sz /= m; let gx, gy, gz; const X = bx + (x - 1 + sx) * cell, Y = by + (y - 1 + sy) * cell, Z = bz + (z - 1 + sz) * cell;
    if (fine) { const e = cell * 0.5; gx = at(X + e, Y, Z, use, n) - at(X - e, Y, Z, use, n); gy = at(X, Y + e, Z, use, n) - at(X, Y - e, Z, use, n); gz = at(X, Y, Z + e, use, n) - at(X, Y, Z - e, use, n); }
    else {
      const mix = (a, b, t) => a + (b - a) * t;
      gx = mix(mix(c8[1] - c8[0], c8[3] - c8[2], sy), mix(c8[5] - c8[4], c8[7] - c8[6], sy), sz); gy = mix(mix(c8[2] - c8[0], c8[3] - c8[1], sx), mix(c8[6] - c8[4], c8[7] - c8[5], sx), sz); gz = mix(mix(c8[4] - c8[0], c8[5] - c8[1], sx), mix(c8[6] - c8[2], c8[7] - c8[3], sx), sy);
    }
    const l = sqrt(gx * gx + gy * gy + gz * gz) || 1; ids[o] = pos.length / 3; pos.push(x - 1 + sx, y - 1 + sy, z - 1 + sz); nor.push(-gx / l, -gy / l, -gz / l); colour(X, Y, Z, use, col);
    gx = -gx / l; gy = -gy / l; gz = -gz / l; let cold = 0, warm = 0; const R = bake.reach, open = max(0, min(1, -at(X + gx * R, Y + gy * R, Z + gz * R, use, n) / R));
    for (const q of lit) { const dx = q[0] - X, dy = q[1] - Y, dz = q[2] - Z, far = sqrt(dx * dx + dy * dy + dz * dz) || 1; if (far > q[4]) continue; const f = 1 - far * far / (q[4] * q[4]), v = q[3] * f * f * (bake.all + bake.face * max(0, (dx * gx + dy * gy + dz * gz) / far)) / (q[5] ? 1 + far * far * bake.fireFade : 1); if (q[5]) warm += v; else cold += v; }
    more.push(cold, warm, open);
  }
  return pack(key, pos, nor, col, faces(), more);
}
function colour(x, y, z, use, out) {
  let r = 0, g = 0, b = 0, wet = 0, all = 1e-9;
  for (const i of use) { if (kinds[i] > 1) continue; const o = i * W, dx = x - (shapes[o] + shapes[o + 3]) / 2, dy = y - (shapes[o + 1] + shapes[o + 4]) / 2, dz = z - (shapes[o + 2] + shapes[o + 5]) / 2, far = max(0, sqrt(dx * dx + dy * dy + dz * dz) - shapes[o + 6] * bake.core), edge = min(x - shapes[o + 9], shapes[o + 12] - x, y - shapes[o + 10], shapes[o + 13] - y, z - shapes[o + 11], shapes[o + 14] - z); if (edge <= 0) continue; const w = min(1, edge / bake.soft) / (1 + far * far), t = tints[shapes[o + 15]]; r += t[0] * w; g += t[1] * w; b += t[2] * w; wet += shapes[o + 16] * w; all += w; }
  out.push(r / all / 2, g / all / 2, b / all / 2, wet / all);
}
function pack(key, pos, nor, col, tri, more) {
  const n = pos.length / 3, buf = new ArrayBuffer(n * 16), u = new Uint16Array(buf), i8 = new Int8Array(buf), u8 = new Uint8Array(buf);
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { u[i * 8 + k] = Math.round((pos[i * 3 + k] + 1) * 1024); i8[i * 16 + 8 + k] = Math.round(nor[i * 3 + k] * 127); } for (let k = 0; k < 4; k++) u8[i * 16 + 12 + k] = max(0, min(255, Math.round(col[i * 4 + k] * 255))); for (let k = 0; k < 2; k++) u8[i * 16 + 6 + k] = min(255, Math.round(sqrt(more[i * 3 + k] / 4) * 255)); i8[i * 16 + 11] = Math.round(more[i * 3 + 2] * 127); }
  return { key, points: buf, tri };
}
function store(b) {
  const signs = new Uint8Array(S3 / 8); let was = 0; for (let i = 0; i < S3; i++) { const s = D[i] < 0 ? 1 : 0; if (s !== was) signs[i >> 3] |= 1 << (i & 7); was = s; }
  const n = b.points.byteLength / 16, u = new Uint16Array(b.points), i8 = new Int8Array(b.points), u8 = new Uint8Array(b.points), out = new Uint8Array(n * 9); let i = 0; const last = [0, 0, 0, 0];
  for (let o = 0, z = 0; z < S - 1; z++) for (let y = 0; y < S - 1; y++) for (let x = 0; x < S - 1; x++) {
    o = x + S * (y + S * z); const m = mixed(o); if (m === 0 || m === 255) continue; const c = [x, y, z];
    for (let k = 0; k < 3; k++) out[i + n * k] = min(63, max(0, Math.round((u[i * 8 + k] / 1024 - c[k]) * 63)));
    const [a, d] = oct(i8[i * 16 + 8] / 127, i8[i * 16 + 9] / 127, i8[i * 16 + 10] / 127); out[i + n * 3] = a; out[i + n * 4] = d;
    for (let k = 0; k < 4; k++) { const v = u8[i * 16 + 12 + k] >> 2; out[i + n * (5 + k)] = v - last[k] & 63; last[k] = v; } i++;
  }
  return { key: b.key, n, signs, out };
}
function oct(x, y, z) { const s = abs(x) + abs(y) + abs(z) || 1; let a = x / s, b = z / s; if (y < 0) { const t = a; a = (1 - abs(b)) * (t < 0 ? -1 : 1); b = (1 - abs(t)) * (b < 0 ? -1 : 1); } return [Math.round((a + 1) * 31.5), Math.round((b + 1) * 31.5)]; }
function unpack(key, n, signs, out) {
  let was = 0; for (let i = 0; i < S3; i++) { if (signs[i >> 3] >> (i & 7) & 1) was ^= 1; D[i] = was ? -1 : 1; }
  const buf = new ArrayBuffer(n * 16), u = new Uint16Array(buf), i8 = new Int8Array(buf), u8 = new Uint8Array(buf), last = [0, 0, 0, 0]; let i = 0;
  for (let z = 0; z < S - 1; z++) for (let y = 0; y < S - 1; y++) for (let x = 0; x < S - 1; x++) {
    const o = x + S * (y + S * z), m = mixed(o); if (m === 0 || m === 255) continue; ids[o] = i;
    u[i * 8] = (x + out[i] / 63) * 1024; u[i * 8 + 1] = (y + out[i + n] / 63) * 1024; u[i * 8 + 2] = (z + out[i + n * 2] / 63) * 1024;
    let a = out[i + n * 3] / 31.5 - 1, b = out[i + n * 4] / 31.5 - 1, h = 1 - abs(a) - abs(b); if (h < 0) { const t = a; a = (1 - abs(b)) * (t < 0 ? -1 : 1); b = (1 - abs(t)) * (b < 0 ? -1 : 1); } const l = sqrt(a * a + b * b + h * h);
    i8[i * 16 + 8] = a / l * 127; i8[i * 16 + 9] = h / l * 127; i8[i * 16 + 10] = b / l * 127;
    u8[i * 16 + 6] = 90; i8[i * 16 + 11] = 100; for (let k = 0; k < 4; k++) { last[k] = last[k] + out[i + n * (5 + k)] & 63; u8[i * 16 + 12 + k] = last[k] * 4 + 2; } i++;
  }
  return { key, points: buf, tri: faces() };
}

const Rock = { N, S, load, blocks, make, store, unpack, noise3, noise2, at, get cell() { return cell; } };
root.Rock = Rock;
if (typeof WorkerGlobalScope !== 'undefined' && root instanceof WorkerGlobalScope) {
  let use; root.onmessage = e => {
    const m = e.data; if (m.list) { load(m.list, m.cell); use = blocks(); return; }
    const t = performance.now(), b = m.signs ? unpack(m.key, m.n, m.signs, m.out) : make(m.key, use.get(m.key), m.fine);
    root.postMessage({ key: m.key, block: b, ms: performance.now() - t }, b ? [b.points, b.tri.buffer] : []);
  };
}
})(self);
