// Every sound is generated live; there are no audio files.
import { G } from '../core/ctx.js';
import { clamp } from '../core/util.js';
let AC = null, au = {}; const store = (k, d) => { try { return JSON.parse(localStorage.getItem('rsg.' + k)) ?? d; } catch { return d; } }, save = (k, v) => { try { localStorage.setItem('rsg.' + k, JSON.stringify(v)); } catch { /* storage off */ } };
const tone = (f, t, d, v, type = 'square') => { const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.setValueAtTime(v, t + d * .8); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g).connect(au.out); o.start(t); o.stop(t + d); };
export const sound = {
  on: store('sound', true), voice: store('voice', false), siren: 0,
  toggle() { this.on = !this.on; save('sound', this.on); if (!this.on) globalThis.speechSynthesis?.cancel(); }, toggleVoice() { this.voice = !this.voice; save('voice', this.voice); if (!this.voice) globalThis.speechSynthesis?.cancel(); },
  start() {
    if (AC) return AC.resume(); try {
      AC = new (window.AudioContext || window.webkitAudioContext)(); const out = au.out = AC.createGain(); out.gain.value = 0; out.connect(AC.destination); const nb = au.nb = AC.createBuffer(1, AC.sampleRate, AC.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const lp = au.lp = AC.createBiquadFilter(); lp.type = 'lowpass'; const eg = au.eg = AC.createGain(); eg.gain.value = 0; lp.connect(eg).connect(out); au.o = [1, .5, 2.01].map((m, i) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = i ? 'square' : 'sawtooth'; g.gain.value = [.5, .35, .12][i]; o.connect(g).connect(lp); o.start(); o.m = m; return o; });
      const loop = (f, q, type = 'bandpass') => { const s = AC.createBufferSource(); s.buffer = nb; s.loop = true; const b = AC.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = AC.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); return g; }; au.skid = loop(1500, 5); au.wind = loop(420, .6); au.rain = loop(2600, .3);
      const osc = (type, f) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f; g.gain.value = 0; o.connect(g).connect(out); o.start(); g.o = o; return g; }; au.h1 = osc('square', 415); au.h2 = osc('square', 523); au.sir = osc('sawtooth', 700);
    } catch { AC = null; }
  },
  thud(v) { if (!AC) return; const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(), t = AC.currentTime; s.buffer = au.nb; f.type = 'lowpass'; f.frequency.value = 500 + v * 2200; g.gain.setValueAtTime(v * 1.3, t); g.gain.exponentialRampToValueAtTime(.001, t + .15 + v * .4); s.connect(f).connect(g).connect(au.out); s.start(); s.stop(t + .7); },
  honk(v) { if (!AC || !G.playing || !G.player) return; const p = G.player.b.position, d = Math.hypot(v.x - p.x, v.z - p.z); if (!(d < 70)) return; const f = { bike: 620, auto: 540, bus: 240, truck: 210 }[v.type] || 400, g = .08 / (1 + d * .12), t = AC.currentTime; for (const [m, k, l] of [[0, 1, .16], [0, 1.26, .16], [.24, 1, .28], [.24, 1.26, .28]]) tone(f * k, t + m, l, g); },
  tick() { if (AC) tone(1900, AC.currentTime, .012, .12); },
  good() { if (AC) [660, 880].forEach((f, i) => tone(f, AC.currentTime + i * .1, .18, .12, 'triangle')); }, bad() { if (AC) [300, 220].forEach((f, i) => tone(f, AC.currentTime + i * .14, .2, .13, 'triangle')); },
  say(text) { const S = globalThis.speechSynthesis; if (!this.voice || !this.on || !S) return; S.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'en-IN'; u.voice = S.getVoices().find(v => v.lang === 'en-IN') || null; S.speak(u); },
  update() {
    if (!AC) return; const t = AC.currentTime, P = G.player, on = G.playing && !G.paused && this.on && P; au.out.gain.setTargetAtTime(on ? .45 : 0, t, .05); if (!P) return; const f = P.rpm / 60 * (P.two ? 1.2 : 2), set = (n, v, k = .06) => n.setTargetAtTime(v, t, k), en = P.engine ? 1 : 0; au.o.forEach(o => set(o.frequency, f * o.m, .04)); set(au.lp.frequency, 260 + P.rpm * .12 + P.throttle * 700); set(au.eg.gain, en * (.1 + P.throttle * .1)); set(au.skid.gain, clamp(P.skid * .12, 0, .5) * (1 - G.wet * .6)); set(au.wind.gain, clamp(Math.abs(P.speed) / 40, 0, .4)); set(au.rain.gain, G.rain ? .12 : 0, .4); set(au.h1.gain, P.horn ? .09 : 0, .01); set(au.h2.gain, P.horn ? .07 : 0, .01); set(au.sir.gain, this.siren * .12, .05); set(au.sir.o.frequency, 700 + 350 * Math.sin(G.time * 5), .03);
  },
};
