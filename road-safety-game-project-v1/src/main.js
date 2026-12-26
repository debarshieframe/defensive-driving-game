// Starts the game, loads levels and runs the main loop.
import * as T from 'three';
import { G } from './core/ctx.js';
import { clamp, wrap } from './core/util.js';
import { createWorld, streamStatics, STEP } from './core/physics.js';
import { Input } from './core/input.js';
import { buildMap } from './world/map.js';
import { BUILDING } from './world/surface.js';
import { Weather } from './world/weather.js';
import { MAPS } from './levels/maps.js';
import { LEVELS, practice } from './levels/index.js';
import { Player } from './vehicles/player.js';
import { Traffic } from './actors/traffic.js';
import { People } from './actors/people.js';
import { Run } from './training/runner.js';
import { buildRoute, routeMesh } from './training/route.js';
import { Autopilot } from './training/autopilot.js';
import { Hud } from './ui/hud.js';
import { Screens } from './ui/screens.js';
import { sound } from './audio/audio.js';
const $ = id => document.getElementById(id), query = new URLSearchParams(location.search);

class App {
  constructor() {
    const r = this.renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); this.pr = Math.min(devicePixelRatio || 1, 1.5); r.setPixelRatio(this.pr); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.setScissorTest(false); $('view').append(r.domElement); this.camera = new T.PerspectiveCamera(62, 1, .12, 1100); this.mirrorCam = new T.PerspectiveCamera(38, 340 / 128, .3, 400); addEventListener('resize', () => this.size()); this.size();
    this.input = new Input(a => this.tap(a)); this.hud = new Hud(); this.cam = 0; this.snap = true; this.camYaw = 0; this.look = { x: 0, y: 0 }; this.acc = 0; this.last = 0; this.perf = { n: 0, t: 0 }; this.glance = null; this.shake = 0; let drag = null; $('view').addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; }); addEventListener('pointermove', e => { if (!drag) return; this.look.x = clamp(this.look.x - (e.clientX - drag[0]) * .006, -2.8, 2.8); this.look.y = clamp(this.look.y + (e.clientY - drag[1]) * .004, -.5, .7); drag = [e.clientX, e.clientY]; }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { drag = null; }); this.dragging = () => !!drag;
    $('bPause').onclick = () => this.tap('pause'); $('bSkip').onclick = () => G.run?.replay.stop(); this.screens = new Screens(this); this.screens.title(); $('screen').addEventListener('keydown', e => e.stopPropagation()); if (!query.has('manual')) requestAnimationFrame(t => { this.last = t; this.frame(t); });
  }
  size() { const w = innerWidth || 800, h = innerHeight || 600; this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  /* ---- loading ---- */
  clear() { if (!G.map) return; sound.siren = 0; globalThis.speechSynthesis?.cancel?.(); G.playing = false; G.weather.dispose(); G.people.dispose(); G.player?.dispose(); G.map.dispose(); Object.assign(G, { map: null, player: null, traffic: null, people: null, run: null, weather: null }); this.loaded = null; }
  load(def, vehicle) {
    this.clear(); const s = G.scene = new T.Scene(); Object.assign(G, { world: createWorld(), time: 0, frozen: false, paused: false, rain: false, night: 0, wet: 0, fog: 0, traffic: null }); const M = G.map = buildMap(MAPS[def.map]); s.add(M.group); G.weather = new Weather(s, M, def.weather); const spec = def.route(M), route = def.practice ? null : buildRoute(M, spec); G.people = new People(M); if (vehicle) G.player = new Player(vehicle, G.world);
    G.traffic = new Traffic(M, { count: def.traffic, mix: def.mix, blocked: route ? route.keys : [] }); def.setup?.(M); const E = M.edges.filter(e => e.pr.walk), n = def.people || 0; for (let i = 0; i < n; i++) { const e = i % 4 === 0 && M.E.VU ? M.E.VU : E[i % E.length]; G.people.add(e, 6 + Math.random() * (e.len - 12), Math.random() < .5 ? 1 : -1, { jay: route && route.keys.some(k => k.slice(0, -1) === e.name) ? 0 : .006, stay: !!route && route.keys.some(k => k.slice(0, -1) === e.name) }); }
    if (M.E.VU) for (const [e, f] of [['VU', .3], ['VU', .7], ['US', .5]]) G.people.add(M.E[e], M.E[e].len * f, 1, { animal: 'cow', jay: .05, sp: .55, off: 9.7, shirt: '#f3ece0' }); return route;
  }
  attract() { if (this.loaded === 'attract') return; this.load({ map: 'urban', traffic: 26, people: 40, practice: true, route: () => [] }, null); this.loaded = 'attract'; this.input.active = false; this.hud.show(false); }
  play(id, vehicle, done) {
    const def = id ? LEVELS.find(l => l.id === id) : practice; this.replayArgs = [id, vehicle, done]; sound.start(); const route = this.load(def, vehicle), P = G.player, b = P.b; this.loaded = id;
    b.addEventListener('collide', e => { const o = e.body; if (o === G.world.groundBody || G.frozen) return; const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v < .8 || G.time < (this.hitT || 0)) return; this.hitT = G.time + .15; sound.thud(clamp(v / 11, .1, 1)); this.shake = Math.max(this.shake, clamp(v / 14, .05, .8)); const st = o.mass === 0 && !o.v && G.map.statics.find(s => s.b === o); if (v > (o.v ? .9 : 2)) G.run?.collision(o.v ? 'vehicle' : st?.tag === 'door' ? 'door' : 'object', v, o.v || null); if (P.two && v > 3) P.fall(); }); P.onFall = () => G.run?.collision('fall', 3);
    const st = def.start || {}, home = G.map.E.WC, p0 = route ? route.path.at(1) : home.pos(30, home.off[1]), yaw = Math.atan2(p0.tx, p0.tz); let x = p0.x, z = p0.z; if (st.lat !== undefined) { const w = route.where(1), q = w.part.e.pos(w.s, st.lat * w.part.d); x = q.x; z = q.z; } P.place(x, z, yaw); if (st.engine === false) P.engine = false; if (st.belt === false) P.belt = false;
    const ui = { say: t => this.hud.say(t), toast: t => this.hud.toast(t), scene: (...a) => this.hud.scene(...a), sceneEnd() {}, check: c => this.hud.check(c), feedback: (e, pr) => this.hud.feedback(e, pr), explain: (e, cb) => { this.hud.replay(false); this.screens.explain(e, cb); }, finished: r => { if (query.has('manual')) globalThis.lastScore = r; setTimeout(() => { this.input.active = false; this.hud.show(false); G.playing = false; done?.(r); }, 900); } };
    const rt = route || { path: { project: (px, pz) => { const q = G.map.locate(px, pz); return { s: 0, lat: q.lat, d: 0, tx: q.tx, tz: q.tz }; }, at: () => { const q = G.map.locate(b.position.x, b.position.z), e = q.e, d = q.lat >= 0 ? 1 : -1, w = e.pos(clamp(q.s, 8, e.len - 8), d * e.off[e.off.length - 1]); return { x: w.x, z: w.z, tx: w.tx * d, tz: w.tz * d }; } }, turns: [], switches: [], parts: [], keys: [], len: 1e9, where: () => ({}) }; const run = G.run = new Run({ ...def, scenes: def.scenes }, rt, ui); if (route) { G.map.group.add(routeMesh(route)); const e = route.path.at(route.len), m = new T.Mesh(new T.CylinderGeometry(3, 3, 5, 24, 1, true), new T.MeshBasicMaterial({ color: '#ffc814', transparent: true, opacity: .3, side: T.DoubleSide, depthWrite: false })); m.position.set(e.x, 2.4, e.z); G.map.group.add(m); }
    G.traffic.update(1e-3); this.hud.show(true); this.hud.start(run, P.two); this.screens.close(); this.input.active = true; G.playing = true; this.snap = true; this.acc = 0; this.bot = query.get('auto') ? new Autopilot(this, query.get('auto')) : this.bot; if (this.bot) this.bot.t = {};
  }
  setBot(mode) { this.bot = mode ? new Autopilot(this, mode) : null; }
  restart() { this.play(...this.replayArgs); }
  leave() { this.input.active = false; this.hud.show(false); this.clear(); this.attract(); }
  pause(on) { G.paused = on; this.input.down = {}; if (on) this.screens.pause(G.run); }
  tap(a) {
    const P = G.player, run = G.run; if (!P || !run) return; if (a === 'pause') { if (!this.modal && !run.done) this.pause(!G.paused); return; } if (run.replay.playing) { run.replay.stop(); return; } if (G.frozen || G.paused) return;
    ({ indL: () => { P.ind = P.ind === 1 ? 0 : 1; P.cancelAt = 0; }, indR: () => { P.ind = P.ind === -1 ? 0 : -1; P.cancelAt = 0; }, hazard: () => { P.hazard = !P.hazard; }, lights: () => { P.beam = P.beam ? 0 : 1; }, beam: () => { P.beam = P.beam === 2 ? 1 : 2; }, wipers: () => { if (!P.two) P.wipers = !P.wipers; }, camera: () => { this.cam = 1 - this.cam; this.look.x = this.look.y = 0; this.snap = true; }, engine: () => { if (P.stalled) return; if (P.engine && Math.abs(P.speed) > 1) return; P.engine = !P.engine; }, belt: () => { P.belt = !P.belt; }, reverse: () => P.toggleReverse(), recover: () => { if (Math.abs(P.speed) < 3 || P.up.y < .5) run.restore(); } })[a]?.(); sound.tick();
  }
  looking(k, dt) { // glances: tap = mirror, hold = blind spot
    const P = G.player, L = P.look, side = k.lookL ? 'L' : k.lookR ? 'R' : k.lookB ? 'B' : null, t = G.time; if (side) { if (this.held !== side) { this.held = side; this.heldT = 0; } this.heldT += dt; L[{ L: 'left', R: 'right', B: 'rear' }[side]] = t; if (side !== 'B' && this.heldT > .4) L['blind' + side] = t; this.glance = { side, until: t + 1.1 }; } else this.held = null; if (this.glance && this.glance.until < t) this.glance = null;
  }
  /* ---- one simulation step ---- */
  step(dt) {
    G.time += dt; G.map.stepSignals(dt); G.traffic.update(dt); const P = G.player; if (!P || !G.playing) return; const run = G.run, k = this.bot ? this.bot.update() : this.input.read(); P.horn = !!k.horn; P.controls(k, dt); this.looking(k, dt); if (P.cancelAt && G.time > P.cancelAt) { P.ind = 0; P.cancelAt = 0; }
    this.acc += dt; let n = 0; while (this.acc >= STEP && n < 14) { P.forces(STEP); G.traffic.hold(); G.world.step(STEP); this.acc -= STEP; n++; } if (n === 14) this.acc = 0; const b = P.b.position; if (!G.map.surf.inside(b.x, b.z, 2) || b.y < -2) run.restore();
    G.people.hits((p, v) => { sound.thud(clamp(v / 12, .2, 1)); this.shake = Math.max(this.shake, .2); run.collision(p.animal ? 'animal' : 'person', v, p); if (P.two && v > 3) P.fall(); }); this.st = (this.st || 0) - dt; if (this.st < 0) { this.st = .25; streamStatics(G.map.statics, b.x, b.z); }
    if (P.fallen) { P.fallen += dt; if (P.fallen > 4 && !run.pending) run.restore(); } P.flip = P.up.y < .4 ? (P.flip || 0) + dt : 0; if (P.flip > 2.5) { P.flip = 0; run.restore(); } run.update(dt);
  }
  /* ---- drawing ---- */
  view(dt, al = 1) {
    const cam = this.camera, P = G.player, t1 = App.v1; if (!P) { this.att = (this.att || 0) + dt; const e = G.map.E.AJ, q = .5 + .3 * Math.sin(this.att * .03), a = e.pos(e.len * q, 1.5), b = e.pos(e.len * q + 30, -3); cam.position.set(a.x, 6.2, a.z); cam.lookAt(b.x, 2.6, b.z); G.weather.update(dt, a, cam.position); return; }
    const b = P.b, pos = App.v2.copy(b.previousPosition).lerp(t1.copy(b.position), al), quat = App.q1.copy(b.previousQuaternion).slerp(App.q2.copy(b.quaternion), al); P.draw(pos, quat); const v = P.speed; this.shake *= Math.exp(-dt * 5); const sx = (Math.random() - .5) * this.shake * .5, sy = (Math.random() - .5) * this.shake * .5; if (!this.dragging()) { const k = Math.exp(-dt * (Math.abs(v) > 3 ? 2.2 : 0)); this.look.x *= k; this.look.y *= k; }
    const g = this.glance, shoulder = g && g.side !== 'B' && this.held === g.side && this.heldT > .4, tgt = shoulder ? (g.side === 'L' ? 1 : -1) * (this.cam ? 1.75 : 1.25) : g && this.cam && g.side !== 'B' ? (g.side === 'L' ? .62 : -.62) : 0; this.gl = (this.gl || 0) + (tgt - (this.gl || 0)) * Math.min(1, dt * 9); const lx = this.look.x + this.gl, fov = (this.cam ? 70 : 60) + clamp(Math.abs(v) * .32, 0, 10); if (Math.abs(cam.fov - fov) > .05) { cam.fov += (fov - cam.fov) * .1; cam.updateProjectionMatrix(); }
    if (this.cam) { P.driver.visible = false; const e = P.S.eye; cam.position.set(e[0] + sx * .2 + (P.two ? Math.sin(P.lean) * .5 : 0), e[1] + sy * .2, e[2]).applyQuaternion(quat).add(pos); cam.quaternion.copy(quat).multiply(App.q2.setFromEuler(App.eu.set(-this.look.y * .8 - .05, lx + Math.PI, P.two ? P.lean * .55 : 0, 'YXZ'))); }
    else { P.driver.visible = true; if (this.snap) this.camYaw = P.yaw; this.camYaw += wrap(P.yaw - this.camYaw) * (1 - Math.exp(-dt * 4.2)); const y = this.camYaw + lx, d = (P.two ? 5 : 6.4) + Math.abs(v) * .05; let D = d; const cy = pos.y + .75; for (let i = 1; i <= 8; i++) { const q = d * i / 8; if (G.map.surf.type(pos.x - Math.sin(y) * q, pos.z - Math.cos(y) * q) === BUILDING) { D = Math.max(2.2, q - 1); break; } } this.cd = this.snap ? D : this.cd + (D - this.cd) * (D < this.cd ? .4 : .05); cam.position.set(pos.x - Math.sin(y) * this.cd + sx, cy + Math.max(.3, 2 + this.look.y * 4) + sy, pos.z - Math.cos(y) * this.cd); cam.lookAt(pos.x + Math.sin(y) * 2, cy + .25, pos.z + Math.cos(y) * 2); this.snap = false; }
    P.mesh.updateMatrixWorld(true); G.weather.update(dt, pos, cam.position); this.effects();
  }
  effects() { // dazzle from oncoming high beams, and rain on the windscreen
    const P = G.player; let g = 0, gx = 60; if (G.night > .4) for (const c of G.traffic.cars) if (c.highBeam) { const dx = c.x - P.b.position.x, dz = c.z - P.b.position.z, f = [Math.sin(P.yaw), Math.cos(P.yaw)], al = dx * f[0] + dz * f[1], la = dx * f[1] - dz * f[0]; if (al > 4 && al < 70) { const k = clamp(1 - al / 70, 0, 1) * clamp(1.3 - Math.abs(la) / 12, 0, 1); if (k > g) { g = k; gx = 50 - la / al * 90; } } } $('glare').style.opacity = clamp(g * .8, 0, .72); if (g) $('glare').style.setProperty('--gx', gx + '%'); $('wet').style.opacity = G.rain && !P.two && !P.wipers && G.playing ? 1 : 0;
  }
  render() {
    const r = this.renderer; r.setViewport(0, 0, innerWidth, innerHeight); r.setScissorTest(false); r.render(G.scene, this.camera); const g = this.glance, P = G.player, show = g && P && !G.run.replay.playing && G.playing, m = $('mirror'); if (m.hidden === !!show) m.hidden = !show; if (!show) return; // mirror picture, drawn only while looking
    const q = m.getBoundingClientRect(), c = this.mirrorCam, p = P.mesh.position, f = [Math.sin(P.yaw), Math.cos(P.yaw)], s = g.side === 'L' ? 1 : g.side === 'R' ? -1 : 0, x = q.left + 6, w = q.width - 12, h = q.height - 12, y = innerHeight - q.bottom + 6; $('mirrorName').textContent = { L: 'Left mirror', R: 'Right mirror', B: 'Rear mirror' }[g.side] + (this.heldT > .4 && this.held && s ? ' and blind spot' : ''); c.position.set(p.x + f[1] * s * 1.05 - f[0] * (s ? -.4 : 1.4), p.y + (s ? .55 : 1), p.z - f[0] * s * 1.05 - f[1] * (s ? -.4 : 1.4)); c.lookAt(c.position.x - f[0] * 20 + f[1] * s * 5, p.y + .2, c.position.z - f[1] * 20 - f[0] * s * 5); c.aspect = w / h; c.updateProjectionMatrix();
    const M = this.mirror ||= App.mirror(), sm = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; P.mesh.visible = false; r.setRenderTarget(M.rt); r.render(G.scene, c); r.setRenderTarget(null); P.mesh.visible = true; r.shadowMap.autoUpdate = sm; r.setViewport(x, y, w, h); r.setScissor(x, y, w, h); r.setScissorTest(true); r.render(M.scene, M.cam); r.setScissorTest(false);
  }
  frame(t) {
    requestAnimationFrame(t => this.frame(t)); const raw = (t - this.last) / 1000, dt = clamp(raw, .001, .05); this.last = t; const run = G.run;
    if (G.map && !G.paused) { if (run?.replay.playing) { this.hud.replay(true); run.replay.update(dt, this.camera); G.weather.update(dt, G.player.mesh.position, this.camera.position); if (!run.replay.playing) this.snap = true; } else if (!G.frozen) { this.step(dt); G.people.draw(); this.view(dt, clamp(this.acc / STEP, 0, 1)); if (G.playing) this.hud.update(dt); } }
    sound.update(); if (G.map) this.render(); this.tune(raw);
  }
  tune(raw) { // lower the detail on slow machines
    if (raw > .3 || document.hidden) return; const p = this.perf; p.t += raw; if (++p.n < 90) return; const f = p.t / 90; p.n = p.t = 0; if (f < .026) return; if (this.pr > .8) { this.pr = Math.max(.75, this.pr * .8); this.renderer.setPixelRatio(this.pr); this.size(); } else if (G.weather?.sun.castShadow) G.weather.sun.castShadow = false;
  }
  picture(canvas, kind) { // vehicle picture for the selection screen
    const keep = G.scene, s = new T.Scene(); s.background = new T.Color('#cfe3e6'); s.add(new T.HemisphereLight('#ffffff', '#b99a6a', 2.4)); const l = new T.DirectionalLight('#ffeccb', 2.4); l.position.set(-4, 6, 5); s.add(l); G.scene = s; const w = createWorld(), p = new Player(kind, w); p.draw(new T.Vector3(0, .5, 0), new T.Quaternion()); const f = new T.Mesh(new T.CircleGeometry(3.4, 40), new T.MeshLambertMaterial({ color: '#8f8a80' })); f.rotation.x = -Math.PI / 2; s.add(f); const c = new T.PerspectiveCamera(30, 420 / 220, .1, 50); c.position.set(kind === 'bike' ? -3.4 : -5.2, 2.1, kind === 'bike' ? 4 : 6); c.lookAt(0, .62, 0); const rt = new T.WebGLRenderTarget(420, 220, { samples: 4, colorSpace: T.SRGBColorSpace }), r = this.renderer; r.setRenderTarget(rt); r.setViewport(0, 0, 420, 220); r.clear(); r.render(s, c); const px = new Uint8Array(420 * 220 * 4); r.readRenderTargetPixels(rt, 0, 0, 420, 220, px); r.setRenderTarget(null); const x = canvas.getContext('2d'), im = x.createImageData(420, 220); for (let y = 0; y < 220; y++) im.data.set(px.subarray((219 - y) * 1680, (220 - y) * 1680), y * 1680); x.putImageData(im, 0, 0); rt.dispose(); G.scene = keep;
  }
}
App.v1 = new T.Vector3(); App.v2 = new T.Vector3(); App.q1 = new T.Quaternion(); App.q2 = new T.Quaternion(); App.eu = new T.Euler();
App.mirror = () => { // shows the rear view swapped left to right, as a real mirror does
  const rt = new T.WebGLRenderTarget(510, 192, { type: T.HalfFloatType, samples: 2 }), scene = new T.Scene(), g = new T.PlaneGeometry(2, 2), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, 1 - uv.getX(i)); scene.add(new T.Mesh(g, new T.MeshBasicMaterial({ map: rt.texture, depthTest: false }))); return { rt, scene, cam: new T.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
};
// signs are drawn with the game font, so wait for it (briefly) before building a map
fontsReady().then(() => { const app = new App(); if (query.has('manual') || query.has('auto')) Object.assign(globalThis, { app, G, LEVELS }); });
function fontsReady() { return Promise.race([Promise.all([500, 700, 800].map(w => document.fonts.load(`${w} 20px "Baloo 2"`))).catch(() => 0), new Promise(r => setTimeout(r, 2500))]); }
