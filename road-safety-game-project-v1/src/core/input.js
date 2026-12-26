// Keyboard and gamepad. Change the key layout here.
export const KEYS = { KeyW: 'gas', ArrowUp: 'gas', KeyS: 'brake', ArrowDown: 'brake', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'hand', KeyH: 'horn', KeyZ: 'lookL', KeyX: 'lookR', KeyB: 'lookB' };
export const TAPS = { KeyQ: 'indL', KeyE: 'indR', KeyF: 'hazard', KeyL: 'lights', KeyK: 'beam', KeyV: 'wipers', KeyC: 'camera', KeyI: 'engine', KeyT: 'belt', KeyG: 'reverse', KeyR: 'recover', KeyP: 'pause', Escape: 'pause' };
export const HELP = [['W A S D', 'Drive, brake and steer (or arrows)'], ['Space', 'Handbrake'], ['Q / E', 'Indicate left / right'], ['F', 'Hazard lights'], ['Z / X', 'Left / right mirror; hold for the blind spot'], ['B', 'Rear mirror'], ['L', 'Headlights on or off'], ['K', 'High or low beam'], ['V', 'Wipers (car)'], ['H', 'Horn'], ['T', 'Seat belt or helmet'], ['I', 'Start or stop the engine'], ['G', 'Reverse gear (when stopped)'], ['C', 'First or third person'], ['R', 'Recover the vehicle'], ['P', 'Pause']];
const PAD = { 4: 'indL', 5: 'indR', 3: 'camera', 9: 'pause', 1: 'lights', 12: 'beam', 13: 'hazard', 8: 'engine' };
export class Input {
  constructor(onTap) {
    this.down = {}; this.onTap = onTap; this.active = false; this.pad = {}; this.bot = null;
    addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; if (!this.active) return; if (KEYS[e.code]) { this.down[KEYS[e.code]] = 1; e.preventDefault(); } else if (TAPS[e.code] && !e.repeat) { onTap(TAPS[e.code]); e.preventDefault(); } });
    addEventListener('keyup', e => { if (KEYS[e.code]) this.down[KEYS[e.code]] = 0; }); addEventListener('blur', () => { this.down = {}; });
  }
  read() {
    if (this.bot) return this.bot; const d = this.down, k = { gas: d.gas ? 1 : 0, brake: d.brake ? 1 : 0, steer: (d.left ? 1 : 0) - (d.right ? 1 : 0), hand: !!d.hand, horn: !!d.horn, lookL: !!d.lookL, lookR: !!d.lookR, lookB: !!d.lookB };
    const g = navigator.getGamepads?.()[0]; if (g?.connected) { const b = i => g.buttons[i]?.value || 0; if (Math.abs(g.axes[0]) > .1) k.steer = -g.axes[0]; k.gas = Math.max(k.gas, b(7)); k.brake = Math.max(k.brake, b(6)); k.hand ||= b(0) > .5; k.horn ||= b(10) > .5; k.lookL ||= g.axes[2] < -.5; k.lookR ||= g.axes[2] > .5; k.lookB ||= g.axes[3] > .5; for (const i in PAD) { const on = b(i) > .5; if (on && !this.pad[i]) this.onTap(PAD[i]); this.pad[i] = on; } } return k;
  }
}
