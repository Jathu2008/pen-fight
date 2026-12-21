import {
  at,
  ink,
  milk,
  gold,
  grad,
  sun,
  oval,
  glow,
  path,
  poly,
  star,
  sparks,
  rays,
  ease,
  smooth,
  sin,
  cos,
  PI,
  noise,
} from './ink.js';

// Opposite colours separate along curved magnetic field lines.
export function polarity(c, t, lean) {
  const blast = ease((t - 0.24) * 2.6);
  for (const side of [-1, 1]) {
    const col = side === 1 ? '#ff4163' : '#48dbff';
    at(c, 0, -12, 0, side, 1);
    const x = 24 + 88 * blast;
    glow(c, x, 0, 147, col + 'c0');
    for (let i = 0; i < 6; i++) {
      at(c, x, 0, 0, 0.44 + i * 0.28);
      oval(c, 41, 0, 73, 55, null, col + 'c0', 1.8);
      star(c, 41 + 73 * cos(i * 2 + t * 7), 55 * sin(i * 2 + t * 7), 4);
      c.restore();
    }
    oval(c, x, 0, 42, 42, sun(c, x - 18, -16, 57, milk, col, ink), milk, 2);
    poly(c, [x - 19, 0, x + 19, 0], null, milk, 7);
    if (side === 1) poly(c, [x, -18, x, 18], null, milk, 7);
    for (let i = 0; i < 9; i++) {
      const d = 52 + (noise(i) * 121 + 167) * blast;
      at(c, d, 86 * sin(i * 9), t * 7 + i);
      path(c, 'M0 -6L15 0L4 10L-6 1Z', col, milk, 1);
      c.restore();
    }
    c.restore();
  }
  star(c, 0, -12, 55 * sin(t * PI) ** 3);
}

export function blackhole(c, t, lean) {
  const r = 37 + 38 * ease((t - 0.08) * 2.8);
  at(c, 0, -11, -0.19);
  glow(c, 0, 0, 212, '#ff722978');
  for (let j = 0; j < (lean ? 32 : 80); j++) {
    const u = (noise(j) + t * 0.8) % 1,
      a = u * 3 + j * 4;
    const d = 334 - 279 * u;
    poly(
      c,
      [d * cos(a), d * 0.59 * sin(a), (d + 17) * cos(a - 0.08), (d + 17) * 0.59 * sin(a - 0.08)],
      null,
      j % 3 ? '#ffa15a' : milk,
      2,
    );
  }
  for (let i = 0; i < 12; i++) oval(c, 0, 0, r + i * 2, r + i * 2, null, i < 3 ? milk : '#ff7d1b66', 2);
  oval(c, 0, 0, r, r, '#03020d', milk, 4);
  for (let i = 0; i < 10; i++) {
    const k = i * 2 + 4;
    c.beginPath();
    c.ellipse(0, 0, 224 - i * 8, k, 0, 0, PI);
    c.strokeStyle = i === 6 ? milk : '#ffad43aa';
    c.lineWidth = 3;
    c.stroke();
  }
  for (const s of [-1, 1]) {
    at(c, 0, 0, 0, s, 1);
    path(c, 'M58 0L120 -13L321 -4L141 1L227 15L96 11Z', grad(c, -13, 15, '#d93504', milk, '#f46502'));
    c.restore();
  }
  star(c, r * cos(t * 7), r * sin(t * 7), 16);
  c.restore();
}

export function quickclaw(c, t, lean) {
  const charge = ease((t - 0.06) * 3.6);
  for (let i = 0; i < (lean ? 22 : 53); i++) {
    const x = 335 - ((noise(i) + t * 2) % 1) * 700,
      y = 250 * noise(i + 20) - 120;
    poly(c, [x, y, x + 80 + noise(i + 2) * 163, y - 9, x + 33, y + 3], i % 3 ? '#ff564480' : gold);
  }
  at(c, -272 + 298 * charge, -6, -0.32);
  path(c, 'M-284 57L-91 -5L-59 -58L-5 -74L48 -57L65 -25L79 -1L54 47L-22 70L-104 42Z', ink, '#e65a28', 4);
  for (let i = -1; i <= 1; i++) {
    at(c, i * 43, 9 * i * i, 0.15 * i, 0.96);
    path(c, 'M-24 11L-19 -48L6 -62L30 -29L27 24L-4 41Z', '#8e1e29', ink, 4);
    path(c, 'M-14 -36Q20 -31 19 0L12 43Q1 -6 -22 7Z', grad(c, -41, 37, '#ff7e10', milk, gold), ink, 2);
    c.restore();
  }
  c.restore();
  for (let i = -1; i <= 1; i++) {
    const slash = ease((t - 0.23 - 0.04 * i) * 3.8);
    at(c, i * 61, -11, 0.58, 1, slash);
    path(c, 'M0 -149Q-31 -6 -6 148Q-8 22 14 -35Z', '#ff9900');
    path(c, 'M0 -149Q-21 -7 -6 148Q-4 0 6 -28Z', milk);
    star(c, -6, -153 + 282 * slash, 15);
    c.restore();
  }
}

export function silencer(c, t, lean) {
  const mute = smooth((t - 0.17) * 2.8);
  for (let i = -39; i <= 39; i++) {
    const x = 8 * i,
      h = 2 + Math.abs(62 * sin(i * 0.26 + 12 * t) * cos(2 * i)) * (1 - mute);
    poly(c, [x, -h, x, h], null, i % 3 ? '#e4437a' : milk, 4);
  }
  // A concert microphone is sealed as the waveform collapses to silence.
  at(c, 0, -13, -0.25 + 0.25 * mute);
  glow(c, 0, -5, 134, '#ff3c6966');
  path(c, 'M-10 40H10V74L44 84V92H-44V84L-10 74Z', grad(c, 45, 93, milk, '#cf6793'));
  path(c, 'M-55 -10V4A55 54 0 0 0 55 4V-10', null, milk, 9);
  path(
    c,
    'M-37 -54A37 37 0 0 1 37 -54V4A37 37 0 0 1 -37 4Z',
    grad(c, -90, 39, milk, '#eb70a1', '#93294e'),
    ink,
    4,
  );
  for (let i = 0; i < 5; i++) {
    for (const s of [1, -1]) poly(c, [s * 35, -58 + i * 13, s * 14, -58 + i * 13], null, ink, 5);
  }
  c.restore();
  at(c, 0, -10, -0.79, 1, mute);
  path(c, 'M-133 0L-91 -13H98L137 0L92 12H-98Z', '#ff214b', ink, 4);
  poly(c, [-129, 0, -78, -7, 128, 0], milk);
  c.restore();
  star(c, -90 + 191 * mute, 83 - 188 * mute, 12 * mute);
}

export function collaboration(c, t, lean) {
  const hit = ease((t - 0.05) * 3.5);
  glow(c, 0, -12, 196, '#75ffca');
  rays(c, 0, -13, 308 * hit, 42, '#79ffbd8a', 0.23 * t);
  for (const s of [-1, 1]) {
    at(c, s * (176 * (1 - hit)), -12, s * 0.1, s, 1);
    path(
      c,
      'M321 -27L116 -20L84 -39L35 -47L6 -38L1 -18L8 10L18 43L64 58L129 49L328 140Z',
      grad(c, -40, 83, '#ffefb1', '#eb8742', '#833449'),
      ink,
      4,
    );
    path(c, 'M329 -40L140 -34L106 63L322 127Z', s === 1 ? '#0a536a' : '#902345', ink, 4);
    path(c, 'M123 -34L151 -31L123 62L95 61Z', milk, ink, 4);
    for (let j = 0; j < 4; j++) {
      at(c, 11 + 5 * j, -37 + 21 * j, 0.14);
      path(c, 'M-6 0Q-1 -10 16 -10L43 -7L51 5L27 13L0 12Z', grad(c, -9, 15, milk, '#d77043'), ink, 2);
      c.restore();
    }
    path(c, 'M104 -22L63 -49L30 -39L58 -23L79 -7', '#f7b571', ink, 3);
    c.restore();
  }
  star(c, 0, -12, 53 * hit);
  sparks(c, t, 28, '#93ffcc', lean);
}

export function switcheroo(c, t, lean) {
  const p = smooth((t - 0.09) * 1.47);
  for (const s of [-1, 1]) {
    const col = s === 1 ? '#40fff2' : '#ffbe59';
    at(c, 126 * s, -8, -0.2 * s, 1, 0.5 + 0.5 * ease(t * 6));
    glow(c, 0, 0, 102, col + '77');
    for (let j = 0; j < 5; j++)
      oval(c, 0, 0, 26 + 3 * j, 70 + j * 5, null, j === 1 ? milk : col, j === 0 ? 5 : 1);
    c.restore();
    const points = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      points.push(s * (126 - 252 * u), -8 + s * 51 * sin(u * PI));
    }
    poly(c, points, null, col + '99', 6);
    at(c, s * (126 - 252 * p), -8 + s * 51 * sin(p * PI), s * (PI * p + 0.23));
    path(c, 'M-11 48L-8 -56H8L11 48L0 61Z', grad(c, -60, 64, milk, col, ink), milk, 2);
    path(c, 'M-13 -56H13V-17H-13Z', col, ink, 2);
    path(c, 'M-6 -51V-24', null, milk, 3);
    star(c, 0, -42, 12);
    c.restore();
  }
}
