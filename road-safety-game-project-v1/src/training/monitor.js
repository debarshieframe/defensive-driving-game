// Watches the player all the time and reports unsafe driving to the current run.
import { G } from '../core/ctx.js';
import { clamp, wrap, dist2 } from '../core/util.js';
import { SCORING } from './scoring.js';
import { WALK } from '../world/surface.js';
export class Monitor {
  constructor() { this.at = null; this.lead = null; this.laneChanges = []; this.lane = null; this.t = {}; this.hist = []; this.decel = 0; this.passing = new Map(); this.lastStop = null; this.indSince = 0; }
  since(k) { return G.time - G.player.look[k]; }
  // was this side checked recently? side: 1 left, -1 right
  checked(side, win = 8) { const L = side > 0; return { mirror: Math.min(this.since(L ? 'left' : 'right'), this.since('rear')) < win, blind: this.since(L ? 'blindL' : 'blindR') < win }; }
  hold(k, on, dt, limit) { this.t[k] = on ? (this.t[k] || 0) + dt : 0; if (this.t[k] > limit) { this.t[k] = 0; return true; } return false; }
  update(dt, run) {
    const P = G.player, M = G.map, b = P.b.position, v = P.speed, kmh = Math.abs(v) * 3.6, w = this.at = M.locate(b.x, b.z), pen = (t, d) => run.penalty(t, d); w.along = P.b.velocity.x * w.tx + P.b.velocity.z * w.tz; w.dir = w.lat >= 0 ? 1 : -1; this.zone = w.on ? M.zone(w.e, w.s) : { name: '', limit: w.e.limit }; if (run.limit) this.zone = { ...this.zone, limit: run.limit }; this.hist.push([G.time, P.accel, v, P.steer]); while (this.hist.length > 240) this.hist.shift(); this.decel = Math.max(0, -P.accel);
    // vehicle ahead in the same lane, and the time gap to it
    let L = null; const f = [Math.sin(P.yaw), Math.cos(P.yaw)]; for (const c of G.traffic.cars) { const dx = c.x - b.x, dz = c.z - b.z, al = dx * f[0] + dz * f[1], la = dx * f[1] - dz * f[0]; if (al < 0 || al > 90 || Math.abs(la) > c.k.W / 2 + P.S.halfW * .6 + al * .012 || Math.cos(c.yaw - P.yaw) < .5) continue; const g = al - c.k.L / 2 - P.S.halfL; if (!L || g < L.gap) L = { c, gap: g, t: g / Math.max(.1, v), dv: v - (c.vx * f[0] + c.vz * f[1]) }; } this.lead = L;
    if (P.fallen) return; const wet = G.wet > .4, S = SCORING.timeGapSeconds;
    if (this.hold('tail', L && v > 4.5 && L.t < (wet ? S.wetUnsafe : S.dryUnsafe) && !L.c.parked && !L.c.crash && L.dv > -1, dt, 1.8)) pen('tailgating', { why: `You were only ${L.t.toFixed(1)} seconds behind the vehicle ahead.`, safer: `Leave at least ${wet ? '3 seconds on wet roads' : '2 seconds in good conditions'}.` });
    if (this.hold('speed', kmh > this.zone.limit + SCORING.speedToleranceKmh, dt, 1.6)) pen('speed', { why: `You were doing ${Math.round(kmh)} km/h in a ${this.zone.limit} km/h limit.`, safer: 'Watch the limit signs and ease off early.' });
    const onE = w.on && Math.abs(w.lat) < w.e.half, wrong = onE && w.e.pr.n > 0 && Math.abs(w.lat) > w.e.med + .9 && Math.abs(w.along) > 3 && w.along * w.lat < 0; if (this.hold('wrong', wrong, dt, 2.2)) pen('wrongSide', { why: 'You were driving on the wrong side of the road.', safer: 'Keep left, on your own side of the centre line.' });
    if (this.hold('foot', M.surf.type(b.x, b.z) === WALK && kmh > 8, dt, .5)) pen('footpath', { why: 'You drove on the footpath.', safer: 'Footpaths belong to pedestrians. Slow down and stay on the road.' });
    // stop line at a signal
    const dir = w.along > 0 ? 1 : -1, n = dir > 0 ? w.e.b : w.e.a, rem = dir > 0 ? w.e.len - w.s : w.s, key = w.e.name + dir, front = rem - P.S.halfL; this.stop = { n, dist: front - 6.6, arm: n.arms.find(a => a.e === w.e && a.end === (dir > 0 ? 1 : 0)) }; this.stop.light = n.kind === 'signal' ? M.light(this.stop.arm) : null;
    if (w.on && n.kind === 'signal' && w.lat * dir > 0 && Math.abs(w.along) > 1) { if (front > 5.6) this.lastStop = key; else if (this.lastStop === key) { this.lastStop = null; if (this.stop.light === 'r') pen('redLight', { why: 'You crossed the stop line on a red signal.', safer: 'Start slowing when the signal turns amber, and stop behind the line.' }); } }
    // zebra crossings: people on your half have priority
    if (w.on) for (const z of w.e.zebras) { const ahead = (z.s - w.s) * dir; if (ahead < 1 && ahead > -2.5 && Math.abs(v) > 1.6 && z.occ[w.lat >= 0 ? 0 : 1] && !(z.gw > G.time)) { const near = G.people.list.some(p => p.z0 === z && p.st === 'cross' && dist2(p.x, p.z, b.x, b.z) < 30 && Math.sign(p.lat) === Math.sign(w.lat)); if (near) { z.gw = G.time + 8; pen('giveWay', { why: 'You drove over a zebra crossing while someone was using it.', safer: 'Slow down early and stop until the crossing is clear.' }); } } }
    this.lanes(dt, w, dir, pen, run); this.near(pen, b, v); this.lights(dt, pen, b, f);
    if (P.ind !== this._ind) { this._ind = P.ind; this.indSince = G.time; } if (this.hold('indLeft', P.ind && !run.expectsIndicator?.() && v > 5, dt, 14)) { P.ind = 0; run.note('Indicator cancelled. Leaving it on misleads other drivers.'); }
  }
  // a vehicle beside or closing in from behind on one side: d = 1 left, -1 right
  threat(d) {
    const P = G.player, f = [Math.sin(P.yaw), Math.cos(P.yaw)], b = P.b.position;
    for (const q of G.traffic.cars) { const dx = q.x - b.x, dz = q.z - b.z, al = dx * f[0] + dz * f[1], la = dx * f[1] - dz * f[0]; if (q.parked || la * d < .6 || la * d > 4.6 || al > 7 || al < -45 || Math.cos(q.yaw - P.yaw) < .5) continue; const gap = -al - q.k.L / 2 - P.S.halfL, dv = q.vx * f[0] + q.vz * f[1] - P.speed; if (gap < 2.5 || (dv > 1 && gap / dv < 2)) return q; }
    return null;
  }
  lanes(dt, w, dir, pen, run) {
    const e = w.e, P = G.player; if (!w.on || w.lat * dir < 0 || Math.abs(P.speed) < 1.5 || Math.abs(w.lat) > e.half) { this.lane = null; return; } const x = (Math.abs(w.lat) - e.med) / e.pr.lw, l = clamp(Math.floor(x), 0, e.pr.n - 1), id = e.name + dir;
    if (this.lane && this.lane.id === id && l !== this.lane.l && Math.abs(x - Math.max(l, this.lane.l)) > .12) {
      const d = l > this.lane.l ? 1 : -1, c = this.checked(d), P1 = G.player, bad = this.threat(d);
      const rec = { t: G.time, dir: d, r: run.r, ind: P1.ind === d && G.time - this.indSince > .7, mirror: c.mirror, blind: c.blind, safe: !bad, from: this.lane.l, to: l }; this.laneChanges.push(rec); run.laneChanged?.(rec);
      if (bad) pen('laneChange', { why: `You moved ${d > 0 ? 'left' : 'right'} into the path of another vehicle.`, safer: 'Check the mirror and blind spot, and wait for a clear gap.' }); else if (!rec.ind) pen('indicator', { why: P1.ind && P1.ind !== d ? 'Your indicator showed the wrong direction.' : 'You changed lane without indicating in time.', safer: 'Indicate first, then check, then move.' }); else if (!rec.mirror) pen('observation', { why: 'You changed lane without checking your mirrors.', safer: 'Tap Z or X for the mirror, and hold it to check the blind spot.' });
      const rc = this.laneChanges.filter(q => G.time - q.t < 14); if (rc.length >= 4) { pen('laneChange', { why: 'You kept switching lanes.', safer: 'Weaving saves almost no time and surprises other drivers.' }); }
    }
    if (!this.lane || this.lane.id !== id || Math.abs(x - Math.max(l, this.lane.l)) > .12) this.lane = { id, l };
  }
  near(pen, b, v) {
    const P = G.player, me = G.traffic.me.circles, run = G.run; for (const c of G.traffic.cars) { if (c.crash || dist2(c.x, c.z, b.x, b.z) > 90) continue; let d = 9; for (const p of me) for (const q of c.circles) d = Math.min(d, Math.hypot(p[0] - q[0], p[1] - q[1]) - p[2] - q[2]); const rel = Math.hypot(c.vx - P.b.velocity.x, c.vz - P.b.velocity.z); if (d < .32 && rel > 4.5 && Math.abs(v) > 1 && !c.nm) { c.nm = 1; pen('nearMiss', { why: 'You passed another vehicle with almost no space.', safer: 'If you cannot leave a clear gap, slow down and wait.' }); } }
    for (const p of G.people.list) if (p.st === 'cross' && Math.abs(p.lat) < p.e.half && Math.abs(v) > 4 && dist2(p.x, p.z, b.x, b.z) < 9 && !(p.nm > G.time)) { const c = Math.cos(P.yaw), s = Math.sin(P.yaw), dx = p.x - b.x, dz = p.z - b.z, lx = Math.abs(dx * c - dz * s) - P.S.halfW - p.r, lz = Math.abs(dx * s + dz * c) - P.S.halfL - p.r; if (Math.max(lx, lz) < .6) { p.nm = G.time + 9; pen('nearMiss', { why: `You passed very close to ${p.animal ? 'an animal' : 'a person'} on the road.`, safer: 'Expect sudden movement. Slow right down and leave a wide gap.' }); } }
    if (G.map.def.highway) for (const c of G.traffic.cars) { // overtaking on the left, or cutting back in too early
      if (c.v < 5 || Math.cos(c.yaw - P.yaw) < .7) continue; const f = [Math.sin(P.yaw), Math.cos(P.yaw)], al = (c.x - b.x) * f[0] + (c.z - b.z) * f[1], la = (c.x - b.x) * f[1] - (c.z - b.z) * f[0], was = this.passing.get(c); if (Math.abs(al) > 60 || Math.abs(la) > 9) { this.passing.delete(c); continue; }
      if (was && was.al > 0 && al <= 0 && v > c.v + 1 && la < -1.8 && la > -5 && Math.abs(this.at.lat) < this.at.e.half - 2.7) pen('overtake', { why: 'You overtook on the left.', safer: 'Overtake on the right, only when the road ahead is clear.' });
      if (was && Math.abs(was.la) > 1.9 && Math.abs(la) <= 1.9 && al < 0 && -al - c.k.L / 2 - P.S.halfL < Math.max(5, c.v * .5)) pen('overtake', { why: 'You cut in too close after overtaking.', safer: 'Return only when you can see the whole vehicle in your rear mirror.' }); this.passing.set(c, { al, la }); }
  }
  lights(dt, pen, b, f) {
    const P = G.player; if (this.hold('dark', (G.night > .55 || G.fog > .6) && !P.beam && P.speed > 3, dt, 4)) pen('lights', { why: 'You were driving in poor visibility without headlights.', safer: 'Switch on low beam (L) as soon as the light fades or fog closes in.' });
    const dz = G.night > .4 && P.beam === 2 && G.traffic.cars.find(c => { const dx = c.x - b.x, dy = c.z - b.z, al = dx * f[0] + dy * f[1], la = Math.abs(dx * f[1] - dy * f[0]); return !c.parked && al > 5 && al < 95 && la < 22; }); if (this.hold('dazzle', !!dz, dt, 1.6)) pen('lights', { why: 'Your high beam was dazzling another driver.', safer: 'Dip to low beam (K) when a vehicle is approaching or just ahead of you.' });
  }
  // hardest braking and steering over the last few seconds
  peak(win) { let d = 0, st = 0, last = null; for (const h of this.hist) if (G.time - h[0] < win) { d = Math.max(d, -h[1]); if (last !== null && h[2] > 5) st = Math.max(st, Math.abs(h[3]) * h[2]); last = h[3]; } return { decel: d, swerve: st }; }
}
