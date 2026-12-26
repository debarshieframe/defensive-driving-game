// Turns checks and penalties into scores. Weights and penalties live in config/scoring.json.
import cfg from '../../config/scoring.json';
export const SCORING = cfg;
export const CATS = Object.keys(cfg.weights);
export function levelScore(checks, penalties) {
  const cats = {}; for (const c of CATS) { const l = checks.filter(k => k.cat === c), t = l.reduce((a, k) => a + (k.w || 1), 0); cats[c] = t ? Math.round(100 * l.reduce((a, k) => a + (k.ok ? k.w || 1 : 0), 0) / t) : 100; }
  const base = CATS.reduce((a, c) => a + cats[c] * cfg.weights[c] / 100, 0), lost = penalties.reduce((a, p) => a + p.points, 0), critical = penalties.filter(p => p.critical), score = Math.max(0, Math.round(base - lost));
  return { score, base: Math.round(base), lost, cats, critical: critical.length, passed: score >= cfg.passMark && !critical.length };
}
export function report(session) {
  const L = Object.values(session.levels), overall = L.length ? Math.round(L.reduce((a, l) => a + l.score, 0) / L.length) : 0, miss = {};
  for (const l of L) { for (const c of l.checks) if (!c.ok) miss[c.skill] = (miss[c.skill] || 0) + 1; for (const p of l.penalties) miss[p.skill] = (miss[p.skill] || 0) + p.points / 5; }
  const improve = Object.entries(miss).sort((a, b) => b[1] - a[1]).slice(0, 4).map(k => k[0]), critical = L.reduce((a, l) => a + l.critical, 0), weak = L.filter(l => !l.passed).map(l => l.id), low = L.slice().sort((a, b) => a.score - b.score)[0];
  return { overall, improve, critical, weak, low: low?.id, complete: L.length === 5, passed: L.length === 5 && !weak.length, cats: Object.fromEntries(CATS.map(c => [c, L.length ? Math.round(L.reduce((a, l) => a + l.cats[c], 0) / L.length) : 0])) };
}
