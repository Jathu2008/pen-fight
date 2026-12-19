// Temporary tabletop contact: a straight bearing strip between the two
// hemispherical tips. Width represents the small flattened contact patch.
// All distances in mm, time in 1/60 s. Clip in desk space, including corners.
import { lengthOf, bodyOffset } from './body.js';
import { view } from '../runtime.js';
export function support(p, w = view.DESK_W, h = view.DESK_H) {
  const c = Math.cos(p.angle),
    s = Math.sin(p.angle),
    l = (lengthOf(p) - p.spec.width) / 2;
  const r = p.spec.width * (p.capless ? 0.035 : 0.11),
    offset = bodyOffset(p);
  const dx = c * offset,
    dy = s * offset;
  if (
    Math.min(p.x, w - p.x) > Math.abs(dx) + Math.abs(c) * l + Math.abs(s) * r &&
    Math.min(p.y, h - p.y) > Math.abs(dy) + Math.abs(s) * l + Math.abs(c) * r
  )
    return { stable: true, whole: true };
  let points = [
    [-l, -r],
    [l, -r],
    [l, r],
    [-l, r],
  ].map(([u, v]) => [p.x + dx + c * u - s * v, p.y + dy + s * u + c * v]);
  for (const [axis, bound, sign] of [
    [0, 0, 1],
    [0, w, -1],
    [1, 0, 1],
    [1, h, -1],
  ]) {
    const clipped = [];
    let a = points.at(-1);
    for (const b of points) {
      const u = sign * (a[axis] - bound),
        v = sign * (b[axis] - bound);
      if (u < 0 !== v < 0) {
        const t = u / (u - v);
        clipped.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
      if (v >= 0) clipped.push(b);
      a = b;
    }
    points = clipped;
    if (!points.length) return { lost: true, stable: false };
  }
  let near = Infinity,
    x,
    y,
    nx,
    ny,
    stable = true;
  for (let i = 0; i < points.length; i++) {
    const a = points[i],
      b = points[(i + 1) % points.length],
      u = b[0] - a[0],
      v = b[1] - a[1],
      l2 = u * u + v * v;
    if (l2 < 1e-16) continue;
    const t = Math.max(0, Math.min(1, ((p.x - a[0]) * u + (p.y - a[1]) * v) / l2));
    const X = a[0] + t * u,
      Y = a[1] + t * v,
      d = Math.hypot(p.x - X, p.y - Y);
    if (u * (p.y - a[1]) - v * (p.x - a[0]) < -1e-9) stable = false;
    if (d < near) {
      near = d;
      x = X;
      y = Y;
      nx = v / Math.sqrt(l2);
      ny = -u / Math.sqrt(l2);
    }
  }
  if (!Number.isFinite(near)) return { lost: true, stable: false };
  if (!stable && near > 0) {
    nx = (p.x - x) / near;
    ny = (p.y - y) / near;
  }
  let lo = Infinity,
    hi = -Infinity;
  for (const [X, Y] of points) {
    const t = (X - p.x) * c + (Y - p.y) * s;
    lo = Math.min(lo, t);
    hi = Math.max(hi, t);
  }
  return { stable, x, y, nx, ny, lo, hi, arm: stable ? -near : near, points };
}
// Advance pitch only once per substep, never once per collision-solver pass.
export function tipping(p, dt) {
  const R = p.spec.width / 2;
  if (
    !p.tip &&
    Math.min(p.x, view.DESK_W - p.x, p.y, view.DESK_H - p.y) > lengthOf(p) / 2 + Math.abs(bodyOffset(p))
  )
    return false;
  const region = support(p);
  if (region.lost) return true;
  if (region.whole) {
    p.tip = null;
    return false;
  }
  if (region.stable && !p.tip) return false;
  const { x, y, nx, ny, arm } = region;
  const along = Math.cos(p.angle) * nx + Math.sin(p.angle) * ny;
  const inertia = (lengthOf(p) ** 2 * along ** 2) / 12 + R * R * (1.5 - 0.25 * along ** 2) + arm * arm;
  const vn = (p.vx - p.omega * (y - p.y)) * nx + (p.vy + p.omega * (x - p.x)) * ny;
  const old = p.tip;
  let pitch = old?.pitch || 0,
    rate = old ? old.rate * Math.max(0, old.nx * nx + old.ny * ny) : (Math.max(0, vn) * R) / inertia;
  const lever = arm * Math.cos(pitch) + R * Math.sin(pitch);
  rate += (dt * (9810 / 3600) * lever) / inertia;
  pitch += rate * dt;
  if (pitch <= 0 && region.stable) {
    p.tip = null;
    return false;
  }
  p.tip = { pitch: Math.max(0, pitch), rate, nx, ny, x, y };
  // Once the mass centre is below the pivot, the top cannot support it.
  return R * Math.cos(pitch) - arm * Math.sin(pitch) <= 0;
}
