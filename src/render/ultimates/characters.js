import {
  at,
  ink,
  milk,
  gold,
  grad,
  sun,
  oval,
  path,
  ease,
  smooth,
  sin,
  cos,
  PI,
  noise,
  cloud,
  ridge,
  wind,
  nib,
  etch,
  twins,
  glint,
  unit,
} from './ink.js';

// Extreme close-up. A raised eyelid catches a silhouette on five separate threads.
export function telesoul(c, t, lean) {
  const open = ease((t - 0.09) * 4),
    pull = ease((t - 0.36) * 4);
  at(c, -80 - 28 * pull, -6, 0.08, 1.03);
  path(
    c,
    'M-360 -200H35Q101 -82 94 -25L113 14L97 21L92 44L83 49L87 56L68 82L6 81L-84 161H-360Z',
    '#ca8eb5',
    ink,
    4,
  );
  path(c, 'M-78 -78L66 -64L6 -18L-55 64L-2 33L-14 94L-94 192H-260Z M94 -24L80 16L100 13Z', '#734372');
  const hair =
    'M-340 -209H166L123 -92Q121 -60 100 -40L102 -80Q58 -33 1 -33L35 -65Q-16 -39 -72 21L-58 -13L-97 86L-113 44L-163 159H-350Z';
  path(c, hair, ink);
  if (!lean) etch(c, hair, -132, -110, 63, 100, '#693e86');
  path(
    c,
    'M-184 7Q-84 -131 70 -126Q-75 -111 -184 7M-48 -58L15 -89L-10 -67Z M29 -50L105 -102L71 -65Z',
    '#4f2d71',
  );
  at(c, 4, -7, 0, 1, 0.05 + 0.95 * open);
  path(c, 'M-63 -33Q2 -8 71 -12Q12 37 -40 -1Z', milk, ink, 5);
  oval(c, 35, -1, 16, 15, '#8e46e1', ink, 2);
  oval(c, 40, -1, 7, 10, ink);
  path(
    c,
    'M-88 -48Q-16 -11 75 -15L45 -5Q-31 -1 -88 -48M-47 -54L74 -29Q39 -21 -47 -54M-28 16Q30 27 57 6Q36 30 -28 16',
    ink,
  );
  glint(c, 36, -6, 15 + 64 * pull);
  c.restore();
  path(c, 'M16 40Q40 49 89 40L58 52Z M-320 68Q-141 1 8 104L133 142L42 168H-320Z', ink);
  c.restore();
  const x = 102 + 13 * sin(t * 6),
    y = 49 - pull * 77;
  at(c, x, y, 0.17 * sin(t * 6));
  path(
    c,
    'M-11 -4L-16 -14L-10 -13L-3 -22L6 -16L14 -19L11 -2L5 6L13 11L19 39L9 44L18 87L6 83L-4 57L-16 100L-28 103L-20 42L-14 18L-5 6Z',
    ink,
    '#e4b5ff',
    2,
  );
  twins(c, () => {
    at(c, 8, 16, -1.34 * pull);
    path(c, 'M-6 0L-3 32L8 55L14 52L6 29L4 -4Z', ink, '#e4b5ff', 1.6);
    c.restore();
  });
  c.restore();
  for (let i = -2; i <= 2; i++) {
    const dx = x + 26 * i,
      dy = y + Math.abs(i) * 9;
    nib(c, -40, -11, dx, dy, 1.5, '#ffe4ff', -140 + (73 + 6 * i) * pull);
    if (pull) glint(c, dx, dy, 14 * pull);
  }
}
// Closing hands around a glass sphere. Nothing is drawn on the secret victim.
export function hypnosis(c, t, lean) {
  const rise = ease((t - 0.06) * 3),
    lock = smooth((t - 0.28) * 3);
  at(c, 0, 14 - 20 * rise, 0, 1 + lock * 0.1);
  path(c, 'M-252 183Q-110 52 -101 -42Q-94 -124 0 -122Q87 -129 103 -38Q138 95 288 182Z', ink, '#fb779e', 3);
  path(c, 'M-62 -86Q0 -124 64 -79L49 -18L0 16L-51 -21Z', '#df86a7');
  twins(c, () => {
    path(
      c,
      'M-1 -120C44 -154 115 -87 99 -31L150 51L96 21L124 74L67 33L48 -37L46 -74L21 -44L31 -78L-1 -45Z',
      '#481735',
    );
    path(c, 'M0 -114Q78 -137 95 -42Q69 -112 0 -114M41 -99L94 27L58 -29Z', '#a02f64');
    path(c, 'M5 -48Q34 -62 54 -57L36 -39L12 -38Z', ink);
    path(c, 'M11 -46L43 -54L32 -42L17 -41Z', milk);
    oval(c, 25, -47, 5, 6, '#ff0877');
    glint(c, 24, -47, 24 * lock);
    path(c, 'M0 -22L56 -38L64 -14L0 16Z', ink);
    oval(c, 76, -11, 5, 6, gold);
    nib(c, 76, -4, 81, 27, 5, gold);
  });
  const y = 97 - 58 * rise;
  at(c, 0, y, 0, 0.8 + 0.23 * rise);
  oval(c, 0, 0, 55, 55, sun(c, 8, 9, 64, '#fff6ea', '#ea598c', '#721654', '#f9b4cb'), milk, 2);
  for (let i = 0; i < 3; i++) {
    at(c, 0, 0, t * 7 + (i * 2 * PI) / 3);
    path(c, 'M0 0C-61 -1 -25 -61 20 -44Q-40 -48 -14 -15Q-6 -6 0 0', '#ffe6db');
    c.restore();
  }
  path(c, 'M-48 -10Q-35 -53 6 -46Q-28 -36 -48 -10M18 45L42 20Q35 42 18 45', milk);
  c.restore();
  twins(c, () => {
    at(c, 37 * (1 - lock), y - 29, 0, 1);
    const hand =
      'M202 42L115 30L81 2L39 -34L29 -32L34 -23L64 6L32 -3L24 0L32 8L61 18L26 20L21 26L62 31L32 44L34 51L86 46L139 83Z';
    path(c, hand, '#e692a6', ink, 2);
    path(c, 'M126 35L79 6L98 27L65 41L89 41L126 68Z', '#a02d60');
    path(c, 'M220 18L115 21L98 69L177 108H259Z', ink, gold, 2);
    c.restore();
  });
  c.restore();
}
export function sleeper(c, t, lean) {
  const angle = 0.91 * cos(8.4 * t),
    loom = ease((t - 0.31) * 3);
  oval(c, 73, -22, 92, 92, '#fff1cd');
  cloud(c, 87 + 26 * t, 8, 0.93, '#aa8fb9');
  ridge(c, -47, 116, -1, '#4a4579');
  at(c, -88 - 19 * loom, 1, 0.11);
  path(c, 'M-171 171Q-128 58 -57 31L-46 8L-45 -54H52L41 2L19 31L76 72L103 172Z', ink, '#ba9bcf', 2);
  path(c, 'M-41 28L12 45L34 28L3 103Z M-21 1Q5 19 34 -13Q14 24 -21 1', milk);
  path(c, 'M-88 51L-46 29L5 139L-62 80L-45 70Z M-32 45L0 53L32 45L20 74L1 60L-24 74Z', '#6c5093');
  const hat = 'M-57 -46L-72 -123Q-4 -145 60 -119L44 -45Z';
  path(c, hat, ink, '#e3b6d6', 2);
  etch(c, hat, -36, -121, 13, 65, '#715389');
  path(c, 'M-62 -79L50 -67L45 -50L-56 -61Z', '#bb699a');
  oval(c, 0, -48, 98, 11, ink, '#bfa1da', 2);
  c.restore();
  const pivot = 35 - 9 * t;
  at(c, pivot, -101, angle);
  for (let i = 0; i < 14; i++) oval(c, 0, i * 9, 1 + (i % 2) * 1.5, 5, null, gold, 1.6);
  at(c, 0, 133, -angle * 0.47, 0.83 + loom * 0.38);
  oval(c, 0, 0, 43, 43, '#834534', ink, 3);
  oval(c, -2, -2, 41, 41, gold, milk, 1.6);
  oval(c, -2, -2, 33, 33, '#341c42', ink, 2);
  path(c, 'M-10 -26Q-18 -3 15 11L26 10Q8 32 -16 18Q-39 -4 -10 -26', gold);
  glint(c, 6, -8, 18);
  glint(c, 24, -33, 29 * loom);
  c.restore();
  c.restore();
  path(
    c,
    'M302 -110L107 -116L63 -131L28 -124L13 -104L18 -92L30 -105L27 -94L36 -91L51 -106L84 -86L292 -51Z',
    ink,
    '#d9b6e7',
    2,
  );
}
export function invisible(c, t, lean) {
  const fade = smooth((t - 0.39) * 2);
  oval(c, -84, -56, 50, 50, '#a8dec9');
  ridge(c, 0, 42, -1, '#26455c');
  for (let i = 0; i < 9; i++) {
    at(c, i * 65 - 240, 67 + 12 * sin(i * 1.9), 0.12 * sin(i), 0.7 + noise(i) * 0.44);
    path(c, 'M-7 84V-50H6V84ZM-36 -43L28 -47L38 -37L-29 -30Z', ink);
    c.restore();
  }
  cloud(c, -115 + 83 * t, 81, 1.5, '#496f7d');
  at(c, 14 * cos(t * 6), 57 - 95 * ease(t * 1.85), -0.12 * sin(t * 6));
  c.globalAlpha *= 1 - fade;
  path(
    c,
    'M-117 74Q-57 65 -51 -2C-48 -88 49 -82 55 -8Q67 63 135 45Q101 79 54 44Q46 72 73 86Q33 99 5 46Q-5 87 -42 97L-33 52Q-71 99 -117 74Z',
    grad(c, -53, 90, milk, '#97e7cf', '#a3fbe002'),
    milk,
    2,
  );
  path(c, 'M-30 -11Q-20 -60 18 -38L37 -2L0 40L-26 14Z', '#1c364a');
  path(c, 'M-21 -9Q-9 1 -3 -4Q-4 9 -21 -9M7 -1L26 -14Q19 3 7 -1', milk);
  c.restore();
  for (let i = 0; i < (lean ? 8 : 21); i++) {
    const u = unit(t * 2 - noise(i) * 0.91);
    at(c, 70 * sin(i * 5) + 118 * u, 64 - 179 * u + 15 * cos(i), i + u * 3, sin(u * PI));
    path(c, 'M-2 11Q-15 -8 3 -19Q-2 -13 7 0Z', '#ceffec');
    c.restore();
  }
  cloud(c, 148 - 84 * t, 98, -1.32, '#1a3242');
}
export function headstealer(c, t, lean) {
  const dash = ease((t - 0.25) * 7),
    slash = unit((t - 0.27) * 6);
  oval(c, 34, -15, 102, 102, '#ff7853');
  wind(c, t, lean ? 6 : 19, '#ffb07994', -0.14);
  at(c, -175 + 195 * dash, -1, -0.17);
  path(c, 'M-269 163L-83 50Q-97 -50 -18 -89Q29 -111 72 -42L54 -50L68 -21L55 13L119 141Z', ink);
  path(c, 'M-61 -17Q-25 -116 47 -58L-3 -53L-32 -23L-12 -28ZM-73 4L-183 74L-92 48Z', '#603145');
  path(c, 'M-32 -38L3 -13L51 -35L44 -14L6 17L-24 -6Z', '#f7ddbd');
  path(c, 'M-39 -21L-1 -6L49 -20L40 19L6 30Z', ink);
  path(c, 'M64 9L-22 27Q-110 -63 -158 -32L-362 -96Q-200 -9 -143 -5L-193 7Q-93 2 -53 55L39 36Z', '#c21333');
  nib(c, -148, -23, 23, 37, 6, '#ff5b40', -32);
  c.restore();
  for (let i = -1; i <= 1; i++) {
    const u = smooth((t - 0.34 - 0.04 * i) * 2.1);
    at(c, 92 * i, 64, 0.15 * i);
    path(c, 'M-10 61V-28L0 -46L9 -28V61Z', '#afbad2', ink, 3);
    at(c, 133 * u, -34 - 158 * u, u * (i + 5));
    path(c, 'M-14 18V-26Q-2 -38 14 -25V18ZM15 -23H21V9H18Z', '#b3393c', ink, 3);
    nib(c, -7, -24, -8, 16, 3, milk);
    c.restore();
    c.restore();
  }
  if (slash > 0 && slash < 1) {
    nib(c, -290, 93, 620 * slash - 290, 93 - 171 * slash, 9, milk, -22);
    glint(c, 620 * slash - 290, 93 - 171 * slash, 49);
  }
}
