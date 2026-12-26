// Saves progress and finished reports in this browser or desktop app only. Nothing is sent anywhere.
const get = (k, d) => { try { return JSON.parse(localStorage.getItem('rsg.' + k)) ?? d; } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem('rsg.' + k, JSON.stringify(v)); return true; } catch { return false; } };
export const newSession = (id = '', name = '', vehicle = 'lmv') => ({ id, name, vehicle, started: new Date().toISOString(), step: 0, levels: {}, quizzes: {}, attempts: {} });
export const store = {
  session: () => get('session', null), saveSession: s => put('session', s), clearSession: () => put('session', null),
  results: () => get('results', []), addResult(r) { const l = get('results', []).filter(x => x.started !== r.started); l.unshift(r); return put('results', l.slice(0, 500)); }, clearResults: () => put('results', []),
};
export function csv(rows) { const q = v => { v = String(v ?? ''); if (/^[=+\-@]/.test(v) && isNaN(v)) v = "'" + v; return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }; return '\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n'); }
export function download(name, body, type = 'text/csv') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
