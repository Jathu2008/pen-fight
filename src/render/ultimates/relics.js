import {
  at,
  ink,
  milk,
  gold,
  oval,
  path,
  poly,
  ease,
  smooth,
  sin,
  cos,
  PI,
  noise,
  cloud,
  wind,
  nib,
  etch,
  twins,
  glint,
  unit,
  star,
} from './ink.js';

// Sand runs back up the neck as the desert and its reflection trade places.
export function timeturner(c, t, lean) {
  const turn = smooth((t - 0.095) * 2.94),
    rise = unit((t - 0.43) * 2.65);
  at(c, 0, 0, -turn * PI);
  oval(c, 99, -51, 51, 51, '#ffce7b');
  path(c, 'M-410 65Q-140 -62 80 26T421 28V420H-410Z', '#b96444');
  path(c, 'M-410 72Q-190 148 41 51T401 65V420H-410Z', '#673047');
  for (let i = 0; i < (lean ? 9 : 20); i++) {
    const x = i * 34 - 320,
      y = 87 + cos(i * 0.29) * 26;
    nib(c, x, y, x + 145, y - 28, 2, '#f6b26784', -13);
  }
  c.restore();
  at(c, 0, -5, -PI * turn, 0.91 + 0.11 * sin(turn * PI));
  twins(c, () => {
    path(c, 'M50 -81H63L59 -17L68 0L59 17L63 81H50L54 22L46 0L54 -22Z', '#bf6237', ink, 3);
    path(c, 'M51 -78H57V-22L51 0L56 19V73H51L54 20L46 0L54 -22Z', gold);
    star(c, 57, 0, 9);
  });
  for (const s of [-1, 1]) {
    at(c, 0, 0, 0, 1, s);
    path(c, 'M-47 -71C-50 -8 -7 -23 -5 1H5C8 -23 50 -12 47 -71Z', '#325066', '#ffe1ac', 3);
    const a = s === 1 ? 1 - rise : rise,
      y = -69 + a * 29;
    poly(c, [-43, -69, 43, -69, 38, y, 0, y + a * 10, -38, y], gold);
    nib(c, -41, y, 40, y, 2, milk, 14 * a);
    path(c, 'M-40 -67Q-42 -40 -22 -30L-31 -53L-29 -66Z M38 -57L28 -31L42 -45Z', '#fff2d8a6');
    path(c, 'M-71 -79L-59 -95H59L71 -79L66 -70H-66Z', '#a1462d', ink, 3);
    path(c, 'M-64 -88H63L68 -82H-68ZM-67 -74H67V-71H-67Z', gold);
    path(c, 'M-22 -82L0 -96L22 -82L0 -68Z', '#1c5460', gold, 2);
    star(c, 0, -82, 7);
    c.restore();
  }
  for (let i = 0; i < (lean ? 13 : 35); i++) {
    const y = 104 * ((t * 2.2 + noise(i)) % 1) - 52;
    oval(c, sin(i * 9) * (1 + Math.abs(y) * 0.075), y, 1.1, 2.2, i % 2 ? milk : gold);
  }
  glint(c, 0, 0, 18 + 68 * sin(rise * PI));
  c.restore();
}
// Spend tomorrow. The minute hand becomes the blade that cuts a clock in two.
export function borrowed(c, t, lean) {
  const cut = ease((t - 0.43) * 4),
    slice = unit((t - 0.35) * 4);
  for (const s of [-1, 1]) {
    at(c, s * (30 * cut), s * 19 * cut - 4, 0.33 + s * cut * 0.25);
    c.beginPath();
    c.rect(s < 0 ? -149 : 0, -154, 149, 306);
    c.clip();
    oval(c, 0, 0, 100, 100, s < 0 ? '#eacf91' : '#c86143', ink, 5);
    oval(c, 0, 0, 91, 91, s < 0 ? '#152e38' : '#511f30', ink, 1);
    for (let i = 0; i < 60; i++) {
      c.rotate(PI / 30);
      nib(c, 0, 87, 0, i % 5 ? 80 : 65, i % 5 ? 1.9 : 5, i % 5 ? '#dc9959' : milk);
    }
    for (let i = 1; i <= 2; i++) {
      at(c, 0, 0, t * 6 * s * i, 1, i === 1 ? 1 : 0.65);
      path(c, 'M-3 23L-4 -55L0 -78L5 -55L3 23Z', milk);
      c.restore();
    }
    oval(c, 0, 0, 9, 9, gold, ink, 2);
    nib(c, 0, -102, 0, 105, 6, '#ffd191');
    c.restore();
  }
  if (slice > 0 && slice < 1) glint(c, 43 - 86 * slice, -132 + 264 * slice, 103);
  if (cut > 0)
    for (let i = 0; i < 11; i++) {
      at(c, cut * (noise(i) - 0.5) * 58, cut * (noise(i + 9) - 0.5) * 295, i + cut * 3);
      path(c, 'M-3 -9L5 2L-4 11Z', i % 2 ? gold : '#ec7147');
      c.restore();
    }
}
// The guide shows an edge-on toss, while matches reveal the resolved face.
export function roulette(c, t, lean, heads) {
  const throwUp = unit((t - 0.07) * 1.9),
    land = smooth((t - 0.53) * 5);
  const y = 48 - 110 * sin(PI * throwUp) - 67 * land;
  for (let i = -3; i <= 3; i++) {
    at(c, i * 90, 108 + Math.abs(i) * 6, i * 0.2, 0.77);
    path(c, 'M-51 80V-80H51V80Z', i % 2 ? '#a42339' : ink, gold, 2);
    path(c, 'M-32 -1L0 -54L32 -1L0 55Z', null, '#ffdca0', 2);
    c.restore();
  }
  at(c, 0, y, 0.1 * (1 - land), 1 + land * 0.45);
  const face = typeof heads === 'boolean' && t >= 0.58;
  const sy = face ? 0.36 + 0.64 * land : 0.12 + 0.85 * Math.abs(cos(throwUp * PI * 5 + t * 5));
  oval(c, 0, 7, 57, 57 * sy, '#9e4934', ink, 3);
  at(c, 0, 0, 0, 1, sy);
  oval(c, 0, 0, 57, 57, gold, ink, 2.6);
  oval(c, 0, 0, 47, 47, face && !heads ? '#4d1330' : '#964827', milk, 1.6);
  for (let i = 0; i < 30; i++) {
    c.rotate(PI / 15);
    nib(c, 0, 49, 0, 56, 1.5, '#77422a');
  }
  if (face && heads) path(c, 'M-34 -19L-12 -7L0 -32L15 -8L33 -19L24 14H-24ZM-23 19H24V25H-23Z', milk);
  else if (face)
    path(c, 'M-31 -17L-17 -31L0 -13L17 -31L31 -17L13 0L31 17L17 31L0 13L-17 31L-31 17L-13 0Z', '#ffa599');
  else star(c, 0, 0, 30, milk, t * 4);
  c.restore();
  glint(c, 36, -41 * sy, 39);
  c.restore();
}
// A lacquered thief's glove hooks the signet out of the air.
export function ringstealer(c, t, lean) {
  const reach = ease((t - 0.07) * 3.6),
    snatch = ease((t - 0.38) * 3.2);
  wind(c, -t * 0.5, lean ? 6 : 15, '#ffdf9c73', -0.38);
  at(c, -164 + 164 * reach - 60 * snatch, 90 - 95 * reach + 16 * snatch, -0.32 * snatch);
  const glove =
    'M-298 113L-103 12L-87 -22L-38 -51L14 -60L43 -38L37 -29L11 -39L-27 -30L4 -19L30 7L27 19L17 18L12 34L0 40L-6 53L-51 61L-175 162Z';
  path(c, glove, ink, gold, 2);
  etch(c, glove, -105, -45, 18, 122, '#5c344b');
  path(c, 'M-91 -14L-36 -50L8 -56L-36 -42L-64 -12L-30 -28L-45 -6ZM-27 -30L3 -19L23 3L-4 -12Z', '#aa4c51');
  path(c, 'M-150 32L-99 4L-43 81L-125 134Z', '#71304b', gold, 3);
  path(c, 'M-127 25L-92 26L-83 68L-119 59Z', ink, gold, 2);
  at(c, 134 * (1 - reach) + 34, 0, 0.47 + snatch * 0.7, 1 - 0.24 * snatch);
  oval(c, 0, 0, 43, 52, null, ink, 16);
  oval(c, 0, 0, 43, 52, null, '#d87625', 11);
  oval(c, 0, -2, 43, 52, null, '#ffe392', 5);
  path(c, 'M-29 -56L-16 -74H17L29 -56L0 -37Z', '#38b6bc', gold, 4);
  path(c, 'M-18 -69H6L-7 -53Z', milk);
  glint(c, 8, -67, 46);
  c.restore();
  path(c, 'M-59 32L-1 22L38 4Q54 5 40 20L4 49L-23 55Z', ink, gold, 1.5);
  c.restore();
}
export function shield(c, t, lean) {
  const hit = ease((t - 0.38) * 8),
    breaks = ease((t - 0.5) * 2.9);
  wind(c, t, lean ? 5 : 16, '#aedfff68', -0.67);
  twins(c, (s) => {
    at(c, breaks * 83 * s * s, breaks * 31, 0.57 * breaks, 0.96);
    path(c, 'M0 -105Q39 -70 91 -72Q98 44 0 107L-6 55L6 25L-6 -13L7 -48Z', '#97c4df', ink, 4);
    path(c, 'M0 -89Q30 -63 76 -60Q73 35 0 90L-6 55L6 25L-6 -13L7 -48Z', '#183253', '#fff4cd', 2);
    path(c, 'M0 -75L18 -53L56 -42L13 -31L42 -26L8 -11L50 7L11 9L23 33L0 66Z', '#5896ca');
    path(c, 'M89 -63L77 -16L77 -57L20 -81Z', milk);
    if (hit) path(c, 'M0 -9L45 -25L39 -11L77 -21L35 -6L39 -19ZM6 8L33 36L12 23L30 56Z', milk);
    c.restore();
  });
  glint(c, 0, -7, 155 * hit * (1 - breaks));
  if (breaks)
    for (let i = 0; i < (lean ? 8 : 20); i++) {
      at(c, breaks * (noise(i) - 0.5) * 420, breaks * (noise(47 + i) - 0.5) * 300, i + breaks * 3);
      path(c, 'M-4 -10L9 -4L-2 18Z', i % 2 ? milk : '#69cfff');
      c.restore();
    }
}
function wave(c, x, y, s, col) {
  at(c, x, y, 0, s, Math.abs(s));
  path(c, 'M-352 176V50Q-239 78 -170 14C-89 -69 -29 -117 49 -55Q5 -62 -15 -28C-59 46 78 41 398 20V185Z', col);
  path(
    c,
    'M-171 18C-91 -72 -30 -117 51 -55L25 -53L36 -42L8 -47L18 -26L-4 -34L-13 -7L-15 -37L-53 -26L-43 -44Q-84 -51 -171 18 M-139 30Q-96 -17 -57 -23Q-96 -5 -139 30',
    milk,
  );
  c.restore();
}
export function anchor(c, t, lean) {
  const fall = smooth((t - 0.12) * 3.3),
    splash = ease((t - 0.4) * 4);
  cloud(c, -85 + t * 80, -61, 1.25, '#334f66');
  wave(c, 101, 63, -1.22, '#3a85a1');
  at(c, -40 * (1 - fall), -194 + fall * 191, -0.27 + 0.42 * fall);
  for (let i = 0; i < 6; i++) oval(c, 0, -96 - i * 21, i % 2 ? 5 : 12, 16, null, milk, 4);
  oval(c, 0, -73, 21, 21, ink, gold, 6);
  const iron =
    'M-12 -55H12L11 -44H49V-30H9L14 61Q58 50 69 21L49 21L92 -16L103 40L86 27Q72 69 0 98Q-71 70 -86 27L-103 40L-92 -16L-49 21L-69 21Q-52 54 -14 61L-9 -30H-49V-44H-11Z';
  path(c, iron, ink, milk, 3);
  etch(c, iron, -76, -45, 50, 140, '#437594');
  path(c, 'M-4 -53H4V74L-4 88ZM-46 -42H46V-36H-46Z', gold);
  c.restore();
  wave(c, -65 - 80 * splash, 132 - 32 * splash, 0.9, '#24547c');
  wave(c, 132 + 90 * splash, 115, -0.84, '#123651');
  for (let i = 0; i < (lean ? 10 : 27); i++) {
    const x = (noise(i) - 0.5) * 470 * splash,
      y = 79 - 4 * splash * (1 - splash) * noise(i + 48) * 151;
    nib(c, x, y, x * 0.85, y + 25, 4 * splash, milk);
  }
}
