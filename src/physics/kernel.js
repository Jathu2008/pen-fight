import { intersectsField, powerField } from '../abilities/engine.js';
import { resistance, flickLimit } from '../game/traits.js';
import { definitions as D } from '../abilities/definitions.js';
import { game, view, MAX_PULL } from '../runtime.js';
import { bodyOffset, invI, lengthOf, massOf } from './body.js';
import { clamp, contact } from './geometry.js';
import { surfaceDrag } from './friction.js';
import { tipping } from './support.js';
export const events = {};
export function hitFactor(q) {
  return (
    (q.reborn ? 1.25 : 1) *
    (q.enraged ? 0.85 : 1) *
    (q.paralyzed ? 1.25 : 1) *
    (q.spirit ? 0.5 : 1) *
    (q.magnetic ? 0.9 : 1) *
    (q.anchored || q.anchorTail ? 0.15 : 1)
  );
}
export function restricted(p) {
  return !!(p.penalty || p.badLuck || p.weakBorrow || (p.thunderRounds && !p.silence));
}

function impact(a, b, c, world) {
  const { x, y, nx, ny, depth } = c;
  const ma = 1 / massOf(a),
    mb = b ? 1 / massOf(b) : 0,
    ia = invI(a),
    ib = b ? invI(b) : 0;
  const dx = (depth + 0.0001) / (ma + mb);
  a.x -= nx * ma * dx;
  a.y -= ny * ma * dx;
  if (b) {
    b.x += nx * mb * dx;
    b.y += ny * mb * dx;
  }
  const ax = x - a.x,
    ay = y - a.y,
    bx = b ? x - b.x : 0,
    by = b ? y - b.y : 0;
  function impulse(ux, uy, elastic, limit) {
    const ra = ax * uy - ay * ux,
      rb = bx * uy - by * ux;
    const speed = a.vx * ux + a.vy * uy + a.omega * ra - (b ? b.vx * ux + b.vy * uy + b.omega * rb : 0);
    if (limit === Infinity && speed <= 0) return [0, 0];
    const j = clamp((speed * (1 + elastic)) / (ma + mb + ra * ra * ia + rb * rb * ib), -limit, limit);
    a.vx -= j * ux * ma;
    a.vy -= j * uy * ma;
    a.omega -= j * ra * ia;
    if (b) {
      b.vx += j * ux * mb;
      b.vy += j * uy * mb;
      b.omega += j * rb * ib;
    }
    return [j, speed];
  }
  // Materials only select sound and visual compression. Passives modify impulses below.
  const material = (p) => {
    const t = (x - p.x) * Math.cos(p.angle) + (y - p.y) * Math.sin(p.angle) - bodyOffset(p);
    if (p.spec.id === 'heavy' && -t > lengthOf(p) / 2 - 46 && -t < lengthOf(p) / 2 - 10) return 'rubber';
    if (['jotter', 'mesh'].includes(p.spec.id)) return 'metal';
    return p.spec.id === 'akuru' ? 'wood' : 'plastic';
  };
  const maType = material(a),
    mbType = b ? material(b) : 'wood';
  const soft = maType === 'rubber' || mbType === 'rubber';
  const timbre = soft
    ? 'rubber'
    : [maType, mbType].includes('metal')
      ? 'metal'
      : [maType, mbType].includes('wood')
        ? 'wood'
        : 'plastic';
  const bounce = b ? Math.min(0.95, 0.14 + Math.sqrt(a.spec.restitution * b.spec.restitution)) : 0;
  // Compare closing speeds before the contact impulse changes either velocity.
  const approach = (p, x, y) => nx * (p.vx - p.omega * y) + ny * (p.vy + p.omega * x);
  const fromA = b && approach(a, ax, ay) >= -approach(b, bx, by);
  const recipient = fromA ? b : a;
  const before = recipient && [recipient.vx, recipient.vy, recipient.omega];
  const [j, speed] = impulse(nx, ny, bounce, Infinity);
  if (b && j > 0 && speed > 0.1) {
    const striker = fromA ? a : b,
      victim = fromA ? b : a,
      sign = fromA ? 1 : -1;
    const transfer =
      (striker.direct && striker.spec.passive === 'ronin' ? 1.1 : 1) *
      resistance(
        victim,
        world,
        before.every((v) => v === 0),
      );
    if (victim.spec.passive === 'requiem' && speed >= 25) victim.encore = true;
    victim.direct = false;
    victim.glide = false;
    const delta =
      (sign * j * (transfer * (victim.shieldRounds ? 1 - D.shield.resist : 1) - 1)) / massOf(victim);
    victim.vx += nx * delta;
    victim.vy += ny * delta;
    if (victim.shieldRounds && victim.assignedPower === 'shield' && !victim.used) {
      const rebound = (sign * D.shield.reflect * j) / massOf(striker);
      striker.vx -= nx * rebound;
      striker.vy -= ny * rebound;
    }
  }
  if (b && world === game.state && speed > 0.1 && j > 0) {
    const hitter = fromA ? a : b,
      target = fromA ? b : a;
    target.hitBy = hitter;
  }
  if (j > 0) impulse(-ny, nx, 0, j * 0.25);
  if (b && j > 0 && speed > 0.1) {
    const q = recipient,
      factor = hitFactor(q);
    q.vx = before[0] + (q.vx - before[0]) * factor;
    q.vy = before[1] + (q.vy - before[1]) * factor;
    q.omega = before[2] + (q.omega - before[2]) * factor * (q.spec.passive === 'eclipse' ? 0.65 : 1);
  }
  if (world === game.state && soft && speed > 1) {
    for (const p of [a, b]) if (p && material(p) === 'rubber') p.compression = clamp(speed / 32, 0.15, 1);
  }
  if (speed > 1.2 && world === game.state) {
    if (b) events.observeHit(fromA ? a : b, fromA ? b : a);
    events.clack(speed, timbre);

    events.spawnSparks(x, y, Math.min(12, Math.ceil(speed)), b ? '#fde68a' : '#f9a8d4');
  }
}
function collide(a, b, world = game.state) {
  const key = Math.min(a.player, b.player) * 100 + Math.max(a.player, b.player);
  const c = contact(a, b);
  if (!c) {
    if (world.contacts.has(key) && !contact(a, b, 0.5)) world.contacts.delete(key);
    return 0;
  }
  if (!world.contacts.has(key)) {
    world.contacts.add(key);
    if (a.thunderRounds || b.thunderRounds) {
      // Only count the incoming striker, including motion of a spinning tip.
      const approach = (p) => (p.vx - p.omega * (c.y - p.y)) * c.nx + (p.vy + p.omega * (c.x - p.x)) * c.ny;
      const va = approach(a),
        vb = -approach(b);
      const [striker, guard] = va > vb ? [a, b] : [b, a];
      if (
        guard.player !== (world.controlledPlayer || world.turn) &&
        D.thunder.retaliates(guard, Math.max(va, vb), Math.min(va, vb))
      ) {
        if (world !== game.state) {
          if (striker.shieldRounds) striker.shieldRounds--;
          else {
            striker.eliminated = true;
            return c.depth;
          }
        } else if (!events.ward(striker)) {
          events.bolt(guard, striker);
          events.kill(striker, 'thunder', guard);
          return c.depth;
        }
      }
    }
  }
  impact(a, b, c, world);
  return c.depth;
}
function edges(p, world = game.state, dt = 0) {
  if (p.anchored || p.anchorTail) {
    p.tip = null;
    if (world.bounds) {
      const x = clamp(p.x, 0, world.bounds.w),
        y = clamp(p.y, 0, world.bounds.h);
      if (x !== p.x) p.vx = 0;
      if (y !== p.y) p.vy = 0;
      p.x = x;
      p.y = y;
    }
    return;
  }
  if (!p.eliminated && tipping(p, dt)) {
    if (p.portals && !p.silence) {
      const { w, h } = world.bounds || { w: view.DESK_W, h: view.DESK_H };
      const gaps = [p.x, w - p.x, p.y, h - p.y];
      const side = gaps.indexOf(Math.min(...gaps));
      // Keep the exit just inside support, including a diagonal corner departure.
      const wrap = (position, size, crossing) => {
        if (!crossing && position > 0 && position < size) return position;
        const inset = clamp(1 - Math.min(position, size - position), 1, size / 2);
        return position < size / 2 ? size - inset : inset;
      };
      p.x = wrap(p.x, w, side < 2);
      p.y = wrap(p.y, h, side >= 2);
      p.tip = null;
      D.dimension.apply({ p });
      if (world === game.state) events.portal(p);
      return;
    }
    if (world === game.state) events.kill(p, 'ringout');
    else p.eliminated = true;
  }
}
function bodies(world) {
  return world.pens.filter((p) => !p.invisibleTurns);
}
function solve(world = game.state) {
  const pens = bodies(world);
  for (let pass = 0; pass < 12; pass++) {
    let correction = 0;
    for (let i = 0; i < pens.length; i++) {
      const p = pens[i];
      if (p.eliminated) continue;
      for (let j = i + 1; j < pens.length && !p.eliminated; j++) {
        if (!pens[j].eliminated) correction = Math.max(correction, collide(p, pens[j], world));
      }
      if (p.eliminated) continue;
    }
    if (correction < 0.0001) break;
  }
}
// Recompute the speed bound after every impulse. Even the fastest tip
// moves at most 2.5 units per step, below the smallest shrunk radius.
// Distance to the two rounded barrels, not distance between their centres.
// Increasing drag as clearance shrinks makes a close, fast hit possible.
// Use the same substeps as collision detection to catch a moving tip.
function slowApproach(world, guard, p, dt, field) {
  if (
    p === guard ||
    (p.infinityBlock === guard.infinityCast && guard.infinityCast != null) ||
    (!p.vx && !p.vy && !p.omega) ||
    !intersectsField(field, p)
  )
    return;
  const c = contact(p, guard, field.radius);
  if (!c) return;
  const closing = (p.vx - p.omega * (c.y - p.y)) * c.nx + (p.vy + p.omega * (c.x - p.x)) * c.ny;
  if (closing <= 0) return;
  if (p.shieldRounds) {
    if (world === game.state) events.ward(p);
    else p.shieldRounds--;
    p.infinityBlock = guard.infinityCast;
    return;
  }
  const depth = clamp(c.depth / field.radius, 0, 1);
  const f = Math.exp(-dt * guard.infinity * depth * depth * 0.84);
  p.vx *= f;
  p.vy *= f;
  p.omega *= f;
}
function integrate(world, duration = 0.5) {
  let remaining = duration;
  const objects = bodies(world);
  const guards = objects.filter((q) => q.infinity && !q.silence);
  const zones = objects.filter((q) => q.weightless);
  while (remaining > 1e-8) {
    let fastest = 0;
    for (const p of objects)
      if (!p.eliminated)
        fastest = Math.max(fastest, Math.hypot(p.vx, p.vy) + (Math.abs(p.omega) * lengthOf(p)) / 2);
    const dt = Math.min(remaining, 0.25, 2 / Math.max(1, fastest));
    for (const guard of guards)
      if (!guard.eliminated) {
        const field = powerField(guard, guard.estimatedReach ? { reach: guard.estimatedReach } : D.infinity);
        for (const p of objects) if (!p.eliminated) slowApproach(world, guard, p, dt, field);
      }
    for (const p of objects) {
      if (p.eliminated) continue;
      if (p.capless)
        p.rollAngle =
          (p.rollAngle || 0) +
          (2 * dt * (p.vy * Math.cos(p.angle) - p.vx * Math.sin(p.angle))) / p.spec.width;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.omega * dt;
    }
    solve(world);
    for (const p of objects) if (!p.eliminated) edges(p, world, dt);
    remaining -= dt;
  }
  for (const p of objects)
    if (!p.eliminated) {
      p.floating =
        zones.length > 0 &&
        zones.some((q) => !q.eliminated && q.weightless && intersectsField(q.weightless, p));
      if (!p.floating) surfaceDrag(p, duration);
      if (world === game.state) events.updateInk(p, duration);
    }
}
function launchImpulse(p) {
  // sqrt(2 m E) for g and mJ gives g m/s. Convert to g mm per 60th.
  return (1.48 * Math.sqrt(2 * p.spec.energy * p.spec.mass) * 1000) / 60;
}
function launchMultiplier(p) {
  const base = p.capless ? 0.58 : 1;
  if (restricted(p)) return base;
  if (p.gates) return base * p.gateForce;
  const first = p.spec.passive === 'velocity' && !p.flicked;
  return base * (p.enraged || p.overdrive || p.charged ? 1.25 : first ? 1.1 : p.encore ? 1.15 : 1);
}
function launch(p, grab, dx, dy, wobble) {
  if (p.infinity) return 0;
  const pull = Math.hypot(dx, dy),
    ratio = Math.min(flickLimit(p), pull / MAX_PULL);
  // A finite flick budget is split between translation and spin.
  // The effective inverse mass at the strike point is 1/m + rCrossN²/I.
  let arm = ((grab.x - p.x) * dy - (grab.y - p.y) * dx) / pull;
  p.glide = p.spec.passive === 'spectre' && ratio < 0.5;
  if (p.spec.passive === 'oracle' && ratio < 0.5) arm *= 0.5;
  const factor = Math.sqrt(1 + massOf(p) * invI(p) * arm * arm);
  const impulse = (launchImpulse(p) * ratio * launchMultiplier(p)) / factor;
  p.direct = true;
  p.flicked = true;
  if (!restricted(p)) p.charged = p.encore = false;
  p.vx += ((dx / pull) * impulse) / massOf(p);
  p.vy += ((dy / pull) * impulse) / massOf(p);
  p.omega += arm * impulse * invI(p) + wobble;
  return ratio;
}

export { bodies, solve, edges, integrate, launch, launchImpulse, launchMultiplier };
