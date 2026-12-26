// Builds a playable map from a plain description (see src/levels/maps.js):
// roads, junctions, markings, signals, lanes for traffic, and the town around them.
import * as T from 'three';
import { TAU, clamp, lerp, wrap, rnd, rr, pick, setSeed, dist2 } from '../core/util.js';
import { Geo, MAT, PAINT, ROADMAT, col } from '../core/geo.js';
import { Path, filletPath } from './path.js';
import { Surface, GROUND, ROAD, WALK, MEDIAN } from './surface.js';
import { SignAtlas } from './signs.js';
import { buildTown } from './town.js';

// Cross-sections. med = half the median, lw = lane width, n = lanes each way, sh = shoulder, walk = footpath
export const PROFILES = {
  urban:   { med: .6, lw: 3.6, n: 2, sh: .2, walk: 3.5, limit: 50 },
  narrow:  { med: 0, lw: 3.7, n: 1, sh: 2.4, walk: 2.6, limit: 40 },
  highway: { med: 1.3, lw: 3.6, n: 3, sh: 2.6, walk: 0, limit: 80 },
};
const ASPH = '#4b4a4d', ASPH2 = '#504f51', WHITE = '#f1ede0', YEL = '#f2b61d', BLK = '#26241f';
const v3 = (p, y) => [p[0], y, p[1]];
export const GREEN = 9, AMBER = 3, CLEAR = 1.5;

export function buildMap(def) {
  setSeed(def.seed || 7);
  const surf = new Surface(def.bounds), group = new T.Group(), atlas = new SignAtlas();
  const M = { def, surf, group, atlas, edges: [], E: {}, N: {}, statics: [], lanes: {}, heads: [], places: [], lamps: [], parked: [], wires: [] };
  const chunks = {}, paint = {}, roadG = {};
  M.S = (x, z, yaw = 0, y = 0) => { const k = Math.floor(x / 200) + ',' + Math.floor(z / 200); return (chunks[k] || (chunks[k] = new Geo())).at(x, y, z, yaw); };
  const RG = (x, z) => { const k = Math.floor(x / 200) + ',' + Math.floor(z / 200); return roadG[k] || (roadG[k] = new Geo()); };
  M.PT = (x, z) => { const k = Math.floor(x / 250) + ',' + Math.floor(z / 250); return paint[k] || (paint[k] = new Geo()); };
  M.addStatic = (x, z, w, h, d, yaw, y = 0) => { const s = { x, z, y: y + h / 2, w: w / 2, h: h / 2, d: d / 2, yaw, r: Math.hypot(w, d) / 2 }; M.statics.push(s); return s; };

  /* ---- network ---- */
  const TRIM = { round: 38, signal: 21, open: 19, gap: 9, end: 0 };
  for (const k in def.nodes) { const [x, z, kind] = def.nodes[k]; M.N[k] = { name: k, x, z, kind, trim: TRIM[kind], arms: [], conns: {}, phase: 0, t: rr(0, 6), hold: null }; }
  for (const k in def.edges) {
    const d = def.edges[k], a = M.N[d.a], b = M.N[d.b], full = new Path(filletPath([[a.x, a.z], ...(d.via || []), [b.x, b.z]]), 1), raw = [];
    for (let s = a.trim; s <= full.len - b.trim; s += 1) { const p = full.at(s); raw.push([p.x, p.z]); }
    const e = new Path(raw), pr = PROFILES[d.p || 'urban'];
    Object.assign(e, { name: k, a, b, d, pr, med: pr.med, half: pr.med + pr.n * pr.lw + pr.sh, limit: d.limit || pr.limit, zebras: [], breakers: [], bays: d.bays || [], zones: d.zones || [] });
    e.walk = e.half + pr.walk; e.off = Array.from({ length: pr.n }, (_, l) => pr.med + pr.lw * (l + .5));
    const at = s => (s < 0 ? e.len + s : s);
    const zeb = (s, node, end) => { const p = e.at(s); e.zebras.push({ e, s, node, end, x: p.x, z: p.z, occ: [0, 0] }); };
    if (a.kind === 'signal' || a.kind === 'round') zeb(3.4, a, 0); if (b.kind === 'signal' || b.kind === 'round') zeb(e.len - 3.4, b, 1);
    for (const s of d.zebras || []) zeb(at(s)); e.zebras.sort((p, q) => p.s - q.s);
    for (const s0 of d.breakers || []) { const s = at(s0), p = e.at(s), br = { e, s, x: p.x, z: p.z, tx: p.tx, tz: p.tz, half: e.half - .1, med: e.med }; e.breakers.push(br); surf.breakers.push(br); }
    e.bays = e.bays.map(b => ({ s0: at(b.s0), s1: at(b.s1), side: b.side })); e.zones = e.zones.map(z => ({ ...z, s0: at(z.s0), s1: at(z.s1) }));
    M.edges.push(e); M.E[k] = e; a.arms.push({ e, end: 0 }); b.arms.push({ e, end: 1 });
  }
  for (const n of Object.values(M.N)) { for (const a of n.arms) { const p = a.e.at(a.end ? a.e.len : 0); a.x = p.x; a.z = p.z; a.ox = a.end ? -p.tx : p.tx; a.oz = a.end ? -p.tz : p.tz; a.th = Math.atan2(a.z - n.z, a.x - n.x); a.node = n; } n.arms.sort((p, q) => p.th - q.th); }
  M.zone = (e, s) => { for (const z of e.zones) if (s >= z.s0 && s <= z.s1) return z; return { name: '', limit: e.limit }; };

  /* ---- road surface and markings ---- */
  const tint = def.wet ? { [ASPH]: '#3a3b40', [ASPH2]: '#3e3f45' } : {}, A1 = tint[ASPH] || ASPH, A2 = tint[ASPH2] || ASPH2, FOOT = '#c9a98a';
  const strip = (e, s0, s1, l0, l1, y, k, g, type) => { const a = e.pos(s0, l0), b = e.pos(s0, l1), c = e.pos(s1, l1), d = e.pos(s1, l0), P = [[a.x, a.z], [b.x, b.z], [c.x, c.z], [d.x, d.z]]; if (type !== undefined) surf.fill(P, type); if (g) g.face(P.map(p => v3(p, y)), k); };
  const wall = (g, a, b, y0, y1, k, m) => g.face([v3(a, y0), v3(b, y0), v3(b, y1), v3(a, y1)], k, m);
  M.strip = strip;
  for (const e of M.edges) {
    const { med, half, walk, pr } = e, hw = pr.walk === 0;
    for (let i = 0; i < e.n; i++) {
      const s0 = i * e.ds, s1 = s0 + e.ds, sm = s0 + e.ds / 2, p = e.at(s0), g = RG(p.x, p.z), kk = i % 2 ? WHITE : BLK;
      strip(e, s0, s1, -half, half, 0, i % 9 < 4 ? A1 : A2, g, ROAD);
      for (const sd of [1, -1]) {
        const bay = e.bays.some(b => b.side === sd && sm >= b.s0 && sm <= b.s1), h = bay ? half + 2.8 : half;
        if (bay) strip(e, s0, s1, sd * half, sd * h, 0, '#5b595a', g, ROAD);
        if (!hw) {
          strip(e, s0, s1, sd * h, sd * walk, .15, i % 4 < 2 ? FOOT : '#c2a183', g, WALK);
          const a = e.pos(s0, sd * h), b = e.pos(s1, sd * h), m = e.pos(s0, sd * (h + 2)); wall(g, [a.x, a.z], [b.x, b.z], 0, .15, kk, [m.x, .05, m.z]); strip(e, s0, s1, sd * h, sd * (h + .25), .153, kk, g);
          const c = e.pos(s0, sd * walk), d = e.pos(s1, sd * walk), q = e.pos(s0, sd * h); wall(g, [c.x, c.z], [d.x, d.z], -.1, .15, '#a98a6d', [q.x, .05, q.z]);
        } else if (!(def.noRail || (() => false))(sm, sd)) { // guard rail
          const h2 = M.S(p.x, p.z), a = e.pos(s0, sd * (half + .5)), b = e.pos(s1, sd * (half + .5)), m = e.pos(s0, sd * (half + 1.5)); wall(h2, [a.x, a.z], [b.x, b.z], .4, .75, '#b9bcc0', [m.x, .5, m.z]); if (i % 3 === 0) { M.S(a.x, a.z).box(0, -.1, 0, .12, .8, .12, '#8d9095'); }
          if (i % 4 === 0) { const c = e.pos(s0 + 4 * e.ds / 2, sd * (half + .5)); M.addStatic(c.x, c.z, .3, .8, 4 * e.ds, Math.atan2(c.tx, c.tz)); }
        }
      }
      if (med && !e.zebras.some(z => Math.abs(z.s - sm) < 3.1)) {
        strip(e, s0, s1, -med, med, .2, i % 4 < 2 ? '#b7a58c' : '#a7b36b', g, MEDIAN);
        for (const sd of [1, -1]) { const a = e.pos(s0, sd * med), b = e.pos(s1, sd * med), m = e.pos(sm, 0); wall(g, [a.x, a.z], [b.x, b.z], 0, .2, i % 2 ? YEL : BLK, [m.x, .1, m.z]); }
        if (i % 5 === 2) { const q = e.pos(sm, 0), h = M.S(q.x, q.z); h.ball(0, .45, 0, .42, i % 3 ? '#4e8a3a' : '#6d9c3a', .8); if (i % 15 === 2) h.ball(0, .8, 0, .2, '#e2457c'); }
      }
      const pg = M.PT(p.x, p.z), clear = s0 > 8 && s1 < e.len - 8;
      if (i % 4 < 2 && clear) for (const sd of [1, -1]) for (let l = 1; l < pr.n; l++) { const x = med + pr.lw * l; strip(e, s0, s1, sd * (x - .07), sd * (x + .07), .012, WHITE, pg); }
      if (!med && clear) { if (e.d.solid) { strip(e, s0, s1, .06, .16, .012, YEL, pg); strip(e, s0, s1, -.16, -.06, .012, YEL, pg); } else if (i % 4 < 2) strip(e, s0, s1, -.07, .07, .012, WHITE, pg); }
      for (const sd of [1, -1]) { const x = med + pr.n * pr.lw + (hw ? .1 : -.06); strip(e, s0, s1, sd * (x - .07), sd * (x + .07), .012, WHITE, pg); if (med) strip(e, s0, s1, sd * (med + .2), sd * (med + .3), .012, YEL, pg); }
    }
    for (const z of e.zebras) {
      const g = M.PT(z.x, z.z), H = half - .3; for (let l = -H; l < H - .4; l += 1.1) strip(e, z.s - 1.7, z.s + 1.7, l, l + .6, .014, WHITE, g);
      for (const [s, sd] of z.node ? [[z.end ? z.s - 3.1 : z.s + 3.1, z.end ? 1 : -1]] : [[z.s - 3.1, 1], [z.s + 3.1, -1]]) strip(e, s - .2, s + .2, sd * (med + .3), sd * (half - .4), .014, WHITE, g);
    }
    for (const a of [{ n: e.a, s: 2.5, sd: -1 }, { n: e.b, s: e.len - 2.5, sd: 1 }]) if (a.n.kind === 'open') { const p = e.at(a.s), g = M.PT(p.x, p.z); for (let l = med + .3; l < half - .6; l += 1) strip(e, a.s - .2, a.s + .2, a.sd * l, a.sd * (l + .6), .014, WHITE, g); }
    for (const b of e.breakers) { const g = RG(b.x, b.z), W = (half - med - .1) / 8; for (const sd of [1, -1]) for (let l = 0; l < 8; l++) for (let i = 0; i < 6; i++) { const h = a => .012 + .11 * Math.cos(a * Math.PI / 2) ** 2, a0 = -1 + i / 3, a1 = -1 + (i + 1) / 3, l0 = sd * (med + .05 + l * W), l1 = sd * (med + .05 + (l + 1) * W); g.face([[a0, l0], [a0, l1], [a1, l1], [a1, l0]].map(([a, q]) => { const w = e.pos(b.s + a, q); return [w.x, h(a), w.z]; }), l % 2 ? YEL : BLK); } }
  }
  /* ---- junctions ---- */
  for (const n of Object.values(M.N)) {
    if (n.kind === 'end') continue;
    const g = RG(n.x, n.z), ring = [], A = n.arms, round = n.kind === 'round', corner = (a, sd, w) => [a.x - a.oz * sd * w, a.z + a.ox * sd * w];
    A.forEach((a, i) => {
      const b = A[(i + 1) % A.length], i0 = corner(a, 1, a.e.half), i1 = corner(b, -1, b.e.half), o0 = corner(a, 1, a.e.walk), o1 = corner(b, -1, b.e.walk); ring.push(corner(a, -1, a.e.half), i0);
      const N = 14, straight = !round && Math.abs(wrap(b.th - a.th)) > 2.2; let pi = i0, po = o0;
      for (let k = 1; k <= N; k++) {
        const t = k / N, f = (p, q, out) => { let x = lerp(p[0], q[0], t), z = lerp(p[1], q[1], t); if (k < N && !round && !straight) { const c = 4 * t * (1 - t) * .108 * (out ? .9 : 1); x = lerp(x, n.x, c); z = lerp(z, n.z, c); } if (round && k < N) { const d = Math.hypot(x - n.x, z - n.z), R = 26.5 + (out ? 3.5 : 0); if (d < R) { x = n.x + (x - n.x) / d * R; z = n.z + (z - n.z) / d * R; } } return [x, z]; };
        const ni = f(i0, i1), no = f(o0, o1, 1), Q = [pi, ni, no, po]; g.face(Q.map(p => v3(p, .15)), FOOT); surf.fill(Q, WALK);
        wall(g, pi, ni, 0, .15, k % 2 ? WHITE : BLK, [(po[0] + no[0]) / 2, .05, (po[1] + no[1]) / 2]); wall(g, po, no, -.1, .15, '#a98a6d', [(pi[0] + ni[0]) / 2, .05, (pi[1] + ni[1]) / 2]); ring.push(ni); pi = ni; po = no;
      }
    });
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < .01) continue; const P = [[n.x, n.z], a, b]; g.face(P.map(p => v3(p, 0)), A2); surf.fill(P, ROAD); }
    if (round) {
      const R = 12, N = 28; for (let i = 0; i < N; i++) { const a = i / N * TAU, b = (i + 1) / N * TAU, p = [n.x + Math.cos(a) * R, n.z + Math.sin(a) * R], q = [n.x + Math.cos(b) * R, n.z + Math.sin(b) * R]; wall(g, p, q, 0, .25, i % 2 ? YEL : BLK, [n.x, .1, n.z]); g.face([[n.x, .5, n.z], v3(p, .25), v3(q, .25)], i % 2 ? '#86a84a' : '#7da043'); surf.fill([[n.x, n.z], p, q], MEDIAN); if (i % 2) M.PT(n.x, n.z).face([[a, 18.4], [b, 18.4], [b, 18.6], [a, 18.6]].map(([t, r]) => [n.x + Math.cos(t) * r, .013, n.z + Math.sin(t) * r]), WHITE); }
      const c = M.S(n.x, n.z); c.cyl(0, .3, 0, 4, 3.6, 1, 10, '#e6d6bd'); c.cyl(0, 1.3, 0, 2.2, 1.8, 3, 8, '#c9553a'); c.cyl(0, 4.3, 0, 1, .75, 3.8, 8, '#f0c75b'); c.ball(0, 8.7, 0, .9, '#f0c75b'); M.addStatic(n.x, n.z, 7, 8, 7, .3);
    }
  }
  // slip roads: ribbons laid beside the main road, not part of the traffic network
  M.ramps = {};
  for (const r of def.ramps ? def.ramps(M) : []) { const p = new Path(filletPath(r.pts)); p.half = r.half || 2.4; M.ramps[r.name] = p; for (let i = 0; i < p.n; i++) { const s0 = i * p.ds, s1 = s0 + p.ds, a = p.at(s0), g = RG(a.x, a.z), pg = M.PT(a.x, a.z); strip(p, s0, s1, -p.half, p.half, -.006, i % 9 < 4 ? A1 : A2, g, ROAD); if (s0 > (r.p0 || 0) && s1 < (r.p1 || 1e9)) for (const sd of [1, -1]) strip(p, s0, s1, sd * (p.half - .25), sd * (p.half - .12), .012, WHITE, pg); } }

  /* ---- lanes for traffic ---- */
  const key = (e, d) => e.name + (d > 0 ? '+' : '-'); M.key = key;
  for (const e of M.edges) for (const d of [1, -1]) for (let l = 0; l < e.off.length; l++) {
    const raw = []; for (let i = 0; i <= e.n; i++) { const p = e.pos(d > 0 ? i * e.ds : e.len - i * e.ds, d * e.off[l]); raw.push([p.x, p.z]); }
    const p = new Path(raw), f = p.len / e.len, conv = s => (d > 0 ? s : e.len - s) * f;
    Object.assign(p, { e, d, l, key: key(e, d), to: d > 0 ? e.b : e.a, end: d > 0 ? 1 : 0, marks: e.breakers.map(b => conv(b.s)), zeb: e.zebras.map(z => ({ z, s: conv(z.s), side: d > 0 ? 0 : 1 })) });
    p.stop = p.len - (p.to.kind === 'open' ? 3 : 6.8); p.fromEdge = s => clamp(conv(s), 0, p.len); (M.lanes[p.key] || (M.lanes[p.key] = []))[l] = p;
  }
  M.connect = (n, A, B, uturn) => { // smooth curve from the end of lane A to the start of lane B
    const p = A.at(A.len), q = B.at(0), raw = [], turn = wrap(Math.atan2(q.tz, q.tx) - Math.atan2(p.tz, p.tx)); // + = right
    if (n.kind === 'round') {
      const R = A.l ? 22.6 : 15.8, t0 = Math.atan2(p.z - n.z, p.x - n.x), t1 = Math.atan2(q.z - n.z, q.x - n.x); let sw = t1 - t0; while (sw < .2) sw += TAU;
      const cut = Math.min(.42, sw * .3), pts = [new T.Vector3(p.x - p.tx * 3, 0, p.z - p.tz * 3), new T.Vector3(p.x, 0, p.z)], N = Math.max(2, Math.ceil((sw - 2 * cut) / .3));
      for (let i = 0; i <= N; i++) { const t = t0 + cut + (sw - 2 * cut) * i / N; pts.push(new T.Vector3(n.x + Math.cos(t) * R, 0, n.z + Math.sin(t) * R)); } pts.push(new T.Vector3(q.x, 0, q.z), new T.Vector3(q.x + q.tx * 3, 0, q.z + q.tz * 3));
      const cr = new T.CatmullRomCurve3(pts, false, 'centripetal').getPoints(pts.length * 10); let i0 = 0, i1 = 0, d0 = 1e9, d1 = 1e9; cr.forEach((c, i) => { const u = dist2(c.x, c.z, p.x, p.z), w = dist2(c.x, c.z, q.x, q.z); if (u < d0) { d0 = u; i0 = i; } if (w < d1) { d1 = w; i1 = i; } }); for (const c of cr.slice(i0, i1 + 1)) raw.push([c.x, c.z]);
      return Object.assign(new Path(raw, 1.5), { node: n, l: A.l, out: B, turn, round: true, exitNo: sw });
    }
    const D = uturn ? 11 : Math.hypot(q.x - p.x, q.z - p.z) * (Math.abs(turn) > .7 ? .42 : .36);
    for (let i = 0; i <= 24; i++) { const t = i / 24, u = 1 - t, f = (a, b, c, d) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; raw.push([f(p.x, p.x + p.tx * D, q.x - q.tx * D, q.x), f(p.z, p.z + p.tz * D, q.z - q.tz * D, q.z)]); }
    return Object.assign(new Path(raw, 1.2), { node: n, l: A.l, out: B, turn: uturn ? Math.PI : turn });
  };
  for (const n of Object.values(M.N)) for (const a of n.arms) for (const b of n.arms) {
    if (a === b) continue; const ik = key(a.e, a.end ? 1 : -1), ok = key(b.e, b.end ? -1 : 1), turn = wrap(Math.atan2(b.oz, b.ox) - Math.atan2(-a.oz, -a.ox)), In = M.lanes[ik], Out = M.lanes[ok];
    for (let l = 0; l < In.length; l++) { if (n.kind !== 'round' && In.length > 1 && ((turn > .7 && l > 0) || (turn < -.7 && l < In.length - 1))) continue; const c = M.connect(n, In[l], Out[Math.min(l, Out.length - 1)]); c.turn = turn; ((n.conns[ik] || (n.conns[ik] = {}))[ok] || (n.conns[ik][ok] = []))[l] = c; }
  }
  /* ---- signals: one arm has green at a time ---- */
  for (const n of Object.values(M.N)) if (n.kind === 'signal') for (const a of n.arms) {
    const d = a.end ? 1 : -1, e = a.e;
    for (const lat of [d * (e.half + .6), 0]) {
      const p = e.pos(a.end ? e.len - (lat ? 6 : 7.6) : (lat ? 6 : 7.6), lat), yaw = Math.atan2(-p.tx * d, -p.tz * d), g = M.S(p.x, p.z, yaw), H = lat ? 3.6 : 3;
      g.cyl(0, .1, 0, .1, .08, H, 6, YEL); g.box(0, H, 0, .5, 1.45, .4, BLK); M.addStatic(p.x, p.z, .25, 4, .25, 0);
      if (lat) { g.box(-1.9, H + 2.2, 0, 4.2, .12, .12, YEL); g.box(0, H, 0, .12, 2.3, .12, YEL); g.box(-3.8, H + 1.1, 0, .5, 1.45, .4, BLK); M.heads.push({ a, m: g.w([-3.8, H + 1.1, .22]) }); } M.heads.push({ a, m: g.w([0, H, .22]) });
    }
  }
  M.light = a => { const n = a.node; if (n.kind !== 'signal') return 'g'; if (n.arms[n.phase] !== a) return 'r'; return n.t < GREEN ? 'g' : n.t < GREEN + AMBER ? 'y' : 'r'; };
  // make sure an arm is red (or green) when a scene needs it, keeping other arms safe
  M.forceSignal = (a, red, left = 6) => { const n = a.node, i = n.arms.indexOf(a); if (red) { if (n.arms[n.phase] === a) { if (n.t < GREEN) n.t = GREEN; } else { n.phase = (i + n.arms.length - 1) % n.arms.length; n.t = Math.max(0, GREEN + AMBER + CLEAR - left); } } else { n.phase = i; n.t = 0; } };
  let bulbs;
  M.stepSignals = dt => {
    for (const n of Object.values(M.N)) if (n.kind === 'signal') { n.t += dt; if (n.t > GREEN + AMBER + CLEAR) { n.t = 0; n.phase = (n.phase + 1) % n.arms.length; } }
    M.heads.forEach((h, i) => { const l = M.light(h.a); if (h.l === l) return; h.l = l; ['r', 'y', 'g'].forEach((c, k) => bulbs.setColorAt(i * 3 + k, col(c === l ? { r: '#ff3020', y: '#ffc020', g: '#30ff70' }[c] : { r: '#4a1512', y: '#4a3a12', g: '#124a22' }[c]))); bulbs.instanceColor.needsUpdate = true; });
  };
  /* ---- signs, potholes, water, town ---- */
  const post = M.post = (e, s, dir, uv, w, h, pole, lat = e.half + .7) => { const p = e.pos(s, dir * lat), yaw = Math.atan2(-p.tx * dir, -p.tz * dir), g = M.S(p.x, p.z, yaw); g.cyl(0, 0, 0, .05, .05, pole ? 2.4 : 2.7, 5, '#8f8f8a'); atlas.frame(p.x, 0, p.z, yaw); atlas.panel(uv, 0, 2, .07, w, h); if (!pole) g.box(0, 1.97, 0, w + .06, h + .06, .08, '#55534e'); M.addStatic(p.x, p.z, .15, 2.4, .15, 0); };
  for (const e of M.edges) for (const d of [1, -1]) {
    const dirS = s => (d > 0 ? s : e.len - s); if (e.pr.walk) post(e, dirS(14), d, atlas.limit(e.limit), .9, .9, 1);
    for (const b of e.breakers) post(e, clamp(b.s - d * 18, 3, e.len - 3), d, atlas.warn('HUMP'), 1.1, 1.1, 1);
    const n = d > 0 ? e.b : e.a; if (n.kind === 'round' || n.kind === 'open') post(e, dirS(e.len - 9), d, atlas.sign('GIVE\nWAY', '', '#1d1a16', 192, 192, 'give'), 1.1, 1.1, 1);
    for (const z of e.zebras) if (!z.node) post(e, clamp(z.s - d * 22, 3, e.len - 3), d, atlas.warn('ZEBRA'), 1.1, 1.1, 1);
    for (const z of e.zones) { const s = d > 0 ? z.s0 : z.s1; post(e, clamp(s, 3, e.len - 3), d, atlas.limit(z.limit), .9, .9, 1); if (z.board) post(e, clamp(s - d * 5, 3, e.len - 3), d, atlas.sign(z.board, '#ffc814', '#1d1a16'), 2.6, .9); if (z.paint) for (const l of e.off) { const p = e.pos(s + d * 16, d * l); atlas.road(p.x, p.z, p.tx * d, p.tz * d, z.paint); } }
  }
  for (const b of def.boards || []) { const e = M.E[b.e], s = b.s < 0 ? e.len + b.s : b.s; post(e, s, b.d || 1, b.limit ? atlas.limit(b.limit) : b.warn ? atlas.warn(b.warn) : atlas.sign(b.text, b.bg || '#0b5c3d', b.fg || '#fff'), b.w || (b.limit ? 1.2 : 3.4), b.h || (b.limit || b.warn ? 1.2 : 1.1), !!(b.limit || b.warn), b.lat || e.half + (e.pr.walk ? .9 : 2.4)); }
  M.addPothole = (x, z, r = .6, d = .08) => { surf.potholes.push({ x, z, r, d }); const g = M.PT(x, z); for (const [q, k, y] of [[1.15, '#5b5650', .01], [.8, '#2f2c2a', .014]]) g.face(Array.from({ length: 7 }, (_, j) => { const a = j / 7 * TAU, t = r * q * (.8 + .25 * Math.sin(j * 5 + x)); return [x + Math.cos(a) * t, y, z + Math.sin(a) * t]; }), k); };
  const puddleG = new Geo(); M.addPuddle = (x, z, r, deep = .3) => { surf.puddles.push({ x, z, r, deep }); puddleG.face(Array.from({ length: 11 }, (_, j) => { const a = j / 11 * TAU, t = r * (.85 + .15 * Math.sin(j * 3 + x)); return [x + Math.cos(a) * t, .018, z + Math.sin(a) * t]; }), deep > .5 ? '#6f7f86' : '#7d929c'); };
  if (def.potholes) for (let i = 0; i < def.potholes; i++) { const e = pick(M.edges), p = e.pos(rr(20, e.len - 20), pick([-1, 1]) * rr(e.med + 2.2, e.half - 1.2)); M.addPothole(p.x, p.z, rr(.4, .75), .06); }
  def.setup?.(M);
  buildTown(M, def.town || {});

  for (const k in chunks) { const m = chunks[k].mesh(MAT); m.castShadow = m.receiveShadow = true; group.add(m); }
  for (const k in roadG) { const m = roadG[k].mesh(ROADMAT); m.receiveShadow = true; group.add(m); }
  for (const k in paint) { const m = paint[k].mesh(PAINT); m.receiveShadow = true; group.add(m); }
  if (puddleG.p.length) { const m = puddleG.mesh(new T.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: .72, shininess: 120, specular: '#9fb6c4', polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -10 })); group.add(m); }
  atlas.build(group);
  { const g = new T.PlaneGeometry(6000, 6000); g.rotateX(-Math.PI / 2); const m = new T.Mesh(g, new T.MeshLambertMaterial({ color: def.ground || '#c4b27c' })); m.position.y = -.06; m.receiveShadow = true; group.add(m); }
  if (M.wires.length) { const w = new T.BufferGeometry(); w.setAttribute('position', new T.Float32BufferAttribute(M.wires, 3)); group.add(new T.LineSegments(w, new T.LineBasicMaterial({ color: '#3a352f' }))); }
  bulbs = new T.InstancedMesh(new T.SphereGeometry(.19, 8, 6), new T.MeshBasicMaterial(), Math.max(1, M.heads.length * 3)); bulbs.frustumCulled = false; if (!M.heads.length) bulbs.count = 0;
  { const m = new T.Matrix4(); M.heads.forEach((h, i) => { for (let k = 0; k < 3; k++) { m.makeTranslation(h.m[0], h.m[1] + 1.18 - k * .45, h.m[2]); bulbs.setMatrixAt(i * 3 + k, m); bulbs.setColorAt(i * 3 + k, col('#333')); } }); group.add(bulbs); }
  M.dispose = () => { group.traverse(o => { if (o.isMesh || o.isLineSegments) { o.geometry.dispose(); if (o.material.map) { o.material.map.dispose(); o.material.dispose(); } } }); group.removeFromParent(); };
  M.locate = (x, z) => { let best = null; for (const e of M.edges) { const p = e.project(x, z); if (!best || p.d < best.d) { best = p; best.e = e; } } best.on = best.s > .5 && best.s < best.e.len - .5 && Math.abs(best.lat) < best.e.walk + 1; return best; };
  return M;
}
