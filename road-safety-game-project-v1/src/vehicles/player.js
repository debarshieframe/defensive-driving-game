// The player's car or two-wheeler: suspension, tyres, engine, controls and cockpit model.
import * as T from 'three';
import * as C from 'cannon-es';
import { G } from '../core/ctx.js';
import { TAU, clamp, wrap } from '../core/util.js';
import { Geo, MAT, MAT2 } from '../core/geo.js';
import { wheel, person } from './models.js';
import { SPECS } from './specs.js';
import { ROAD } from '../world/surface.js';
import { PHYS, MATS } from '../core/physics.js';
const v1 = new C.Vec3(), v2 = new C.Vec3(), rel = new C.Vec3(), vel = new C.Vec3(), F = new C.Vec3();
export const UP = new C.Vec3(0, 1, 0), FW = new C.Vec3(0, 0, 1);

export class Player {
  constructor(kind, world) {
    const S = this.S = SPECS[kind]; this.kind = kind; this.two = !!S.two; this.world = world;
    Object.assign(this, { yaw: 0, steer: 0, gear: 1, rpm: 900, throttle: 0, brake: 0, hand: 0, skid: 0, speed: 0, lean: 0, accel: 0, fallen: 0, up: new C.Vec3(0, 1, 0), fw: new C.Vec3(0, 0, 1), shift: 0 });
    Object.assign(this, { engine: true, belt: true, ind: 0, indOn: 0, hazard: false, beam: 0, wipers: false, horn: false, stalled: false }); // beam: 0 off, 1 low, 2 high
    this.look = { left: -99, right: -99, rear: -99, blindL: -99, blindR: -99 }; const n = S.wheels.length; this.prevC = Array(n).fill(.08); this.susp = Array(n).fill(.08); this.spin = Array(n).fill(0);
    const b = this.b = new C.Body({ mass: S.mass, material: MATS.vehicle, collisionFilterGroup: PHYS.PLAYER, collisionFilterMask: PHYS.ALL, linearDamping: 0, angularDamping: this.two ? .3 : .08, allowSleep: false });
    for (const [x, y, z, cx, cy, cz] of S.boxes) b.addShape(new C.Box(new C.Vec3(x, y, z)), new C.Vec3(cx, cy, cz)); if (this.two) b.angularFactor.set(0, 1, 0); b.updateMassProperties(); if (this.two) { b.invInertia.y = 1 / 55; b.inertia.y = 55; } world.addBody(b); this.model();
  }
  place(x, z, yaw) { const b = this.b; b.position.set(x, .56 + Math.max(0, G.map.surf.height(x, z)), z); b.previousPosition.copy(b.position); b.velocity.setZero(); b.angularVelocity.setZero(); b.quaternion.setFromEuler(0, yaw, 0); b.previousQuaternion.copy(b.quaternion); this.gear = 1; this.steer = 0; this.speed = 0; this.yaw = yaw; this.fallen = 0; this.lean = 0; this.throttle = 0; }
  // one physics step
  forces(dt) {
    const b = this.b, S = this.S, up = this.up, fw = this.fw, surf = G.map.surf; b.quaternion.vmult(UP, up); b.quaternion.vmult(FW, fw); const v = b.velocity, vf = v.dot(fw); this.accel += ((vf - this.speed) / dt - this.accel) * Math.min(1, dt * 12); this.speed = vf; this.yaw = Math.atan2(fw.x, fw.z);
    const w = Math.abs(vf) / S.radius * 60 / TAU, G1 = S.gears, ratio = this.gear < 0 ? S.reverse : G1[this.gear - 1]; this.rpm = clamp(w * ratio * S.final, 900, 6400); this.shift = Math.max(0, this.shift - dt);
    if (this.gear > 0 && !this.shift) { if (this.rpm > 5200 - (1 - this.throttle) * 1800 && this.gear < G1.length && this.throttle > .1) { this.gear++; this.shift = .35; } else if (this.rpm < 1900 && this.gear > 1) { this.gear--; this.shift = .25; } }
    const r = this.rpm / 1000, torque = (r < 1.5 ? 70 + r * 20 : r < 4.6 ? 112 - (r - 3.5) ** 2 * 3 : 108 - (r - 4.6) * 26) * S.torque * (this.shift > .12 ? .25 : 1), on = this.engine && !this.fallen;
    let drive = on ? this.throttle * torque * ratio * S.final * .9 / S.radius * (this.gear < 0 ? -1 : 1) : 0; if (this.rpm >= 6300 || (this.gear < 0 && vf < (this.two ? -1.2 : -7))) drive = 0;
    if (this.throttle < .05 && Math.abs(vf) > .8) drive -= Math.sign(vf) * S.mass * .36 * ratio / G1[0]; this.skid = 0; const n = S.wheels.length, wet = G.wet;
    S.wheels.forEach(([x, z], i) => {
      const front = z > 0; b.quaternion.vmult(v1.set(x, S.attach, z), rel); const px = b.position.x + rel.x, py = b.position.y + rel.y, pz = b.position.z + rel.z, h = surf.height(px, pz);
      let c = S.rest + S.radius - (py - h) / Math.max(.35, up.y); if (up.y < .2) c = 0; const cd = (c - this.prevC[i]) / dt; this.prevC[i] = c; this.susp[i] = clamp(c, 0, .3); if (c <= 0) { this.spin[i] += vf / S.radius * dt; return; }
      let N = S.spring * c + S.damper * clamp(cd, -3, 3); if (c > .22) N += (c - .22) * S.spring * 5; N = clamp(N, 1, S.mass * 16);
      const sa = front ? this.steer : 0; b.quaternion.vmult(v2.set(Math.sin(sa), 0, Math.cos(sa)), v1); const L = Math.hypot(v1.x, v1.z) || 1, lx = v1.x / L, lz = v1.z / L, sx = lz, sz = -lx;
      b.angularVelocity.cross(rel, vel); vel.vadd(v, vel); const vl = vel.x * lx + vel.z * lz, vs = vel.x * sx + vel.z * sz, road = surf.type(px, pz) === ROAD, water = surf.water(px, pz);
      const mu = (road ? 1.02 : .62) * (front ? 1 : 1.06) * (1 - .38 * wet) * (water ? .75 : 1), max = mu * N, mw = N / 9.81; let fx = front === S.frontDrive ? drive * 2 / n : 0, lock = false, br = this.brake * (front ? S.brakeF : S.brakeR) ; if (!front && this.hand) br = Math.max(br, S.hand); if (this.fallen) br = S.mass * 6;
      if (br > 0) { if (br > max * .97 && Math.abs(vl) > 1) lock = !front && this.hand; fx += -Math.sign(vl) * Math.min(br, Math.abs(vl) * mw / dt * .5, max * .96); }
      if (!road || water) fx -= Math.sign(vl) * Math.min(N * (.045 + water * .12 * Math.min(1, Math.abs(vl) / 8)), Math.abs(vl) * mw / dt * .2); fx = clamp(fx, -max, max);
      const al = Math.atan2(vs, Math.abs(vl) + .6), stick = Math.abs(vs) * mw / dt * .35; let fy = clamp(-max * Math.sin(1.4 * Math.atan(9 * al)), -stick, stick); fy *= Math.sqrt(Math.max(.05, 1 - (fx / max) ** 2)); if (lock) fy *= .45;
      const slip = Math.max(Math.abs(vs) - 1.6, lock ? Math.abs(vl) - 1 : 0, br > max ? Math.abs(vl) - 2 : 0); if (road && slip > this.skid) this.skid = slip; this.spin[i] += (lock ? 0 : vl / S.radius) * dt;
      F.set(lx * fx + sx * fy, N, lz * fx + sz * fy); rel.y += (h - b.position.y - rel.y) * .75; b.applyForce(F, rel);
    });
    const sp = v.length(); F.set(-v.x * sp * S.drag - (sp > .2 ? v.x / sp * S.roll : 0), 0, -v.z * sp * S.drag - (sp > .2 ? v.z / sp * S.roll : 0)); b.applyForce(F, new C.Vec3());
    if (this.two) { const t = this.fallen ? 1.35 * (this.fallSide || 1) : clamp(Math.atan(vf * b.angularVelocity.y / 9.81), -.75, .75); this.lean += (t - this.lean) * Math.min(1, dt * (this.fallen ? 6 : 9)); if (!this.fallen && this.skid > 2.4 && Math.abs(vf) > 5 && Math.abs(this.lean) > .3) this.fall(); }
  }
  toggleReverse() { if (Math.abs(this.speed) < 1) this.gear = this.gear < 0 ? 1 : -1; }
  fall() { if (!this.two || this.fallen) return; this.fallen = 1; this.fallSide = this.lean >= 0 ? 1 : -1; this.onFall?.(); }
  // steering lock shrinks with speed so that full lock stays near the limit of grip
  steerMax() { const S = this.S; return Math.min(S.steer, S.corner * (1 - .35 * G.wet) * S.wheelbase / Math.max(.5, this.speed ** 2)); }
  controls(k, dt) {
    const v = this.speed, S = this.S, max = this.steerMax(), tgt = clamp(k.steer, -1, 1) * max, rate = (k.steer ? 1.5 : 2.6) * (.18 + .82 * max / S.steer) * dt; this.steer += clamp(tgt - this.steer, -rate, rate); this.hand = k.hand ? 1 : 0;
    const t = this.engine ? k.gas : 0, b = k.brake;
    this.throttle += clamp(t - this.throttle, -dt * 6, dt * 4); this.brake += clamp(b - this.brake, -dt * 8, dt * 3.2); if (!k.gas && !k.brake && Math.abs(v) < .6) this.brake = Math.max(this.brake, .3);
  }
  circles() { const { halfW: w, halfL: l } = this.S, n = Math.max(1, Math.round(l / w)), p = this.b.position, o = []; for (let i = 0; i < n; i++) { const t = n > 1 ? -(l - w) + 2 * (l - w) * i / (n - 1) : 0; o.push([p.x + Math.sin(this.yaw) * t, p.z + Math.cos(this.yaw) * t, w]); } return o; }

  /* ---- what you see ---- */
  model() {
    const root = this.mesh = new T.Group(), rig = this.rig = new T.Group(); root.add(rig); this.wheelMeshes = []; this.driver = new T.Group(); const g = new Geo().at(0, -.5, 0), d = '#2b2927';
    if (!this.two) {
      const k = '#d8391f'; g.box(0, .26, 0, 1.6, .42, 3.7, k); g.tbox(0, .68, 1.32, 1.58, .2, 1.06, 1.46, .86, k, undefined, -.08); g.box(0, .68, -1.72, 1.58, .3, .26, k);
      for (const s of [-1, 1]) { g.box(s * .76, .68, -.45, .08, .26, 2.4, k); g.tbox(s * .72, .94, .62, .07, .52, .09, .07, .09, k, undefined, -.42); g.box(s * .68, .94, -.62, .06, .5, .1, k); g.tbox(s * .7, .94, -1.7, .08, .5, .14, .08, .14, k, undefined, .25); g.box(s * .9, .94, .56, .17, .11, .06, d); g.box(s * .9, .955, .525, .14, .08, .01, '#a9c6cf'); }
      g.box(0, 1.43, -.58, 1.42, .06, 1.74, k); g.box(0, .66, -.5, 1.44, .05, 2.2, d); g.tbox(0, .68, .68, 1.44, .3, .42, 1.4, .3, '#4a4036', '#5a4e42'); g.box(-.36, .95, .62, .34, .05, .14, d);
      for (const x of [-.36, .36]) { g.box(x, .68, -.45, .5, .16, .5, '#7d6a55'); g.tbox(x, .72, -.72, .48, .55, .14, .42, .1, '#7d6a55', undefined, -.08); } g.box(0, .68, -1.25, 1.3, .2, .45, '#7d6a55'); g.box(0, .75, -1.5, 1.3, .42, .12, '#7d6a55'); g.box(.02, 1.33, .2, .2, .06, .03, d);
      for (const x of [-.56, .56]) { g.box(x, .5, 1.86, .36, .18, .05, '#fff3c4'); g.box(x, .62, -1.86, .26, .24, .05, '#8f1a12'); } for (const z of [1.87, -1.87]) g.box(0, .3, z, 1.56, .16, .12, d); for (const z of [1.93, -1.92]) g.box(0, .42, z, .52, .13, .04, '#f5f0dc');
      const gl = new Geo().at(0, -.5, 0); gl.face([[-.7, .95, .6], [.7, .95, .6], [.64, 1.44, .2], [-.64, 1.44, .2]].map(p => gl.w(p)), '#a9d0da'); gl.face([[-.66, .96, -1.68], [.66, .96, -1.68], [.62, 1.43, -1.42], [-.62, 1.43, -1.42]].map(p => gl.w(p)), '#a9d0da'); rig.add(gl.mesh(new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .2, side: T.DoubleSide, depthWrite: false })));
      const sw = this.steerMesh = new T.Group(), m = new T.MeshLambertMaterial({ color: '#1b1a18' }); sw.add(new T.Mesh(new T.TorusGeometry(.18, .021, 6, 18), m), new T.Mesh(new T.BoxGeometry(.34, .04, .02), m)); const hold = new T.Group(); hold.position.set(-.36, .37, .3); hold.rotation.x = .45; hold.add(sw); rig.add(hold);
      const dg = new Geo().at(0, -.5, 0); person(dg, -.36, .47, -.5, '#f5efe2'); this.driver.add(dg.mesh(MAT)); this.lampPos = { head: [[-.56, .1, 1.95], [.56, .1, 1.95]], tail: [[-.56, .22, -1.95], [.56, .22, -1.95]], indL: [[.72, .1, 1.95], [.72, .22, -1.95]], indR: [[-.72, .1, 1.95], [-.72, .22, -1.95]] };
    } else {
      const k = '#1f5fa8'; g.box(0, .45, 0, .24, .32, .7, '#3a3632'); g.tbox(0, .74, .22, .34, .26, .56, .24, .44, k); g.box(0, .76, -.42, .3, .12, .8, d); g.tbox(0, .62, -.85, .2, .2, .35, .16, .2, k); g.box(.17, .34, -.45, .08, .1, .7, '#9a9a94');
      const h = this.steerMesh = new T.Group(), hg = new Geo(); hg.box(0, -.42, .08, .1, .52, .1, '#8f8f8a'); hg.box(0, .03, 0, .72, .05, .05, d); hg.box(0, -.12, .16, .24, .22, .1, '#fff3c4'); hg.box(0, -.02, .08, .26, .1, .12, d); hg.box(0, .09, .05, .16, .02, .1, '#d9d4c6'); for (const s of [-1, 1]) { hg.box(s * .3, .05, .04, .025, .2, .025, '#8f8f8a'); hg.box(s * .36, .22, .03, .16, .1, .03, d); hg.box(s * .36, .23, .012, .13, .075, .01, '#a9c6cf'); hg.box(s * .33, .03, -.01, .1, .06, .06, '#5b5650'); } h.add(hg.mesh(MAT)); h.position.set(0, .53, .52); rig.add(h);
      const dg = new Geo().at(0, -.5, 0); person(dg, 0, .86, -.12, '#e8a71c', '#f5f5f0'); for (const x of [-.2, .2]) { dg.box(x, .68, .1, .15, .17, .5, '#3b4a5e'); dg.box(x, .3, .3, .13, .42, .14, '#3b4a5e'); dg.tbox(x * 1.35, 1.0, .18, .1, .3, .1, .1, .1, '#e8a71c', undefined, -.25); } this.driver.add(dg.mesh(MAT)); this.lampPos = { head: [[0, .45, .85]], tail: [[0, .28, -1.08]], indL: [[.22, .4, .7], [.16, .25, -1.05]], indR: [[-.22, .4, .7], [-.16, .25, -1.05]] };
    }
    const m = g.mesh(MAT2); m.castShadow = true; rig.add(m, this.driver); this.driver.children[0].castShadow = true; const wg = new Geo(); wheel(wg, 0, 0, 0, this.S.radius, this.two ? .11 : .2); const wm = wg.mesh();
    for (let i = 0; i < this.S.wheels.length; i++) { const p = new T.Mesh(wm, MAT); p.castShadow = true; p.rotation.order = 'YXZ'; rig.add(p); this.wheelMeshes.push(p); } G.scene.add(root);
  }
  draw(pos, quat) {
    const S = this.S; this.mesh.position.copy(pos); this.mesh.quaternion.copy(quat); this.rig.rotation.set(this.two ? clamp(-this.accel * .012, -.06, .06) : 0, 0, this.two ? -this.lean : 0, 'YXZ'); this.rig.position.set(0, this.two ? -(1 - Math.cos(this.lean)) * .45 : 0, 0);
    this.wheelMeshes.forEach((w, i) => { w.position.set(S.wheels[i][0], S.attach - (S.rest - this.susp[i]), S.wheels[i][1]); w.rotation.set(this.spin[i] % TAU, S.wheels[i][1] > 0 ? this.steer : 0, 0); }); if (this.two) this.steerMesh.rotation.y = this.steer; else this.steerMesh.rotation.z = -this.steer * 5;
  }
  dispose() { this.world.removeBody(this.b); this.mesh.removeFromParent(); }
}
