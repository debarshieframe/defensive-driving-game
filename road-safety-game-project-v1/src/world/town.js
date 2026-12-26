// Fills the space around the roads: houses, shops, market stalls, trees, poles and landmarks.
import { TAU, clamp, lerp, rnd, rr, pick } from '../core/util.js';
import { BUILDING } from './surface.js';
const WALLS = ['#f0d9a8', '#e9b98a', '#9ec7c0', '#f3e7cf', '#e7a08c', '#b9cf9a', '#f1c75b', '#c8b4d6', '#f5efe2', '#8fb8d1', '#e8c9b0'];
const SHOPS = ['Sharma Kirana Store', 'Gupta Sweets', 'Mobile Repair', 'Chai Point', 'Sri Sai Tailors', 'Medical Store', 'Dosa Corner', 'Book Depot', 'Juice Centre', 'New Look Salon', 'Hardware & Paints', 'Royal Biryani', 'Cycle Works', 'Photo Studio', 'Saree Palace', 'Shoe House', 'Xerox & Print', 'Electricals'];
const SHOPBG = ['#c4281d', '#0b6b46', '#1f4e9c', '#ffc814', '#7a1f5c', '#e8641b'];
export function buildTown(M, opt) {
  const { surf, S, atlas, addStatic, edges } = M;
  const rect = (x, z, w, d, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const u = a * w / 2, v = b * d / 2; return [x + u * c + v * s, z - u * s + v * c]; }); };
  const claim = (x, z, w, d, yaw) => surf.fill(rect(x, z, w, d, yaw), BUILDING);
  const free = (x, z, w, d, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); for (let u = -w / 2; u <= w / 2 + .01; u += Math.min(1.5, w / 2)) for (let v = -d / 2; v <= d / 2 + .01; v += Math.min(1.5, d / 2)) { const X = x + u * c + v * s, Z = z - u * s + v * c; if (!surf.inside(X, Z) || surf.type(X, Z) !== 0) return false; } return true; };
  const shopSign = i => atlas.sign(SHOPS[i], SHOPBG[i % 6], i % 6 === 3 ? '#1d1a16' : '#fff');
  function building(x, z, w, d, yaw, floors, shop) { // the front faces +z of its own frame
    claim(x, z, w, d, yaw); const k = pick(WALLS), H = floors * 3.2 + .3, g = S(x, z, yaw), trim = pick(['#ffffff', '#c96f4a', '#7d5a46', '#3f7f7a']); addStatic(x, z, w, H, d, yaw);
    g.box(0, -.1, 0, w, H, d, k, '#b7a793'); g.box(0, H - .1, 0, w + .3, .5, d + .3, trim, '#b7a793'); const nx = Math.max(2, Math.round(w / 3.2));
    for (let f = 0; f < floors; f++) {
      const y = f * 3.2;
      if (f === 0 && shop) {
        for (let i = 0; i < nx; i++) g.box(-w / 2 + (i + .5) * w / nx, 0, d / 2, w / nx - .5, 2.35, .1, pick(['#5d6b70', '#38464b', '#7d8a8c', '#3b2f28']));
        g.box(0, 2.45, d / 2 + .75, w - .2, .1, 1.5, pick(['#d8492f', '#2f7f6b', '#e8a71c', '#3a6ea5'])); const sw = Math.min(w - .6, 7); atlas.frame(x, 0, z, yaw); atlas.panel(shopSign(Math.floor(rnd() * SHOPS.length)), 0, 2.62, d / 2 + .32, sw, sw / 4.6); g.box(0, 2.6, d / 2 + .13, sw + .2, sw / 4.6 + .06, .3, '#2b2722'); continue;
      }
      for (let i = 0; i < nx; i++) { const X = -w / 2 + (i + .5) * w / nx; for (const sd of [1, -1]) g.box(X, y + 1, sd * d / 2, 1.3, 1.35, .12, '#3d5560'); if (f > 0 && i % 2 === 0 && (floors + nx) % 3) { g.box(X, y + .05, d / 2 + .6, 2.4, .12, 1.2, trim); g.box(X, y + .15, d / 2 + 1.15, 2.4, .85, .08, trim); } }
      if (f === 0) g.box(0, 0, d / 2, 1.2, 2.2, .14, '#6b3b22');
      const nz = Math.max(1, Math.round(d / 4)); for (let i = 0; i < nz; i++) for (const sd of [1, -1]) g.box(sd * w / 2, y + 1, -d / 2 + (i + .5) * d / nz, .12, 1.3, 1.2, '#46606b');
    }
    if (rnd() < .7) { const X = rr(-w / 3, w / 3), Z = -d / 4; g.box(X, H + .3, Z, 1.6, .5, 1.6, '#9a8b79'); g.cyl(X, H + .8, Z, .75, .7, 1.4, 8, '#23211f'); }
    if (rnd() < .35) g.box(w / 4, H + .3, -d / 5, w / 3, 2.3, d / 3, k, '#a99a86');
    if (rnd() < .4) { const c = ['#e2457c', '#f2b61d', '#3a8fb7', '#f5efe2', '#4e8a3a']; for (let i = 0; i < 5; i++) g.box(-w / 3 + i * w / 7, H + 1.1, d / 4, .7, .9, .04, c[i]); }
  }
  function tree(x, z, s = 1) {
    const g = S(x, z, rnd() * 6);
    if (rnd() < .18) { g.cyl(0, -.1, 0, .2 * s, .13 * s, 6 * s, 6, '#8a6a48'); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, c = Math.cos(a), q = Math.sin(a), y = 6 * s; g.face([[0, y, 0], [c * 1.3 - q * .35, y + .5, q * 1.3 + c * .35], [c * 2.7, y - .7, q * 2.7], [c * 1.3 + q * .35, y + .5, q * 1.3 - c * .35]].map(p => g.w(p)), i % 2 ? '#5f9a3c' : '#4f8735'); } }
    else { g.cyl(0, -.1, 0, .24 * s, .16 * s, 2.4 * s, 6, '#7a5536'); const c = pick(['#4d8a3b', '#5d9a3f', '#3f7a3c', '#7aa443']); g.ball(0, 3.4 * s, 0, 1.8 * s, c, .8); g.ball(s, 2.9 * s, .5 * s, 1.15 * s, c, .8); g.ball(-.9 * s, 3 * s, -.4 * s, 1.2 * s, c, .8); }
    addStatic(x, z, .45 * s, 3, .45 * s, 0);
  }
  // market stalls on roads marked market: true
  const awn = ['#d8492f', '#2f7f6b', '#e8a71c', '#3a6ea5', '#e2457c', '#7a4fa0'], fruit = ['#f28c28', '#d8261c', '#8bbf3f', '#f2d33c', '#7a2f6b', '#c96f4a'];
  for (const e of edges) if (e.d.market) for (let s = 14; s < e.len - 14; s += 4.6) for (const sd of [1, -1]) {
    if (e.zebras.some(z => Math.abs(z.s - s) < 4) || rnd() < .12) continue; const p = e.pos(s, sd * (e.walk + 1.4)), yaw = Math.atan2(-sd * p.tz, sd * p.tx); if (!free(p.x, p.z, 3.2, 2, yaw)) continue; claim(p.x, p.z, 3.4, 2.4, yaw);
    const g = S(p.x, p.z, yaw), k = pick(awn); addStatic(p.x, p.z, 3.2, 1, 1.6, yaw); g.box(0, 0, 0, 3.2, .85, 1.5, pick(['#8a5a34', '#a9713f', '#5b7f8a'])); for (let i = 0; i < 4; i++) { const f = pick(fruit); for (let j = 0; j < 2; j++) g.ball(-1.15 + i * .77, .98, -.3 + j * .6, .33, f, .7); }
    for (const u of [-1.5, 1.5]) for (const v of [-.8, .9]) g.box(u, 0, v, .08, 2.3 + (v < 0 ? .4 : 0), .08, '#6b4a30'); for (let i = 0; i < 4; i++) { const a = -1.7 + i * .85; g.face([[a, 2.75, -1], [a + .85, 2.75, -1], [a + .85, 2.2, 1.5], [a, 2.2, 1.5]].map(q => g.w(q)), i % 2 ? '#fff6e0' : k); }
  }
  // a row of buildings along both sides of every road
  const dens = opt.density ?? .85;
  for (const e of edges) if (e.pr.walk) for (const sd of [1, -1]) {
    let s = 4; const mk = e.d.market; while (s < e.len - 4) { const w = rr(mk ? 7 : 9, mk ? 11 : 16), d = rr(9, 13), off = e.walk + (mk ? 3.1 : rr(1, 3)) + d / 2, p = e.pos(s + w / 2, sd * off), yaw = Math.atan2(-sd * p.tz, sd * p.tx); if ((mk || rnd() < dens) && free(p.x, p.z, w + .6, d + .6, yaw)) { building(p.x, p.z, w, d, yaw, mk ? 2 + (rnd() * 3 | 0) : 1 + (rnd() * rnd() * 5.5 | 0), mk || rnd() < .45); s += w + rr(.7, mk ? 1.2 : 4); } else s += mk ? 2 : 6; }
  }
  const [x0, z0, x1, z1] = M.def.bounds; for (let i = 0; i < (opt.houses ?? 160); i++) { const x = rr(x0 + 15, x1 - 15), z = rr(z0 + 15, z1 - 15), w = rr(8, 13), d = rr(8, 12), yaw = pick([0, 1, 2, 3]) * Math.PI / 2 + rr(-.1, .1); if (free(x, z, w + 6, d + 6, yaw)) building(x, z, w, d, yaw, 1 + (rnd() * 3 | 0), false); }
  for (let i = 0; i < (opt.trees ?? 500); i++) { const x = rr(x0 + 8, x1 - 8), z = rr(z0 + 8, z1 - 8); if (free(x, z, 3, 3, 0)) tree(x, z, rr(.8, 1.6)); }
  for (const e of edges) for (let s = 10; s < e.len - 10; s += e.d.market ? 60 : 17) for (const sd of [1, -1]) { const p = e.pos(s + rr(-3, 3), sd * (e.pr.walk ? e.walk + 1.1 : e.half + rr(5, 14))); if (rnd() < .75 && free(p.x, p.z, .8, .8, 0)) tree(p.x, p.z, rr(.75, 1.1)); }
  // poles with sagging wires; they carry the street lamps at night
  for (const e of edges) {
    let last = null; const hw = !e.pr.walk; for (let s = 16; s < e.len - 12; s += hw ? 45 : 32) {
      const p = e.pos(s, hw ? 0 : -(e.walk - .4)), yaw = Math.atan2(p.tx, p.tz), g = S(p.x, p.z, yaw); g.cyl(0, .1, 0, .14, .1, 8, 6, '#8d8579'); addStatic(p.x, p.z, .3, 8, .3, 0);
      for (const sd of hw ? [1, -1] : [1]) { g.box(sd * 1.1, 7.7, 0, 2.2, .1, .1, '#8d8579'); g.box(sd * 2.1, 7.6, 0, .7, .12, .3, '#e9e4d8'); M.lamps.push(g.w([sd * 2.1, 7.5, 0])); }
      if (hw) continue; g.box(0, 7.3, 0, 2, .12, .12, '#5b4636'); if (((s / 32) | 0) % 4 === 1) g.box(0, 5.3, 0, .9, 1.1, .7, '#6f7f78');
      const tips = [-.9, 0, .9].map(u => g.w([u, 7.45, 0])); if (last) tips.forEach((t, k) => { let q = last[k]; for (let i = 1; i <= 6; i++) { const f = i / 6, r = [lerp(last[k][0], t[0], f), 7.45 - 4.4 * f * (1 - f) * (1 + k * .15), lerp(last[k][2], t[2], f)]; M.wires.push(...q, ...r); q = r; } }); last = tips;
    }
  }
}
// The school used on several maps. Call it from a map's setup() so houses leave room for it.
export function placeSchool(M, e, s, side) {
  const w = 62, d = 40, p = e.pos(s, side * (e.walk + 1.2 + d / 2)), yaw = Math.atan2(-side * p.tz, side * p.tx), x = p.x, z = p.z, g = M.S(x, z, yaw), c = Math.cos(yaw), q = Math.sin(yaw);
  M.surf.fill([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const u = a * w / 2, v = b * d / 2; return [x + u * c + v * q, z - u * q + v * c]; }), BUILDING);
  const L = (u, y, v, W, h, D, k, top) => { g.box(u, y, v, W, h, D, k, top); if (y < 1) M.addStatic(x + u * c + v * q, z - u * q + v * c, W, h, D, yaw, y); };
  g.box(0, -.1, 0, w, .2, d, '#d9b98c'); L(0, .1, -9, 46, 7.2, 10, '#f3d24f', '#b9563a'); L(-19, .1, 3, 9, 7.2, 14, '#f3d24f', '#b9563a');
  for (let f = 0; f < 2; f++) for (let i = 0; i < 11; i++) g.box(-17 + i * 3.8, 1 + f * 3.4, -4, 2, 1.5, .15, i % 2 ? '#3d5560' : '#2f7f6b');
  g.box(0, 3.6, -3.9, 46, .3, .6, '#c4281d'); for (const u of [-19, 19]) L(u, 0, 19.5, 24, 1.6, .35, '#e08a5a', '#fff'); for (const u of [-6.4, 6.4]) L(u, 0, 19.5, .8, 3.6, .8, '#c4281d'); g.box(0, 3.6, 19.5, 13.6, 1.9, .4, '#c4281d');
  for (const u of [-30.5, 30.5]) L(u, 0, 0, .35, 1.6, 39, '#e08a5a', '#fff'); M.atlas.frame(x, 0, z, yaw); M.atlas.panel(M.atlas.sign('Govt. High School'), 0, 3.75, 19.72, 11, 1.6);
  M.places.push({ name: 'School', e, s, side });
}
