import * as T from 'three';
import { TAU } from '../core/util.js';
import { Geo } from '../core/geo.js';
// All text on signs, shops and the road shares one texture.
export class SignAtlas {
  constructor() { this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = 2048; this.cx = this.cv.getContext('2d'); this.ax = this.ay = this.ah = 0; this.cells = {}; this.signs = new Geo(); this.decals = new Geo(); }
  sign(text, bg = '#0b5c3d', fg = '#fff', w = 512, h = 128, kind = '') {
    const key = text + bg + fg + w + kind; if (this.cells[key]) return this.cells[key];
    if (this.ax + w > 2048) { this.ax = 0; this.ay += this.ah + 4; this.ah = 0; }
    const x = this.ax, y = this.ay, c = this.cx; this.ax += w + 4; this.ah = Math.max(this.ah, h);
    c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); c.textAlign = 'center'; c.textBaseline = 'middle';
    const ring = (k, i) => { c.fillStyle = k; c.beginPath(); c.arc(w / 2, h / 2, w * i, 0, TAU); c.fill(); };
    if (kind === 'limit') { ring('#d8261c', .49); ring('#fff', .36); }
    else if (kind === 'noentry') { ring('#d8261c', .49); c.fillStyle = '#fff'; c.fillRect(w * .18, h * .41, w * .64, h * .18); }
    else if (kind === 'tri' || kind === 'give') {
      const T3 = (m, k) => { c.fillStyle = k; c.beginPath(); if (kind === 'tri') { c.moveTo(w / 2, 4 + m * 1.5); c.lineTo(w - 4 - m * 1.4, h - 14 - m * .7); c.lineTo(4 + m * 1.4, h - 14 - m * .7); } else { c.moveTo(w / 2, h - 4 - m * 1.5); c.lineTo(w - 4 - m * 1.4, 14 + m * .7); c.lineTo(4 + m * 1.4, 14 + m * .7); } c.fill(); };
      T3(0, '#d8261c'); T3(18, '#fff');
    } else if (kind !== 'paint') { c.fillStyle = bg; c.fillRect(0, 0, w, h); if (kind !== 'plain') { c.strokeStyle = fg; c.lineWidth = 5; c.strokeRect(8, 8, w - 16, h - 16); } }
    if (text) {
      const L = text.split('\n'), tri = kind === 'tri'; let f = kind === 'limit' ? h * .42 : tri ? h * .2 : kind === 'give' ? h * .15 : (h / L.length) * .66;
      const font = () => { c.font = `800 ${f}px "Baloo 2",system-ui,sans-serif`; }; c.fillStyle = fg; font();
      const mw = Math.max(...L.map(l => c.measureText(l).width)), lim = w * (tri || kind === 'give' ? .42 : .88); if (mw > lim) { f *= lim / mw; font(); }
      const cy = tri ? .68 : kind === 'give' ? .34 : .53; L.forEach((l, i) => c.fillText(l, w / 2, h * cy + (i - (L.length - 1) / 2) * f * 1.05));
    }
    c.restore(); return this.cells[key] = [x / 2048, 1 - (y + h) / 2048, (x + w) / 2048, 1 - y / 2048];
  }
  limit(n) { return this.sign(n + '', '', '#1d1a16', 128, 128, 'limit'); }
  warn(t) { return this.sign(t, '', '#1d1a16', 192, 192, 'tri'); }
  frame(x, y, z, yaw) { return this.signs.at(x, y, z, yaw); }
  // board whose readable side faces +z of the current frame
  panel(uv, x, y, z, w, h) {
    const g = this.signs, P = [[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]].map(p => g.w(p)), [a, b, c, d] = uv;
    g.tri(P[0], P[1], P[2], '#fff', [a, b, c, b, c, d]); g.tri(P[0], P[2], P[3], '#fff', [a, b, c, d, a, d]);
  }
  // words painted on the road, read by traffic moving in direction (fx, fz)
  road(x, z, fx, fz, text, len = 5, w = 2.8) {
    const uv = this.sign(text, '#000', '#f1ede0', 256, 256, 'paint'), rx = -fz, rz = fx, q = (r, f) => [x + rx * r * w / 2 + fx * f * len / 2, .016, z + rz * r * w / 2 + fz * f * len / 2], [a, b, u, d] = uv;
    this.decals.tri(q(-1, -1), q(1, -1), q(1, 1), '#fff', [a, b, u, b, u, d]); this.decals.tri(q(-1, -1), q(1, 1), q(-1, 1), '#fff', [a, b, u, d, a, d]);
  }
  build(group) {
    const tex = new T.CanvasTexture(this.cv); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
    if (this.signs.p.length) group.add(this.signs.mesh(new T.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: '#fff', emissiveIntensity: .4, vertexColors: true, alphaTest: .4 })));
    if (this.decals.p.length) group.add(this.decals.mesh(new T.MeshLambertMaterial({ map: tex, vertexColors: true, alphaTest: .4, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -9 })));
  }
}
