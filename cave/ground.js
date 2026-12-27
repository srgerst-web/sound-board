const N = 32, CUT = 16, KEEP = 0.3, EYE = 1.62;
export class Ground {
  constructor(cell) { this.cell = cell; this.size = N * cell; this.blocks = new Map(); this.expected = new Set(); }
  add(key, points, tri) { this.blocks.set(key, { at: key.split(',').map(v => v * this.size), points: new Uint16Array(points), tri, grid: null }); }
  sort(b) {
    const { points: p, tri } = b, n = tri.length / 3, k = CUT / (N * 1024), range = new Uint8Array(n * 4), start = new Uint32Array(CUT * CUT + 1), cl = v => Math.max(0, Math.min(CUT - 1, Math.floor((v - 1024) * k)));
    for (let i = 0; i < n; i++) { const a = tri[i * 3] * 8, c = tri[i * 3 + 1] * 8, d = tri[i * 3 + 2] * 8; range[i * 4] = cl(Math.min(p[a], p[c], p[d])); range[i * 4 + 1] = cl(Math.max(p[a], p[c], p[d])); range[i * 4 + 2] = cl(Math.min(p[a + 2], p[c + 2], p[d + 2])); range[i * 4 + 3] = cl(Math.max(p[a + 2], p[c + 2], p[d + 2])); for (let z = range[i * 4 + 2]; z <= range[i * 4 + 3]; z++) for (let x = range[i * 4]; x <= range[i * 4 + 1]; x++) start[x + z * CUT + 1]++; }
    for (let i = 0; i < CUT * CUT; i++) start[i + 1] += start[i]; const fill = start.slice(), list = new Uint32Array(start[CUT * CUT]);
    for (let i = 0; i < n; i++) for (let z = range[i * 4 + 2]; z <= range[i * 4 + 3]; z++) for (let x = range[i * 4]; x <= range[i * 4 + 1]; x++) list[fill[x + z * CUT]++] = i; b.grid = { start, list };
  }
  near(x, z, r, low, high, see) {
    const s = this.size, f = Math.floor, k = this.cell / 1024, w = s / CUT;
    const m = r + this.cell; for (let bx = f((x - m) / s); bx <= f((x + m) / s); bx++) for (let bz = f((z - m) / s); bz <= f((z + m) / s); bz++) for (let by = f((low - this.cell) / s); by <= f((high + this.cell) / s); by++) {
      const b = this.blocks.get(bx + ',' + by + ',' + bz); if (!b) continue; if (!b.grid) this.sort(b); const [ox, oy, oz] = b.at, p = b.points, c = v => Math.max(0, Math.min(CUT - 1, v));
      for (let gx = c(f((x - r - ox) / w)); gx <= c(f((x + r - ox) / w)); gx++) for (let gz = c(f((z - r - oz) / w)); gz <= c(f((z + r - oz) / w)); gz++) for (let i = b.grid.start[gx + gz * CUT]; i < b.grid.start[gx + gz * CUT + 1]; i++) {
        const t = b.grid.list[i] * 3, A = b.tri[t] * 8, B = b.tri[t + 1] * 8, C = b.tri[t + 2] * 8, ay = oy + (p[A + 1] - 1024) * k, by_ = oy + (p[B + 1] - 1024) * k, cy = oy + (p[C + 1] - 1024) * k; if (Math.max(ay, by_, cy) < low || Math.min(ay, by_, cy) > high) continue;
        see(ox + (p[A] - 1024) * k, ay, oz + (p[A + 2] - 1024) * k, ox + (p[B] - 1024) * k, by_, oz + (p[B + 2] - 1024) * k, ox + (p[C] - 1024) * k, cy, oz + (p[C + 2] - 1024) * k);
      }
    }
  }
  line(x, z, from, low, high) {
    let under = -Infinity, over = Infinity, flat = 1;
    this.near(x, z, 0.01, low, high, (ax, ay, az, bx, by, bz, cx, cy, cz) => { const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) return; const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w = 1 - u - v; if (u < -1e-5 || v < -1e-5 || w < -1e-5) return; const y = u * ay + v * by + w * cy; if (y <= from) { if (y > under) { under = y; const px = bx - ax, py = by - ay, pz = bz - az, qx = cx - ax, qy = cy - ay, qz = cz - az, nx = py * qz - pz * qy, ny = pz * qx - px * qz, nz = px * qy - py * qx; flat = Math.abs(ny) / (Math.hypot(nx, ny, nz) || 1); } } else over = Math.min(over, y); });
    return [under, over, flat];
  }
  ready(x, y, z) { const s = this.size, f = Math.floor; for (let a = f((x - 1.5) / s); a <= f((x + 1.5) / s); a++) for (let b = f((y - 2.5) / s); b <= f((y + 2.5) / s); b++) for (let c = f((z - 1.5) / s); c <= f((z + 1.5) / s); c++) if (this.expected.has(a + ',' + b + ',' + c)) return false; return true; }
  place(who, x, y, z) { const [u] = this.line(x, z, y + 1.5, y - 6, y + 1.5); who.x = x; who.z = z; who.y = who.feet = u > -Infinity ? u : y; who.eye = EYE; }
  move(who, dx, dz) {
    const parts = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.08));
    for (let i = 0; i < parts; i++) {
      let x = who.x + dx / parts, z = who.z + dz / parts, tight = 0; if (!this.ready(x, who.feet, z)) return false;
      for (let again = 0; again < 4; again++) {
        let px = 0, pz = 0, most = 0; const heights = [0.6, 1.05, 1.5];
        this.near(x, z, KEEP, who.feet + 0.3, who.feet + 1.8, (...t) => { for (const h of heights) { const q = closest(x, who.feet + h, z, ...t), ex = x - q[0], ey = who.feet + h - q[1], ez = z - q[2], d = Math.hypot(ex, ey, ez), flat = Math.hypot(ex, ez); if (d >= KEEP || flat < d * 0.55 || flat < 1e-6) continue; const reach = Math.sqrt(KEEP * KEEP - ey * ey) - flat; if (reach > most) { most = reach; px = ex / flat; pz = ez / flat; } } });
        tight = most; if (most <= 0.0005) break; x += px * most; z += pz * most;
      }
      if (tight > 0.03) return true; // squeezed from two sides: stay where there was room
      const [under, , flat] = this.line(x, z, who.feet + 0.75, who.feet - 4, who.feet + 0.75), rise = under - who.feet; if (under === -Infinity) return true;
      if (rise > 0.35 || rise > 0.02 && flat < 0.6) return true; /* too high a step, or steeper than about 53 degrees */ who.x = x; who.z = z; who.feet = under;
    }
    return true;
  }
  settle(who, dt) { who.y += (who.feet - who.y) * Math.min(1, dt * 12); const over = this.line(who.x, who.z, who.feet + 0.9, who.feet + 0.9, who.feet + 2)[1], want = Math.max(0.8, Math.min(EYE, over - who.feet - 0.2)); who.eye += (want - who.eye) * Math.min(1, dt * 10); }
}
function closest(px, py, pz, ax, ay, az, bx, by, bz, cx, cy, cz) {
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az, apx = px - ax, apy = py - ay, apz = pz - az, d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz; if (d1 <= 0 && d2 <= 0) return [ax, ay, az];
  const bpx = px - bx, bpy = py - by, bpz = pz - bz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz; if (d3 >= 0 && d4 <= d3) return [bx, by, bz];
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [ax + abx * v, ay + aby * v, az + abz * v]; }
  const cpx = px - cx, cpy = py - cy, cpz = pz - cz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz; if (d6 >= 0 && d5 <= d6) return [cx, cy, cz];
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [ax + acx * w, ay + acy * w, az + acz * w]; }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + d5 - d6); return [bx + (cx - bx) * w, by + (cy - by) * w, bz + (cz - bz) * w]; }
  const q = 1 / (va + vb + vc), v = vb * q, w = vc * q; return [ax + abx * v + acx * w, ay + aby * v + acy * w, az + abz * v + acz * w];
}
