// What is under every half metre of the map. Wheels, buildings and the camera all read it.
export const GROUND = 0, ROAD = 1, WALK = 2, MEDIAN = 3, BUILDING = 4;
const HT = [-.03, 0, .15, .2, .1];
export class Surface {
  constructor([x0, z0, x1, z1]) { this.x0 = x0; this.z0 = z0; this.x1 = x1; this.z1 = z1; this.w = Math.ceil((x1 - x0) * 2); this.h = Math.ceil((z1 - z0) * 2); this.a = new Uint8Array(this.w * this.h); this.breakers = []; this.potholes = []; this.puddles = []; }
  type(x, z) { const i = Math.floor((x - this.x0) * 2), j = Math.floor((z - this.z0) * 2); return i < 0 || j < 0 || i >= this.w || j >= this.h ? 0 : this.a[j * this.w + i]; }
  inside(x, z, m = 5) { return x > this.x0 + m && x < this.x1 - m && z > this.z0 + m && z < this.z1 - m; }
  fill(P, type) { // convex polygon
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    for (let z = Math.floor(z0 * 2) / 2 + .25; z <= z1 + .25; z += .5) for (let x = Math.floor(x0 * 2) / 2 + .25; x <= x1 + .25; x += .5) {
      let pos = 0, neg = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], d = (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]); if (d > .05) pos = 1; if (d < -.05) neg = 1; }
      if (!(pos && neg)) { const i = Math.floor((x - this.x0) * 2), j = Math.floor((z - this.z0) * 2); if (i >= 0 && j >= 0 && i < this.w && j < this.h) this.a[j * this.w + i] = type; }
    }
  }
  cellH(i, j) { return i < 0 || j < 0 || i >= this.w || j >= this.h ? -.03 : HT[this.a[j * this.w + i]]; }
  // height felt by a wheel: kerbs, medians, speed breakers and potholes
  height(x, z) {
    const fx = (x - this.x0) * 2 - .5, fz = (z - this.z0) * 2 - .5, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    let h = (this.cellH(i, j) * (1 - u) + this.cellH(i + 1, j) * u) * (1 - v) + (this.cellH(i, j + 1) * (1 - u) + this.cellH(i + 1, j + 1) * u) * v;
    for (const b of this.breakers) { const dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz > 260) continue; const a = dx * b.tx + dz * b.tz, l = Math.abs(dx * b.tz - dz * b.tx); if (Math.abs(a) < 1 && l < b.half && l > b.med) h = Math.max(h, .11 * Math.cos(a * Math.PI / 2) ** 2); }
    for (const p of this.potholes) { const d = ((x - p.x) ** 2 + (z - p.z) ** 2) / (p.r * p.r); if (d < 1) h -= p.d * (1 - d); }
    return h;
  }
  water(x, z) { let w = 0; for (const p of this.puddles) if ((x - p.x) ** 2 + (z - p.z) ** 2 < p.r * p.r) w = Math.max(w, p.deep); return w; }
}
