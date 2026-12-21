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
  unit,
  ease,
  smooth,
  sin,
  cos,
  PI,
  tau,
  noise,
  metal,
} from './ink.js';

// Invert the whole frame first. Grains then climb from the lower bulb into the upper one.
export function timeturner(c, t, lean) {
  const turn = smooth((t - 0.045) * 2.35),
    pour = smooth((t - 0.46) * 2);
  glow(c, 0, -12, 197, '#ffbb32b8');
  at(c, 0, -12, -3 * t);
  for (let i = 0; i < 60; i++) {
    c.rotate(PI / 30);
    poly(c, [0, 110, 0, i % 5 ? 116 : 130], null, i % 5 ? '#e09a56' : milk, i % 5 ? 1 : 4);
  }
  c.restore();
  at(c, 0, -13, -PI * turn - 0.16 * sin(PI * turn), 0.9 + 0.14 * sin(PI * t));
  for (const s of [-1, 1]) {
    at(c, 0, 0, 0, s, 1);
    path(c, 'M51 -87L63 -87L59 -13L65 0L59 13L63 87H51L55 10L48 0L55 -10Z', metal(c, -90, 86), ink, 2);
    star(c, 57, 0, 9);
    c.restore();
  }
  for (const s of [-1, 1]) {
    at(c, 0, 0, 0, 1, s);
    path(
      c,
      'M-48 -78C-52 -11 -7 -31 -5 1H5C8 -28 54 -19 48 -78Z',
      grad(c, -75, 0, '#ddf0ff', '#427a96', '#203456'),
      milk,
      2.5,
    );
    const fill = s < 0 ? pour : 1 - pour;
    const y = -76 + fill * 34;
    poly(
      c,
      [-44, -75, 44, -75, 40, y, 0, y + (s < 0 ? 10 : -4), -40, y],
      grad(c, -76, -31, '#b15116', gold, milk),
    );
    oval(c, 0, y, 40, 4, '#ffe17b');
    path(c, 'M-41 -72Q-45 -44 -21 -32L-31 -55L-32 -72Z', '#fffdeaab');
    path(c, 'M-70 -89L-62 -96H62L70 -89L67 -78H-67Z', metal(c, -96, -76), ink, 2);
    oval(c, 0, -84, 10, 8, '#007b97', gold, 3);
    star(c, 0, -86, 6);
    c.restore();
  }
  for (let i = 0; i < (lean ? 18 : 52); i++) {
    const y = ((t * 2 + noise(i)) % 1) * 103 - 52;
    oval(c, sin(i) * (0.9 + Math.abs(y) * 0.09), y, 1.7, 2.9, i % 2 ? gold : milk);
  }
  star(c, 0, 0, 11 + 9 * sin(PI * pour));
  c.restore();
  sparks(c, t, 42, gold, lean);
}

export function borrowed(c, t, lean) {
  const split = ease((t - 0.25) * 2.5);
  glow(c, 0, 0, 202, '#4ff5ec90');
  for (const s of [-1, 1]) {
    at(c, 38 * s * split, -10 + 14 * s * split, s * 0.23 * split);
    c.beginPath();
    c.rect(s < 0 ? -120 : 0, -110, 120, 220);
    c.clip();
    oval(c, 0, 0, 96, 96, metal(c, -96, 94), milk, 3);
    oval(c, 0, 0, 84, 84, s < 0 ? '#18263c' : '#812f24', ink, 2);
    for (let i = 0; i < 60; i++) {
      c.rotate(tau / 60);
      poly(c, [0, i % 5 ? 76 : 63, 0, 81], null, milk, i % 5 ? 1 : 4);
    }
    for (const k of [1, 2]) {
      at(c, 0, 0, s * t * k * 7);
      path(c, 'M-4 13L-2 -47L0 -60L4 -46L3 13Z', gold);
      c.restore();
    }
    oval(c, 0, 0, 8, 8, milk);
    c.restore();
  }
  for (let i = 0; i < 21; i++) {
    const x = sin(i * 13) * split * 53,
      y = 96 - ((t + noise(i)) % 1) * 220;
    poly(c, [x, y, x + 4, y - 14, x - 5, y - 7], i % 2 ? gold : milk);
  }
  at(c, 0, -6, 0, split);
  path(c, 'M-9 -31H9V-9H30V9H9V31H-9V9H-31V-9H-9Z', '#64fff5', milk, 2);
  c.restore();
  sparks(c, t, 24, '#f99869', lean);
}

export function roulette(c, t, lean, heads) {
  const flip = 7 * PI * smooth(t * 1.48);
  at(c, 0, 107, -t * 2.2);
  for (let i = 0; i < 32; i++) {
    c.rotate(tau / 32);
    poly(c, [0, 0, 230, -23, 230, 23], i % 2 ? '#c81c4c' : ink, gold, 0.7);
  }
  c.restore();
  const y = 4 - 44 * sin(PI * unit(t * 1.48));
  at(c, 0, y, -0.16 + 0.3 * t);
  glow(c, 0, 0, 157, '#ffe498b0');
  const tilt = Math.abs(cos(flip));
  for (let i = 9; i >= 0; i -= 3)
    oval(c, 0, i, 77, 76 * tilt + 1, i ? '#954422' : metal(c, -80, 73), gold, 2);
  at(c, 0, 0, 0, 1, tilt);
  oval(c, 0, 0, 64, 64, '#a4591e', milk, 2);
  oval(c, 0, 0, 55, 55, '#d98835', gold, 2);
  if (heads === false && t > 0.57)
    path(c, 'M-34 -25L-13 -35L0 -14L13 -35L34 -25L14 0L34 25L13 35L0 14L-13 35L-34 25L-14 0Z', ink);
  else path(c, 'M-40 -20L-18 -9L0 -37L18 -9L40 -20L29 20H-29ZM-27 26H27V33H-27Z', milk, '#924414', 2);
  c.restore();
  star(c, -51, -53 * tilt, 18);
  c.restore();
  sparks(c, t, 49, gold, lean);
}

export function ringstealer(c, t, lean) {
  const pull = ease((t - 0.1) * 1.9);
  glow(c, 0, 0, 156, '#ffa433');
  at(c, 0, 32 + 44 * (1 - pull), -0.18);
  path(
    c,
    'M-55 112L-53 34L-91 -5L-85 -27L-62 -17L-50 4L-60 -64L-43 -80L-29 -22L-24 -81L-8 -94L1 -25L10 -81L26 -85L25 -16L43 -62L57 -63L48 17L23 70L29 111Z',
    '#261632',
    gold,
    3,
  );
  path(c, 'M-50 45L-4 20L31 39L24 59L-21 85L-50 72Z', metal(c, 24, 79));
  path(c, 'M-38 58L-10 42L10 50L-14 65Z', '#8c3be5', milk, 2);
  c.restore();
  for (let i = 0; i < 5; i++) {
    const a = t * 5 + (i * tau) / 5,
      r = 1 - smooth((t - 0.19 - 0.04 * i) * 2);
    const x = cos(a) * 236 * r + (1 - r) * (i * 25 - 52);
    const y = sin(a) * 78 * r + (1 - r) * (-14 + Math.abs(i - 2) * 11);
    at(c, x, y, a * r - 0.19, 0.51 + r * 0.55);
    oval(c, 0, 0, 21, 8, null, '#9b471f', 11);
    oval(c, 0, 0, 21, 8, null, metal(c, -10, 8), 7);
    const gem = ['#60f4ff', '#ff6676', '#c5ff83', '#ffc438', '#b398ff'][i];
    poly(c, [-11, -11, -5, -19, 6, -19, 11, -11, 0, 0, -11, -11], gem, milk, 2);
    star(c, 5, -13, 8 + 4 * sin(t * 10 + i));
    c.restore();
  }
  sparks(c, t, 31, gold, lean);
}

export function shield(c, t, lean) {
  const slam = ease(t * 4);
  glow(c, 0, 8, 245, '#4fbeff');
  for (let i = 0; i < 3; i++) {
    const r = 95 + ((t * 1.35 + i * 0.33) % 1) * 182;
    oval(c, 0, 0, r, r * 0.83, null, '#9be9ff80', 2);
  }
  at(c, 0, -9, 0, 0.48 + 0.52 * slam);
  for (const side of [-1, 1]) {
    at(c, 0, 0, 0, side, 1);
    path(c, 'M0 -98L46 -78L96 -71Q97 51 0 104Z', metal(c, -96, 98), milk, 2);
    path(c, 'M0 -83L39 -67L82 -59Q81 40 0 89Z', grad(c, -78, 78, '#9ceaff', '#1546a1', '#112445'), ink, 3);
    path(c, 'M0 -81L27 -69L64 -24L45 28L0 85L19 19Z', '#87dcff85');
    for (let i = 0; i < 3; i++) {
      const u = unit((t - 0.09 * i) * 1.9),
        x = 63 + 190 * Math.abs(2 * u - 1);
      at(c, x, -43 + 31 * i + 0.12 * (x - 68), u < 0.5 ? 0 : PI);
      path(c, 'M0 0L34 -9L25 -2H126V2H25L34 9Z', milk);
      c.restore();
      star(c, 69, -43 + 31 * i, 25 * sin(PI * u) ** 9);
    }
    c.restore();
  }
  path(c, 'M0 -57L12 -16L49 -7L12 5L0 56L-12 5L-49 -7L-12 -16Z', gold, milk, 3);
  star(c, 0, -7, 25);
  c.restore();
}

export function anchor(c, t, lean) {
  const land = ease(t * 2.9);
  const y = 130 * (land - 1);
  for (let i = 0; i < 10; i++) {
    oval(c, 0, y - 80 - 19 * i, i % 2 ? 5 : 11, 17, null, gold, 4);
  }
  at(c, 0, y - 8, -0.2 + 0.2 * land);
  oval(c, 0, -77, 21, 21, '#122546', gold, 9);
  path(
    c,
    'M-10 -58H10L13 -35H55V-22H13L15 51Q59 50 69 13L47 17L89 -18L101 30L85 22Q73 74 17 81L0 100L-17 81Q-73 74 -85 22L-101 30L-89 -18L-47 17L-69 13Q-59 50 -15 51L-13 -22H-55V-35H-13Z',
    grad(c, -60, 90, milk, '#77cbf4', '#1e5076'),
    ink,
    5,
  );
  path(c, 'M0 -55V73L7 86L10 -55Z', milk);
  star(c, 0, -27, 16, gold);
  c.restore();
  for (let i = 0; i < 3; i++) {
    const p = [];
    for (let x = -350; x <= 350; x += 7) {
      const h =
        94 +
        i * 12 +
        12 * sin(x / 33 + t * (6 + i) + i) -
        68 * Math.exp(-(((Math.abs(x) - 160 * land) / 56) ** 2)) * land;
      p.push(x, h);
    }
    p.push(350, 150, -350, 150);
    poly(c, p, ['#1c507d', '#307fb7', '#112e59'][i], milk, 3);
  }
  for (let i = 0; i < (lean ? 15 : 37); i++) {
    const u = unit((t - 0.24) * 1.7),
      x = (noise(i) - 0.5) * 460 * u;
    oval(c, x, 100 - 4 * u * (1 - u) * (noise(i + 66) * 90 + 23), 3, 6, '#b5f6ff');
  }
}
