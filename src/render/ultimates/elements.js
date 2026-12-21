import {
  at,
  ink,
  milk,
  gold,
  grad,
  oval,
  path,
  poly,
  ease,
  sin,
  cos,
  PI,
  noise,
  cloud,
  ridge,
  wind,
  nib,
  etch,
  glint,
  unit,
} from './ink.js';

// Across a still lake, the distant range turns white, then the foreground fractures.
export function freezer(c, t, lean) {
  const lift = ease((t - 0.23) * 4.6),
    wave = ease((t - 0.37) * 3.1);
  oval(c, -72, -46, 43, 43, '#eaffed');
  cloud(c, -121 + 44 * t, -60, 0.83, '#405b88');
  cloud(c, 133 - 54 * t, -33, -0.73, '#6592ac');
  ridge(c, -14, 16, 1.22, '#46709c');
  ridge(c, 36, 39, -0.9, '#1b426b');
  c.fillStyle = grad(c, 21, 133, '#c1faff', '#2761a6', '#193454');
  c.fillRect(-600, 21, 1200, 180);
  for (let i = 0; i < 16; i++) {
    const x = noise(i) * 470 - 240,
      y = 24 + noise(i + 32) * 103;
    nib(c, x, y, x + 32 + 80 * noise(i + 9), y - 2, 2, '#d4ffffaa');
  }
  for (let i = -8; i <= 8; i++) {
    const x = i * 31,
      k = ease((t - 0.17 - Math.abs(i) * 0.034) * 6);
    if (!k) continue;
    const h = 50 + noise(i + 77) * 71;
    at(c, x, 24 + noise(i) * 17, x * 0.002, 0.64 + noise(i + 5) * 0.67, (k * h) / 112);
    path(c, 'M-18 0L-14 -76L3 -113L18 -80L23 0Z', '#a2f5f6', '#143965', 1.4);
    path(c, 'M-14 -76L3 -113L-5 -69L-4 -13Z M3 -113L18 -80L8 -77Z', milk);
    path(c, 'M-4 -68L18 -80L23 0H-11L7 -46Z', '#3f93c3');
    path(c, 'M-4 -68L7 -46L-11 0Z M-1 -19L18 -72L21 -40Z', '#19518f');
    c.restore();
  }
  for (const s of [-1, 1]) {
    at(c, 0, 24, 0, s * wave, wave);
    path(
      c,
      'M0 0L45 4L30 14L106 38L70 42L190 117L51 40L89 37L18 14L36 5Z M72 29L151 13L119 10L277 2L140 12L167 13Z',
      milk,
    );
    c.restore();
  }
  at(c, -6, 28 - lift * 49, t * 0.37, 0.2 + 0.85 * lift);
  for (let i = 0; i < 6; i++) {
    c.rotate(PI / 3);
    path(
      c,
      'M0 8L-4 -25L-25 -45L-6 -37L-16 -63L-3 -49L0 -85L5 -49L18 -62L7 -38L28 -45L5 -23Z',
      '#efffff',
      '#2b698c',
      1.3,
    );
    path(c, 'M0 -80L5 -49L0 -27L21 -42L3 -22L0 0Z', '#62cce6');
  }
  c.restore();
  if (!lean) wind(c, t * 0.48, 21, '#eeffffb0', -0.4);
}
export function melter(c, t, lean) {
  const blast = ease((t - 0.31) * 6),
    fall = unit((t - 0.38) * 1.9);
  oval(c, 9, 14, 58 + blast * 69, 57 + blast * 70, '#ff9937');
  ridge(c, -100, 64, 1.16, '#783044');
  for (const s of [-1, 1]) {
    at(c, 0, -6, 0, s * (0.27 + blast), 0.26 + blast);
    cloud(c, 54 * blast, -45 - 39 * blast, 0.98, '#432239');
    cloud(c, 30 + 50 * t, -32 - 14 * blast, 0.6, '#953137');
    c.restore();
  }
  const cone = 'M-420 161L-176 70L-101 49L-38 -3L-18 2L8 -2L29 0L63 28L114 54L320 145Z';
  path(c, cone, '#40192e', ink, 3);
  path(c, 'M-38 -3L-16 5L-67 59L-53 24L-133 73ZM29 0L84 76L39 47L101 123L8 47L7 4Z', '#8e2e32');
  if (!lean) etch(c, cone, -98, 20, 51, 107, '#200f28a0');
  at(c, 0, 0, 0, 1, 0.24 + 0.78 * blast);
  path(
    c,
    'M-38 -3L-12 1L-42 42L-33 40L-103 107L-55 49L-73 57ZM12 0L30 -1L49 34L44 33L110 97L27 39L35 38Z M0 0L10 53L-3 47L0 126L-17 33L-8 37Z',
    '#ff5d1e',
  );
  path(c, 'M-33 0L-16 2L-54 46ZM18 0L28 0L37 29ZM-4 0L4 43L-7 36L-5 81L-13 30L-8 34Z', '#ffe786');
  c.restore();
  for (let i = -5; i <= 5; i++) {
    at(c, i * 5, 3, i * 0.093, 1, blast * (0.63 + 0.39 * cos(19 * t + i)));
    path(c, 'M-18 0L-11 -56L-4 -42L-3 -117L18 -43L14 -54L17 0Z', i % 2 ? gold : '#ff5523');
    c.restore();
  }
  for (let i = 0; i < (lean ? 9 : 21); i++) {
    const a = fall * (0.92 + noise(i) * 0.46),
      x = (noise(i + 8) - 0.5) * 500 * a,
      y = -4 * a * (1 - a) * (53 + noise(i + 17) * 90) + 47 * a * a;
    nib(c, 0, 0, x, y, 3 + 3 * noise(i), i % 2 ? gold : '#f54b28', x * 0.26);
    at(c, x, y, i + a * 4, blast);
    path(c, 'M-8 2L-4 -6L5 -4L8 4L-2 7Z', ink, gold, 1.5);
    c.restore();
  }
  glint(c, -3, -1, 30 + 105 * blast);
}
// The charged guardian curls around its core. Teeth close on an incoming spear.
export function thunder(c, t, lean) {
  const snap = ease((t - 0.28) * 8),
    jaw = 19 * (1 - snap) + 4 * sin(11 * t);
  wind(c, -t, lean ? 7 : 21, '#fbb34f80', -0.24);
  at(c, 35 - 56 * snap, -1, -0.16, 0.83 + 0.15 * snap);
  const mane =
    'M-86 6Q-104 -8 -125 -5L-82 -29L-99 -51L-55 -45Q-64 -83 -32 -108L-22 -75Q57 -109 137 -77L71 -59L179 -33L119 -11L193 31Q143 17 108 30L144 66L58 48L60 101L16 64L-32 83L-21 46Z';
  path(c, mane, gold, ink, 4);
  etch(c, mane, 11, -82, 38, 136, '#a03f27');
  path(
    c,
    'M-94 -6L-79 -25L-39 -32L-14 -61L-23 -87L18 -63L90 -68L57 -49L134 -25L64 -29L97 8L37 4L67 43L11 30L-12 61L-22 17Z',
    ink,
  );
  path(
    c,
    'M-64 -39L-28 -49L-20 -72L-4 -46L55 -58L-1 -29L-29 -32L-48 -14Z M-85 -22L-109 -14L-86 0Z',
    '#ef782b',
  );
  path(c, 'M-56 -34L-11 -42Q-34 -17 -56 -34ZM-86 0L-72 25L-67 3L-49 17L-44 -2L-20 4L-11 -9Z', milk);
  at(c, -14, 20, -jaw * 0.028);
  path(c, 'M-75 20L-47 24L-5 -15L22 -11L-12 42L-73 36Z', ink, gold, 4);
  path(c, 'M-68 19L-64 3L-55 20L-40 6L-36 16L-16 -2L-25 24Z', milk);
  c.restore();
  glint(c, -38, -33, 48 * snap);
  c.restore();
  for (let i = 0; i < 3; i++) {
    at(c, 0, 0, 0, 1, i === 1 ? -1 : 1);
    const x = -300 + 202 * snap;
    poly(
      c,
      [
        -380,
        i * 19,
        x - 54,
        17 + i * 24,
        x - 65,
        2 + i * 24,
        x,
        16 + i * 24,
        x - 44,
        13 + i * 24,
        x - 34,
        26 + i * 24,
      ],
      i ? gold : milk,
    );
    c.restore();
  }
}
export function thunderburst(c, t, lean) {
  const drop = ease((t - 0.395) * 10),
    light = unit(1 - Math.abs(t - 0.49) * 3.4);
  ridge(c, -67, 84, 1.4, light > 0.84 ? '#eddcf8' : '#39304d');
  for (let i = 0; i < 6; i++)
    cloud(
      c,
      (i - 3) * 112 + (i % 2 ? 60 : -38) * t,
      -86 + sin(i * 4) * 24,
      1.3,
      i % 2 ? '#221e38' : '#433860',
    );
  wind(c, t * 1.5, lean ? 14 : 43, '#e7f5ff72', -1.17);
  const ground =
    'M-420 180V69L-147 62L-101 69L-69 54L-59 56L-26 43L-9 55L9 47L91 65L117 58L195 72L420 42V180Z';
  path(c, ground, ink);
  at(c, 0, -109, 0, 1, drop);
  const bolt = 'M4 -21L-40 81L-14 74L-29 123L-14 117L-24 172L5 100L-11 106L8 54L-13 60L31 -24Z';
  path(c, bolt, '#b7dafa', '#8671fd', 13 * light + 0.2);
  path(c, bolt, milk, null);
  path(c, 'M-12 70L49 50L44 67L102 48L40 75L42 58ZM-26 108L-72 76L-67 92L-133 39L-59 94L-63 83Z', milk);
  c.restore();
  if (light) {
    glint(c, -24, 54, 225 * light);
    for (let i = -7; i <= 7; i++) {
      const x = i * 23,
        h = noise(i) * 67;
      poly(c, [-24, 53, x * light, 56 - h * light, -18, 58], i % 2 ? '#c8c3ff' : milk);
    }
  }
}
