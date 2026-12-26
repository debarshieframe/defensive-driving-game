import * as T from 'three';
import { TAU } from './util.js';
const cache = {}; export const col = c => cache[c] || (cache[c] = new T.Color(c));
// Collects low-poly shapes with vertex colours into one mesh, so a whole block costs one draw call.
export class Geo {
  constructor() { this.p = []; this.c = []; this.u = []; this.at(0, 0, 0, 0); }
  at(x, y, z, yaw = 0) { this.ox = x; this.oy = y; this.oz = z; this.cs = Math.cos(yaw); this.sn = Math.sin(yaw); return this; }
  w(v) { return [this.ox + v[0] * this.cs + v[2] * this.sn, this.oy + v[1], this.oz - v[0] * this.sn + v[2] * this.cs]; }
  tri(a, b, c, k, uv) { this.p.push(...a, ...b, ...c); const q = col(k); for (let i = 0; i < 3; i++) this.c.push(q.r, q.g, q.b); if (uv) this.u.push(...uv); }
  // world-space face, turned away from point m (or upwards when m is missing)
  face(P, k, m) {
    const [a, b, c] = P, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, d = m ? nx * (a[0] - m[0]) + ny * (a[1] - m[1]) + nz * (a[2] - m[2]) : ny;
    if (d < 0) P = P.slice().reverse(); for (let i = 1; i < P.length - 1; i++) this.tri(P[0], P[i], P[i + 1], k);
  }
  // box whose top can differ in size and be shifted: base centre x, y, z
  tbox(x, y, z, w, h, d, w2, d2, k, top = k, sz = 0) {
    const B = [[-1, -1], [1, -1], [1, 1], [-1, 1]], b = B.map(q => this.w([x + q[0] * w / 2, y, z + q[1] * d / 2])), t = B.map(q => this.w([x + q[0] * w2 / 2, y + h, z + sz + q[1] * d2 / 2])), m = this.w([x, y + h / 2, z + sz / 2]);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.face([b[i], b[j], t[j], t[i]], k, m); } this.face(t, top, m); this.face(b, k, m);
  }
  box(x, y, z, w, h, d, k, top) { this.tbox(x, y, z, w, h, d, w, d, k, top); }
  cyl(x, y, z, r, r2, h, n, k, axis = 'y') {
    const m = [], t = [], c = this.w(axis === 'y' ? [x, y + h / 2, z] : [x, y, z]);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + .4, s = Math.sin(a), q = Math.cos(a);
      if (axis === 'y') { m.push(this.w([x + q * r, y, z + s * r])); t.push(this.w([x + q * r2, y + h, z + s * r2])); }
      else if (axis === 'x') { m.push(this.w([x - h / 2, y + q * r, z + s * r])); t.push(this.w([x + h / 2, y + q * r2, z + s * r2])); }
      else { m.push(this.w([x + q * r, y + s * r, z - h / 2])); t.push(this.w([x + q * r2, y + s * r2, z + h / 2])); }
    }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.face([m[i], m[j], t[j], t[i]].slice(0, r2 > .001 ? 4 : 3), k, c); } if (r2 > .001) this.face(t, k, c); if (r > .001) this.face(m, k, c);
  }
  ball(x, y, z, r, k, sy = 1) {
    const N = 7, m = this.w([x, y, z]), R = [[-.95, .3], [-.35, .94], [.35, .94], [.95, .3]].map(([h, q]) => Array.from({ length: N }, (_, i) => this.w([x + Math.cos(i / N * TAU) * q * r, y + h * r * sy, z + Math.sin(i / N * TAU) * q * r])));
    for (let l = 0; l < 3; l++) for (let i = 0; i < N; i++) { const j = (i + 1) % N; this.face([R[l][i], R[l][j], R[l + 1][j], R[l + 1][i]], k, m); } this.face(R[3], k, m); this.face(R[0], k, m);
  }
  mesh(mat) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    if (this.u.length) g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.computeVertexNormals(); return mat ? new T.Mesh(g, mat) : g;
  }
}
export const MAT = new T.MeshLambertMaterial({ vertexColors: true });
export const MAT2 = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
export const ROADMAT = new T.MeshLambertMaterial({ vertexColors: true });
export const PAINT = new T.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
