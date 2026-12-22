import { view } from '../runtime.js';

// Invisible but surviving pens count; AI worlds carry only their public count.
export function dimensionOpen(world, p) {
  return (
    world.round !== 1 &&
    world.pens.filter((q) => q.player !== p.player && !q.eliminated).length + (world.hiddenSurvivors || 0) >=
      3
  );
}
const sizeOf = () => 1;
const visible = (p) => !p.eliminated && !p.invisibleTurns;
const lengthOf = (p) => (p.spec.length - (p.capless ? p.spec.loss : 0)) * sizeOf(p);
// Positions track the centre of mass. Losing 18% of the mass at one end
// moves the pivot farther than the geometric midpoint of the shortened pen.
const bodyOffset = (p) =>
  p.capless ? (p.spec.capFraction * 46) / (1 - p.spec.capFraction) - p.spec.loss / 2 : 0;
const massOf = (p) =>
  p.spec.mass *
  (p.dense && !p.silence ? 1.4 : 1) *
  (p.luckyBreak ? 1.3 : 1) *
  (p.capless ? 1 - p.spec.capFraction : 1);
const invI = (p) =>
  12 /
  (massOf(p) * (p.capless ? 1 : p.spec.inertiaFactor) * (lengthOf(p) ** 2 + (p.spec.width * sizeOf(p)) ** 2));
const moving = (p) => p.vx !== 0 || p.vy !== 0 || p.omega !== 0 || !!p.tip;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const edgeSpace = (q) => Math.min(q.x, view.DESK_W - q.x, q.y, view.DESK_H - q.y);

export { bodyOffset, dist, edgeSpace, invI, lengthOf, massOf, moving, sizeOf, visible };
