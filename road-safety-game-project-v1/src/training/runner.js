// Runs one level: starts and ends its scenes, collects checks and penalties, and handles replays.
import { G } from '../core/ctx.js';
import { clamp, wrap, vary } from '../core/util.js';
import { SCORING, levelScore } from './scoring.js';
import { Monitor } from './monitor.js';
import { Replay } from './replay.js';
import { sound } from '../audio/audio.js';
const LINE = { indicator: 'Use your indicator before you turn or change lane.' };

export class Run {
  constructor(level, route, ui) { Object.assign(this, { level, route, ui, monitor: new Monitor(), replay: new Replay(), checks: [], penalties: [], cool: {}, muted: new Set(), scene: null, idx: -1, r: 0, lat: 0, done: false, limit: level.limit?.[G.player.kind] || 0, t0: G.time, turnState: {} }); this.scenes = level.scenes ? level.scenes(route) : []; this.practice = !!level.practice; }
  get kind() { return G.player.kind === 'bike' ? 'bike' : 'lmv'; }
  text(t) { return !t ? '' : typeof t === 'string' ? t : (t.all ? t.all + ' ' : '') + (t[this.kind] || ''); }
  note(t, kind = 'note') { this.ui.toast(t, kind); }
  /* ---- results ---- */
  record(sc, id, ok, why, safer) { const d = sc.checks[id], key = sc.id + '.' + id; if (!d || this.checks.some(c => c.key === key)) return; if (d.only && d.only !== this.kind) return; const c = { key, scene: sc.title, label: d.label, cat: d.cat, skill: d.skill, w: d.w || 1, ok, why: ok ? '' : why || d.why || '', safer: safer || d.safer || '' }; this.checks.push(c); this.ui.check(c); ok ? sound.good() : sound.bad(); }
  penalty(type, d) {
    if (this.done || this.replay.playing || this.pending || this.muted.has(type) || (this.cool[type] || 0) > G.time) return; const p = SCORING.penalties[type]; this.cool[type] = G.time + (p.critical ? 4 : 9); const e = { type, points: p.points, critical: p.critical, skill: p.skill, r: Math.round(this.r), scene: this.scene?.def.title || '', why: d.why, safer: d.safer }; this.penalties.push(e); sound.bad();
    if (p.critical && !this.practice) this.pending = { e, t: d.restore ? 1.1 : .5, restore: d.restore }; else { this.ui.feedback(e, this.practice); if (d.restore) this.pending = { t: 1.6, restore: true }; }
  }
  collision(what, v, o) {
    if (this.pending || this.replay.playing || this.done) return;
    if (what === 'vehicle' && o) { const h = this.monitor.hist, was = h.length > 12 ? Math.abs(h[h.length - 12][2]) : 9; if (was < 1.2 && Math.max(o.v, Math.hypot(o.vx, o.vz)) > 1) { this.note('Another vehicle ran into you while you were stopped. This does not count against you.'); return; } }
    const M = { vehicle: ['You hit another vehicle.', 'Keep a bigger gap and brake earlier.'], person: ['You hit a pedestrian.', 'Slow down wherever people may step out, and be ready to stop.'], animal: ['You hit an animal.', 'Slow down early. Animals change direction without warning.'], object: ['You hit an obstacle.', 'Look well ahead, slow down, and steer gently around it.'], fall: ['You lost grip and fell.', 'Brake and lean gently, especially on wet or loose surfaces.'], door: ['You hit an opening car door.', 'Pass parked vehicles at least a door’s width away.'] }[what]; this.penalty('collision', { why: M[0], safer: M[1], restore: v > 2.5 || what === 'fall' || what === 'person' }); if (this.scene) this.scene.def.onCollision?.(this.scene.c, what, o);
  }
  restore() { const P = G.player; let r = clamp(this.r + 4, 2, this.route.len - 6); for (let i = 0; i < 14; i++) { const p = this.route.path.at(r); if (!G.traffic.cars.some(c => Math.hypot(c.x - p.x, c.z - p.z) < 6.5) && !G.people.list.some(q => Math.abs(q.lat) < q.e.half && Math.hypot(q.x - p.x, q.z - p.z) < 4)) break; r = Math.min(r + 5, this.route.len - 6); } const p = this.route.path.at(r); P.place(p.x, p.z, Math.atan2(p.tx, p.tz)); this.r = r; this.monitor.lane = null; }
  /* ---- each frame ---- */
  update(dt) {
    const P = G.player, b = P.b.position, mo = this.monitor;
    if (this.pending) { this.pending.t -= dt; if (this.pending.t <= 0) { const q = this.pending; if (q.e) { G.frozen = true; this.replay.start(() => { this.ui.explain(q.e, () => { G.frozen = false; this.pending = null; if (q.restore) this.restore(); }); }); } else { this.pending = null; this.restore(); } } return; }
    const q = this.route.path.project(b.x, b.z, this.r - 12, this.r + 30); this.r = q.s; this.lat = q.lat; this.yawErr = wrap(P.yaw - Math.atan2(q.tx, q.tz)); mo.update(dt, this); this.turns(dt); this.replay.record(dt);
    if (q.d > 34) { this.note('You left the route, so you were put back on the road.'); const s = this.route.path.project(b.x, b.z); if (Math.abs(s.s - this.r) < 70) this.r = s.s; this.restore(); }
    if (this.practice) return; this.level.tick?.(this); const cur = this.scene; if (cur) { cur.c.t += dt; cur.def.tick?.(cur.c, dt); if (this.r >= cur.def.to || cur.c.finished) this.endScene(); }
    if (!this.scene) { const n = this.scenes[this.idx + 1]; if (n && this.r >= n.from) this.startScene(++this.idx); }
    if (!this.done && this.r > this.route.len - 5 && !this.scene && this.idx >= this.scenes.length - 1) this.finish();
  }
  turns(dt) { // indicator use at junctions
    const P = G.player; for (const t of this.route.turns) { const s = this.turnState[t.r0] || (this.turnState[t.r0] = { ok: 0, on: 0 }); if (t.kind === 'straight') continue; const want = t.kind === 'right' || t.kind === 'uturn' ? -1 : 1; if (t.kind === 'round') { if (!s.done && this.r > t.r0 + 8 && P.ind === 1) s.on = 1; if (!s.done && this.r > t.r1 + 2) { s.done = 1; s.ok = s.on; P.ind = 0; if (!s.on) this.penalty('indicator', { why: 'You left the roundabout without indicating left.', safer: 'Indicate left as you pass the exit before yours.' }); } continue; }
      if (!s.done && this.r > t.r0 - 40 && this.r < t.r0 + 3 && P.ind === want) s.on += dt; if (!s.done && this.r > t.r0 + 4) { s.done = 1; s.ok = s.on > .8; if (!s.ok) this.penalty('indicator', { why: `You turned ${want > 0 ? 'left' : 'right'} without indicating in good time.`, safer: LINE.indicator }); } if (s.done && !s.off && this.r > t.r1 + 3) { s.off = 1; if (P.ind === want) P.ind = 0; } }
  }
  turn(i) { return this.turnState[this.route.turns[i].r0] || { ok: 0 }; }
  expectsIndicator() { return this.route.turns.some(t => this.r > t.r0 - 60 && this.r < t.r1 + 5) || this.route.switches.some(s => Math.abs(this.r - s.r) < 50); }
  laneChanged(rec) { this.scene?.def.onLane?.(this.scene.c, rec); if (G.player.ind === rec.dir) G.player.cancelAt = G.time + 1.6; }
  startScene(i) { const def = this.scenes[i], c = new SceneCtx(this, def); this.scene = { def, c }; this.ui.scene(i, this.scenes.length, def, this.text(def.say)); sound.say(this.text(def.say)); def.start?.(c); }
  endScene() { const { def, c } = this.scene; def.end?.(c); for (const id in def.checks) this.record(def, id, true); this.scene = null; this.ui.sceneEnd(); }
  finish() { this.done = true; const res = levelScore(this.checks, this.penalties); G.frozen = true; this.ui.finished({ id: this.level.id, title: this.level.title, ...res, checks: this.checks, penalties: this.penalties, seconds: Math.round(G.time - this.t0) }); }
  // things the HUD shows
  next() { const t = this.route.turns.find(t => t.r1 > this.r + 1 && t.kind !== 'straight'); const s = this.route.switches.find(s => s.r > this.r - 5); const a = t ? t.r0 - this.r : 1e9, b = s ? s.r - this.r : 1e9; if (Math.min(a, b) > 130) return null; if (a <= b) return { d: Math.max(0, a), text: { left: 'Turn left', right: 'Turn right', uturn: 'Make a U-turn', round: 'Take the roundabout' }[t.kind], dir: t.kind === 'left' ? 1 : -1 }; return { d: Math.max(0, b), text: s.dir > 0 ? 'Move to the left lane' : 'Move to the right lane', dir: s.dir }; }
}

// What a scene can see and do
class SceneCtx {
  constructor(run, def) { Object.assign(this, { run, def, t: 0, m: {}, finished: false, vary }); }
  get P() { return G.player; } get mon() { return this.run.monitor; } get r() { return this.run.r; } get lat() { return this.run.lat; } get v() { return G.player.speed; } get kmh() { return Math.abs(G.player.speed) * 3.6; } get front() { return this.run.r + G.player.S.halfL; }
  ok(id) { this.run.record(this.def, id, true); }
  bad(id, why, safer) { this.run.record(this.def, id, false, why, safer); }
  // pass or fail in one go
  set(id, ok, why, safer) { ok ? this.ok(id) : this.bad(id, why, safer); }
  decided(id) { return this.run.checks.some(c => c.key === this.def.id + '.' + id); }
  tell(t) { this.run.ui.say(this.run.text(t)); sound.say(this.run.text(t)); }
  finish() { this.finished = true; }
  // add a vehicle on the player's route, r metres along it
  onRoute(r, lane, type, sc = {}, o = {}) { const w = this.run.route.where(r), s = Math.max(3, w.s), L = G.map.lanes[w.part.key][lane], v = G.traffic.add(type, L, s / w.part.e.len * L.len, { sc, scripted: true, v: 0, goto: null, ...o }); return v; }
  onLane(edge, dir, lane, s, type, sc = {}, o = {}) { const e = G.map.E[edge], L = G.map.lanes[G.map.key(e, dir)][lane]; return G.traffic.add(type, L, (s < 0 ? e.len + s : s) / e.len * L.len, { sc, scripted: true, v: 0, ...o }); }
  // same road, coming the other way
  oncoming(r, lane, type, sc = {}, o = {}) { const w = this.run.route.where(r), e = w.part.e, L = G.map.lanes[G.map.key(e, -w.part.d)][lane]; return G.traffic.add(type, L, clamp(e.len - w.s, 3, e.len - 3) / e.len * L.len, { sc, scripted: true, v: 0, ...o }); }
  person(r, lat, o = {}) { const w = this.run.route.where(r), e = w.part.e, d = w.part.d; return G.people.add(e, d > 0 ? w.s : e.len - w.s, Math.sign(lat) * d, { lat: lat * d, scr: true, st: 'wait', held: true, off: e.half + 1.6, ...o }); }
  cross(p, speed) { p.held = false; G.people.go(p, speed); }
  rOf(v) { return this.run.route.of(v); }
  ahead(v) { const P = G.player, f = [Math.sin(P.yaw), Math.cos(P.yaw)], p = P.b.position, dx = v.x - p.x, dz = v.z - p.z; return { al: dx * f[0] + dz * f[1], la: dx * f[1] - dz * f[0] }; }
  changes(dir) { return this.mon.laneChanges.filter(q => q.t > this.run.t0 && q.r >= this.def.from - 5 && (!dir || q.dir === dir)); }
  penalised(type) { return this.run.penalties.some(p => p.type === type && p.scene === this.def.title); }
  zebra(edge, s) { return G.map.E[edge].zebras.reduce((a, b) => (Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a)); }
  weather(o) { G.weather.set(o); }
  peak(win = 3) { return this.mon.peak(win); }
  signal(turnIndex) { const t = this.run.route.turns[turnIndex]; return t.node.arms.find(a => { const p = this.run.route.path.at(t.r0); return Math.hypot(a.x - p.x, a.z - p.z) < a.e.half + 2; }); }
}
