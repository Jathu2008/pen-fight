import { game, view } from '../runtime.js';
import { support } from './support.js';
import { bodyOffset, invI, lengthOf, massOf, moving, sizeOf } from './body.js';
import { clamp } from './geometry.js';
import { launchImpulse, launchMultiplier } from './kernel.js';
import { traitPower } from '../game/traits.js';
import { neutral } from './terrain.js';
import {surfaceMu} from '../data/desks.js';
const baseMu=(p,world)=>Math.max(.20,Math.min(.26,world?.surface?.mu??(world?.settings?.desk?surfaceMu(world.settings.desk):p.simulationMu??neutral.mu)));

// Velocities use mm per 1/60 s, independent of display refresh rate.
const rollFactor = (p) => 0.24 + (p.spec.roll - 0.24) * 0.5 * traitPower(p, 'legacy');
const GRAVITY = 9810 / 3600;
export const frictionCoefficient = (p, ownFlick = false, world=null) =>
  (!ownFlick && p.externalMotion && (p.timeScar || p.rebirthDebuff) ? 0.05 : baseMu(p,world)) +
  (p.pandoraGrip ? 0.2 : 0);
function surfaceDrag(p, dt, world=null) {
  if (!moving(p)) return;
  const s = neutral,
    c = Math.cos(p.angle),
    sn = Math.sin(p.angle);
  const half = (lengthOf(p) - p.spec.width * sizeOf(p)) / 2;

  const inertia = massOf(p) * invI(p),
    factor = p.glide ? 1 - 0.15 * traitPower(p, 'spectre') : 1;
  let dvx = 0,
    dvy = 0,
    dw = 0,
    total = 0;
  const region = support(p,world?.bounds?.w??view.DESK_W,world?.bounds?.h??view.DESK_H);
  if (region.lost) return;
  const lo = region.whole ? bodyOffset(p) - half : region.lo,
    hi = region.whole ? bodyOffset(p) + half : region.hi;
  for (let n = -2; n <= 2; n++) {
    const t = (lo + hi) / 2 + n * (hi - lo) * 0.24,
      rx = t * c,
      ry = t * sn;
    const weight = Math.abs(n) === 2 ? 0.72 : 1;
    total += weight;
    const vx = p.vx - p.omega * ry,
      vy = p.vy + p.omega * rx;
    const speed = Math.hypot(vx, vy);
    if (speed < 0.000001) continue;
    const local = frictionCoefficient(p,false,world);
    const mu = local * factor * p.spec.grip * (p.capless ? 0.8 : 1);
    const lateral = -vx * sn + vy * c;
    const rolling = p.capless ? rollFactor(p) : p.spec.roll;
    const roll = (1 - rolling) * lateral;
    const resistanceX = (vx + roll * sn) * (1 - s.grain);
    const resistanceY = (vy - roll * c) * (1 + s.grain);
    const damp = Math.min((mu * GRAVITY * dt) / speed, 0.72 / (1 + s.grain));
    const ax = -resistanceX * damp;
    const ay = -resistanceY * damp;
    dvx += weight * ax;
    dvy += weight * ay;
    dw += weight * (rx * ay - ry * ax) * inertia;
  }
  if (!total) return;
  p.vx += dvx / total;
  p.vy += dvy / total;
  p.omega += dw / total;
  // Static contact arrests small residual movement at the barrel ends.
  const slip = Math.hypot(p.vx, p.vy) + Math.abs(p.omega) * half;
  const grip = frictionCoefficient(p,false,world) * factor * p.spec.grip * (p.capless ? 0.42 : 1);
  if (slip < clamp(1.14 * grip * GRAVITY * 0.13, 0.043, 0.16)) p.vx = p.vy = p.omega = 0;
}
function predictedPull(p, distance, angle) {
  const s = neutral;
  const transverse = Math.sin(angle - p.angle) ** 2;
  const mu =
    frictionCoefficient(p, true) *
    (p.capless ? 1 - (1 - rollFactor(p)) * transverse : 1) *
    p.spec.grip *
    (p.capless ? 0.8 : 1) *
    (1 - s.grain * Math.cos(2 * angle));
  const speed = Math.sqrt(2 * GRAVITY * mu * Math.max(0, distance));
  return clamp((speed * massOf(p)) / (launchImpulse(p) * launchMultiplier(p)), 0.09, 1);
}

export { predictedPull, surfaceDrag };
