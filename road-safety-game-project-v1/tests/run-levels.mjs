// A safe model driver must finish and pass every level in both vehicles; a reckless one must not pass any.
import { open, drive } from './browser.mjs';
const only = process.argv.slice(2), ids = only.length ? only.map(Number) : [1, 2, 3, 4, 5]; let bad = 0;
const { browser, page, errors } = await open();
for (const id of ids) for (const [v, mode] of [['lmv', 'good'], ['bike', 'good'], ['lmv', 'bad']]) {
  await page.reload(); await page.waitForFunction(() => globalThis.app); const r = await page.evaluate(drive, [id, v, mode]), s = await page.evaluate(() => new Promise(r => setTimeout(() => r(JSON.parse(JSON.stringify(globalThis.lastScore || null))), 10)));
  const ok = mode === 'good' ? r.done && s?.passed : !s?.passed; if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} level ${id} ${v} ${mode}: ${r.done ? 'finished' : `stopped at ${r.r}/${r.len} m`} in ${r.seconds}s, score ${s ? s.score : '-'}, checks ${r.passed}/${r.passed + r.failed.length}`);
  if (mode === 'good' || !ok) for (const x of [...r.failed, ...r.penalties, ...r.log]) console.log('       ' + x);
}
if (errors.length) { bad++; console.log('PAGE ERRORS\n' + [...new Set(errors)].join('\n')); }
await browser.close(); process.exit(bad ? 1 : 0);
