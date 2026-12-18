import { game, view } from '../runtime.js';
import { CELL, COLS, ROWS } from '../data/desks.js';
import { bodyOffset, edgeSpace, invI, lengthOf, massOf, moving, sizeOf } from './body.js';
import { clamp } from './geometry.js';
import { launchImpulse, launchMultiplier } from './motion.js';
import { lookup } from './terrain.js';

// Velocities use mm per 1/60 s, independent of display refresh rate.
function dragFactor(p, c, s) {
  const v = Math.hypot(p.vx, p.vy),
    side = Math.abs(p.vy * c - p.vx * s);
  switch (p.spec.id) {
    case 'silver':
      return ['glass', 'formica', 'rain', 'night'].includes(game.state.surface.kind) ? 0.95 : 1;
    case 'speed':
      return side < v * 0.36 ? 0.94 : 1;
    case 'white':
      return edgeSpace(p) < 85 ? 1.06 : 1;
    case 'mesh':
      return side > v * 0.76 ? 1.05 : 1;
    case 'reynolds':
      return v > 25 ? 0.94 : 1;
    case 'ten':
      return p.precise ? 1.05 : 1;
    default:
      return 1;
  }
}

const GRAVITY = 9810 / 3600;
function surfaceDrag(p, dt) {
  if (!moving(p)) return;
  const s = game.state.surface,
    c = Math.cos(p.angle),
    sn = Math.sin(p.angle);
  const half = (lengthOf(p) - p.spec.width * sizeOf(p)) / 2;

  const inertia = massOf(p) * invI(p),
    factor = dragFactor(p, c, sn);
  let dvx = 0,
    dvy = 0,
    dw = 0,
    total = 0;
  // Five pressure samples along the barrel. Local velocity includes spin.
  // Different loads, slope and grip at each end produce turning moments.
  for (let n = -2; n <= 2; n++) {
    const t = bodyOffset(p) + n * half * 0.48,
      rx = t * c,
      ry = t * sn,
      x = p.x + rx,
      y = p.y + ry;
    if (x < 0 || x > view.DESK_W || y < 0 || y > view.DESK_H) continue;
    const u = x / CELL,
      v = y / CELL,
      i = Math.min(COLS - 2, Math.floor(u)),
      j = Math.min(ROWS - 2, Math.floor(v));
    const k = j * COLS + i,
      fx = u - i,
      fy = v - j;
    // Shift support pressure toward the balance point on an overhang.
    const support = Math.min(x, view.DESK_W - x, y, view.DESK_H - y);
    const weight = (Math.abs(n) === 2 ? 0.72 : 1) * (1 + 0.55 * clamp(1 - support / 24, 0, 1));
    total += weight;
    const vx = p.vx - p.omega * ry,
      vy = p.vy + p.omega * rx;
    const speed = Math.hypot(vx, vy);
    if (speed < 0.000001) continue;
    const local = lookup(s.friction, k, fx, fy);
    const mu = local * factor * p.spec.grip * (p.capless ? 0.8 : 1);
    const lateral = -vx * sn + vy * c;
    const rolling = p.capless ? 0.24 : p.spec.roll;
    const roll = (1 - rolling) * lateral;
    const resistanceX = (vx + roll * sn) * (1 - s.grain);
    const resistanceY = (vy - roll * c) * (1 + s.grain);
    const damp = Math.min((mu * GRAVITY * dt) / speed, 0.72 / (1 + s.grain));
    const ax = GRAVITY * dt * lookup(s.sx, k, fx, fy) - resistanceX * damp;
    const ay = GRAVITY * dt * lookup(s.sy, k, fx, fy) - resistanceY * damp;
    dvx += weight * ax;
    dvy += weight * ay;
    dw += weight * (rx * ay - ry * ax) * inertia;
  }
  if (!total) return;
  p.vx += dvx / total;
  p.vy += dvy / total;
  p.omega += dw / total;
  if (p.spec.id === 'glyde') p.omega *= 0.975 ** dt;
  // Static contact arrests small residual movement at the barrel ends.
  const slip = Math.hypot(p.vx, p.vy) + Math.abs(p.omega) * half;
  const grip = s.mu * factor * p.spec.grip * (p.capless ? 0.42 : 1);
  if (slip < clamp(1.14 * grip * GRAVITY * 0.13, 0.043, 0.16)) p.vx = p.vy = p.omega = 0;
}
function predictedPull(p, distance, angle) {
  const s = game.state.surface;
  const transverse = Math.sin(angle - p.angle) ** 2;
  const mu =
    s.mu *
    (p.capless ? 1 - 0.76 * transverse : 1) *
    p.spec.grip *
    (p.capless ? 0.8 : 1) *
    (1 - s.grain * Math.cos(2 * angle));
  const speed = Math.sqrt(2 * GRAVITY * mu * Math.max(0, distance));
  return clamp((speed * massOf(p)) / (launchImpulse(p) * launchMultiplier(p)), 0.09, 1);
}

export { predictedPull, surfaceDrag };
