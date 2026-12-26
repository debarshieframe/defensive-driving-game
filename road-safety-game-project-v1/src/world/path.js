import { clamp, lerp } from '../core/util.js';
// Polyline resampled to even steps. at(s) gives a position and direction s metres along it.
export class Path {
  constructor(raw, step = 2) {
    const L = [0]; for (let i = 1; i < raw.length; i++) L.push(L[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    this.len = L[L.length - 1]; this.n = Math.max(2, Math.round(this.len / step)); this.ds = this.len / this.n; this.x = []; this.z = [];
    let j = 1;
    for (let i = 0; i <= this.n; i++) {
      const s = i * this.ds; while (j < raw.length - 1 && L[j] < s) j++;
      const t = clamp((s - L[j - 1]) / (L[j] - L[j - 1] || 1), 0, 1);
      this.x.push(lerp(raw[j - 1][0], raw[j][0], t)); this.z.push(lerp(raw[j - 1][1], raw[j][1], t));
    }
  }
  at(s, o = {}) {
    const f = clamp(s / this.ds, 0, this.n - 1e-6), i = f | 0, t = f - i, x = this.x, z = this.z;
    let dx = x[i + 1] - x[i], dz = z[i + 1] - z[i]; const k = t < .5 ? i - 1 : i + 1;
    if (k >= 0 && k < this.n) { const w = Math.abs(t - .5); dx = lerp(dx, x[k + 1] - x[k], w); dz = lerp(dz, z[k + 1] - z[k], w); }
    const m = Math.hypot(dx, dz) || 1;
    o.x = lerp(x[i], x[i + 1], t); o.z = lerp(z[i], z[i + 1], t); o.tx = dx / m; o.tz = dz / m; return o;
  }
  // position offset sideways; positive lat is to the LEFT of the direction of travel
  pos(s, lat, o = {}) { this.at(s, o); o.x += o.tz * lat; o.z -= o.tx * lat; return o; }
  // nearest point; from/to limit the search. Returns {s, lat, d}
  project(px, pz, from = 0, to = this.len) {
    let b = 1e12, bi = 0; const i0 = clamp(Math.floor(from / this.ds), 0, this.n), i1 = clamp(Math.ceil(to / this.ds), 0, this.n);
    for (let i = i0; i <= i1; i++) { const d = (this.x[i] - px) ** 2 + (this.z[i] - pz) ** 2; if (d < b) { b = d; bi = i; } }
    const p = this.at(bi * this.ds), dx = px - p.x, dz = pz - p.z;
    return { s: clamp(bi * this.ds + dx * p.tx + dz * p.tz, 0, this.len), lat: dx * p.tz - dz * p.tx, d: Math.sqrt(b), tx: p.tx, tz: p.tz };
  }
}
// Points are [x, z, cornerSize]; corners are rounded with a curve of that size.
export function filletPath(P) {
  const o = [[P[0][0], P[0][1]]];
  for (let i = 1; i < P.length - 1; i++) {
    const [x, z, r = 40] = P[i], a = P[i - 1], b = P[i + 1], la = Math.hypot(a[0] - x, a[1] - z), lb = Math.hypot(b[0] - x, b[1] - z), t = Math.min(r, la * .48, lb * .48);
    const p = [x + (a[0] - x) / la * t, z + (a[1] - z) / la * t], q = [x + (b[0] - x) / lb * t, z + (b[1] - z) / lb * t];
    for (let k = 0; k <= 16; k++) { const u = k / 16, v = 1 - u; o.push([v * v * p[0] + 2 * u * v * x + u * u * q[0], v * v * p[1] + 2 * u * v * z + u * u * q[1]]); }
  }
  o.push([P[P.length - 1][0], P[P.length - 1][1]]); return o;
}
