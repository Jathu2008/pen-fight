import { view } from '../runtime.js';

const sizeOf = () => 1;
const visible = (p) => !p.eliminated && !p.invisibleTurns;
const lengthOf = (p) => (p.spec.length - (p.capless ? p.spec.loss : 0)) * sizeOf(p);
// Positions track the centre of mass. Losing 18% of the mass at one end
// moves the pivot farther than the geometric midpoint of the shortened pen.
const bodyOffset = (p) =>
  p.capless
    ? (p.spec.rear ? -1 : 1) * ((p.spec.capFraction * 46) / (1 - p.spec.capFraction) - p.spec.loss / 2)
    : 0;
const massOf = (p) => p.spec.mass * (p.capless ? 1 - p.spec.capFraction : 1);
const invI = (p) =>
  12 /
  (massOf(p) *
    (p.capless ? 1 : p.spec.inertiaFactor) *
    (lengthOf(p) ** 2 + (p.spec.width * sizeOf(p)) ** 2));
const moving = (p) => p.vx !== 0 || p.vy !== 0 || p.omega !== 0;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const edgeSpace = (q) => Math.min(q.x, view.DESK_W - q.x, q.y, view.DESK_H - q.y);

export { bodyOffset, dist, edgeSpace, invI, lengthOf, massOf, moving, sizeOf, visible };
