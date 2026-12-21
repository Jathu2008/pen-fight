import { gemLanding } from '../ultimate.js';
import {
  at,
  ink,
  milk,
  gold,
  path,
  poly,
  oval,
  grad,
  glow,
  glint,
  ease,
  smooth,
  unit,
  sin,
  cos,
  PI,
  tau,
  nib,
} from './ink.js';

// Order is ornamental. Only the public number of successful thefts is used.
const stones = ['#69efff', '#ff506d', '#8bfe82', '#ae76ff', '#ffac42', '#ff7dd8'];
const knuckles = [
  [-39, -19, -0.19, 66],
  [-13, -27, -0.05, 76],
  [14, -24, 0.09, 70],
  [40, -13, 0.24, 52],
];
const brass = '#be6827',
  dark = '#492735',
  shine = '#fff1a6';
const bevel = 'M-11 -8L-6 -13H6L11 -8L12 4L0 14L-12 4Z';

function crystal(c, x, y, r, a, color, flash, band) {
  at(c, x, y, a, r);
  if (band > 0) {
    const width = 11 + 10 * band;
    oval(c, 0, 6 * band, width, 7 + 5 * band, null, ink, 7);
    oval(c, 0, 6 * band, width, 7 + 5 * band, null, brass, 5);
    oval(c, 0, 6 * band - 1, width, 7 + 5 * band, null, shine, 2);
  }
  path(c, bevel, gold, ink, 2.7);
  path(c, 'M-9 -6L-5 -10H5L9 -6V3L0 11L-9 3Z', color, shine, 1);
  path(c, 'M-9 3L-4 -2L0 11ZM4 -2L9 -6V3L0 11Z', '#26053991');
  path(c, 'M-9 -6L-4 -2H4L5 -10L9 -6L4 -2L0 8L-4 -2Z', '#ffffff66');
  path(c, 'M-9 -6L-5 -10H5L-4 -2Z', milk);
  if (flash > 0) glint(c, -3, -5, 7 + flash * 38);
  c.restore();
}

function finger(c, [x, y, splay, h], curl) {
  at(c, x, y, splay * (1 - curl), 1, 1 - 0.63 * curl);
  const plate = grad(c, -h, 0, shine, gold, brass, dark);
  poly(c, [-11, 0, -10, -h + 8, -4, -h, 6, -h + 2, 11, -h + 9, 12, 0], plate, ink, 3);
  poly(c, [6, -h + 3, 10, -h + 10, 9, -4, 1, -7], brass);
  for (const u of [0.34, 0.68]) {
    at(c, 0, -h * u);
    path(c, 'M-11 -6L-2 -1L11 -5V5L0 9L-12 4Z', ink);
    path(c, 'M-12 -3L-2 1L11 -3L10 3L0 6L-12 2Z', gold);
    path(c, 'M-11 -3L-2 1L-6 3L-11 1Z', milk);
    c.restore();
  }
  nib(c, -7, -h + 7, -8, -7, 2.1, shine);
  c.restore();
}

function armor(c, curl, power) {
  const metal = grad(c, -27, 89, shine, '#d58732', '#704034', gold);
  // Wrist vanishes through the lower ink matte.
  path(c, 'M-41 50L-61 176H66L40 46Z', dark, ink, 4);
  path(c, 'M-51 57L-39 45L0 67L40 48L51 57L45 94L0 125L-47 97Z', metal, ink, 4);
  path(c, 'M-40 66L0 84L42 65L36 83L0 111L-35 84Z', ink, gold, 2);
  path(c, 'M-50 97L0 129L50 94L55 119L0 150L-57 119Z', brass, ink, 3);
  for (let i = 3; i >= 0; i--) finger(c, knuckles[i], smooth(curl * 1.28 - 0.085 * i));
  at(c, -43 - 14 * curl, 28, 0.84 * curl);
  path(c, 'M8 26L-20 0L-49 -38Q-36 -58 -18 -37L7 -12Z', metal, ink, 3);
  path(c, 'M-36 -20L-18 -36L-10 -24L-28 -9Z', gold, ink, 2.5);
  path(c, 'M-44 -37Q-30 -49 -21 -36L-28 -37L-40 -29Z', shine);
  c.restore();
  path(c, 'M-55 -22L-40 -33L-14 -40L17 -36L52 -19L54 25L37 59L0 79L-40 58L-55 29Z', metal, ink, 4);
  path(c, 'M-48 -9L-31 1L-24 26L0 51L32 24L39 0L49 -2L45 29L28 54L0 71L-30 51L-45 27Z', dark);
  path(c, 'M-49 6L-18 25L-30 25L0 56L31 27L16 30L48 8L35 40L0 66L-38 39Z', ink, brass, 2);
  for (const [x, y] of knuckles) {
    at(c, x, y);
    path(c, 'M-13 -6L0 -16L13 -6L11 9L0 18L-11 9Z', brass, ink, 2);
    path(c, bevel, ink, shine, 1.3);
    path(c, 'M-7 -4L0 -9L7 -4L0 9Z', '#553547');
    path(c, 'M0 -9L7 -4L0 1Z', '#9c6754');
    c.restore();
  }
  at(c, 0, 22, 0, 1.85);
  path(c, bevel, ink, gold, 2);
  c.restore();
  for (const side of [-1, 1]) {
    at(c, 0, 0, 0, side, 1);
    path(c, 'M18 25L46 0L34 25L20 34L30 21Z M4 51L31 33L10 54Z', gold);
    path(c, 'M23 17L42 2L29 18Z M14 52L33 36L29 44Z', shine);
    c.globalAlpha *= power;
    path(c, 'M7 57L37 36L49 18L43 40L8 63ZM18 75L49 55L47 64Z', milk);
    c.restore();
  }
}

// A spinning ring descends into each socket. Extra stored powers stud the cuff.
// Undefined is the guide demonstration. A resolved zero leaves the hand empty.
export function ringstealer(c, t, lean, result, weak) {
  const count = typeof result === 'number' ? result : weak ? 1 : 6;
  const rise = ease((t - 0.025) * 4.3),
    clench = smooth((t - 0.485) * 6.5);
  const strike = count ? unit(1 - Math.abs(t - 0.64) / 0.103) : 0;
  const charge = count ? smooth((t - 0.475) * 5.8) : 0;
  const extra = Math.max(0, count - 5);
  glow(c, 0, -12, 196 + 54 * strike, count ? '#f69736bb' : '#87789471');
  // Streaks converge during collection, then reverse on the final clasp.
  for (let i = 0; i < (lean ? 10 : 26); i++) {
    const a = i * 2.4 + 0.1 * t,
      d = 65 + ((i * 0.617 + 1 - t * 1.2 + clench * 0.63) % 1) * 230;
    const l = 12 + charge * 36 + 30 * strike;
    nib(
      c,
      d * cos(a),
      d * sin(a),
      (d + l) * cos(a + 0.045),
      (d + l) * sin(a + 0.045),
      1.7,
      i % 3 ? '#ffb85466' : '#fff7bd96',
    );
  }
  at(
    c,
    7 + 15 * (1 - rise),
    14 + 95 * (1 - rise) - 24 * clench + 7 * strike,
    -0.21 + 0.14 * clench,
    0.93 + 0.17 * clench,
  );
  armor(c, clench, charge);
  // Each facet follows its own curved approach. The largest jewel lands last.
  for (let i = 0; i < count; i++) {
    const core = i === count - 1;
    const [x, y] = core
      ? [0, 22]
      : i < 4
        ? knuckles[i]
        : [(i - 4 - (extra - 1) / 2) * Math.min(21, 74 / extra), 88];
    const size = core ? 1.75 : i < 4 ? 0.87 : Math.min(0.72, 2.95 / extra);
    const landing = gemLanding(i, count);
    const u = unit((t - landing + 0.32) / 0.32),
      inFlight = 1 - smooth(u);
    const angle = core ? -0.28 : (i * tau) / Math.max(1, count - 1) + PI;
    const color = stones[(core ? count - 1 : i) % stones.length];
    const position = (v) => {
      const a = angle + (1 - v) * 1.64 + Math.min(0, t - landing + 0.32) * 2.1,
        k = 1 - smooth(v);
      return [x + (185 * cos(a) - x) * k, y + (93 * sin(a) - y) * k - 36 * sin(PI * v)];
    };
    const [px, py] = position(u);
    if (!lean && u > 0 && u < 1) {
      const [ax, ay] = position(unit(u - 0.23));
      nib(c, ax, ay, px, py, 7, color + '8a', -18);
      nib(c, ax, ay, px, py, 1.8, milk, -18);
    }
    const flash = unit(1 - Math.abs(t - landing) / 0.058);
    if (!lean || core) glow(c, px, py, 26 + 23 * flash, color + 'b0');
    crystal(
      c,
      px,
      py,
      size + (1.08 - size) * inFlight + flash * 0.16,
      inFlight * (angle + 4),
      color,
      flash || inFlight * 0.24,
      inFlight,
    );
  }
  if (strike) glint(c, 0, 20, 124 * strike);
  c.restore();
}
