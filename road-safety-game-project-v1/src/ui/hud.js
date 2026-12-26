// Everything shown while driving.
import { G } from '../core/ctx.js';
import { TAU, dist2 } from '../core/util.js';
const $ = id => document.getElementById(id), text = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; }, cls = (id, c, on) => $(id).classList.toggle(c, !!on);
const TITLES = { collision: 'Collision', redLight: 'Red light', overtake: 'Dangerous overtaking', indicator: 'Indicator', tailgating: 'Too close', giveWay: 'Failed to give way', laneChange: 'Unsafe lane change', speed: 'Too fast', observation: 'Mirrors', nearMiss: 'Near miss', wrongSide: 'Wrong side', footpath: 'On the footpath', lights: 'Lights' };
export const penaltyTitle = t => TITLES[t] || t;
const card = (cls, build, ms) => { const d = document.createElement('div'); d.className = cls; build(d); setTimeout(() => { d.style.opacity = 0; setTimeout(() => d.remove(), 420); }, ms); return d; };
export class Hud {
  constructor() { this.t = 0; this.mx = $('map').getContext('2d'); }
  show(on) { $('hud').hidden = !on; if (on) { for (const i of ['checks', 'feed']) $(i).replaceChildren(); $('nav').hidden = $('mirror').hidden = $('gap').hidden = true; } }
  start(run, two) { this.run = run; $('lBelt').dataset.t = two ? 'HELMET' : 'BELT'; $('lEng').dataset.t = 'ENG'; $('lLow').dataset.t = 'LOW'; $('lHigh').dataset.t = 'HIGH'; $('lWip').dataset.t = 'WIPE'; $('lWip').hidden = two; text('taskNo', run.practice ? 'Free practice' : `Level ${run.level.id}`); text('taskName', run.level.title); text('taskSay', run.level.goal); $('pips').replaceChildren(...run.scenes.map(() => document.createElement('i'))); this.base(); }
  // map picture, drawn once per level
  base() { const [x0, z0, x1, z1] = G.map.def.bounds, c = this.mc = document.createElement('canvas'); c.width = x1 - x0; c.height = z1 - z0; this.o = [x0, z0]; const g = c.getContext('2d'); g.fillStyle = '#b9b48c'; g.fillRect(0, 0, c.width, c.height); g.translate(-x0, -z0); g.fillStyle = '#a39a78'; for (const s of G.map.statics) if (s.w > 2.5) { g.save(); g.translate(s.x, s.z); g.rotate(-s.yaw); g.fillRect(-s.w, -s.d, s.w * 2, s.d * 2); g.restore(); }
    const line = (p, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); p.x.forEach((x, i) => (i ? g.lineTo(x, p.z[i]) : g.moveTo(x, p.z[i]))); g.stroke(); }, all = [...G.map.edges, ...Object.values(G.map.ramps)]; for (const [k, a] of [['#fff6e0', 5], ['#4b4a4d', 0]]) { for (const e of all) line(e, k, e.half * 2 + a); for (const n of Object.values(G.map.N)) if (n.kind !== 'end') { g.fillStyle = k; g.beginPath(); g.arc(n.x, n.z, (n.kind === 'round' ? 27 : 12) + a / 2, 0, TAU); g.fill(); for (const r of n.arms) { g.strokeStyle = k; g.lineWidth = r.e.half * 2 + a; g.beginPath(); g.moveTo(n.x, n.z); g.lineTo(r.x, r.z); g.stroke(); } } } for (const n of Object.values(G.map.N)) if (n.kind === 'round') { g.fillStyle = '#86a84a'; g.beginPath(); g.arc(n.x, n.z, 12, 0, TAU); g.fill(); } if (!this.run.practice) line(this.run.route.path, '#35c9a5', 4.5); }
  scene(i, n, def, say) { text('taskNo', `Level ${this.run.level.id}, scene ${i + 1} of ${n}`); text('taskName', def.title); text('taskSay', say); [...$('pips').children].forEach((p, k) => { p.className = k < i ? 'done' : k === i ? 'on' : ''; }); }
  say(t) { text('taskSay', t); }
  check(c) { const b = $('checks'); b.append(card('chk' + (c.ok ? '' : ' bad'), d => { d.textContent = c.label; }, 4200)); while (b.children.length > 5) b.firstChild.remove(); }
  feedback(e, practice) { const b = $('feed'); b.prepend(card('fb', d => { const h = document.createElement('b'), a = document.createElement('span'), n = document.createElement('span'), p = document.createElement('p'), q = document.createElement('p'); a.textContent = penaltyTitle(e.type); n.textContent = practice ? '' : '−' + e.points; h.append(a, n); p.textContent = e.why; q.textContent = e.safer; d.append(h, p, q); }, 6500)); while (b.children.length > 2) b.lastChild.remove(); }
  toast(t) { $('feed').prepend(card('fb note', d => { d.textContent = t; }, 4500)); }
  replay(on) { $('replayTag').hidden = !on; cls('hud', 'replay', on); }
  update(dt) {
    this.t -= dt; const P = G.player, run = this.run, blink = G.time % .8 < .45; cls('lL', 'on', (P.ind > 0 || P.hazard) && blink); cls('lR', 'on', (P.ind < 0 || P.hazard) && blink); if (this.t > 0) return; this.t = .07; const kmh = Math.abs(P.speed) * 3.6, z = run.monitor.zone || { limit: 50 };
    text('kmh', Math.round(kmh) + ''); text('gear', !P.engine ? 'Engine off' : P.gear < 0 ? 'Reverse' : 'Gear ' + P.gear); text('limit', z.limit + ''); cls('speed', 'over', kmh > z.limit + 3); cls('lBelt', 'on', P.belt); cls('lBelt', 'warn', !P.belt); cls('lEng', 'on', P.engine); cls('lEng', 'warn', P.stalled); cls('lLow', 'on', P.beam === 1); cls('lHigh', 'on', P.beam === 2); cls('lWip', 'on', P.wipers);
    const n = run.practice ? null : run.next(); $('nav').hidden = !n; if (n) { text('navText', n.text); text('navDist', n.d < 8 ? 'Now' : `In ${Math.round(n.d / 5) * 5} m`); cls('nav', 'r', n.dir < 0); }
    const L = run.monitor.lead, show = L && L.gap < 60 && kmh > 6 && L.t < 6 && !L.c.parked; $('gap').hidden = !show; if (show) { text('gapS', L.t.toFixed(1) + ' s'); cls('gap', 'low', L.t < (G.wet > .4 ? 2.2 : 1.5)); } this.drawMap();
  }
  drawMap() {
    const x = this.mx, P = G.player, b = P.b.position, R = 168, k = 1.15; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#b9b48c'; x.fillRect(0, 0, 336, 336); x.translate(R, R); x.rotate(P.yaw + Math.PI); x.scale(k, k); x.translate(-b.x, -b.z); x.drawImage(this.mc, ...this.o); const dot = (px, pz, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(px, pz, r, 0, TAU); x.fill(); };
    for (const v of G.traffic.cars) if (dist2(v.x, v.z, b.x, b.z) < 24000) dot(v.x, v.z, 3.2, v.type === 'ambulance' ? '#ff3020' : '#fff'); for (const n of Object.values(G.map.N)) if (n.kind === 'signal') for (const a of n.arms) dot(a.x, a.z, 4.5, { r: '#ff3020', y: '#ffc020', g: '#25c25a' }[G.map.light(a)]);
    if (!this.run.practice) { const e = this.run.route.path.at(this.run.route.len); let dx = e.x - b.x, dz = e.z - b.z; const d = Math.hypot(dx, dz), m = 126; if (d > m) { dx *= m / d; dz *= m / d; } dot(b.x + dx, b.z + dz, 9, '#fff'); dot(b.x + dx, b.z + dz, 6.5, '#c8231a'); }
    x.setTransform(1, 0, 0, 1, R, R); x.fillStyle = '#ffc814'; x.strokeStyle = '#1d1a16'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -15); x.lineTo(11, 12); x.lineTo(0, 6); x.lineTo(-11, 12); x.closePath(); x.fill(); x.stroke();
  }
}
