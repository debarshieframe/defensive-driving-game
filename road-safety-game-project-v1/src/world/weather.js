// Daylight, night, fog, rain, street lamps and vehicle lights.
import * as T from 'three';
import { G } from '../core/ctx.js';
import { clamp, lerp } from '../core/util.js';
const glow = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.25, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); };
const DAY = { hor: new T.Color('#ecdcbd'), top: new T.Color('#6db6d6') }, WET = { hor: new T.Color('#aab4b8'), top: new T.Color('#7c8b93') }, NIGHT = { hor: new T.Color('#1b2233'), top: new T.Color('#0a0f1f') };
export class Weather {
  constructor(scene, map, o = {}) {
    this.scene = scene; this.cur = { night: 0, fog: 0, rain: 0, wet: 0, ...o }; this.to = { ...this.cur }; const root = this.root = new T.Group(); scene.add(root);
    scene.fog = new T.Fog('#ecdcbd', 120, 620); this.hemi = new T.HemisphereLight('#dcecf5', '#b99a6a', 2); this.sun = new T.DirectionalLight('#ffeccb', 2.6); const s = this.sun; s.castShadow = true; s.shadow.mapSize.set(2048, 2048); Object.assign(s.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 20, far: 260 }); s.shadow.bias = -.0006; s.shadow.normalBias = .05; root.add(this.hemi, s, s.target);
    const g = new T.SphereGeometry(900, 16, 10); g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); this.sky = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })); this.sky.renderOrder = -1; root.add(this.sky);
    const tex = this.tex = glow(), pts = (n, size) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3), 3)); const p = new T.Points(g, new T.PointsMaterial({ size, map: tex, vertexColors: true, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); p.frustumCulled = false; p.n = 0; p.max = n; root.add(p); return p; };
    this.small = pts(500, .75); this.big = pts(260, 2.6); this.hasNight = !!(o.nightPossible || o.night);
    if (this.hasNight) {
      this.spot = new T.SpotLight('#fff1d0', 0, 120, .5, .6, 1); root.add(this.spot, this.spot.target); const L = map.lamps; if (L.length) { const g = new T.CircleGeometry(8, 14); g.rotateX(-Math.PI / 2); this.pools = new T.InstancedMesh(g, new T.MeshBasicMaterial({ map: this.poolTex = glow(), color: '#ffb760', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false }), L.length); { const uv = g.attributes.uv; uv.needsUpdate = true; } const m = new T.Matrix4(); L.forEach((l, i) => this.pools.setMatrixAt(i, m.makeTranslation(l[0], .2, l[2]))); root.add(this.pools); }
      this.lampPts = pts(Math.max(1, L.length), 3.2); L.forEach((l, i) => { this.lampPts.geometry.attributes.position.setXYZ(i, ...l); }); this.lampPts.n = L.length;
    }
    const R = 700, rg = new T.BufferGeometry(); this.drops = Array.from({ length: R }, () => [Math.random() * 40 - 20, Math.random() * 16, Math.random() * 40 - 20]); rg.setAttribute('position', new T.BufferAttribute(new Float32Array(R * 6), 3)); this.rain = new T.LineSegments(rg, new T.LineBasicMaterial({ color: '#c6d4dc', transparent: true, opacity: .45, fog: false })); this.rain.frustumCulled = false; root.add(this.rain); this.apply(true);
  }
  set(o) { Object.assign(this.to, o); }
  apply(now) {
    const c = this.cur, n = c.night, h = new T.Color().copy(DAY.hor).lerp(WET.hor, Math.max(c.rain, c.fog)).lerp(NIGHT.hor, n), t = new T.Color().copy(DAY.top).lerp(WET.top, Math.max(c.rain, c.fog)).lerp(NIGHT.top, n); this.scene.background = h; this.scene.fog.color.copy(h); const cf = c.fog; this.scene.fog.near = lerp(lerp(lerp(130, 60, c.rain), 4, cf), Math.min(30, 130), n * .5); this.scene.fog.far = lerp(lerp(lerp(620, 260, c.rain), 58, cf), 330, n * (1 - cf) * .6);
    if (now || this._k !== n + c.fog * 7 + c.rain * 13) { this._k = n + c.fog * 7 + c.rain * 13; const p = this.sky.geometry.attributes.position, q = this.sky.geometry.attributes.color; for (let i = 0; i < p.count; i++) { const f = clamp(p.getY(i) / 900 * 2.2, 0, 1) * (1 - cf); q.setXYZ(i, lerp(h.r, t.r, f), lerp(h.g, t.g, f), lerp(h.b, t.b, f)); } q.needsUpdate = true; }
    const dull = 1 - .55 * Math.max(c.rain, c.fog); this.sun.intensity = lerp(2.6 * dull, .22, n); this.sun.color.set(n > .5 ? '#8fa6d8' : '#ffeccb'); this.hemi.intensity = lerp(lerp(2, 1.9, c.rain), .62, n); if (this.pools) { this.pools.material.opacity = clamp((n - .3) * 1.1, 0, .55); this.pools.visible = n > .3; }
    G.night = n; G.wet = c.wet; G.fog = c.fog; G.rain = c.rain > .3;
  }
  dot(p, x, y, z, r, g, b) { if (p.n >= p.max) return; const i = p.n++; p.geometry.attributes.position.setXYZ(i, x, y, z); p.geometry.attributes.color.setXYZ(i, r, g, b); }
  update(dt, focus, cam) {
    let ch = false; for (const k of ['night', 'fog', 'rain', 'wet']) { const d = this.to[k] - this.cur[k]; if (d) { this.cur[k] += clamp(d, -dt * .12, dt * .12); ch = true; } } if (ch) this.apply();
    const tx = Math.round(focus.x / 2) * 2, tz = Math.round(focus.z / 2) * 2; this.sun.target.position.set(tx, 0, tz); this.sun.position.set(tx + 62, 105, tz + 48); this.sky.position.copy(cam); this.rain.visible = this.cur.rain > .05;
    if (this.rain.visible) { const a = this.rain.geometry.attributes.position, P = G.player, vx = P ? P.b.velocity.x : 0, vz = P ? P.b.velocity.z : 0, m = this.drops.length * this.cur.rain | 0; this.rain.geometry.setDrawRange(0, m * 2); for (let i = 0; i < m; i++) { const d = this.drops[i]; d[1] -= 17 * dt; d[0] -= vx * dt; d[2] -= vz * dt; if (d[1] < -3) d[1] += 16; for (const k of [0, 2]) { if (d[k] < -20) d[k] += 40; if (d[k] > 20) d[k] -= 40; } const x = cam.x + d[0], y = cam.y + d[1] - 2, z = cam.z + d[2]; a.setXYZ(i * 2, x, y, z); a.setXYZ(i * 2 + 1, x + vx * .025, y + .55, z + vz * .025); } a.needsUpdate = true; }
    this.lights();
  }
  lights() {
    const { small: s, big: b } = this, n = this.cur.night, lit = n > .25 || this.cur.rain > .4 || this.cur.fog > .3, blink = G.time % .8 < .45, P = G.player; s.n = b.n = 0;
    for (const v of G.traffic?.cars || []) { if (v.parked && !v.hazard) continue; const sy = Math.sin(v.yaw), cy = Math.cos(v.yaw), L = v.k.L / 2 + .06, W = v.k.W / 2 - .16, two = v.type === 'bike', y = (two ? .9 : v.type === 'bus' || v.type === 'truck' ? 1 : .65) + v.y, at = (l, f) => [v.x + cy * l + sy * f, y, v.z - sy * l + cy * f]; for (const q of two ? [0] : [-W, W]) { if (lit && !v.parked) { const k = v.highBeam ? 2.2 : 1; this.dot(k > 1 || n > .3 ? b : s, ...at(q, L), .9 * k, .85 * k, .65 * k); this.dot(s, ...at(q, -L), .7, .05, .03); } if (v.braking || (v.v < .2 && v.wait)) this.dot(s, ...at(q, -L), 1.3, .12, .06); if (blink && (v.hazard || (v.ind && (two || Math.sign(q) === v.ind)))) for (const f of [L, -L]) this.dot(s, ...at(q, f), 1.4, .7, .05); } if (v.type === 'ambulance' && v.siren) this.dot(b, v.x, 2.2, v.z, ...(G.time % .4 < .2 ? [1.6, .1, .1] : [.15, .3, 1.8])); }
    if (P) {
      const m = P.rig.matrixWorld, v = new T.Vector3(), put = (l, set, ...c) => { for (const q of l) { v.set(...q).applyMatrix4(m); this.dot(set, v.x, v.y, v.z, ...c); } }; if (P.beam) { put(P.lampPos.tail, s, .7, .05, .03); if (n > .3) put(P.lampPos.head, s, .9, .85, .6); } if (P.brake > .1) put(P.lampPos.tail, s, 1.4, .1, .05); if (blink) { if (P.ind > 0 || P.hazard) put(P.lampPos.indL, s, 1.5, .7, .05); if (P.ind < 0 || P.hazard) put(P.lampPos.indR, s, 1.5, .7, .05); }
      if (this.spot) { const h = P.beam, p = P.b.position, f = [Math.sin(P.yaw), Math.cos(P.yaw)]; this.spot.intensity = h ? (h > 1 ? 420 : 210) * clamp(n * 1.4 + this.cur.fog * .4, 0, 1) : 0; this.spot.distance = h > 1 ? 130 : 62; this.spot.angle = h > 1 ? .42 : .56; this.spot.position.set(p.x + f[0] * 1.6, p.y + .55, p.z + f[1] * 1.6); this.spot.target.position.set(p.x + f[0] * 20, h > 1 ? .2 : -1.4, p.z + f[1] * 20); }
    }
    if (this.lampPts) { const k = clamp((n - .3) * 2, 0, 1.1), c = this.lampPts.geometry.attributes.color; if (this._l !== k) { this._l = k; for (let i = 0; i < this.lampPts.n; i++) c.setXYZ(i, k, k * .72, k * .4); c.needsUpdate = true; } }
    for (const p of [s, b]) { p.geometry.setDrawRange(0, p.n); p.geometry.attributes.position.needsUpdate = p.geometry.attributes.color.needsUpdate = true; }
  }
  dispose() { this.root.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); this.sun.shadow.map?.dispose(); this.tex.dispose(); this.root.removeFromParent(); }
}
