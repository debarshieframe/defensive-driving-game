// Low-poly vehicles drawn from simple shapes. Forward is +z, origin on the ground.
import { Geo } from '../core/geo.js';
import { pick, rnd } from '../core/util.js';
const TYR = '#211f1e', GLS = '#2f4450';
export const wheel = (g, x, y, z, r, w) => { g.cyl(x, y, z, r, r, w, 10, TYR, 'x'); g.cyl(x, y, z, r * .5, r * .5, w + .03, 6, '#b9b6ae', 'x'); };
export function person(g, x, y, z, shirt, helmet) { g.tbox(x, y, z, .4, .55, .26, .44, .24, shirt); g.ball(x, y + .72, z, .15, '#9a6a48'); if (helmet) g.ball(x, y + .77, z - .01, .18, helmet); else g.ball(x, y + .8, z - .03, .14, '#1f1a17', .7); }
export const models = {
  car(g, k, v = 0) {
    const sedan = v % 2 === 1, L = sedan ? 4.2 : 3.7; for (const x of [-.72, .72]) for (const z of [-1.2, 1.2]) wheel(g, x, .3, z, .3, .2);
    g.box(0, .24, 0, 1.62, .46, L, k); g.tbox(0, .7, sedan ? .15 : 0, 1.6, .2, L - .1, 1.5, L - .3, k); const cz = sedan ? -.15 : -.35;
    g.tbox(0, .9, cz, 1.46, .52, sedan ? 2.1 : 2.4, 1.22, sedan ? 1.35 : 1.8, GLS, k); g.box(0, 1.41, cz, 1.24, .05, sedan ? 1.37 : 1.82, k);
    for (const x of [-.58, .58]) { g.box(x, .55, L / 2, .32, .17, .06, '#fff3c4'); g.box(x, .6, -L / 2, .28, .17, .06, '#c4281d'); } for (const z of [1, -1]) g.box(0, .3, z * L / 2, 1.5, .14, .12, '#2b2927'); g.box(0, .46, -L / 2 - .03, .5, .13, .05, '#f5f0dc');
  },
  taxi(g) { models.car(g, '#f2b61d', 1); g.box(0, 1.46, -.15, .5, .16, .2, '#fff'); g.box(0, .62, 0, 1.64, .07, 3.9, '#1f4e9c'); },
  auto(g) {
    wheel(g, 0, .24, .95, .24, .14); for (const x of [-.55, .55]) wheel(g, x, .24, -.8, .24, .14); g.tbox(0, .28, -.3, 1.25, .5, 1.9, 1.28, 1.8, '#2f7f3f'); g.tbox(0, .28, .9, 1.1, .72, .7, .8, .25, '#f2b61d', undefined, -.12); g.box(0, 1.62, -.25, 1.3, .1, 2.1, '#f2b61d'); g.box(0, .78, -1.15, 1.28, .86, .12, '#f2b61d');
    for (const x of [-.6, .6]) { g.box(x, .78, .55, .06, .86, .06, '#3a3632'); g.box(x, .78, -.5, .05, .86, .05, '#3a3632'); } g.box(0, .72, -.75, 1.1, .3, .5, '#7a1f1a'); person(g, 0, .72, .15, '#a98a52'); g.box(0, .62, 1.27, .25, .2, .08, '#fff3c4');
  },
  bus(g, k) {
    for (const x of [-1.05, 1.05]) for (const z of [-2.6, 2.7]) wheel(g, x, .48, z, .48, .28); g.box(0, .42, 0, 2.45, 1, 9.4, k); g.box(0, 1.42, 0, 2.4, 1, 9.3, GLS); g.box(0, 2.42, 0, 2.45, .45, 9.4, k, '#e9e4d8'); g.box(0, 1.2, 0, 2.48, .16, 9.42, '#fff6e0'); for (let i = 0; i < 7; i++) g.box(0, 1.42, -4.2 + i * 1.38, 2.46, 1, .14, k);
    g.box(0, 2.45, 4.7, 1.7, .32, .08, '#1d1a16'); for (const x of [-.9, .9]) { g.box(x, .7, 4.7, .35, .25, .06, '#fff3c4'); g.box(x, .8, -4.7, .3, .3, .06, '#c4281d'); }
  },
  truck(g, k) {
    for (const x of [-.95, .95]) for (const z of [-2.4, -1.4, 2.3]) wheel(g, x, .46, z, .46, .28); g.box(0, .55, -.2, 2, .25, 7, '#3a3632'); g.box(0, .75, 2.4, 2.3, 1.35, 1.7, k); g.box(0, 1.9, 2.4, 2.2, .55, 1.6, GLS); g.box(0, 2.45, 2.3, 2.35, .35, 2, '#f2b61d'); g.box(0, 2.8, 2.6, 1.9, .35, .3, '#c4281d'); g.box(0, .8, -1.25, 2.35, 1.5, 5, '#2f7f6b', '#c9a66b');
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) g.box(s * 1.18, 1.2, -3.2 + i * .98, .06, .7, .55, ['#f2b61d', '#e2457c', '#fff6e0'][i % 3]); g.box(0, 2.3, -1.25, 2.38, .12, 5.02, '#f2b61d'); g.box(0, .9, -3.78, 2, .4, .05, '#f2b61d'); for (const x of [-.85, .85]) { g.box(x, .9, 3.27, .3, .25, .06, '#fff3c4'); g.box(x, .75, -3.8, .25, .2, .05, '#c4281d'); }
  },
  van(g, k) { for (const x of [-.75, .75]) for (const z of [-1.3, 1.4]) wheel(g, x, .32, z, .32, .22); g.box(0, .3, 0, 1.75, .75, 4.3, k); g.tbox(0, 1.05, -.1, 1.72, .85, 4, 1.6, 3.5, GLS, k); g.box(0, 1.88, -.1, 1.62, .08, 3.5, k); for (const z of [-1, .3]) g.box(0, 1.05, z, 1.74, .83, .16, k); for (const x of [-.65, .65]) { g.box(x, .65, 2.15, .3, .2, .06, '#fff3c4'); g.box(x, .7, -2.15, .2, .3, .06, '#c4281d'); } },
  ambulance(g) { models.van(g, '#f7f7f2'); g.box(0, .75, 0, 1.78, .18, 4.32, '#d8261c'); g.box(-.35, 1.96, .7, .5, .16, .3, '#d8261c'); g.box(.35, 1.96, .7, .5, .16, .3, '#2458c4'); g.box(0, 1.1, -2.1, .5, .5, .1, '#d8261c'); },
  bike(g, k, v = 0) {
    wheel(g, 0, .3, .68, .3, .1); wheel(g, 0, .3, -.62, .3, .12); g.box(0, .45, 0, .22, .3, .8, '#3a3632'); g.tbox(0, .72, .2, .32, .24, .55, .24, .45, k); g.box(0, .74, -.4, .28, .12, .75, '#211f1e'); g.box(0, .55, .6, .1, .5, .1, '#8f8f8a'); g.box(0, 1.03, .5, .68, .05, .05, '#211f1e'); g.box(0, .86, .7, .2, .2, .08, '#fff3c4');
    person(g, 0, .84, -.12, ['#e9e4d8', '#3a6ea5', '#c96f4a', '#5d9a3f'][v % 4], ['#d8261c', '#f2b61d', '#222', '#fff'][v % 4]); for (const x of [-.2, .2]) { g.box(x, .66, .1, .15, .17, .5, '#3b4a5e'); g.box(x, .3, .3, .13, .4, .14, '#3b4a5e'); } if (v > 3) person(g, 0, .86, -.55, '#e2457c', '#f5efe2');
  },
};
export const KINDS = {
  car: { L: 3.8, W: 1.65, H: 1.45, m: 950, v: 12.5, a: 1.9 }, taxi: { L: 4.2, W: 1.65, H: 1.5, m: 1100, v: 12, a: 1.8 }, auto: { L: 2.7, W: 1.3, H: 1.7, m: 420, v: 9.5, a: 1.5 },
  bus: { L: 9.4, W: 2.5, H: 2.9, m: 8500, v: 10, a: 1 }, truck: { L: 7.4, W: 2.35, H: 2.7, m: 7000, v: 9.5, a: .9 }, bike: { L: 1.95, W: .7, H: 1.55, m: 210, v: 12.5, a: 2.4 },
  van: { L: 4.3, W: 1.75, H: 1.95, m: 1500, v: 12, a: 1.6 }, ambulance: { L: 4.3, W: 1.75, H: 2.1, m: 1900, v: 16, a: 2.4 },
};
const PAINTS = ['#f5f5f0', '#c9ccd0', '#8f1f1a', '#2c4a7c', '#3f4348', '#7f8f3a', '#b5642a'];
export const paintFor = t => (t === 'bus' ? pick(['#c4281d', '#2c6fa8', '#2f7f3f']) : t === 'truck' ? pick(['#c4281d', '#e8641b', '#2c4a7c']) : pick(PAINTS));
const cache = {};
export const vehicleGeo = (t, k = paintFor(t), i = Math.floor(rnd() * 6)) => { if (t !== 'bike' && t !== 'car') i = 0; if (t === 'car') i %= 2; const id = t + k + i; return cache[id] || (cache[id] = (() => { const g = new Geo(); models[t](g, k, i); return g.mesh(); })()); };
