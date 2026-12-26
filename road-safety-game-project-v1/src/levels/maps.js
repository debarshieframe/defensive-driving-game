// Map descriptions. Coordinates are metres: x to the east, z to the south.
// Node kinds: end (edge of map), signal, round (roundabout), open (no signal), gap (opening in the median).
import { placeSchool } from '../world/town.js';
const barrier = (M, e, s, lat) => { const p = e.pos(s, lat), yaw = Math.atan2(p.tx, p.tz), g = M.S(p.x, p.z, yaw); for (const x of [-.9, .9]) g.box(x, 0, 0, .1, 1.15, .5, '#8f8f8a'); for (let i = 0; i < 6; i++) g.box(-.83 + i * .33, .5, 0, .33, .55, .08, i % 2 ? '#f5f5f0' : '#d8261c'); M.addStatic(p.x, p.z, 2, 1.1, .4, yaw); };
export const MAPS = {
  // Map 1: Urban Street
  urban: {
    seed: 7, bounds: [-690, -330, 480, 330], town: { houses: 90, trees: 320 }, potholes: 0,
    nodes: { A: [-640, 10, 'end'], J: [140, 0, 'signal'], E: [440, 24, 'end'], N: [152, -290, 'end'], S: [128, 290, 'end'] },
    edges: { AJ: { a: 'A', b: 'J', via: [[-420, 44, 90], [-150, -28, 100]], zebras: [510], bays: [{ s0: 106, s1: 154, side: 1 }] }, JE: { a: 'J', b: 'E' }, JN: { a: 'J', b: 'N' }, JS: { a: 'J', b: 'S' } },
  },
  // Map 2: Junction Complex
  junctions: {
    seed: 21, bounds: [-470, -470, 460, 560], town: { houses: 110, trees: 420 },
    nodes: { A: [-430, -30, 'end'], J: [-150, -60, 'signal'], M: [-165, -225, 'gap'], N: [-172, -430, 'end'], L: [90, -75, 'open'], Z: [420, -92, 'end'], X: [96, 110, 'open'], XW: [-190, 126, 'end'], XE: [390, 122, 'end'], R: [100, 300, 'round'], RW: [-340, 335, 'end'], RE: [420, 306, 'end'], RS: [108, 520, 'end'] },
    edges: { AJ: { a: 'A', b: 'J' }, JM: { a: 'J', b: 'M' }, MN: { a: 'M', b: 'N' }, JL: { a: 'J', b: 'L' }, LZ: { a: 'L', b: 'Z' }, LX: { a: 'L', b: 'X' }, XW: { a: 'X', b: 'XW' }, XE: { a: 'X', b: 'XE' }, XR: { a: 'X', b: 'R' }, RW: { a: 'R', b: 'RW', via: [[-120, 330, 60]] }, RE: { a: 'R', b: 'RE' }, RS: { a: 'R', b: 'RS' } },
    setup(M) { const e = M.E.RW; for (const [s, l] of [[238, 7], [243, 5.4], [252, 6.2], [262, 6.2]]) barrier(M, e, s, l); const p = e.pos(256, 6), g = M.S(p.x, p.z, .4); g.cyl(0, 0, 0, 1.3, .3, .8, 7, '#a98a5d'); },
    boards: [{ e: 'RW', s: 150, d: 1, text: 'Left lane closed ahead', bg: '#ffc814', fg: '#1d1a16' }, { e: 'JL', s: -40, d: 1, text: 'Right turn: give way' }],
  },
  // Map 3: Hazard Zone
  hazard: {
    seed: 33, bounds: [-500, -300, 960, 300], town: { houses: 100, trees: 460 }, potholes: 0,
    nodes: { A: [-460, 0, 'end'], B: [0, -10, 'open'], D: [10, 270, 'end'], C: [920, 0, 'end'] },
    edges: { AB: { a: 'A', b: 'B', p: 'narrow', via: [[-230, 34, 80]], zones: [{ s0: 172, s1: 300, name: 'School zone', limit: 25, board: 'School ahead\nGo slow', paint: 'SCHOOL' }] }, BD: { a: 'B', b: 'D' }, BC: { a: 'B', b: 'C', via: [[240, -36, 110], [560, 40, 120]] } },
    setup(M) { placeSchool(M, M.E.AB, 262, -1); },
    boards: [{ e: 'BC', s: 560, d: 1, warn: 'CATTLE' }],
  },
  // Map 4: Highway
  highway: {
    seed: 55, bounds: [-1400, -260, 1420, 260], ground: '#a9b26a', town: { houses: 60, trees: 1100 }, highway: true,
    nodes: { W: [-1370, 0, 'end'], Z: [1390, 20, 'end'] }, edges: { H: { a: 'W', b: 'Z', p: 'highway', via: [[-600, -70, 260], [320, 60, 300], [900, 0, 240]] } },
    ramps(M) { const e = M.E.H, y = e.half - .5, q = (s, l, c) => { const p = e.pos(s, l); return [p.x, p.z, c]; }; return [
      { name: 'in', half: 2.7, p1: 215, pts: [q(60, 110), q(190, 60, 90), q(320, y, 90), q(400, y, 10), q(500, y)] },
      { name: 'out', half: 2.7, p0: 165, pts: [q(2240, y), q(2330, y, 10), q(2400, y, 60), q(2510, 62, 80), q(2620, 120)] }]; },
    noRail: (s, sd) => sd === 1 && ((s > 215 && s < 515) || (s > 2225 && s < 2470)),
    boards: [{ e: 'H', s: 620, d: 1, limit: 80 }, { e: 'H', s: 1500, d: 1, limit: 80 }, { e: 'H', s: 1980, d: 1, text: 'Exit 1 km\nKeep left', w: 4.4, h: 1.8 }, { e: 'H', s: 2190, d: 1, text: 'Exit\nReduce speed', w: 4.4, h: 1.8 }, { e: 'H', s: 560, d: 1, text: 'Slow vehicles\nkeep left', bg: '#1f4e9c', w: 4.4, h: 1.8 }],
    setup(M) { // toll booth at the end of the exit slip road
      const R = M.ramps.out, p = R.at(R.len - 14), yaw = Math.atan2(p.tx, p.tz), g = M.S(p.x, p.z, yaw); for (const u of [-3.9, 3.9]) { g.box(u, -.1, 0, 1.5, 2.8, 2.6, '#f2b61d', '#c8231a'); g.box(u, 1.1, 0, 1.55, 1, 2, '#2f4450'); M.addStatic(p.x + Math.cos(yaw) * u, p.z - Math.sin(yaw) * u, 1.5, 3, 2.6, yaw); } g.box(0, 4.4, 0, 11, .5, 4, '#c8231a', '#f5efe2'); for (const u of [-4.9, 4.9]) g.box(u, -.1, 0, .3, 4.6, .3, '#f5efe2'); M.atlas.frame(p.x, 0, p.z, yaw + Math.PI); M.atlas.panel(M.atlas.sign('Toll plaza: stop and pay', '#0b5c3d', '#fff', 512, 96), 0, 4.45, 2.1, 6, 1.1);
    },
  },
  // Map 5: Adverse Conditions (the urban kit again, wet)
  adverse: {
    seed: 71, bounds: [-860, -310, 480, 540], wet: true, ground: '#a99a6c', town: { houses: 100, trees: 420 },
    nodes: { A: [-820, 40, 'end'], J: [120, 0, 'signal'], E: [440, -20, 'end'], N: [110, -270, 'end'], S: [150, 500, 'end'] },
    edges: { AJ: { a: 'A', b: 'J', via: [[-560, -36, 110], [-230, 34, 120]] }, JE: { a: 'J', b: 'E' }, JN: { a: 'J', b: 'N' }, JS: { a: 'J', b: 'S', via: [[110, 240, 90]], zebras: [150] } },
    setup(M) { const e = M.E.AJ, at = (s, l) => { const p = e.pos(s, l); return [p.x, p.z]; }; for (const [s, l, r] of [[196, 6.4, 2.1], [203, 5.6, 2.4], [211, 6.6, 2.2]]) M.addPuddle(...at(s, l), r, .7); M.addPothole(...at(203, 5.9), .8, .11); M.addPothole(...at(210, 6.4), .7, .1); for (let i = 0; i < 26; i++) { const s = 30 + i * 33, l = (i % 2 ? 1 : -1) * (1.5 + (i * 7 % 6)); if (s < 180 || s > 225) M.addPuddle(...at(Math.min(s, e.len - 10), l), .8 + (i % 3) * .3, .1); } },
    boards: [{ e: 'AJ', s: 168, d: 1, text: 'Water on road\nDrive slowly', bg: '#ffc814', fg: '#1d1a16', w: 2.8 }],
  },
  // Free practice: the whole town
  town: {
    seed: 7, bounds: [-525, -525, 525, 525], town: { houses: 260, trees: 700 }, potholes: 30,
    nodes: { C: [0, 10, 'round'], E: [360, 0, 'round'], N: [-20, -365, 'signal'], P: [-10, -180, 'signal'], Q: [375, -195, 'signal'], X: [360, 200, 'signal'], S: [30, 370, 'signal'], U: [15, 200, 'signal'], V: [-350, 205, 'signal'], W: [-360, 20, 'signal'] },
    edges: { NQ: { a: 'N', b: 'Q', via: [[250, -378, 60], [388, -375, 95]], zebras: [140] }, QE: { a: 'Q', b: 'E', via: [[397, -100, 60]] }, EX: { a: 'E', b: 'X', via: [[388, 100, 60]] }, XS: { a: 'X', b: 'S', via: [[365, 378, 95], [190, 345, 60]], breakers: [200] }, SV: { a: 'S', b: 'V', via: [[-160, 392, 60], [-362, 378, 105]], breakers: [190] }, VW: { a: 'V', b: 'W', via: [[-388, 112, 60]] }, WN: { a: 'W', b: 'N', via: [[-382, -190, 80], [-335, -378, 105], [-180, -345, 60]] }, NP: { a: 'N', b: 'P' }, PC: { a: 'P', b: 'C', via: [[26, -90, 45]] }, CU: { a: 'C', b: 'U' }, US: { a: 'U', b: 'S' }, WC: { a: 'W', b: 'C', via: [[-250, 62, 60], [-130, -34, 65]], zebras: [150], breakers: [136, 164] }, CE: { a: 'C', b: 'E', via: [[120, 42, 55], [235, -42, 60]], zebras: [150], breakers: [136, 164] }, PQ: { a: 'P', b: 'Q', via: [[90, -178, 50], [230, -222, 60]], zebras: [170], breakers: [152, 188], zones: [{ s0: 85, s1: 255, name: 'School zone', limit: 25, board: 'School ahead\nGo slow', paint: 'SCHOOL' }] }, VU: { a: 'V', b: 'U', via: [[-165, 226, 70]], market: true, limit: 30, zebras: [105, 215], breakers: [34, 160, 290] }, UX: { a: 'U', b: 'X', via: [[190, 168, 60]], breakers: [170] } },
    setup(M) { placeSchool(M, M.E.PQ, 170, 1); },
  },
};
