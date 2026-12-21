import {
  at,
  ink,
  milk,
  gold,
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
} from './ink.js';

// Opposed cliff faces cleave along a fault. Floating strata bend along flux lines.
export function polarity(c, t, lean) {
  const draw = smooth(t * 2.6),
    burst = ease((t - 0.4) * 4.7);
  twins(c, (s) => {
    const color = s > 0 ? '#ff7657' : '#69e5ed';
    at(c, 74 - 72 * draw + 83 * burst, 0, burst * 0.09);
    const rock = 'M28 -170L5 -65L31 -30L9 -9L31 21L8 69L49 160H480V-170Z';
    path(c, rock, ink, color, 3);
    path(
      c,
      'M29 -154L8 -65L35 -29L17 -10L47 21L18 69L64 144L35 68L94 18L53 26L71 -25L37 -3L62 -66L36 -38Z',
      color,
    );
    if (!lean) etch(c, rock, 104, -125, 30, 232, color);
    for (let i = 0; i < 4; i++) {
      at(c, 25 + 9 * i, 0, 0, 0.45 + i * 0.34);
      path(c, 'M40 -74C-83 -73 -83 73 40 74Q-107 0 40 -74', color);
      c.restore();
    }
    for (let i = 0; i < 9; i++) {
      at(c, -burst * noise(i) * 57, (noise(i + 5) - 0.5) * 244, i * 4 + t * 3, 0.43 + noise(i));
      path(c, 'M-6 -3L4 -9L8 3L-2 8Z', ink, color, 1.2);
      c.restore();
    }
    c.restore();
  });
  glint(c, 0, -7, 125 * (1 - burst) * draw);
}
export function blackhole(c, t, lean) {
  const suck = smooth(t * 1.58);
  for (let i = 0; i < (lean ? 22 : 66); i++) {
    const a = i * 2.4 + t * 0.7,
      r = 54 + ((noise(i) + 1 - t) % 1) * 312;
    nib(
      c,
      r * cos(a),
      r * sin(a) * 0.7,
      (r + 29 * suck) * cos(a - 0.16),
      (r + 29 * suck) * sin(a - 0.16) * 0.7,
      1.3,
      i % 3 ? '#efb074' : milk,
    );
  }
  at(c, 0, 4, -0.21, 0.36 + 0.62 * suck);
  for (let i = 0; i < 6; i++) {
    at(c, 0, 0, 0, 1 + i * 0.09);
    path(c, 'M-98 3Q-67 -133 35 -81Q77 -57 92 3Q49 -86 1 -67Q-64 -58 -98 3', i % 2 ? '#ff9949' : '#a5342f');
    c.restore();
  }
  oval(c, 0, 0, 79, 79, '#070718', milk, 4);
  for (let i = 0; i < (lean ? 4 : 9); i++) {
    at(c, 0, 0, 0, 0.8 + i * 0.12, 0.48 + i * 0.11);
    path(
      c,
      'M-301 -1Q-90 0 0 23T300 -7Q51 27 -15 38T-301 -1',
      i % 3 === 0 ? milk : i % 2 ? '#ffa64c' : '#e65c3b',
    );
    c.restore();
  }
  for (let i = 0; i < 5; i++) {
    at(c, 0, 0, 0, 1, 0.34 + i * 0.12);
    const a = PI * (t * 2 + i * 0.41);
    if (sin(a) > 0) glint(c, 153 * cos(a), 37 * sin(a), 34);
    c.restore();
  }
  c.restore();
}
// A hunting hawk folds its wing, dives, and rakes the panel.
export function quickclaw(c, t, lean) {
  const strike = ease((t - 0.24) * 4);
  wind(c, t * 1.5, lean ? 10 : 26, '#ffdb8eac', -0.45);
  at(c, 135 - 161 * strike, -105 + 107 * strike, -0.34 + 0.28 * strike);
  const wing =
    'M-111 46Q-107 -2 -57 -6Q-23 -50 45 -37Q123 -126 296 -123L154 -87L262 -83L112 -47L196 -53L76 -19L142 -19L45 14L90 21L20 45L-26 44L-68 61Z';
  path(c, wing, ink);
  path(c, 'M-105 20Q-81 -28 -27 -12L-52 1L-22 10L-58 11L-31 20L-84 35L-109 31Z', milk);
  path(c, 'M-87 12L-47 0L-69 21ZM-96 17L-110 31L-124 51L-111 52L-79 32Z', ink);
  path(c, 'M-97 25L-85 31L-117 48ZM-76 12L-65 10L-72 16Z', gold);
  path(c, 'M31 -12L132 -84L87 -42L181 -74L59 -21L99 -29Z', '#a4392a');
  if (!lean) etch(c, wing, 90, -118, 34, 79, '#e17b3688');
  c.restore();
  for (let i = -1; i < 2; i++) {
    const u = ease((t - 0.32 - i * 0.043) * 4);
    at(c, i * 39, 0, -0.53, 1, u);
    c.globalAlpha *= 1 - smooth((t - 0.47) * 3);
    path(c, 'M-22 -182Q-35 -15 28 152Q-8 -9 -22 -182', ink);
    path(c, 'M-22 -182Q-24 -11 28 152Q-15 -9 -22 -182', milk);
    c.restore();
  }
}
export function silencer(c, t, lean) {
  const hush = ease((t - 0.44) * 5);
  for (let i = -23; i < 24; i++) {
    const h = (11 + 54 * Math.abs(sin(i * 0.82 + 7 * t))) * (1 - hush) + 1;
    nib(c, i * 13, h, i * 13, -h, 5, '#bde2dc99');
  }
  at(c, 0, -9, 0.32 * sin(15 * t) * (1 - hush), 1.13);
  path(c, 'M-17 -57V-87Q0 -110 17 -87V-57Z', ink, gold, 2);
  oval(c, 0, 64, 19, 21, gold, ink, 4);
  const bell = 'M-89 54C-30 6 -84 -58 0 -65C78 -63 30 7 89 54L91 68H-91Z';
  path(c, bell, ink, milk, 2);
  etch(c, bell, -58, -51, 26, 122, '#52657a');
  path(c, 'M-52 16Q-46 -56 -8 -51Q-37 -34 -38 10ZM-84 52H83L87 59H-87Z', gold);
  c.restore();
  for (const s of [-1, 1]) {
    at(c, -s * 317 * (1 - hush), 0, s * 0.45);
    path(c, 'M-151 -12L138 -15L149 12L-142 14Z', '#b32b42', ink, 3);
    for (let i = -5; i <= 5; i++) {
      at(c, i * 24, 0, i * PI);
      path(c, 'M-5 -8L3 -6L-3 0L7 0L0 7M-4 4L6 -5', null, '#ffb397', 1.4);
      c.restore();
    }
    c.restore();
  }
}
// Two origami cranes lift the same knotted cord.
function crane(c, x, y, s, lift, col) {
  at(c, x, y, 0, s, 1);
  path(c, 'M-106 -22L-19 4L19 6L62 -43L84 -17L62 -28L38 12L-11 37Z', col, ink, 2);
  path(c, 'M-104 -22L-23 21L14 11L-10 32Z M25 16L61 -40L35 12Z', ink);
  at(c, 0, 15, lift);
  path(c, 'M-26 3L-63 -87L24 -9L-9 15Z', milk, ink, 2);
  path(c, 'M-63 -87L-12 -3L-10 13L-26 3Z', col);
  c.restore();
  c.restore();
}
export function collaboration(c, t, lean) {
  const rise = ease((t - 0.2) * 3.8),
    x = 109 - 24 * rise,
    y = 34 - 68 * rise;
  oval(c, 0, -28, 74, 74, '#e6c78d');
  cloud(c, 83 + 45 * t, -48, -0.67, '#468883');
  ridge(c, -42, 129, 1.1, '#24555d');
  twins(c, (s) => {
    const col = s > 0 ? '#65e4c5' : '#ff925a';
    nib(c, x, y, 0, 67 - 37 * rise, 3, gold, 31 * (1 - rise));
    crane(c, x, y, -1, 0.95 * cos(t * 9) + 0.18, col);
    at(c, 0, 67 - 37 * rise, 0, rise, rise);
    path(c, 'M0 0C77 -59 69 31 0 0Q64 57 58 36L21 20C75 35 77 -62 0 0', col);
    c.restore();
  });
  glint(c, 0, 67 - 37 * rise, 31 * rise);
}
// Koi trade streams. Bodies bank, tails precess, and wakes curve opposite ways.
export function switcheroo(c, t, lean) {
  const u = smooth((t - 0.14) * 1.39);
  for (let i = 0; i < 6; i++) {
    const y = 86 * sin(i * 7 + t * 2);
    nib(c, -340, y, 340, y + 12, 3, '#9ecee951', 55 * cos(i * 8 + t));
  }
  for (const s of [-1, 1]) {
    const a = u * PI,
      x = s * 108 * cos(a),
      y = s * 49 * sin(a);
    const col = s < 0 ? '#ff824f' : '#66e9df';
    nib(c, s * 124, 0, x, y, 12, col + '88', s * 79);
    at(c, x, y, Math.atan2(s * 0.5 * cos(a), -s * sin(a)), 0.85);
    at(c, -44, 0, sin(t * 17) * 0.54);
    path(c, 'M9 0Q-32 -33 -68 -26L-36 -3L-56 26Q-29 25 9 0', col, ink, 2);
    c.restore();
    path(c, 'M4 -18Q-35 -56 -33 -26L-22 0L-33 32Q-8 42 4 18Z', col);
    path(c, 'M-57 0C-13 -19 21 -47 57 -5L58 8Q32 45 -57 0', milk, ink, 2);
    path(c, 'M-39 5Q-8 6 -17 -15L4 -23L11 -4L-9 14ZM21 -21Q46 -23 54 -4L28 -1Z', col);
    oval(c, 40, 10, 3, 3, ink);
    oval(c, 40, -11, 3, 3, ink);
    c.restore();
  }
}
