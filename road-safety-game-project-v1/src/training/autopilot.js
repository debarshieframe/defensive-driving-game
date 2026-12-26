// A model driver used by the automated tests (and by ?auto=good in the browser). 'bad' ignores the rules.
import { G } from '../core/ctx.js';
import { clamp, wrap, dist2 } from '../core/util.js';
export class Autopilot {
  constructor(app, mode = 'good') { this.app = app; this.mode = mode; this.t = {}; this.k = { gas: 0, brake: 0, steer: 0, hand: false, horn: false, lookL: false, lookR: false, lookB: false }; }
  tap(a, key, gap = 1) { if ((this.t[key || a] || -9) + gap > G.time) return; this.t[key || a] = G.time; this.app.tap(a); }
  want(dir) { const P = G.player; if (P.ind !== dir) this.tap(dir > 0 ? 'indL' : 'indR', 'ind', .5); }
  update() {
    const k = this.k, P = G.player, run = G.run, R = run.route, good = this.mode === 'good', s = run.scene, id = s?.def.id || '', c = s?.c, v = P.speed; Object.assign(k, { gas: 0, brake: 0, steer: 0, lookL: false, lookR: false, lookB: false }); if (P.fallen) return k;
    const b = P.b.position, la = 4 + Math.abs(v) * .55; let q = R.path.at(Math.min(R.len, run.r + la)); let tx = q.x, tz = q.z; if (id === 'l5.breakdown' && P.stalled && good) { const p = R.path.pos(run.r + la, 1); tx = p.x; tz = p.z; } const d = wrap(Math.atan2(tx - b.x, tz - b.z) - P.yaw), L = P.two ? 1.3 : 2.4, need = Math.atan2(2 * L * Math.sin(d), la), max = P.steerMax(); k.steer = clamp(need / max * (P.two ? 1 : 1.1), -1, 1);
    let lim = run.monitor.zone?.limit || 50, tgt = lim / 3.6 - (good ? .8 : -5); // target speed
    for (let a = 4; a < 34; a += 5) { const p1 = R.path.at(Math.min(R.len, run.r + a)), p2 = R.path.at(Math.min(R.len, run.r + a + 5)), cv = Math.abs(wrap(Math.atan2(p2.tx, p2.tz) - Math.atan2(p1.tx, p1.tz))) / 5; if (cv > .01) tgt = Math.min(tgt, Math.sqrt((P.two ? 2 : 2.4) / cv + 2 * 2 * Math.max(0, a - 6))); }
    const stop = x => { if (x > -1) tgt = Math.min(tgt, Math.sqrt(2 * (G.wet > .4 ? 1.8 : 2.4) * Math.max(0, x - 1.2))); };
    if (good) {
      if (G.wet > .4) tgt = Math.min(tgt, 9.7); if (G.fog > .35) tgt = Math.min(tgt, 7.4); const S = run.monitor.stop; if (S?.n.kind === 'signal' && run.monitor.at.on && S.dist < 60 && S.dist > -1.5 && run.monitor.at.lat * run.monitor.at.dir > 0) { const l = S.light; if (l === 'r' || (l === 'y' && S.dist > v * v / 6)) stop(S.dist); }
      const w = run.monitor.at; if (w?.on) for (const z of w.e.zebras) { const x = (z.s - w.s) * (w.along >= 0 || Math.abs(w.along) < .3 ? w.lat >= 0 ? 1 : -1 : -1) - P.S.halfL - 3.4; if (x > -.5 && x < 45) { if (!z.node) tgt = Math.min(tgt, Math.sqrt(49 + 4 * Math.max(0, x - 10))); if (z.occ[w.lat >= 0 ? 0 : 1] || (id === 'l1.zebra' && c.m.go && c.m.p.some(p => p.st === 'cross')) || (id === 'l5.final' && c.m.g && c.m.p?.some(p => p.st === 'cross'))) stop(x); } }
    }
    let gap = 1e9, lead = 0; // vehicles, people and debris along the path
    for (const o of G.traffic.agents) { if (o.player || dist2(o.x, o.z, b.x, b.z) > 5200) continue; if (o.person && !good) continue; for (const cc of o.circles) { for (let a = P.S.halfL + .4; a < 62; a += 1.6) { if (a - cc[2] > gap) break; const p = R.path.at(Math.min(R.len, run.r + a)); if (dist2(p.x, p.z, cc[0], cc[1]) < (P.S.halfW + cc[2] + (o.person ? .9 : .32)) ** 2) { const g = a - P.S.halfL - cc[2]; if (g < gap) { gap = g; lead = Math.max(0, o.vx * p.tx + o.vz * p.tz); } break; } } } }
    if (gap < 900) { const T = good ? (G.wet > .4 ? 3.2 : 2.3) : .35; tgt = Math.min(tgt, Math.max(0, (gap - (good ? 3.4 : 1.5)) / T), Math.sqrt(lead * lead + 2 * (G.wet > .4 ? 2.2 : 3.4) * Math.max(0, gap - 3.2)) + .2); }
    if (good) this.scenes(id, c, run, k, x => { tgt = Math.min(tgt, x); }, stop); else { if (!P.engine && !P.stalled) this.tap('engine'); if (P.stalled === false && !P.engine) this.tap('engine'); if (P.stalled) { k.brake = v > .3 ? .5 : 1; return k; } }
    const e = tgt - v; if (e > .3) k.gas = clamp(e * .5, .12, 1); else if (e < -.25 || tgt < .4) k.brake = clamp(-e * .32 + (tgt < .4 ? .25 : 0), 0, good ? .62 : 1); return k;
  }
  scenes(id, c, run, k, cap, stop) {
    const P = G.player, R = run.route, t = G.time; if (!P.belt) this.tap('belt'); if (id === 'l1.start') { cap(P.engine && c.t > 9 ? 9 : 0); const f = c.t % 8; k.lookL = f > 1 && f < 1.3; k.lookB = f > 2.5 && f < 2.8; k.lookR = f > 4 && f < 5.4; if (c.t > .5 && !P.engine) this.tap('engine'); if (c.t > 7) this.want(-1); if (run.monitor.threat(-1) || G.traffic.cars.some(v => { const a = c.ahead(v); return a.al < 4 && a.al > -48 && a.la < -1 && a.la > -5 && v.v > 2; })) cap(0); return; }
    if (id === 'l1.merge') { if (run.monitor.at.lat > 8) this.want(-1); return; }
    // look and signal before each lane change and turn on the route
    for (const s of R.switches) { const d = s.r - run.r, m = Math.max(18, P.speed * 3.4); if (d > -8 && d < m) { const f = d / m; if (s.dir > 0) k.lookL = f < .95 && f > .3; else k.lookR = f < .95 && f > .3; if (f < .8 && G.player.ind !== s.dir && !(d < -2)) this.want(s.dir); if (f < .3 && run.monitor.threat(s.dir)) stop(d + 4 + P.S.halfL); } }
    for (const q of R.turns) { const d = q.r0 - run.r, dir = q.kind === 'left' ? 1 : q.kind === 'right' || q.kind === 'uturn' ? -1 : 0; if (dir && d < 34 && d > 0) this.want(dir); if (d > 0 && d < 40) cap(Math.sqrt((q.kind === 'uturn' ? 7 : 26) + 3.2 * Math.max(0, d - 4))); if (q.kind === 'uturn' && d <= 0 && run.r < q.r1) cap(3); if (q.kind === 'round' && run.r > q.r1 - 24 && run.r < q.r1) this.want(1); if (q.kind === 'round' && d <= 0 && run.r < q.r1) cap(6.6); }
    const T = R.turns, front = d => d - P.S.halfL, clearAt = (n, keys, sec) => !G.traffic.cars.some(v => !v.dead && v.path && ((keys.includes(v.path.key) && (v.path.len - v.s) / Math.max(1, v.v) < sec) || v.path.node === n));
    if (id === 'l2.uturn') { const d = front(T[1].r0 - run.r); if (d > -2 && (!c.m.v || !clearAt(T[1].node, ['MN-'], 6.5) || (c.m.v && c.t < 0))) stop(d + 1); }
    if (id === 'l2.right') { const d = front(T[3].r0 - run.r); if (d > -2 && (!c.m.v || !clearAt(T[3].node, ['LZ-'], 7))) stop(d + 1); }
    if (id === 'l2.open') { const d = front(T[4].r0 - run.r); k.lookL = d < 16 && d > 9; k.lookR = d <= 9 && d > 1; cap(Math.sqrt(16 + 3 * Math.max(0, d))); if (d > -1.5 && (!c.m.v || !clearAt(T[4].node, ['XW-', 'XE-'], 6))) stop(d + 1); if (d < 2 && t % 3 < .4) k.lookL = true; if (d < 2 && t % 3 > 1 && t % 3 < 1.4) k.lookR = true; }
    if (id === 'l2.round') { const d = front(T[5].r0 - run.r); cap(Math.sqrt(30 + 3 * Math.max(0, d))); const n = T[5].node, b = P.b.position, th = Math.atan2(b.z - n.z, b.x - n.x); if (d > -1.5 && d < 14 && G.traffic.cars.some(v => { const r = Math.hypot(v.x - n.x, v.z - n.z); if (r > 44 || v.v < .3 || (v.path?.key === 'RE+') || v.path?.key === 'RS+') return false; const q = (th - Math.atan2(v.z - n.z, v.x - n.x) + 4 * Math.PI) % (2 * Math.PI); return q > .05 && q < (r > 28 ? 1.75 : 1.5); })) stop(d + 1.5); }
    if (id === 'l2.lane' && run.r > R.r(6, 100) && run.r < R.r(6, 190)) cap(9); if (id === 'l3.door') cap(8); if (id === 'l3.child') { cap(6); const p = c.m.p; if (c.m.go && p.st === 'cross' && Math.abs(p.lat) < p.e.half) stop(R.r(0, 240) - run.r - P.S.halfL - 2); }
    if (id === 'l3.truck') { const v = c.m.v, a = c.ahead(v); if (!v.dead && a.al > 0 && a.al < 30 && !(c.m.x === 2 && v.path.l === 1 && !v.lat)) cap(Math.max(3, v.v + (a.al - 15) * .3)); }
    if (id === 'l3.obstacle' && run.r < R.r(1, 285)) cap(8.3); if (id === 'l3.ambulance') { if (c.t > 1 && !c.m.p) { this.want(1); cap(7.5); } } if (id === 'l3.aggressive') cap(11.5); if (id === 'l3.animal') { cap(8); const d = R.r(1, 735) - run.r - P.S.halfL - 4; if (c.m.g && c.m.a.some(p => p.st === 'cross' && Math.abs(p.lat) < p.e.half)) stop(d); else if (!c.m.g) cap(9); }
    if (id === 'l4.entry') { if (run.r > R.r(1, 426) - 95 && !c.m.in) { this.want(-1); const f = (R.r(1, 426) - run.r); k.lookR = f < 75 && f > 25; if (f < 45 && run.monitor.threat(-1)) cap(Math.max(12, P.speed - 1.4)); } if (run.r < R.r(1, 426) - 260) cap(16); }
    if (id === 'l4.exit') { if (run.r < R.r(1, 2320)) this.want(1); else cap(Math.sqrt(26 + 3 * Math.max(0, R.len - 20 - run.r))); if (run.r > R.r(1, 2330)) cap(12.5); }
    if ((G.night > .4 || G.rain || G.fog > .3) && P.beam !== 1) this.tap(P.beam === 2 ? 'beam' : 'lights'); if (G.rain && !P.two && !P.wipers) this.tap('wipers');
    if (id === 'l5.water' && !P.two) cap(9); if (id === 'l5.breakdown') { if (P.stalled) { if (!P.hazard) this.tap('hazard'); k.lookL = t % 4 < .5; if (P.speed < 9 && c.t > 5) cap(Math.max(0, 6.5 - (c.t - 5) * 1.6)); } else if (!P.engine) this.tap('engine'); else if (P.hazard && P.speed > 3) this.tap('hazard'); }
  }
}
