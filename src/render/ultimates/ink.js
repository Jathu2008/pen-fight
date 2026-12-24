// Shared drawing primitives. Positions are in illustration units, never world coordinates.
export const ink = '#101125',
  milk = '#fff5d9',
  gold = '#f6b94b',
  tau = Math.PI * 2;
export const { sin, cos, PI } = Math;
export const unit = (x) => Math.max(0, Math.min(1, x));
export const ease = (x) => 1 - (1 - unit(x)) ** 3;
export const smooth = (x) => unit(x) ** 2 * (3 - 2 * unit(x));
export const noise = (i) => Math.abs(sin(i * 78.23 + 0.47) * 8731.13) % 1;
export function at(c, x, y, a = 0, s = 1, sy = s) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(s, sy);
}
export function grad(c, y1, y2, ...colors) {
  const g = c.createLinearGradient(0, y1, 0, y2);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
export function sun(c, x, y, r, ...colors) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
export function oval(c, x, y, w, h, col, stroke, width = 1) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, tau);
  finish(c, col, stroke, width);
}
export function glow(c, x, y, r, col) {
  oval(c, x, y, r, r, sun(c, x, y, r, col, col.slice(0, 7) + '00'));
}
function finish(c, col, stroke, width) {
  if (col) {
    c.fillStyle = col;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
}
const paths = new Map();
// Only literal paths belong in this cache. Moving vertices use poly.
export function shape(d) {
  if (!paths.has(d)) paths.set(d, new Path2D(d));
  return paths.get(d);
}
export function path(c, d, col, stroke, width = 1) {
  const p = c.vectorPath ? c.vectorPath(d) : shape(d);
  if (col) {
    c.fillStyle = col;
    c.fill(p);
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke(p);
  }
}
export function poly(c, xy, col, stroke, width = 1) {
  c.beginPath();
  for (let i = 0; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1]);
  finish(c, col, stroke, width);
}
export function star(c, x, y, r, col = milk, a = 0) {
  at(c, x, y, a, r);
  path(c, 'M-1 0L-.12 -.09L0 -1.25L.12 -.09L1 0L.12 .09L0 1.25L-.12 .09Z', col);
  c.restore();
}
// Tapered nib, cut hatching and wind-sheared clouds. No generated strings in the path cache.
export function nib(c, x, y, X, Y, w, color, bow = 0) {
  const dx = X - x,
    dy = Y - y,
    len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len,
    ny = dx / len;
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x + dx * 0.35 + nx * (bow + w), y + dy * 0.35 + ny * (bow + w), X, Y);
  c.quadraticCurveTo(x + dx * 0.5 + nx * (bow - w), y + dy * 0.5 + ny * (bow - w), x, y);
  c.fillStyle = color;
  c.fill();
}
export function etch(c, d, x, y, n, h, col = ink, step = 4) {
  c.save();
  c.clip(c.vectorPath ? c.vectorPath(d) : shape(d));
  for (let i = 0; i < n; i++)
    nib(c, x + i * step, y, x + i * step - h * 0.57, y + h * (0.77 + 0.25 * noise(i)), 1.3, col);
  c.restore();
}
export function cloud(c, x, y, size, col) {
  at(c, x, y, 0, size, Math.abs(size));
  path(
    c,
    'M-190 13Q-122 6 -87 7Q-95 -1 -142 0L-70 -6Q-61 -24 -40 -16C-26 -50 4 -51 23 -32Q53 -39 67 -12L157 -10L81 -6Q47 -3 73 1L209 6L19 8L59 11Z',
    col,
  );
  path(
    c,
    'M-49 1Q-33 -14 -24 -9Q-13 -37 16 -29Q-11 -29 -15 -7Q-30 -12 -49 1M-80 17L5 15L-18 18Z',
    '#fffce124',
  );
  c.restore();
}
export function ridge(c, x, y, scale, col) {
  at(c, x, y, 0, scale, Math.abs(scale));
  path(
    c,
    'M-540 28L-233 -5L-193 -34L-177 -32L-148 -57L-140 -48L-128 -51L-93 -19L-72 -24L-48 1L-12 -18L-2 -13L48 -63L64 -65L89 -92L147 -36L157 -39L211 8L490 -38V240H-540Z',
    col,
  );
  path(
    c,
    'M-148 -57L-175 -6L-169 -29L-197 -9L-176 -32ZM89 -92L67 -43L73 -63L33 -24L48 -63L64 -65ZM98 -77L155 17L110 -43Z',
    '#fff3cc28',
  );
  c.restore();
}
export function wind(c, t, count, color, tilt = 0) {
  at(c, 0, 0, tilt);
  for (let i = 0; i < count; i++) {
    const x = 850 * ((noise(i + 51) + t * (0.6 + noise(i))) % 1) - 480,
      y = noise(i) * 280 - 140;
    nib(c, x, y, x + 45 + noise(i + 27) * 135, y - 2, 1 + noise(i + 10) * 2, color);
  }
  c.restore();
}
export function glint(c, x, y, r, col = milk) {
  nib(c, x - r, y, x + r, y, 2.6, col);
  star(c, x, y, r * 0.19, col, 0.15);
}
export function twins(c, draw) {
  for (const sign of [-1, 1]) {
    at(c, 0, 0, 0, sign, 1);
    draw(sign);
    c.restore();
  }
}
export function rays(c, x, y, r, n, color, t) {
  at(c, x, y, t);
  for (let i = 0; i < n; i++) {
    c.rotate(tau / n);
    const d = r * (0.45 + 0.55 * noise(i));
    poly(c, [0, -2, d, 0, 0, 3], color);
  }
  c.restore();
}
