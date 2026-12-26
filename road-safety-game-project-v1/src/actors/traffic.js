// Traffic: vehicles follow lanes, keep their distance, obey signals and give way.
// A scene can direct a vehicle through v.sc = { v, brake, ignorePlayer, hold, lane } (see training/runner.js).
import * as T from 'three';
import * as C from 'cannon-es';
import { G } from '../core/ctx.js';
import { TAU, clamp, wrap, rnd, vary, dist2, pick } from '../core/util.js';
import { MAT } from '../core/geo.js';
import { KINDS, vehicleGeo } from '../vehicles/models.js';
import { PHYS, MATS } from '../core/physics.js';
import { UP, FW } from '../vehicles/player.js';
import { sound } from '../audio/audio.js';
const A = {}, B = {}, D = {}, t1 = new T.Vector3(), up = new C.Vec3(), fw = new C.Vec3();
export const circles = (x, z, yaw, L, W) => { const n = Math.max(1, Math.round(L / W)), q = (L - W) / 2, o = []; for (let i = 0; i < n; i++) { const t = n > 1 ? -q + 2 * q * i / (n - 1) : 0; o.push([x + Math.sin(yaw) * t, z + Math.cos(yaw) * t, W / 2]); } return o; };

export class Traffic {
  constructor(map, opt = {}) {
    this.map = map; this.cars = []; this.agents = []; this.me = { player: true, x: 0, z: 0, vx: 0, vz: 0, R: 2.5, circles: [] }; this.blocked = new Set(opt.blocked || []); this.mix = opt.mix || ['car', 'car', 'auto', 'auto', 'bike', 'bike', 'bike', 'taxi', 'bus', 'truck', 'car'];
    // lanes ordinary traffic may use: never the player's own route, and never one that only leads onto it
    const ok = new Set(Object.keys(map.lanes).filter(k => !this.blocked.has(k))); for (let ch = true; ch;) { ch = false; for (const k of [...ok]) { const p = map.lanes[k][0]; if (p.to.kind === 'end') continue; if (!Object.keys(p.to.conns[k] || {}).some(o => ok.has(o))) { ok.delete(k); ch = true; } } } this.ok = ok; this.open = Object.values(map.lanes).flat().filter(p => ok.has(p.key));
    this.sources = this.open.filter(p => (p.d > 0 ? p.e.a : p.e.b).kind === 'end'); let n = 0; for (let i = 0; n < (opt.count || 0) && i < 900 && this.open.length; i++) { const p = pick(this.open), s = vary(12, p.len - 16); p.at(s, A); if (this.cars.some(o => dist2(o.x, o.z, A.x, A.z) < 190)) continue; this.add(this.mix[n++ % this.mix.length], p, s); }
  }
  add(type, path, s, o = {}) {
    const k = KINDS[type], v = Object.assign({ type, k, path, s, v: 4, lat: 0, ox: 0, oz: 0, oyaw: 0, ph: rnd() * 9, bias: vary(.85, 1.12), stuck: 0, ghost: 0, honk: vary(4, 30), prev: null, x: 0, z: 0, yaw: 0, vx: 0, vz: 0, y: 0, pitch: 0, w: 0, crash: 0, ind: 0, sc: null, lc: 3, wait: 0, circles: [] }, o);
    v.me = new T.Mesh(vehicleGeo(type, o.colour), MAT); v.me.castShadow = true; G.scene.add(v.me); const b = v.b = new C.Body({ mass: k.m, material: MATS.vehicle, shape: new C.Box(new C.Vec3(k.W / 2, (k.H - .2) / 2, k.L / 2)), collisionFilterGroup: PHYS.TRAFFIC, collisionFilterMask: PHYS.PLAYER | PHYS.CRASH, angularDamping: .25, linearDamping: .05, allowSleep: false }); b.v = v;
    b.addEventListener('collide', e => { const q = e.body, pl = q === G.player?.b; if (v.crash || v.parked) return; if (pl || q.v?.crash) { v.crash = .01; v.still = 0; b.collisionFilterGroup = PHYS.CRASH; b.collisionFilterMask = PHYS.ALL; } });
    if (path) { if (path.e) this.plan(v); this.pose(v, 1); v.vx = v.vz = 0; } this.cars.push(v); return v;
  }
  // a stationary vehicle that is part of the scenery until something hits it
  park(type, x, z, yaw, o = {}) { const v = this.add(type, null, 0, { parked: true, v: 0, ...o }); Object.assign(v, { x, z, yaw }); v.b.position.set(x, (v.k.H - .2) / 2 + .02, z); v.b.quaternion.setFromEuler(0, yaw, 0); v.b.type = C.Body.STATIC; v.b.mass = 0; v.b.updateMassProperties(); v.b.collisionFilterGroup = PHYS.STATIC; return v; }
  remove(v) { v.dead = true; v.me.removeFromParent(); if (v.in) G.world.removeBody(v.b); v.in = false; const i = this.cars.indexOf(v); if (i >= 0) this.cars.splice(i, 1); }
  plan(v) { const c = v.path.to.conns[v.path.key]; if (!c) { v.next = null; v.want = v.path.l; return; } let k = Object.keys(c); if (v.goto && c[v.goto]) k = [v.goto]; else if (!v.sc) { const f = k.filter(q => this.ok.has(q)); if (f.length) k = f; } v.turn = k[Math.random() * k.length | 0]; this.link(v); }
  link(v) { const c = v.path.to.conns[v.path.key]; if (!c) { v.next = null; v.want = v.path.l; return; } const o = c[v.turn]; v.next = o[v.path.l] || null; v.want = v.next ? v.path.l : o.findIndex(Boolean); }
  at(v, s, o) { let p = v.path; if (s < 0) { if (v.prev) { p = v.prev; s = Math.max(0, p.len + s); } else s = 0; } else if (s > p.len && v.next) { s -= p.len; p = v.next; if (s > p.len && p.out) { s -= p.len; p = p.out; } } return p.at(s, o); }
  pose(v, dt) {
    const h = v.k.L * .33; this.at(v, v.s + h, A); this.at(v, v.s - h, B); let dx = A.x - B.x, dz = A.z - B.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const w = v.lat + (v.sc ? 0 : Math.sin(v.ph + v.s * .05) * (v.type === 'bike' || v.type === 'auto' ? .35 : .12)), x = (A.x + B.x) / 2 + dz * w + v.ox, z = (A.z + B.z) / 2 - dx * w + v.oz, yaw = Math.atan2(dx, dz) + v.oyaw + clamp(-(v.latV || 0) * .06 - v.lat * .04, -.14, .14) * clamp(v.v / 5, 0, 1);
    v.vx = (x - v.x) / dt; v.vz = (z - v.z) / dt; v.w = wrap(yaw - v.yaw) / dt; v.x = x; v.z = z; v.yaw = yaw; const S = this.map.surf, f = S.height(x + dx * h, z + dz * h), r = S.height(x - dx * h, z - dz * h); v.y += (Math.max(0, (f + r) / 2) - v.y) * .5; v.pitch += (Math.atan2(r - f, 2 * h) - v.pitch) * .5;
  }
  laneFree(v, p, s) { for (const o of this.cars) if (o !== v && !o.crash && o.path === p && Math.abs(o.s - s) < (o.k.L + v.k.L) / 2 + 3 + Math.max(0, o.s < s ? (o.v - v.v) * 1.5 : 0)) return false; p.at(s, D); return dist2(D.x, D.z, this.me.x, this.me.z) > 60; }
  drive(v, dt) {
    const p = v.path, k = v.k, edge = !!p.e, sc = v.sc, front = v.s + k.L / 2; let v0 = k.v * v.bias * (1 - .15 * G.wet);
    if (edge) { const z = this.map.zone(p.e, p.d > 0 ? v.s : p.e.len - v.s); v0 = Math.min(p.e.pr.walk ? v0 : ({ truck: 15, bus: 19, bike: 18, auto: 12 }[v.type] || 21) * v.bias, z.limit / 3.6 * 1.02); for (const m of p.marks) { const d = m - front; if (d > -k.L && d < 45) v0 = Math.min(v0, Math.sqrt(12 + 3.6 * Math.max(0, d - 1))); } if (p.to.kind !== 'end') { const d = p.len - front; v0 = Math.min(v0, Math.sqrt((p.to.kind === 'round' ? 30 : v.next && Math.abs(v.next.turn) > .6 ? 36 : p.to.kind === 'open' ? 40 : 90) + 3.6 * Math.max(0, d))); } }
    else v0 = Math.min(v0, p.round ? 6.6 : Math.abs(p.turn) > .6 ? 6 : 9);
    if (sc && sc.v != null) v0 = Math.max(.01, typeof sc.v === 'function' ? sc.v(v) : sc.v); let gap = 1e9, lead = 0; v.blockedBy = null; v.wait = 0; const stopAt = d => { if (d > -.6 && d < gap) { gap = Math.max(.05, d); lead = 0; return true; } return false; };
    if (edge && !(sc && sc.free)) {
      const a = p.to.arms.find(a => a.e === p.e && a.end === p.end), d = p.stop - front, me = this.me;
      if (d < 50 && d > -1) {
        if (p.to.kind === 'signal') { const l = this.map.light(a); if ((l === 'r' || (l === 'y' && d > v.v * v.v / 7)) && stopAt(d)) v.wait = 1; }
        else if (p.to.kind === 'round' && d < 14) { const n = p.to, th = Math.atan2(a.z - n.z, a.x - n.x), ups = (x, z) => { const r = Math.hypot(x - n.x, z - n.z); if (r > 28) return false; const q = (th - Math.atan2(z - n.z, x - n.x) + 2 * TAU) % TAU; return q > .05 && q < 1.15; }; if (v.stuck < 7 && (this.cars.some(o => o !== v && o.path?.node === n && !o.crash && o.v > .6 && ups(o.x, o.z)) || (Math.hypot(me.vx, me.vz) > 1 && ups(me.x, me.z))) && stopAt(d)) v.wait = 1; }
        else if (p.to.kind === 'open' && d < 12) { const n = p.to, busy = this.cars.some(o => o !== v && !o.crash && o.path?.node === n) || (dist2(me.x, me.z, n.x, n.z) < 300 && Math.hypot(me.vx, me.vz) > .7); if (busy && v.stuck < 9 && stopAt(d)) v.wait = 1; }
      }
      for (const z of p.zeb) { const d = z.s - 2.6 - front; if (d > -.6 && d < 40 && z.z.occ[z.side] && d > v.v * v.v / 11 && stopAt(d)) v.wait = 1; }
    }
    const look = Math.min(45, 8 + v.v * 2.4), n = Math.ceil(look / 1.5), hx = [], hz = [], tx = [], tz = []; for (let i = 0; i < n; i++) { this.at(v, front + .6 + i * 1.5, A); hx.push(A.x + A.tz * v.lat + v.ox); hz.push(A.z - A.tx * v.lat + v.oz); tx.push(A.tx); tz.push(A.tz); }
    for (const o of this.agents) {
      if (o === v || (v.ghost > 0 && o.k && !o.crash) || (sc && ((o.player && sc.ignorePlayer) || (sc.ghost && !o.player)))) continue; const R0 = look + o.R + k.L; if (dist2(o.x, o.z, v.x, v.z) > R0 * R0) continue;
      for (const c of o.circles) { const R = (k.W / 2 + c[2] + (sc && sc.squeeze ? .05 : .28)) ** 2; for (let i = 0; i < n; i++) { const g = .6 + i * 1.5 - c[2]; if (g >= gap) break; if (dist2(hx[i], hz[i], c[0], c[1]) < R) { gap = Math.max(.05, g); lead = Math.max(0, o.vx * tx[i] + o.vz * tz[i]); v.blockedBy = o; v.wait = 0; break; } } }
    }
    // intelligent driver model; a tailgating driver uses a shorter headway
    const hw = sc?.headway ?? 1.1, s0 = sc?.s0 ?? 1.6, ss = s0 + Math.max(0, v.v * hw + v.v * (v.v - lead) / (2 * Math.sqrt(k.a * 3.2))); let a = k.a * (sc?.push || 1) * (1 - (v.v / Math.max(.5, v0)) ** 4 - (gap < 900 ? (ss / Math.max(.3, gap)) ** 2 : 0)); a = clamp(a, sc?.brake || -7.5, k.a * (sc?.push || 1)); if (sc?.brake && v0 < v.v) a = sc.brake;
    v.v = Math.max(0, v.v + a * dt); if (gap < .5 && v.v < 1) v.v = 0; v.braking = a < -.8;
    v.lc -= dt; const nL = edge ? p.e.off.length : 1;
    if (edge && nL > 1 && v.lc < 0 && v.s > 8 && p.len - v.s > 22 && !(sc && sc.keep)) {
      const slow = v.blockedBy && lead < v0 * .6 && gap < 24 && !v.wait && p.len - v.s > 60; let t = sc?.lane ?? (v.want !== p.l ? v.want : slow || Math.random() < dt * .02 ? clamp(p.l + (slow ? -1 : Math.random() < .5 ? -1 : 1), 0, nL - 1) : p.l); if (slow && t === p.l) t = p.l + 1; t = clamp(p.l + Math.sign(t - p.l), 0, nL - 1);
      if (t !== p.l) { const all = this.map.lanes[p.key], q = all[t], s = v.s / p.len * q.len; if (sc?.force || this.laneFree(v, q, s)) { v.lat += p.e.off[p.l] - p.e.off[t]; v.ind = t < p.l ? -1 : 1; v.path = q; v.s = s; if (p.to.conns[p.key]) { this.link(v); if (!v.next && v.s > q.len - 60) this.plan(v); } v.lc = slow ? 7 : 4; } else v.lc = .6; }
    }
    if (edge && !v.next && p.to.kind !== 'end' && v.path.len - v.s < 40) { const c = v.path.to.conns[v.path.key], ok = Object.keys(c).filter(q => c[q][v.path.l]); v.turn = ok[Math.random() * ok.length | 0]; this.link(v); }
    const dl = (sc?.drift || 1.5) * dt * clamp(v.v / 3, 0, 1); v.latV = v.lat ? -Math.sign(v.lat) : 0; v.lat = Math.abs(v.lat) < dl ? 0 : v.lat - Math.sign(v.lat) * dl; if (!v.lat && v.ind && !(edge && v.next && Math.abs(v.next.turn) > .6 && p.len - v.s < 40)) v.ind = 0;
    if (edge && v.next && Math.abs(v.next.turn) > .6 && p.len - v.s < 40) v.ind = v.next.turn > 0 ? -1 : 1; // -1 right, 1 left
    const f = Math.exp(-dt * clamp(v.v / 3, 0, 1) * 1.2); v.ox *= f; v.oz *= f; v.oyaw *= f; v.ghost -= dt; if (v.v < .3 && !v.wait) v.stuck += dt; else if (v.v > 1) v.stuck = 0; else if (v.wait) v.stuck += dt * .7; if (v.stuck > 8 + v.ph && v.blockedBy?.k && !sc) { v.ghost = 3; v.stuck = 0; }
    v.honk -= dt; if (v.honk < 0) { v.honk = vary(12, 45); if (v.v < 2 || v.blockedBy === this.me) { if (!v.wait) sound.honk(v); if (v.blockedBy === this.me) v.honk = vary(4, 8); } }
    v.s += v.v * dt; while (v.s > v.path.len) { if (v.path.to?.kind === 'end' || (!v.path.e && !v.path.out)) return this.recycle(v); v.s -= v.path.len; v.prev = v.path; if (v.path.e) { if (!v.next) this.plan(v); if (!v.next) { const c = v.path.to.conns[v.path.key]; v.turn = Object.keys(c).find(q => c[q][v.path.l]); this.link(v); } v.path = v.next; v.next = v.path.out; } else { v.path = v.path.out; this.plan(v); } } this.pose(v, dt);
  }
  recycle(v) { // reached the edge of the map
    const far = this.sources.filter(p => { p.at(4, D); return dist2(D.x, D.z, this.me.x, this.me.z) > 110 ** 2 && !this.cars.some(o => o !== v && dist2(o.x, o.z, D.x, D.z) < 150); }); if (v.sc || v.scripted || !far.length) { if (v.scripted || v.sc) return this.remove(v); v.s = v.path.len - .1; v.v = 0; return; }
    Object.assign(v, { path: far[Math.random() * far.length | 0], s: 4, prev: null, lat: 0, ox: 0, oz: 0, oyaw: 0 }); this.plan(v); this.pose(v, 1); v.vx = v.vz = 0;
  }
  crashed(v, dt) {
    const b = v.b, q = b.quaternion, P = this.me; v.crash += dt; v.x = b.position.x; v.z = b.position.z; v.vx = b.velocity.x; v.vz = b.velocity.z; v.v = 0; q.vmult(FW, fw); v.yaw = Math.atan2(fw.x, fw.z); const sp = b.velocity.length() + b.angularVelocity.length(); v.still = sp < .6 ? (v.still || 0) + dt : 0; if (v.still < 2.2 && v.crash < 14) return;
    q.vmult(UP, up); const upright = up.y > .8 || v.type === 'bike' || v.type === 'auto'; if (!v.path) return; const near = v.path.project(v.x, v.z, v.s - 25, v.s + 40), yaw = v.yaw, off = Math.abs(wrap(yaw - Math.atan2(near.tx, near.tz)));
    if (upright && near.d < 9 && off < 2.2) { const ox = v.x, oz = v.z; v.s = near.s; v.lat = v.ox = v.oz = v.oyaw = 0; this.release(v); this.pose(v, 1); v.ox = ox - v.x; v.oz = oz - v.z; v.oyaw = wrap(yaw - v.yaw); this.pose(v, 1); v.vx = v.vz = 0; } else if (Math.hypot(v.x - P.x, v.z - P.z) > 55 || v.crash > 14) this.remove(v);
  }
  release(v) { v.crash = 0; v.v = 0; v.stuck = 0; v.b.collisionFilterGroup = PHYS.TRAFFIC; v.b.collisionFilterMask = PHYS.PLAYER | PHYS.CRASH; if (v.in) { G.world.removeBody(v.b); v.in = false; } }
  update(dt) {
    const P = G.player, m = this.me; if (P) Object.assign(m, { x: P.b.position.x, z: P.b.position.z, vx: P.b.velocity.x, vz: P.b.velocity.z, circles: P.circles() });
    this.agents = P ? [m] : []; for (const v of this.cars) { v.R = v.k.L / 2; v.circles = circles(v.x, v.z, v.yaw, v.k.L, v.k.W); this.agents.push(v); } G.people?.update(dt, this.agents);
    for (const v of this.cars.slice()) {
      const x = v.x, z = v.z, y = v.yaw, b = v.b; if (!v.parked) { if (v.crash) this.crashed(v, dt); else { if (v.sc?.tick) v.sc.tick(v, dt); if (!v.dead) this.drive(v, dt); } } if (v.dead) continue; const near = dist2(v.x, v.z, m.x, m.z) < 4900;
      if (!v.crash) { if (near !== !!v.in) { v.in = !v.in; v.in ? G.world.addBody(b) : G.world.removeBody(b); } if (v.in && !v.parked) { b.position.set(x, (v.k.H - .2) / 2 + .22, z); b.quaternion.setFromEuler(0, y, 0); const j = Math.hypot(v.vx, v.vz) > 40; v.bx = j ? 0 : v.vx; v.bz = j ? 0 : v.vz; b.velocity.set(v.bx, 0, v.bz); b.angularVelocity.set(0, j ? 0 : v.w, 0); } }
      const me = v.me; if (v.crash) { me.quaternion.copy(b.quaternion); t1.set(0, -(v.k.H - .2) / 2 - .02, 0).applyQuaternion(me.quaternion); me.position.set(b.position.x + t1.x, b.position.y + t1.y, b.position.z + t1.z); } else { me.position.set(v.x, v.y, v.z); me.rotation.set(v.pitch, v.yaw, 0, 'YXZ'); }
    }
  }
  hold() { for (const v of this.cars) if (v.in && !v.crash && !v.parked) { v.b.velocity.set(v.bx, 0, v.bz); v.b.position.y = (v.k.H - .2) / 2 + .22; } }
}
