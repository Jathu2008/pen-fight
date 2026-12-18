import { pick } from '../runtime.js';
import { CELL, COLS, OPEN, ROWS, surfaces } from '../data/desks.js';

function randomStream(seed) {
  let x = seed | 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) | 0;
    return (x >>> 0) / 4294967296;
  };
}
function makeSurface(profile = pick(surfaces), seed = Math.floor(Math.random() * 4294967296)) {
  const rng = randomStream(seed),
    range = (a, b) => a + (b - a) * rng();
  const mu = 0.82 * range(...profile.mu),
    grain = profile.grain * range(0.78, 1.21),
    kind = profile.kind;
  const features = [],
    count = Math.floor(range(profile.count[0], profile.count[1] + 1));
  const add = (x, y, rx, ry, angle, height, drag, style) =>
    features.push({
      x,
      y,
      rx,
      ry,
      angle,
      height,
      drag,
      style,
      c: Math.cos(angle),
      s: Math.sin(angle),
    });
  for (let i = 0; i < count; i++) {
    const x = range(55, OPEN.w - 55),
      y = range(46, OPEN.h - 46),
      h = range(...profile.height),
      a = range(-0.45, 0.45);
    if (kind === 'rain') {
      const w = range(18, 36);
      add(x, y, w, w * 0.84, a, h, -0.31, 'bead');
    } else if (kind === 'formica') {
      const r = range(25, 41);
      add(x, y, r, r, a, h, range(0.42, 1.15), 'ring');
    } else if (kind === 'worn' && i % 3 === 0)
      add(x, y, range(44, 74), range(21, 34), a, 0.08, -0.42, 'polish');
    else if (kind === 'glass') add(x, y, range(44, 70), range(21, 39), a, h, 0.26, 'smudge');
    else if (kind === 'lab')
      add(x, y, range(35, 65), range(23, 42), a, h, i % 2 ? 0.64 : -0.32, i % 2 ? 'scuff' : 'polish');
    else if (kind === 'exam' || kind === 'mat')
      add(x, y, range(25, 68), range(6, 11), range(-1.45, 1.45), -h, 0.28, 'cut');
    else
      add(x, y, range(21, 46), range(9, 18), a, h, range(0.18, 0.62), kind === 'worn' ? 'chip' : 'knot');
  }
  if (kind === 'worn') add(OPEN.w / 2, 320, 2500, 5, 0, 0.8, 0.27, 'seam');
  if (kind === 'planks')
    for (let y = 110; y < OPEN.h; y += 110)
      add(OPEN.w / 2, y, 2500, 8, 0, range(0.65, 1.35), 0.31, 'seam');
  for (const f of features) {
    f.drag *= f.style === 'polish' ? 1.65 : f.style === 'ring' ? 2.7 : 2.2;
    f.ry *= f.style === 'cut' || f.style === 'seam' ? 1.45 : 1.15;
    if (f.style !== 'seam') f.rx *= 1.15;
    if (f.style === 'ring') f.ry = f.rx;
    f.height *= 1.4;
  }
  const friction = new Float32Array(ROWS * COLS),
    sx = new Float32Array(friction.length),
    sy = new Float32Array(friction.length);
  // Bake the same relief shown on the board. Each compact hill has height
  // h(1-r²)² and zero slope at its rim. Gradients give downslope acceleration.
  for (let j = 0; j < ROWS; j++)
    for (let i = 0; i < COLS; i++) {
      const k = j * COLS + i,
        x = i * CELL,
        y = j * CELL;
      let drag = 1 + grain * 0.16 * Math.sin(y * 0.27 + x * 0.004);
      for (const f of features) {
        const dx = x - f.x,
          dy = y - f.y;
        if (Math.abs(dx) > f.rx + f.ry || Math.abs(dy) > f.rx + f.ry) continue;
        const u = (dx * f.c + dy * f.s) / f.rx,
          v = (dy * f.c - dx * f.s) / f.ry;
        const r2 = u * u + v * v;
        if (r2 >= 1) continue;
        const w = 1 - r2,
          du = (4 * f.height * w * u) / f.rx,
          dv = (4 * f.height * w * v) / f.ry;
        sx[k] += du * f.c - dv * f.s;
        sy[k] += du * f.s + dv * f.c;
        drag +=
          f.drag *
          (f.style === 'ring' ? 0.45 * w + 0.55 * Math.exp(-((r2 - 0.79) ** 2) / 0.022) : w * w);
      }
      friction[k] = mu * Math.min(3.3, Math.max(0.3, drag));
      // Keep the downslope force below static grip, including on uncapped barrels.
      const cap = 0.12 * friction[k],
        slope = Math.hypot(sx[k], sy[k]);
      if (slope > cap) {
        sx[k] *= cap / slope;
        sy[k] *= cap / slope;
      }
    }
  const grip =
    mu < 0.15
      ? 'Very slick'
      : mu < 0.23
        ? 'Slick'
        : mu < 0.31
          ? 'Medium'
          : mu < 0.42
            ? 'Grippy'
            : 'Very grippy';
  return { ...profile, mu, grain, features, friction, sx, sy, seed, grip };
}
function lookup(field, k, x, y) {
  return (
    (field[k] * (1 - x) + field[k + 1] * x) * (1 - y) +
    (field[k + COLS] * (1 - x) + field[k + COLS + 1] * x) * y
  );
}

export { lookup, makeSurface, randomStream };
