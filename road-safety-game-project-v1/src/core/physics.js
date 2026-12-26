import * as C from 'cannon-es';
import { G } from './ctx.js';
export const PHYS = { GROUND: 1, STATIC: 2, PLAYER: 4, TRAFFIC: 8, CRASH: 16, PROP: 32, ALL: 63 };
export const MATS = { ground: new C.Material('ground'), vehicle: new C.Material('vehicle'), fixed: new C.Material('fixed') };
export const STEP = 1 / 120;
export function createWorld() {
  const w = new C.World({ gravity: new C.Vec3(0, -9.81, 0) }); w.allowSleep = true; w.solver.iterations = 12; w.defaultContactMaterial.friction = .45; w.defaultContactMaterial.restitution = .12; w.defaultContactMaterial.contactEquationStiffness = 5e7;
  // cannon-es treats the friction limit as an impulse per contact, so scale it by the time step and share it between corners
  w.frictionGravity = new C.Vec3(0, -9.81 * STEP / 3, 0);
  const cm = (a, b, friction, restitution) => w.addContactMaterial(new C.ContactMaterial(a, b, { friction, restitution, contactEquationStiffness: 2e7, contactEquationRelaxation: 4 }));
  cm(MATS.ground, MATS.vehicle, .55, .05); cm(MATS.fixed, MATS.vehicle, .4, .15); cm(MATS.vehicle, MATS.vehicle, .35, .15);
  const g = w.groundBody = new C.Body({ mass: 0, material: MATS.ground, shape: new C.Plane(), collisionFilterGroup: PHYS.GROUND, collisionFilterMask: PHYS.ALL }); g.quaternion.setFromEuler(-Math.PI / 2, 0, 0); w.addBody(g); return w;
}
// only obstacles near the player exist in the physics world
export function streamStatics(list, px, pz) {
  for (const s of list) { const d = Math.hypot(s.x - px, s.z - pz) - s.r; if (d < 45 && !s.b) { s.b = new C.Body({ mass: 0, material: MATS.fixed, shape: new C.Box(new C.Vec3(s.w, s.h, s.d)), position: new C.Vec3(s.x, s.y, s.z), collisionFilterGroup: PHYS.STATIC, collisionFilterMask: PHYS.PLAYER | PHYS.CRASH | PHYS.PROP }); s.b.quaternion.setFromEuler(0, s.yaw, 0); G.world.addBody(s.b); } else if (d > 60 && s.b) { G.world.removeBody(s.b); s.b = null; } }
}
