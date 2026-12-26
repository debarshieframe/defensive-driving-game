// Opens the built game in headless Chrome with the clock under test control.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist/index.html');
export async function open(q = 'manual=1', size = { width: 1280, height: 720 }) {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: size }), errors = [];
  page.on('pageerror', e => errors.push(e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  await page.goto('file://' + dist + '?' + q); await page.waitForFunction(() => globalThis.app, null, { timeout: 60000 });
  return { browser, page, errors };
}
// runs inside the page: plays one level to the end with the model driver
export const drive = ([id, vehicle, mode, limit = 420]) => {
  let out = null; const { app, G } = globalThis; const run2 = v => { const P = G.player, f = [Math.sin(P.yaw), Math.cos(P.yaw)], dx = v.x - P.b.position.x, dz = v.z - P.b.position.z; return { al: dx * f[0] + dz * f[1], la: dx * f[1] - dz * f[0] }; }; app.play(id, vehicle, r => { out = r; });
  app.setBot(mode); const scr = app.screens; scr.explain = (e, done) => done(); let t = 0, stuck = 0, last = 0; const log = [];
  while (!G.run.done && t < limit) { if (G.run.replay.playing) { G.run.replay.stop(); } app.step(1 / 60); if (G.player) { app.view(1 / 60, 1); } t += 1 / 60; if (Math.abs(G.run.r - last) > 1) { last = G.run.r; stuck = 0; } else stuck += 1 / 60; if (stuck > 70) { log.push(`stuck at ${G.run.r.toFixed(0)} in ${G.run.scene?.def.id} lead ${G.run.monitor.lead?.c.type} light ${G.run.monitor.stop?.light}; near: ${G.traffic.cars.filter(v => Math.hypot(v.x - G.player.b.position.x, v.z - G.player.b.position.z) < 45).map(v => `${v.type}${v.parked ? 'P' : ''} l${v.path?.l} v${v.v.toFixed(1)} al${run2(v).al.toFixed(0)} la${run2(v).la.toFixed(1)}`)}`); break; } }
  const run = G.run, S = run.checks; return { id, vehicle, mode, done: run.done, seconds: Math.round(t), r: Math.round(run.r), len: Math.round(run.route.len), failed: S.filter(c => !c.ok).map(c => `${c.key}: ${c.why}`), passed: S.filter(c => c.ok).length, penalties: run.penalties.map(p => `${p.type} at ${p.r} m (${p.scene || 'between scenes'}): ${p.why}`), log };
};
