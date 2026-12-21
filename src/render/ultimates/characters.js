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
  unit,
  ease,
  smooth,
  sin,
  cos,
  PI,
  noise,
  metal,
} from './ink.js';

// Side profile of the puppeteer, with a separate figure hanging from soul threads.
export function telesoul(c, t, lean) {
  const reach = ease((t - 0.08) * 3.6);
  glow(c, -72, -25, 190, '#904bdf');
  at(c, -100 + 16 * reach, -11, 0, 1.15);
  path(
    c,
    'M-180 103L-45 46L-74 12L-44 -3L-92 -19L-70 -43L-161 -78L-53 -65L-112 -108L-19 -94L17 -116L14 -91Q75 -97 79 -20L45 41L62 95Z',
    ink,
    '#af76fc',
    2,
  );
  path(
    c,
    'M-12 -58L43 -71L59 -47L54 -24L70 -4L60 0L58 13L51 15L53 22L45 38L15 33L-36 6Z',
    grad(c, -57, 35, '#51296e', '#dea5d2', '#774585'),
  );
  path(c, 'M0 -57L60 -79L77 -32L49 -58L27 -28L39 -63L-14 -11L-1 -48L-78 -32Z', '#191131');
  path(c, 'M-42 -75L-89 -98L7 -75L-42 -49L-20 -71L-91 -57Z', '#593982');
  path(c, 'M10 -43L55 -30L52 -18L24 -13L-4 5L20 -21Z', ink);
  path(c, 'M13 -34L53 -28L40 -18L23 -21Z', '#ffeaff');
  oval(c, 40, -26, 7, 6, '#8a1dff', ink, 1.5);
  star(c, 41, -26, 6);
  path(c, 'M30 11L57 10L47 15Z', ink);
  path(c, 'M-172 111L-67 62L-75 10L0 32L72 51L97 108Z', '#2c174d', '#9759d2', 3);
  path(c, 'M-64 22L12 45L61 85L-12 60Z', '#7240a0');
  glow(c, 40, -26, 30, '#c871ffaa');
  star(c, 40, -26, 10 + reach * 7);
  c.restore();
  const x = 110 + 15 * sin(5 * t),
    y = 35 - 69 * reach;
  for (let i = -2; i <= 2; i++) {
    const tx = x + 35 * i,
      ty = y + (i ? 38 : 0);
    const p = [];
    for (let j = 0; j < 24; j++) {
      const u = (j / 23) * reach;
      p.push(
        -39 + (tx + 39) * u,
        -41 + (ty + 41) * u - 53 * sin(u * PI) + sin(u * 9 + t * 9 + i) * 8 * sin(u * PI),
      );
    }
    poly(c, p, null, '#c07bff75', 6);
    poly(c, p, null, milk, 1.3);
  }
  at(c, x, y);
  glow(c, 0, 40, 101, '#ad60ffba');
  oval(c, 0, 0, 13, 16, ink, '#d1abff', 2);
  path(c, 'M-13 16L0 13L14 17L27 49L11 58L20 119L3 82L-7 119L-18 68L-32 85Z', ink, '#dfaaff', 2);
  for (const k of [-1, 1]) {
    at(c, 0, 0, 0, k, 1);
    poly(c, [9, 19, 34, 58 - 26 * reach, 70, 38], null, '#eeccff', 14);
    poly(c, [9, 19, 34, 58 - 26 * reach, 70, 38], null, ink, 11);
    star(c, 70, 38, 8);
    c.restore();
  }
  c.restore();
  sparks(c, t, 28, '#d99aff', lean);
}

export function hypnosis(c, t, lean) {
  const rise = ease(t * 3.2);
  at(c, 0, 9 - 14 * rise);
  for (const side of [-1, 1]) {
    at(c, 0, 0, 0, side, 1);
    path(c, 'M-1 -116Q72 -121 82 -41L103 12L90 1L194 76L244 131H-1Z', '#28112e', '#f379be', 2);
    path(c, 'M0 -96L51 -61L41 -16L0 23Z', '#e88eb6');
    path(c, 'M0 -104L59 -71L77 9L51 -41L40 -34L37 -62L7 -41L11 -64L-1 -55Z', '#4d1c4c');
    path(c, 'M4 -110Q58 -120 81 -50L38 -91L32 -84Z', '#b74d94');
    path(c, 'M6 -36L43 -47L32 -27L12 -28Z', ink);
    path(c, 'M8 -33L37 -40L30 -30L13 -30Z', milk);
    oval(c, 22, -34, 5, 5, '#fb0d88');
    glow(c, 22, -34, 18, '#ff188f');
    star(c, 22, -34, 8);
    path(c, 'M0 -17L40 -11L79 -49L57 21L0 40Z', ink);
    path(c, 'M-1 -107L24 -97L-1 -75Z', gold);
    path(c, 'M39 -77L67 -46L94 -96L83 -17L117 -14L124 64L79 55L72 -28Z', '#822765');
    c.restore();
  }
  star(c, 0, -89, 11);
  at(c, 0, 62 - 27 * rise, 0, 0.6 + 0.43 * rise);
  glow(c, 0, 0, 118, '#fa259e');
  oval(c, 0, 0, 59, 59, sun(c, -17, -20, 81, '#ffa9ea', '#bb1686', '#340f5e', '#ff7ecf'), '#ffe4f5', 3);
  const p = [];
  for (let j = 0; j < 125; j++) {
    const a = j * 0.2 - 10 * t,
      r = 0.395 * j;
    p.push(cos(a) * r, sin(a) * r);
  }
  poly(c, p, null, '#ffecfa', 3);
  star(c, 0, 0, 19);
  path(c, 'M-49 -12Q-42 -56 7 -52Q-30 -42 -49 -12Z', milk);
  c.restore();
  for (const side of [-1, 1]) {
    at(c, (1 - rise) * side * 58, 0, 0, side, 1);
    path(
      c,
      'M196 70L120 35L86 13L55 -1L64 12L96 31L61 22L41 36L66 32L94 45L50 48L42 59L81 55L52 70L64 73L108 64L157 104Z',
      '#ffbbcf',
      '#431440',
      3,
    );
    path(c, 'M191 55L129 28L108 72L164 129H280Z', ink, gold, 3);
    oval(c, 110, 46, 8, 9, '#ff4d9d', gold, 2);
    c.restore();
  }
  c.restore();
  sparks(c, t, 36, '#ff74b6', lean);
}

// An old stage mesmerist swings a heavy brass watch in front of the audience.
export function sleeper(c, t, lean) {
  const swing = 0.83 * cos(t * 9.5);
  oval(c, 87, -17, 96, 96, '#e2c4ff');
  oval(c, 113, -34, 90, 90, '#342259');
  sparks(c, t * 0.4, 35, '#fff2ab', lean);
  at(c, -92, 0, 0.09);
  path(c, 'M-172 138L-90 48L-38 27L-46 -58L47 -57L34 17L11 33L76 54L109 142Z', ink, '#cdbfff', 2);
  path(c, 'M-33 20L11 32L38 15L8 100Z', milk);
  path(c, 'M-27 20L1 34L30 24L25 51L3 42L-18 57Z', '#9958c8', ink, 3);
  path(c, 'M-78 47L-30 28L2 109L-56 72L-46 55Z', '#55378a');
  path(c, 'M-33 -19Q8 31 37 -12Q9 21 -33 -19Z', milk);
  path(c, 'M-44 -51L-60 -116H55L41 -51Z', grad(c, -112, -51, '#332354', ink), '#d4a0ff', 2);
  path(c, 'M-53 -79L50 -75L41 -55L-48 -56Z', '#b372e7');
  oval(c, 0, -53, 97, 10, ink, '#d4a0ff', 2);
  c.restore();
  path(
    c,
    'M365 -60L95 -99L63 -111L15 -100L-6 -77L1 -66L12 -75L16 -56L31 -71L54 -61L90 -64L256 -13Z',
    ink,
    '#d9abff',
    2,
  );
  path(c, 'M107 -93L61 -108L20 -98L1 -75L16 -85L37 -87L21 -66L35 -74L60 -65L97 -63Z', milk);
  at(c, 15, -80, swing);
  poly(c, [0, 0, 0, 116], null, gold, 3);
  for (let i = 1; i < 12; i++) oval(c, 0, i * 9, 2, 3, null, milk, 1);
  at(c, 0, 130, -swing * 0.3, 1 + 0.22 * cos(swing * 3));
  glow(c, 0, 0, 73, '#ffc664bd');
  oval(c, 0, 0, 35, 35, metal(c, -33, 35), milk, 2);
  oval(c, 0, 0, 28, 28, '#622858', gold, 3);
  for (let i = 0; i < 12; i++) {
    c.rotate(PI / 6);
    poly(c, [0, 21, 0, 26], null, milk, 2);
  }
  star(c, 0, 0, 16, gold, t * 3);
  star(c, 19, -25, 9);
  c.restore();
  c.restore();
}

export function invisible(c, t, lean) {
  const lift = ease(t * 1.45),
    fade = smooth((t - 0.38) * 1.63);
  oval(c, 0, 76, 104 - 81 * fade, 15, null, '#a1ffee', 2);
  glow(c, 0, 19, 118, '#6affed70');
  for (let i = -4; i <= 4; i++) {
    at(c, i * 66, 39 + 17 * sin(i), sin(i * 5) * 0.2);
    path(c, 'M-20 70L-13 -13Q0 -31 13 -13L20 70Z', '#0e1d36', '#628da0', 2);
    path(c, 'M0 -7V27M-9 4H9', null, '#7389a3', 4);
    c.restore();
  }
  at(c, 17 * sin(t * 4), 43 - 72 * lift, 0.17 * sin(7 * t), 1 + 0.15 * lift);
  c.globalAlpha *= 1 - fade;
  glow(c, 0, 0, 119, '#92ffffa0');
  path(
    c,
    'M-112 73Q-62 60 -59 -8Q-56 -75 0 -73Q57 -69 60 -13Q58 59 102 72Q64 74 44 44Q24 72 50 97Q6 86 -5 53Q-27 66 -35 93Q-62 81 -57 44Q-70 72 -112 73Z',
    grad(c, -70, 90, milk, '#81fff0', '#89ffe022'),
    milk,
    3,
  );
  path(c, 'M-42 -14Q-30 -69 0 -60Q38 -55 41 -14L27 23L0 40L-33 19Z', '#16334d');
  path(c, 'M-24 1L-7 9L-8 -4L-27 -14ZM24 1L7 9L8 -4L27 -14Z', '#95fff3');
  c.restore();
  for (let i = 0; i < (lean ? 19 : 54); i++) {
    const u = unit(t * 1.8 - noise(i) * 0.77);
    star(c, (noise(i + 12) - 0.5) * (108 + u * 278), 65 - 175 * u, 8 * sin(PI * u), '#abfffc', u);
  }
}

export function headstealer(c, t, lean) {
  const dash = ease((t - 0.13) * 3.7);
  oval(c, 64, -24, 99, 99, '#e74252');
  at(c, -200 + 225 * ease(t * 3), -13, -0.16);
  path(c, 'M-35 22Q-93 -57 -165 -30L-298 -80L-205 -19L-264 -19Q-193 48 -131 1L-38 52Z', '#b62541');
  path(c, 'M-138 124L-65 33Q-98 -80 0 -91Q94 -68 56 18L152 125Z', ink, '#ff8796', 3);
  path(c, 'M-64 -4Q-49 -107 42 -62L-3 -52L-28 -29L-15 -30Z', '#4a1a35');
  path(c, 'M-43 -29L3 -9L57 -31L40 17L3 34L-32 16Z', '#efdfd1');
  path(c, 'M-48 -12L-5 4L-9 -9L3 0L13 -11L13 4L53 -18L32 45L5 61L-30 40Z', ink);
  path(c, 'M-60 14L-4 44L64 13L57 46L-14 76L-67 50Z', '#c32544');
  c.restore();
  for (let i = -2; i <= 2; i++) {
    const x = i * 77,
      u = ease((t - 0.19 - 0.035 * i) * 2.8);
    at(c, x, 76, i * 0.12);
    path(c, 'M-9 40V-28L0 -45L9 -28V40Z', '#9b99cd', ink, 2);
    at(c, -x * 0.57 * u, -35 - (86 + 28 * cos(i)) * u, u * (i + 4));
    path(
      c,
      'M-14 21V-18Q-14 -27 0 -27Q14 -27 14 -18V21ZM14 -16H19V15H16Z',
      grad(c, -27, 21, '#ffbdb5', '#b90d3b', '#56132d'),
      milk,
      2,
    );
    path(c, 'M-8 5V-19', null, milk, 3);
    c.restore();
    c.restore();
  }
  at(c, 0, 0, -0.28);
  poly(c, [-320, 20, 643 * dash - 320, 13, 643 * dash - 320, 28], milk);
  star(c, 643 * dash - 320, 19, 26);
  c.restore();
  sparks(c, t, 31, '#ff6474', lean);
}
