// The path the player should follow, joined from road sections, junctions and slip roads.
import * as T from 'three';
import { Path } from '../world/path.js';
import { clamp, lerp } from '../core/util.js';
export function buildRoute(M, spec) {
  const raw = [], parts = [], turns = [], switches = []; let len = 0; const push = (x, z) => { if (raw.length) { const q = raw[raw.length - 1], d = Math.hypot(x - q[0], z - q[1]); if (d < .05) return; len += d; } raw.push([x, z]); };
  spec.forEach((p, i) => {
    if (p.ramp) { const R = M.ramps[p.ramp], from = p.from || 0, to = p.to ?? R.len; const r0 = len; for (let s = from; s <= to; s += 2) { const q = R.at(s); push(q.x, q.z); } parts.push({ ramp: p.ramp, r0, r1: len, from, to }); return; }
    const e = M.E[p.e], d = p.d || 1, from = p.from ?? 0, to = p.to ?? e.len, off = l => e.off[l], sw = p.sw || [], r0 = len, latAt = s => { let l = p.lat0 ?? off(p.lane), prev = l, y = l; if (p.lat0 !== undefined) { y = lerp(p.lat0, off(p.lane), clamp((s - from) / 45, 0, 1)); prev = off(p.lane); } for (const [at, nl] of sw) { const L = p.e4 || 32, t = clamp((s - at) / L, 0, 1); if (t > 0) { y = lerp(prev, typeof nl === 'number' ? off(nl) : nl.lat, t * t * (3 - 2 * t)); } prev = typeof nl === 'number' ? off(nl) : nl.lat; } return y; };
    for (let s = from; ; s = Math.min(to, s + 2)) { const q = e.pos(d > 0 ? s : e.len - s, d * latAt(s)); push(q.x, q.z); if (s >= to) break; } const part = { e, d, key: M.key(e, d), r0, r1: len, from, to }; parts.push(part); let l = p.lane; const R = s => part.r0 + (s - from) / (to - from) * (part.r1 - part.r0); if (p.lat0 !== undefined) switches.push({ r: r0, dir: -1 }); for (const [at, nl] of sw) { const n = typeof nl === 'number' ? nl : 9; if (e.off.length > 1) switches.push({ r: R(at), dir: n > l ? 1 : -1 }); l = n; }
    const nx = spec[i + 1]; if (nx && nx.e) { const node = d > 0 ? e.b : e.a, A = M.lanes[part.key][l], B = M.lanes[M.key(M.E[nx.e], nx.d || 1)][nx.lane], ut = nx.e === p.e, c = M.connect(node, A, B, ut), a0 = len; for (let s = 1; s < c.len; s += 1) { const q = c.at(s); push(q.x, q.z); } turns.push({ node, r0: a0, r1: len, kind: ut ? 'uturn' : c.round ? 'round' : c.turn > .6 ? 'right' : c.turn < -.6 ? 'left' : 'straight' }); }
  });
  const path = new Path(raw, 2), k = path.len / len; for (const p of parts) { p.r0 *= k; p.r1 *= k; } for (const t of turns) { t.r0 *= k; t.r1 *= k; } for (const s of switches) s.r *= k;
  return { path, parts, turns, switches, len: path.len, keys: parts.filter(p => p.key).map(p => p.key),
    r: (i, s) => { const p = parts[i]; return p.r0 + (s - p.from) / (p.to - p.from) * (p.r1 - p.r0); },
    where: r => { const p = parts.find(p => p.e && r <= p.r1) || parts.filter(p => p.e).pop(); return { part: p, i: parts.indexOf(p), s: p.from + (r - p.r0) / (p.r1 - p.r0) * (p.to - p.from) }; },
    of: v => { if (!v.path?.e) return null; const p = parts.find(p => p.key === v.path.key); return p ? p.r0 + (v.s / v.path.len * p.e.len - p.from) / (p.to - p.from) * (p.r1 - p.r0) : null; } };
}
export function routeMesh(route) { // chevrons painted along the route
  const g = [], step = 9; for (let s = 6; s < route.len - 4; s += step) { const p = route.path.at(s), rx = -p.tz, rz = p.tx, q = (r, f) => [p.x + rx * r + p.tx * f, .022, p.z + rz * r + p.tz * f]; for (const sd of [-1, 1]) { const a = q(0, .9), b = q(sd * .62, .05), c = q(sd * .62, -.5), d = q(0, .35), T3 = sd > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]; for (const v of T3) g.push(...v); } }
  const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(g, 3)); const m = new T.Mesh(b, new T.MeshBasicMaterial({ color: '#35c9a5', transparent: true, opacity: .75, side: T.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -14 })); m.renderOrder = 2; return m;
}
