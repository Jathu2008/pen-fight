import {
  at,
  ink,
  milk,
  gold,
  grad,
  oval,
  glow,
  path,
  poly,
  star,
  sparks,
  rays,
  ease,
  sin,
  PI,
  noise,
} from './ink.js';

// Two banks of faceted spears erupt from a rippling ice sheet.
export function freezer(c, t, lean) {
  const u = ease((t - 0.13) * 2.5);
  glow(c, 0, 42, 248, '#33d6ff');
  for (let i = 1; i <= 4; i++) {
    const r = 10 + ((t * 1.6 + i * 0.25) % 1) * 320;
    oval(c, 0, 62, r, r * 0.15, null, '#acfbffab', 2);
  }
  at(c, 0, 61, 0, u);
  oval(c, 0, 0, 159, 159, grad(c, -160, 0, '#bbffffb0', '#4781fe20', '#01e6ff77'), '#cbfeff', 3);
  for (let i = -2; i <= 2; i++) oval(c, 0, 0, 24 + 51 * Math.abs(i), 159, null, '#cfffff70', 1.5);
  c.restore();
  for (let i = 0; i < (lean ? 15 : 27); i++) {
    const x = sin(i * 3.43) * 282;
    const h = (50 + 150 * noise(i)) * ease(5 * t - 0.007 * Math.abs(x) - noise(i + 17) * 0.9);
    if (h < 1) continue;
    at(c, x, 76 + 18 * noise(i + 4), (0.35 * x) / 180, h / 140);
    const b = 13 + noise(i + 54) * 16;
    poly(
      c,
      [-b, 0, -b, -98, 0, -140, b, -96, b, 0],
      grad(c, -140, 0, milk, '#73edff', '#283995'),
      '#c1ffff',
      2,
    );
    poly(c, [0, -140, 0, -81, b, -96], '#d3faff');
    poly(c, [0, -81, b, -96, b, -23, 0, 0], '#1084cf');
    poly(c, [-b, -98, 0, -81, -3, -9], milk);
    c.restore();
  }
  at(c, 0, -24, -0.2 + 0.32 * t, 0.27 + 0.77 * ease(t * 4));
  glow(c, 0, 0, 100, '#1150d8');
  for (let i = 0; i < 6; i++) {
    c.rotate(PI / 3);
    path(c, 'M0 0V-75M-13 -61L0 -49L13 -61M-17 -45L0 -32L17 -45M0 -25L19 -11', null, '#09589b', 8);
    path(c, 'M0 0V-75M-13 -61L0 -49L13 -61M-17 -45L0 -32L17 -45M0 -25L19 -11', null, milk, 4);
    star(c, 0, -75, 7);
  }
  c.restore();
  sparks(c, 1 - t, lean ? 40 : 85, '#b7f8ff', lean);
}

// A column of incandescent ejecta, parabolic lava bombs and advancing smoke.
export function melter(c, t, lean) {
  const blast = ease((t - 0.09) * 4);
  glow(c, 0, 15, 267, '#ff4800');
  for (let i = 0; i < (lean ? 16 : 38); i++) {
    const u = (t * 1.1 + noise(i) * 0.72) % 1;
    const x = (noise(i + 66) - 0.5) * u * 340;
    const y = -19 - u * 132 * blast;
    const r = 9 + u * 42;
    oval(c, x, y, r, r, grad(c, y - r, y + r, '#27152d', '#723039', '#ff6832'));
  }
  for (let i = 0; i < (lean ? 14 : 32); i++) {
    const a = (t * 1.45 + noise(i)) % 1;
    const dx = (noise(i + 2) - 0.5) * 570,
      dy = 70 + noise(i + 9) * 156;
    const x = dx * a * blast,
      y = -18 + blast * a * (170 * a - dy * 2 * (1 - a));
    poly(c, [0, -13, x - 7, y + 19, x, y, x + 6, y + 17, 14, -8], i % 3 ? '#ff561ccd' : '#ffda55');
    oval(c, x, y, 4, 7, milk);
  }
  path(
    c,
    'M-380 120L-177 64L-90 34L-34 -21L-9 -14L30 -22L87 32L192 66L375 90V144H-380Z',
    grad(c, -23, 96, '#d33521', '#501627', '#130f25'),
  );
  for (const a of [-1, 1]) {
    at(c, 0, 0, 0, a, 1);
    path(c, 'M12 -8L33 -18L79 36L138 65L60 45L25 14L34 41L28 80L7 38Z', '#3b1526');
    path(c, 'M0 -13L30 -23L44 6L61 16L64 37L118 77L53 46L49 24L31 18L19 -4L9 29L-4 35Z', '#ff4914');
    path(c, 'M3 -14L24 -19L37 10L54 20L57 41L97 66L54 43L49 24L34 14L20 -10L0 6Z', '#ffdc55');
    c.restore();
  }
  oval(c, 0, -17, 36, 8, milk);
  glow(c, 0, -20, 76, '#ffba22cc');
  for (let i = 0; i < 9; i++) {
    const x = sin(i * 5 + t * 3) * 25;
    poly(c, [-15, -15, x, -25 - (52 + 28 * sin(i + 19 * t)) * blast, 17, -16], i % 2 ? milk : '#ffb41b');
  }
  sparks(c, t, 64, '#ff9637', lean);
}

function fork(c, x0, y0, x1, y1, seed, width, col) {
  const p = [x0, y0];
  for (let j = 1; j < 9; j++) {
    const k = j / 9;
    p.push(x0 + (x1 - x0) * k + (noise(seed + j) - 0.5) * 35, y0 + (y1 - y0) * k);
  }
  p.push(x1, y1);
  poly(c, p, null, col + '45', width * 4);
  poly(c, p, null, col, width * 1.8);
  poly(c, p, null, '#fff', width);
}
export function thunderburst(c, t, lean) {
  const hit = ease((t - 0.21) * 7);
  for (let i = 0; i < 19; i++) {
    const x = 340 * sin(i * 5 + t * 0.26);
    const y = -124 + noise(i + 1) * 29;
    oval(c, x, y, 73, 37, grad(c, y - 38, y + 38, '#090c22', '#2b2260', '#8f66bd'));
  }
  for (let i = 0; i < (lean ? 21 : 60); i++) {
    const x = noise(i) * 680 - 340,
      y = ((noise(i + 66) + t * 3) % 1) * 250 - 125;
    poly(c, [x, y, x - 9, y + 24], null, '#c5d7ff66', 1);
  }
  for (let i = 0; i < 3; i++) oval(c, 0, 68, (100 + i * 83) * hit, (13 + i * 6) * hit, null, '#ab92ff', 3);
  if (!hit) return;
  const seed = 73 + Math.floor(t * 10) * 9;
  glow(c, 0, 40, 196, '#8e74ff');
  for (let i = -2; i <= 2; i++) {
    if (!i) continue;
    fork(c, 0, -64, 99 * i, 71 - 30 * noise(i), seed + i * 7, 2, '#9783ff');
  }
  fork(c, 17, -130, 0, -112 + 178 * hit, seed, 9, '#9066ff');
  rays(c, 0, 64, 174 * hit, 23, '#ede5ff', t * 0.2);
  star(c, 0, 62, 67 * hit);
}
// Thunder Crush is a defensive electric beast, distinct from the vertical strike.
export function thunder(c, t) {
  const p = ease(t * 4);
  at(c, 0, -12, 0, 0.66 + 0.36 * p);
  rays(c, 0, 0, 320, 45, '#ffc33268', t * 0.32);
  for (const side of [-1, 1]) {
    at(c, 0, 0, 0, side, 1);
    fork(c, 59, -33, 248, 27 * sin(t * 12), side * 31 + Math.floor(t * 10), 3, gold);
    path(c, 'M0 -78L46 -55L99 -106L76 -29L150 -47L92 4L133 19L67 40L94 80L32 58L0 102Z', '#df650b', ink, 4);
    path(
      c,
      'M0 -77L43 -46L98 -103L62 -16L130 -39L74 13L97 21L49 38L66 61L0 91Z',
      grad(c, -64, 70, milk, gold, '#dc5a13'),
    );
    path(c, 'M0 -30L23 -60L30 -23L74 -38L40 3L75 1L38 29L19 9L0 30Z', '#322042');
    path(c, 'M6 0L49 -18L34 -1L15 5Z', milk);
    path(c, 'M0 11L27 20L46 49L19 74L0 64Z', ink);
    path(c, 'M18 26L33 34L26 57Z', milk);
    c.restore();
  }
  path(c, 'M6 -100L-25 -40H-5L-9 -11L26 -60H6L17 -100Z', milk, '#d3730a', 2);
  c.restore();
}
