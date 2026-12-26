// Simplified road-sign drawings for Quiz 1. Replace with official artwork before release.
const ring = i => `<circle cx="50" cy="50" r="48" fill="#d8261c"/><circle cx="50" cy="50" r="37" fill="#fff"/>${i}`, bar = '<path d="M22 78 78 22" stroke="#d8261c" stroke-width="9"/>', tri = i => `<path d="M50 5 97 90H3z" fill="#d8261c" stroke="#d8261c" stroke-width="5" stroke-linejoin="round"/><path d="M50 24 82 81H18z" fill="#fff"/>${i}`, K = '#1d1a16';
const man = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" fill="${K}"><circle cx="0" cy="-13" r="4"/><path d="M-3-8h6l5 9-3 1-4-5v6l5 11h-4L0 5l-3 9h-4l3-12v-5l-3 4-3-2z"/></g>`;
const car = (x, k) => `<path d="M${x} 58v-8l3-9h14l3 9v8z" fill="${k}"/>`;
export const SIGNS = {
  noentry: '<circle cx="50" cy="50" r="48" fill="#d8261c"/><rect x="18" y="42" width="64" height="16" fill="#fff"/>',
  giveway: '<path d="M50 95 3 10h94z" fill="#d8261c" stroke="#d8261c" stroke-width="5" stroke-linejoin="round"/><path d="M50 74 20 20h60z" fill="#fff"/>',
  speed50: ring(`<text x="50" y="64" font-size="40" font-weight="800" text-anchor="middle" fill="${K}" font-family="Baloo 2,sans-serif">50</text>`),
  stop: '<path d="M30 2h40l28 28v40L70 98H30L2 70V30z" fill="#d8261c"/><text x="50" y="61" font-size="31" font-weight="800" text-anchor="middle" fill="#fff" font-family="Baloo 2,sans-serif">STOP</text>',
  noovertake: ring(car(27, K) + car(53, '#d8261c') + bar), nohorn: ring(`<path d="M28 44h10l24-11v34L38 56H28z" fill="${K}"/>` + bar),
  zebra: tri(`${man(50, 58, 1)}<path d="M29 77h7l2-4h-7zm13 0h7v-4h-7zm13 0h7l-1-4h-7z" fill="${K}"/>`), school: tri(man(42, 62, 1) + man(58, 65, .82)), hump: tri(`<path d="M27 74h46v-4q-10 0-14-7t-9-7-9 7-14 7z" fill="${K}"/>`),
  noparking: '<circle cx="50" cy="50" r="48" fill="#d8261c"/><circle cx="50" cy="50" r="38" fill="#1f4e9c"/><path d="M23 23 77 77" stroke="#d8261c" stroke-width="10"/>',
  nouturn: ring(`<path d="M37 72V45a13 13 0 0 1 26 0v12" fill="none" stroke="${K}" stroke-width="8"/><path d="M53 55h20L63 70z" fill="${K}"/>` + bar), slippery: tri(`<path d="M40 60v-7l3-7h14l3 7v7z" fill="${K}"/><path d="M43 64q-6 5 0 9t0 8M57 64q-6 5 0 9t0 8" fill="none" stroke="${K}" stroke-width="3.4"/>`),
};
export const signSvg = k => `<svg viewBox="0 0 100 100" role="img" aria-label="Road sign">${SIGNS[k]}</svg>`;
