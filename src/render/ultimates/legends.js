import {
  at,
  ink,
  milk,
  gold,
  path,
  ease,
  sin,
  noise,
  cloud,
  ridge,
  wind,
  nib,
  twins,
  glint,
  unit,
  star,
} from './ink.js';

// Fold the horizon at the two rents. Clip the travelling pen to the gap
// so the tail entering the right edge and the tip leaving the left coexist.
export function dimension(c, t, lean) {
  const r = ease(t * 4.6);
  ridge(c, 0, 72, 1.25, '#252744');
  twins(c, (s) => {
    at(c, 128, 0, 0, r, 1);
    path(c, 'M0 -165L30 -100L16 -58L39 9L0 149L11 71L-14 92L-5 21L-17 -83Z', ink, '#83faff', 3);
    c.save();
    c.beginPath();
    c.rect(26, -137, 256, 274);
    c.clip();
    ridge(c, 45, -52, -1, '#8b719f');
    c.restore();
    for (let i = 0; i < 7; i++) {
      at(c, noise(i) * 53, 233 * ((noise(i + 91) + t * 0.48) % 1) - 121, i + t);
      path(c, 'M-4 2L-7 -12L9 9Z', i % 2 ? '#e0cbff' : '#87efff');
      c.restore();
    }
    c.restore();
  });
  c.save();
  c.beginPath();
  c.rect(-128, -149, 256, 298);
  c.clip();
  wind(c, 2 * t, lean ? 6 : 14, '#a2e7ff77');
  for (const k of [0, 1]) {
    const x = 256 * (t - 0.5) * 1.85 + 128 - k * 256;
    at(c, x, 0, -0.08, 1.22);
    path(c, 'M-72 -8H45L72 0L45 8H-72Z', milk, ink, 3);
    path(c, 'M-70 -8H-26V8H-70ZM12 -8H48L59 0H12Z', '#52cfe7');
    nib(c, -176, 1, -34, 0, 3, milk);
    c.restore();
  }
  c.restore();
  twins(c, () => glint(c, 128, 0, 75 * unit(1 - Math.abs(t - 0.5) * 5)));
}
export function pandora(c, t, lean, heads, weak) {
  if (heads === 'cataclysm') {
    const pulse = ease((t - 0.2) * 2.7);
    c.save();
    c.fillStyle = '#10051b';
    c.fillRect(-260, -180, 520, 360);
    for (let i = 0; i < 7; i++) {
      const a = (i * 2 * Math.PI) / 7 + t * 0.4;
      const r = 110 * (1 - pulse);
      at(c, Math.cos(a) * r, Math.sin(a) * r, a);
      path(c, 'M-22 -4H22V4H-22Z', '#ee637b');
      c.restore();
    }
    for (let i = 0; i < (lean ? 8 : 24); i++) {
      const a = (i * Math.PI) / 12;
      at(c, 0, 0, a);
      nib(c, 15, 0, 30 + 210 * pulse, 0, 2 + 5 * pulse, '#ffdb9a');
      c.restore();
    }
    star(c, 0, 0, 18 + 75 * pulse, '#fff4da', t);
    c.font = 'bold 20px system-ui';
    c.fillStyle = '#fff4da';
    c.textAlign = 'center';
    c.fillText('CATACLYSM', 0, 122);
    c.restore();
    return;
  }
  const open = ease((t - 0.29) * 5),
    release = ease((t - 0.37) * 3.8);
  cloud(c, 129 - 72 * t, -30, 1.08, '#672645');
  cloud(c, -135 + t * 67, 37, 0.77, '#411630');
  at(c, 0, 26 - 4 * open);
  at(c, 0, 0, 0, 1, 1 - open * 1.47);
  path(c, 'M-87 0V-21Q-39 -66 87 -29V0Z', '#7c2145', gold, 4);
  path(c, 'M-72 -3V-23Q-2 -57 73 -24V-5Z', ink, gold, 2);
  c.restore();
  twins(c, () => {
    at(c, 0, 0, 0, open, open);
    path(c, 'M0 0Q-3 -122 156 -128Q81 -114 21 -6Q82 -79 192 -75Q76 -59 70 0Z', '#ffab46');
    path(c, 'M7 0L14 -162L23 -86L106 -146L41 0Z', '#ffefab');
    c.restore();
  });
  for (let i = 0; i < (weak ? 1 : 2); i++) {
    at(
      c,
      (weak ? 0 : i ? 48 : -48) * release,
      -release * 74 + 4 * sin(12 * t + i),
      release * (weak ? 0 : i ? 0.31 : -0.31),
      0.34 + 0.65 * release,
    );
    const col = i ? '#24557b' : '#6b296c';
    path(c, 'M-29 -41H29V41H-29Z', col, milk, 3);
    path(c, 'M-23 -35H23V35H-23ZM-23 0L0 -34L23 0L0 34Z', null, gold, 1.7);
    star(c, 0, 0, 18, milk, t);
    c.restore();
  }
  path(c, 'M-91 -1H91L78 76H-78Z', '#872641', ink, 4);
  path(c, 'M-91 -1H91L89 8H-89ZM-74 11L-61 13L-52 69H-69ZM74 11L61 13L52 69H69Z', gold);
  path(c, 'M-25 8L0 -6L25 8L16 33L0 45L-17 33Z', gold, ink, 2);
  path(c, 'M-4 18Q-11 6 0 6Q12 8 4 18L7 28H-7Z', ink);
  glint(c, 0, 4, 70 * open);
  c.restore();
}
// A lacquer oni mask lunges out of an ascending brush fire.
export function berserker(c, t, lean) {
  const roar = ease((t - 0.36) * 5);
  for (let i = -4; i <= 4; i++) {
    at(c, i * 58, 142, 0.38 * sin(t * 13 + i), 0.82, 0.78 + 0.24 * roar + 0.33 * sin(i * 12 + t * 16));
    path(
      c,
      'M-61 0Q-63 -74 -17 -119Q-36 -84 -6 -88Q31 -128 -6 -228Q77 -171 34 -78L91 -132L51 0Z',
      i % 2 ? '#ec4f23' : '#fd962e',
    );
    c.restore();
  }
  at(c, -11 + 6 * roar, -2, 0.19 - 0.26 * roar, 0.69 + 0.36 * roar);
  twins(c, () => {
    path(c, 'M0 -78L35 -74L57 -56L74 -20L58 39L31 57L0 51Z', '#9d2a2b', ink, 4);
    path(c, 'M32 -47Q107 -64 102 -119Q124 -50 50 -19Z', '#fbc664', ink, 4);
    path(c, 'M57 -34L99 -78L76 -44L100 -68L51 -24Z', '#9f4623');
    path(c, 'M-1 -72L28 -61L12 -34L56 -22L66 -11L25 -18L0 -3Z', '#f4602e');
    path(c, 'M0 -2L25 -19L71 -16L53 4L19 16L12 8L0 10Z M19 18L56 8L44 29L63 20L32 53L0 42Z', ink);
    path(c, 'M9 0L58 -12L47 -2L22 6Z', milk);
    at(c, 0, 30 + roar * 18);
    path(c, 'M0 2L42 -10L29 33L0 53Z', ink);
    path(c, 'M0 31L14 34L32 18L19 41L0 49Z', '#f25130');
    path(c, 'M8 27L31 -7L25 23Z', gold);
    c.restore();
    path(c, 'M6 20L24 23L18 47ZM33 16L43 12L32 38Z', milk);
    glint(c, 32, -3, 53 * roar);
  });
  c.restore();
}
