// Hand-cut silhouettes in panel coordinates. Each sequence owns its poses,
// timing and palette. No references to a match or the simulation clock.
import {
  at,
  path,
  poly,
  oval,
  ease,
  smooth,
  ink,
  milk,
  gold,
  grad,
  glow,
  nib,
  glint,
  noise,
  twins,
  star,
  ridge,
  sin,
  cos,
  tau,
  wind,
} from './ink.js';

export function phoenix(c, t, lean) {
  const rise = ease((t - 0.18) * 3.9),
    open = smooth((t - 0.19) * 4.3);
  ridge(c, 0, 120, 0.95, '#5f142b');
  at(c, 0, 117 - 135 * rise + 5 * sin(t * 12), 0, 0.75 + 0.25 * rise);
  glow(c, 0, 0, 140, '#ff9c25');
  twins(c, () => {
    at(c, 0, 18, -1.45 * (1 - open) + 0.15 * sin((t - 0.43) * 13));
    for (let i = 0; i < 6; i++) {
      at(c, 5, i * 5, i * 0.145, 1 - i * 0.063);
      path(
        c,
        'M-4 12Q44 -48 95 -46L78 -52Q134 -62 171 -122Q156 -58 108 -27Q144 -40 154 -54Q101 1 4 24Z',
        grad(c, -106, 15, milk, gold, '#f22f16', '#8e1832'),
        '#6e1923',
        1.5,
      );
      nib(c, 10, 11, 134, -65, 6, '#fff093', -19);
      c.restore();
    }
    c.restore();
    path(c, 'M0 92Q-12 59 -51 42Q-22 44 -23 9L-42 -11Q-5 -5 0 15', '#fc4717');
  });
  path(
    c,
    'M0 107Q2 64 -18 27Q-26 5 -8 -12L-27 -50L-10 -37L-11 -64L5 -44L13 -55L11 -36Q29 -33 28 -18L14 -21Q0 -10 15 12Q23 40 0 107Z',
    gold,
    ink,
    2,
  );
  path(c, 'M-10 -28L11 -31L4 -23ZM-11 1Q-3 24 12 9L0 69Z', milk);
  glint(c, 6, -28, 21);
  c.restore();
  for (let i = 0; i < (lean ? 9 : 22); i++) {
    const u = (t + noise(i)) % 1;
    nib(c, 360 * noise(i + 21) - 180, 151 - u * 283, 365 * noise(i + 21) - 172, 126 - u * 283, 3, gold, 6);
  }
}

export function infinity(c, t, lean) {
  const halt = 1 - (1 - Math.min(1, t / 0.55)) ** 4;
  at(c, 0, 0, -0.13);
  // Fold a perspective corridor around a volley arrested in mid-flight.
  twins(c, () => {
    for (let i = 0; i < (lean ? 6 : 12); i++) {
      const x = 24 + ((i + 1) * 1.4) ** 2;
      nib(c, x, -200, x, 200, 2.7, '#a6caff9c', -x * 0.52);
    }
    for (let i = 0; i < 3; i++) {
      const x = 37 + (1 - halt) * (340 + i * 91) + i * 33;
      at(c, x, (i - 1) * 65, 0.1 * i);
      path(c, 'M0 0L49 -14L39 -4L178 -3L178 3L39 4L49 14Z', '#bddaff', ink, 2);
      path(c, 'M0 0L40 0L49 14Z', '#5764bc');
      glint(c, 0, 0, 26 * halt);
      c.restore();
    }
  });
  at(c, 0, 0, 0, 0.58 + 0.42 * halt);
  const knot = 'M0 0C-127 -175 -127 175 0 0S127 175 0 0Z';
  path(c, knot, null, ink, 27);
  path(c, knot, null, '#37d6ff', 17);
  path(c, knot, null, milk, 5);
  for (let i = 0; i < 4; i++) {
    const a = t * 6 + (i * tau) / 4;
    star(c, 95 * sin(a), 50 * sin(2 * a), 9, milk, a);
  }
  c.restore();
  c.restore();
}

export function rewind(c, t, lean) {
  const u = smooth((t - 0.16) * 1.53);
  // Reverse a strip of exposed film through a pair of ratcheting spools.
  for (const sign of [-1, 1]) {
    at(c, sign * 94, -36, sign * 0.3 - u * 8);
    oval(c, 0, 0, 83, 83, '#6c344f', ink, 5);
    oval(c, 0, 0, 78, 78, '#ebc591', '#fff7dc', 2);
    for (let i = 0; i < 6; i++) {
      c.rotate(tau / 6);
      oval(c, 0, 48, 19, 22, ink, '#aa6e5c', 3);
    }
    oval(c, 0, 0, 16, 16, ink, milk, 3);
    c.restore();
  }
  at(c, 0, 15, -0.13);
  poly(c, [-420, -48, 420, -48, 420, 48, -420, 48], ink);
  for (let i = -5; i <= 5; i++) {
    at(c, 101 * i - ((u * 404) % 101), 0);
    for (const s of [-1, 1])
      for (let j = 0; j < 6; j++) {
        c.fillStyle = milk;
        c.fillRect(j * 16 - 45, s * 40 - 3, 8, 6);
      }
    c.fillStyle = '#c17678';
    c.fillRect(-48, -31, 96, 62);
    at(c, 0, 0, -0.46);
    path(c, 'M-37 -5H24L37 0L24 5H-37Z', milk, ink, 2);
    c.restore();
    c.restore();
  }
  c.restore();
  for (const x of [-63, 1]) {
    at(c, x, -2, 0, 0.6 + 0.5 * ease(t * 2));
    path(c, 'M0 0L58 -45V45Z', '#ffdf86', ink, 5);
    c.restore();
  }
  glint(c, 2, -47, 105 * sin(Math.PI * u));
}

export function puppet(c, t) {
  const pull = smooth((t - 0.2) * 5),
    tug = sin((t - 0.38) * 10) * pull;
  at(c, 0, -83 + 27 * (1 - pull), 0.29 * tug);
  path(
    c,
    'M-139 -21L-6 -6L127 -21L145 -10L25 6L77 16L67 27L0 14L-93 26L-111 14L-36 4L-142 -4Z',
    '#e6b579',
    ink,
    4,
  );
  nib(c, -126, -16, 4, 1, 2, milk);
  c.restore();
  at(c, 0, 21 + 44 * (1 - pull), -0.34 * tug);
  twins(c, (sign) => {
    const y = -5 + sign * tug * 43;
    nib(c, 116, -116, 81, y, 1.8, '#ffa5ac');
    poly(c, [9, 3, 43, 18, 81, y], null, ink, 16);
    poly(c, [9, 1, 43, 15, 81, y], null, '#b37564', 9);
    oval(c, 43, 15, 7, 7, gold, ink, 2);
    oval(c, 81, y, 9, 9, milk, ink, 2);
    poly(c, [7, 32, 27, 61, 39 + sign * tug * 21, 97], null, ink, 15);
  });
  path(c, 'M-21 0Q0 -7 21 0L11 38L-14 38Z', '#ae1c47', ink, 4);
  nib(c, 0, -150, 0, -29, 2, milk);
  path(c, 'M-27 -46Q0 -33 27 -46L21 -10L0 4L-21 -10Z', milk, ink, 3);
  path(c, 'M-20 -31L-3 -23L-7 -18ZM20 -31L3 -23L7 -18Z', ink);
  c.restore();
}

export function zero(c, t, lean) {
  const lift = ease((t - 0.11) * 3.4);
  for (let i = 0; i < (lean ? 14 : 42); i++)
    star(c, noise(i) * 490 - 245, noise(i + 76) * 269 - 140, 1 + noise(i + 10) * 3);
  at(c, -64, -22, -0.4);
  oval(c, 0, 0, 67, 67, grad(c, -68, 63, '#fbf8b1', '#62d4bc', '#24478c'), ink, 3);
  path(c, 'M-66 3Q-178 25 -38 19Q153 14 68 0Q215 21 -24 33Q-187 38 -66 3', '#ccf9df', ink, 2);
  c.restore();
  for (let i = 0; i < 9; i++) {
    const z = noise(i) * 0.8 + 0.35;
    at(c, i * 49 - 185, 154 - lift * (76 + noise(i + 26) * 140) - t * 63, z * t * 5, z);
    path(c, 'M-23 5L-11 -16L14 -19L25 7L7 22Z', '#41618c', ink, 3);
    path(c, 'M-23 5L-11 -16L14 -19L2 3Z', '#9de8cd');
    c.restore();
  }
  at(c, 35, 132 - 140 * lift + sin(t * 7) * 8, -1.52 + 2.4 * t, 1.1);
  path(c, 'M-96 -12H72L99 0L72 12H-96Z', grad(c, -12, 12, '#73b2a9', milk, '#5888a4'), ink, 3);
  path(c, 'M-97 -14H-29V14H-97ZM-94 -21H-9V-16H-94Z', '#34558d', ink, 2);
  glint(c, 76, -4, 32);
  c.restore();
}

export function reaper(c, t) {
  const strike = smooth((t - 0.33) * 4);
  glow(c, 0, -20, 154, '#b6de90');
  at(c, -66, 12 - 16 * strike, -0.16);
  path(c, 'M-99 154Q-48 67 -64 14Q-63 -99 11 -102Q52 -81 56 -9L112 153Z', ink, '#a1eb96', 3);
  path(c, 'M-47 -5Q-13 -124 35 -19L23 0L16 29H-27L-32 6Z', '#e1dfc1');
  path(c, 'M-40 -24L-8 -12Q-36 11 -40 -24M27 -25L0 -12Q26 9 27 -25M-4 -6L-12 6H1Z', ink);
  for (let i = -2; i < 3; i++) nib(c, i * 7 - 4, 16, i * 7 - 4, 33, 2, ink);
  c.restore();
  at(c, 47, 41, 0.15 - 0.33 * strike);
  path(c, 'M-47 -64H45L50 49L32 58L20 49L-40 64Z', '#f9e0aa', ink, 3);
  for (let i = 0; i < 6; i++) nib(c, -31, -47 + 10 * i, 30 - noise(i) * 23, -46 + 10 * i, 3, '#683440');
  oval(c, 4, 27, 17 * strike, 17 * strike, '#ae1c38');
  star(c, 4, 27, 13 * strike);
  c.restore();
  at(c, 133, 128, -0.93 + 1.03 * strike);
  path(c, 'M-5 40L-9 -224H6L5 40Z', '#97604a', ink, 4);
  path(
    c,
    'M19 -209Q-118 -269 -254 -106Q-128 -211 20 -186Z',
    grad(c, -221, -173, '#384067', '#94ebab', milk),
    ink,
    3,
  );
  glint(c, -127, -195, 56 * strike);
  c.restore();
}

export function gates(c, t, lean) {
  wind(c, t, lean ? 7 : 20, '#ffef976e', -0.24);
  for (let i = 0; i < 8; i++) {
    const u = smooth((t - i * 0.065) * 5);
    at(c, 0, 100, 0, 0.19 + i * 0.145);
    path(c, 'M-117 44V-167H-94V44ZM117 44V-167H94V44Z', u > 0.5 ? '#e94114' : ink, ink, 3);
    path(
      c,
      'M-150 -189Q-73 -172 0 -177Q87 -171 150 -189L142 -167L0 -157L-144 -169ZM-136 -142H136V-130H-136Z',
      u > 0.5 ? gold : '#7b2133',
      ink,
      3,
    );
    twins(c, () => {
      at(c, 93, 0, 0, 0.99 - 0.95 * u, 1);
      path(c, 'M0 0H-92V-130H0Z', '#a62724', ink, 3);
      path(c, 'M-85 0V-128H-79V0Z', gold);
      c.restore();
    });
    c.restore();
  }
  const blast = ease((t - 0.59) * 5);
  twins(c, () => {
    at(c, 0, 87, 0, blast, blast);
    path(c, 'M0 41Q-63 -3 -120 -168L-38 -69L-64 -212L-11 -128L0 -241Z', '#ffb727');
    path(c, 'M0 41L-68 -98L-21 -52L0 -174Z', milk);
    c.restore();
  });
  glint(c, 0, 32, 160 * blast);
}

export function exchange(c, t) {
  const u = smooth((t - 0.07) * 1.23);
  for (const s of [-1, 1]) {
    const a = u * Math.PI + (s < 0 ? Math.PI : 0);
    const col = s < 0 ? '#7dfddd' : '#ff87bd';
    at(c, 112 * cos(a), 51 * sin(a), a + 1.57);
    glow(c, 0, 0, 89, col);
    path(c, 'M23 22Q-15 78 -111 12Q-54 38 -22 6Q-6 -59 30 -14Q48 14 23 22Z', col, ink, 3);
    path(c, 'M22 0Q23 31 -48 32Q-10 24 -7 2Q1 -26 22 0Z', milk);
    star(c, 2, -3, 13, ink);
    c.restore();
  }
  const x = 130 * (1 - ease(t * 3));
  twins(c, () => {
    at(c, x, 0);
    path(
      c,
      'M235 61L128 44L75 52L36 37L30 30L66 34L86 27L39 16L19 23L8 20L35 1L94 7L138 26L223 15Z',
      '#271537',
      '#ffe6ad',
      2,
    );
    nib(c, 39, 6, 103, 15, 3, '#a578a3');
    c.restore();
  });
  glint(c, 0, 16, 106 * sin(Math.PI * u));
}

export function erasure(c, t, lean) {
  const x = -163 + 363 * smooth((t - 0.26) * 1.96);
  at(c, 0, 0, -0.09);
  for (let i = -1; i <= 1; i++) {
    at(c, i * 90, 0, i * 0.1);
    path(c, 'M-45 -74H40V76H-44Z', '#bfd7df', ink, 3);
    path(
      c,
      'M-31 13Q-36 -37 -12 -51Q10 -64 24 -42L22 -23L32 -9L21 -6L16 9H3V23L31 38V48H-34V29L-19 16Z',
      ink,
    );
    for (let j = 0; j < 3; j++) nib(c, -32, 54 + j * 6, 23 - j * 5, 54 + j * 6, 3, ink);
    c.restore();
  }
  c.fillStyle = '#20364f';
  c.fillRect(-240, -110, x + 240, 220);
  for (let i = 0; i < (lean ? 13 : 41); i++) {
    const u = noise(i),
      y = noise(i + 33) * 191 - 93;
    at(c, x - 155 * u, y + sin(i + t * 9) * 16, u * 4, 1.3 - u);
    poly(c, [-8, -3, 1, -5, 8, 1, -4, 5], i % 2 ? '#eafaff' : '#85a9c9');
    c.restore();
  }
  nib(c, x - 13, -119, x + 7, 120, 13, milk, 9);
  glint(c, x, 12, 62);
  c.restore();
}
