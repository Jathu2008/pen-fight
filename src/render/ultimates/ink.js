// Shared drawing primitives. Positions are in illustration units, never world coordinates.
export const ink = '#09091e',
  milk = '#fffae4',
  gold = '#ffca5b',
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
export function path(c, d, col, stroke, width = 1) {
  if (!paths.has(d)) paths.set(d, new Path2D(d));
  const p = paths.get(d);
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
export function sparks(c, t, n, color, lean, rise = 100) {
  for (let i = 0; i < (lean ? n / 3 : n); i++) {
    const v = (noise(i) + t * (0.4 + noise(i + 52))) % 1;
    star(
      c,
      noise(i + 75) * 640 - 320 + sin(t * 8 + i) * 8,
      95 - v * rise * 2,
      (1 + noise(i + 33) * 3.7) * sin(v * PI),
      i % 4 ? color : milk,
      i,
    );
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
export function metal(c, y1, y2) {
  return grad(c, y1, y2, '#fffce5', gold, '#91401b', '#ffe491');
}
