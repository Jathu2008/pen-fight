// Original expressive icon system: consistent 32px geometry, opaque tonal tiles.
import { view } from '../runtime.js';
const designs = {
  phoenix: ['#ffd2a0', '<path d="M5 19 2 8l9 5 5-9 5 9 9-5-3 11-7 4-4 6-4-6Z M11 16l5 6 5-6"/>'],
  infinity: ['#a8d8ff', '<path d="M16 16C8 3 1 10 4 18s8 7 12-2 12-16 12-1-7 12-12 1Z"/>'],
  rewind: ['#d3c5ff', '<path d="M15 7 5 16l10 9Z M27 7 17 16l10 9Z"/>'],
  puppet: ['#ffbfd8', '<path d="M5 5h22M9 5v10m14-10v10M16 5v8m-7 2 7 5 7-5M16 20v7m-4-1h8"/>'],
  zero: ['#a8d8ff', '<path d="M26 16a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM3 21c-3-4 23-18 26-11S7 28 3 21Z"/>'],
  reaper: ['#a9e6cc', '<path d="M10 28 21 5M5 8Q18 0 27 9Q17 7 8 15"/>'],
  exchange: ['#d3c5ff', '<path d="M5 13 16 4l11 9-11 15Z M11 13l5 5 5-5"/>'],
  lucky: ['#ffd2a0', '<path d="m4 11 7 5 5-9 5 9 7-5-3 14H7Z"/>'],
  straw: ['#ffbfd8', '<path d="M8 8l16 16M24 8 8 24"/>'],
  collapse: ['#d3c5ff', '<path d="M6 5l8 6-5 5 5 6-8 5M26 5l-8 6 5 5-5 6 8 5"/>'],
  rebirth: ['#ffd2a0', '<path d="M16 3c1 8 10 9 10 17a10 10 0 0 1-20 0c0-4 3-7 6-11 0 5 2 6 4 7 2-5 1-9 0-13Z M16 20v6m-3-3h6"/>'],
  erasure: ['#d3c5ff', '<path d="m5 21 14-15 8 8-13 14H9Z M11 15l9 9m1 4h7"/>'],
  dimension: ['#a8d8ff', '<path d="M7 5h18v22H7Z M14 8l7 8-7 8m-4-8h11"/>'],
  pandora: ['#d3c5ff', '<path d="m4 10 12-6 12 6v14l-12 5-12-5Z M4 10l12 6 12-6M16 16v13"/>'],
  berserker: ['#ffd2a0', '<path d="M6 24 20 4M12 28 26 8M5 10l5 3m12 6 5 3"/>'],
  balance: ['#a9e6cc', '<path d="M16 4v23M5 26h22M5 9h22M8 9 3 20h10ZM24 9l-5 11h10Z"/>'],
  silencer: ['#ffbfd8', '<path d="M5 13h5l7-7v20l-7-7H5Z M22 12l6 8m0-8-6 8"/>'],
  uncapped: ['#e0e2f2', '<path d="M5 24 23 6l4 4-18 18H5Z M19 10l4 4M4 7l5-5"/>'],
  freezer: ['#a8d8ff', '<path d="M16 3v26M5 9l22 14M5 23 27 9M12 6l4 4 4-4m-8 20 4-4 4 4M5 13l5-1-1-5m14 18-1-5 5-1M9 25l1-5-5-1m22-6-5-1 1-5"/>'],
  thunder: ['#ffd2a0', '<path d="M18 3 6 18h10l-2 11 12-16H16Z"/>'],
  thunderburst: ['#a8d8ff', '<path d="M17 3 9 14h7l-2 10 9-12h-7Z M3 8l3 2M26 7l3-2M4 25l4-3m17 2 4 3"/>'],
  shield: ['#a8d8ff', '<path d="M16 4 27 8v8c0 7-6 11-11 14C11 27 5 23 5 16V8Z M10 16l4 4 8-9"/>'],
  timeturner: ['#d3c5ff', '<path d="M8 5H24M8 27h16M10 5c0 7 3 8 6 11-3 3-6 4-6 11m12-22c0 7-3 8-6 11 3 3 6 4 6 11"/>'],
  melter: ['#ffd2a0', '<path d="M16 3c0 8 11 11 11 18a11 11 0 0 1-22 0c0-5 3-9 7-13 0 5 2 7 4 8 2-4 1-9 0-13Z"/>'],
  sleeper: ['#d3c5ff', '<path d="M7 5h16L9 17h14M15 21h12l-10 8h10"/>'],
  invisible: ['#d3c5ff', '<path d="M3 16q13-17 26 0Q16 33 3 16ZM5 5l22 22M13 13a4 4 0 0 1 6 6"/>'],
  telesoul: ['#d3c5ff', '<path d="M4 24 12 16l-8-8m24 0-8 8 8 8M12 16h8M16 4v24"/>'],
  ringstealer: ['#d3c5ff', '<path d="M16 9a10 10 0 1 1-10 10A10 10 0 0 1 16 9ZM10 9l3-6h6l3 6"/>'],
  headstealer: ['#ffbfd8', '<path d="M5 27 21 11l5 5-16 16H5ZM19 5l4-4 8 8-4 4"/>'],
  collaboration: ['#a9e6cc', '<path d="M4 12l8-8 8 8m-8-8v16M28 20l-8 8-8-8m8 8V12"/>'],
  extra: ['#e0e2f2', '<path d="M16 5v22M5 16h22"/>'],
  used: ['#e0e2f2', '<path d="M6 16l7 7L27 9"/>'],
  out: ['#e0e2f2', '<path d="M8 25v-5a10 10 0 1 1 16 0v5h-4v4h-8v-4ZM11 15h2m6 0h2m-5 3v2"/>'],
  penalty: ['#ffbfd8', '<path d="M16 4 29 27H3Z M16 12v7m0 4v1"/>'],
  random: ['#e0e2f2', '<path d="M5 7h4l14 18h4M22 20l5 5-5 5M5 25h4l5-7m4-5 5-6h4M22 2l5 5-5 5"/>'],
  return: ['#a9e6cc', '<path d="M8 12h14a6 6 0 0 1 0 12H8M13 6l-6 6 6 6"/>'],
  relocate: ['#a9e6cc', '<path d="M16 3v26M3 16h26M12 7l4-4 4 4m-8 18 4 4 4-4M7 12l-4 4 4 4m18-8 4 4-4 4"/>'],
  dream: ['#d3c5ff', '<path d="M24 5a12 12 0 1 0 3 20A13 13 0 0 1 24 5Z M7 5v6M4 8h6"/>'],
  polarity: ['#d3c5ff', '<path d="M6 7v12a10 10 0 0 0 20 0V7h-7v12a3 3 0 0 1-6 0V7Z M6 12h7m6 0h7"/>'],
  anchor: ['#a9e6cc', '<path d="M16 5v23M8 13h16M4 19q0 10 12 10t12-10M4 19l-2 5m26-5 2 5M19 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"/>'],
  hypnosis: ['#ffbfd8', '<path d="M27 16a11 11 0 1 1-11-11c7 0 10 8 5 13-4 4-10 0-7-4"/>'],
  blackhole: ['#d3c5ff', '<path d="M28 16a12 12 0 1 1-12-12m9 7c5 9-5 16-13 11-7-4-3-13 3-12 6 0 6 8 1 8"/>'],
  borrowed: ['#d3c5ff', '<path d="M16 5a11 11 0 1 1-11 11M16 9v8l6 3M4 6v8h8"/>'],
  roulette: ['#ffd2a0', '<path d="M26 8a12 12 0 1 1-18-1M16 4v24M4 16h24M8 8l16 16M24 8 8 24"/>'],
  spirit: ['#a8d8ff', '<path d="M16 4 26 9v9c0 6-5 10-10 12C11 28 6 24 6 18V9ZM16 10v12M11 16h10"/>'],
  paralyzed: ['#ffbfd8', '<path d="M11 3 4 15h8l-1 14 13-16h-9l3-10Z M24 5l4 4m-3 15 4 3"/>'],
  boost: ['#ffd2a0', '<path d="M16 3 24 13h-5v9h-6v-9H8ZM8 25h16M12 29h8"/>'],
};
export const glyphs=Object.freeze(Object.fromEntries(Object.entries(designs).map(([key,[color,path]])=>[key,[color,
 '<rect x="1" y="1" width="30" height="30" rx="10" fill="#252940"/><rect x="1.8" y="1.8" width="28.4" height="28.4" rx="9" fill="none" stroke="'+color+'" stroke-opacity=".65" stroke-width="1.4"/><g transform="translate(4 4) scale(.75)" fill="none" stroke="'+color+'" stroke-width="2.9" stroke-linecap="round" stroke-linejoin="round">'+path+'</g>']])));
const images = new Map();
export function iconHTML(key, n = '') {
  const [color, body] = glyphs[key] || glyphs.random;
  return (
    '<b class="mark" style="--icon:' +
    color +
    '"><svg aria-hidden="true" viewBox="0 0 32 32">' +
    body +
    '</svg>' +
    n +
    '</b>'
  );
}
function atlas(key) {
  const im = new Image(96, 96);
  im.src =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 32 32">' +
        glyphs[key][1] +
        '</svg>',
    );
  images.set(key, im);
}
if (typeof Image !== 'undefined') Object.keys(glyphs).forEach(atlas);
export function symbol(key, x, y, size, ctx = view.ctx) {
  const im = images.get(key);
  if (im?.naturalWidth) ctx.drawImage(im, x - size / 2, y - size / 2, size, size);
}
