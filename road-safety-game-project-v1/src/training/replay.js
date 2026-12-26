// Keeps the last few seconds of the drive and plays them back from outside the vehicle.
import * as T from 'three';
import { G } from '../core/ctx.js';
import { clamp } from '../core/util.js';
const HZ = 30, KEEP = 6 * HZ;
export class Replay {
  constructor() { this.frames = []; this.acc = 0; this.playing = false; }
  record(dt) { this.acc += dt; if (this.acc < 1 / HZ) return; this.acc = 0; const P = G.player, m = P.mesh; this.frames.push({ p: m.position.clone(), q: m.quaternion.clone(), rz: P.rig.rotation.z, st: P.steer, v: G.traffic.cars.map(c => [c.me, c.me.position.clone(), c.me.quaternion.clone()]), h: G.people.list.map(p => [p.x, p.y, p.z, p.yaw, p.tip, p.ph, p.mv]) }); if (this.frames.length > KEEP) this.frames.shift(); }
  start(done) { if (this.frames.length < HZ) return done(); this.playing = true; this.i = 0; this.done = done; const P = this.frames[this.frames.length - 1]; this.hidden = G.traffic.cars.filter(c => !this.frames[0].v.some(v => v[0] === c.me)); this.keep = G.people.list.map(p => [p.x, p.y, p.z, p.yaw, p.tip, p.ph, p.mv]); this.end = P.p.clone(); const f = new T.Vector3(0, 0, 1).applyQuaternion(P.q); this.side = new T.Vector3(f.z, 0, -f.x); this.fwd = f; G.player.driver.visible = true; }
  update(dt, camera) {
    this.i += dt * HZ * (this.i > this.frames.length - HZ * 2 ? .45 : .9); const a = this.frames[Math.min(this.frames.length - 1, this.i | 0)], b = this.frames[Math.min(this.frames.length - 1, (this.i | 0) + 1)], t = clamp(this.i % 1, 0, 1), P = G.player;
    P.mesh.position.lerpVectors(a.p, b.p, t); P.mesh.quaternion.slerpQuaternions(a.q, b.q, t); P.rig.rotation.z = a.rz; a.v.forEach((v, i) => { const w = b.v[i]; if (w && w[0] === v[0]) { v[0].position.lerpVectors(v[1], w[1], t); v[0].quaternion.slerpQuaternions(v[2], w[2], t); } }); a.h.forEach((h, i) => { const p = G.people.list[i]; if (p) [p.x, p.y, p.z, p.yaw, p.tip, p.ph, p.mv] = h; }); G.people.draw();
    const c = P.mesh.position, k = 9; camera.position.set(c.x - this.side.x * k * .55 - this.fwd.x * k, c.y + 7.5, c.z - this.side.z * k * .55 - this.fwd.z * k); camera.lookAt(c.x + this.fwd.x * 5, c.y, c.z + this.fwd.z * 5); if (this.i >= this.frames.length + HZ * .5) this.stop();
  }
  stop() { if (!this.playing) return; this.playing = false; const L = this.frames[this.frames.length - 1]; if (L) for (const [m, p, q] of L.v) { m.position.copy(p); m.quaternion.copy(q); } G.people.list.forEach((p, i) => { if (this.keep[i]) [p.x, p.y, p.z, p.yaw, p.tip, p.ph, p.mv] = this.keep[i]; }); this.frames = []; const d = this.done; this.done = null; d?.(); }
}
