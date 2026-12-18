import { game, view } from '../runtime.js';
import { observeHit } from '../ai/strategy.js';
import { sfx } from '../audio.js';
import { kill } from '../game/match.js';
import { bolt, castFX, ward } from '../game/powers.js';
import { living } from '../game/roster.js';
import { bodyOffset, invI, lengthOf, massOf } from './body.js';
import { clamp, contact } from './geometry.js';
import { spawnSparks } from '../render/effects.js';

function clack(speed, timbre) {
  if (speed > 1.2 && game.clock - game.state.lastClackTime >= 45) {
    game.state.lastClackTime = game.clock;
    sfx.playClack(speed, timbre);
  }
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
  const material = (p) => {
    const t = (x - p.x) * Math.cos(p.angle) + (y - p.y) * Math.sin(p.angle) - bodyOffset(p);
    if (p.spec.id === 'heavy' && t > lengthOf(p) / 2 - 46 && t < lengthOf(p) / 2 - 10) return 'rubber';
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
  const bounce = b
    ? Math.min(0.95, 0.14 + Math.sqrt(a.spec.restitution * b.spec.restitution)) * (soft ? 0.8 : 1)
    : 0;
  // Compare closing speeds before the contact impulse changes either velocity.
  const approach = (p, x, y) => nx * (p.vx - p.omega * y) + ny * (p.vy + p.omega * x);
  const fromA = b && approach(a, ax, ay) >= -approach(b, bx, by);
  const [j, speed] = impulse(nx, ny, bounce, Infinity);
  if (b && j > 0 && speed > 0.1) {
    const striker = fromA ? a : b,
      victim = fromA ? b : a,
      sign = fromA ? 1 : -1;
    const alignment = (p) => Math.abs(Math.cos(p.angle) * nx + Math.sin(p.angle) * ny);
    const transfer =
      (striker.spec.id === 'jotter' && alignment(striker) > 0.86 ? 1.04 : 1) *
      (victim.spec.id === 'heavy'
        ? 0.96
        : victim.spec.id === 'safari' && alignment(victim) < 0.45
          ? 0.95
          : 1);
    const delta = (sign * j * (transfer * (victim.shieldRounds ? 0.73 : 1) - 1)) / massOf(victim);
    victim.vx += nx * delta;
    victim.vy += ny * delta;
    if (victim.shieldRounds && victim.assignedPower === 'shield' && !victim.used) {
      const rebound = (sign * 0.2 * j) / massOf(striker);
      striker.vx -= nx * rebound;
      striker.vy -= ny * rebound;
      if (world === game.state && speed > 2 && (!victim.flashUntil || game.clock >= victim.flashUntil)) {
        victim.flashUntil = game.clock + 400;
        castFX('shield', victim, striker);
      }
    }
    victim.precise = false;
    if (victim.spec.id === 'akuru')
      victim.omega -= sign * 0.08 * j * ((x - victim.x) * ny - (y - victim.y) * nx) * invI(victim);
    if (striker.spec.id === 'gold') {
      striker.vx += (sign * nx * 0.04 * j) / massOf(striker);
      striker.vy += (sign * ny * 0.04 * j) / massOf(striker);
    }
  }
  if (b && world === game.state && speed > 0.1 && j > 0) {
    const hitter = fromA ? a : b,
      target = fromA ? b : a;
    target.hitBy = hitter;
  }
  if (j > 0) impulse(-ny, nx, 0, j * (soft ? 0.39 : timbre === 'metal' ? 0.19 : 0.25));
  if (world === game.state && soft && speed > 1) {
    for (const p of [a, b])
      if (p && material(p) === 'rubber') p.compression = clamp(speed / 32, 0.15, 1);
  }
  if (speed > 1.2 && world === game.state) {
    if (b) observeHit(a, b);
    clack(speed, timbre);
    game.state.shake = Math.min(8, speed * 0.35);
    spawnSparks(x, y, Math.min(12, Math.ceil(speed)), b ? '#fde68a' : '#f9a8d4');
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
      const approach = (p) =>
        (p.vx - p.omega * (c.y - p.y)) * c.nx + (p.vy + p.omega * (c.x - p.x)) * c.ny;
      const va = approach(a),
        vb = -approach(b);
      const [striker, guard] = va > vb ? [a, b] : [b, a];
      if (
        guard.thunderRounds &&
        va + vb > 0.01 &&
        Math.max(va, vb) > 0.01 &&
        Math.abs(va - vb) > 0.001
      ) {
        if (world !== game.state) {
          if (striker.shieldRounds) striker.shieldRounds--;
          else {
            striker.eliminated = true;
            return c.depth;
          }
        } else if (!ward(striker)) {
          bolt(guard, striker);
          kill(striker, 'thunder', guard);
          return c.depth;
        }
      }
    }
  }
  impact(a, b, c, world);
  return c.depth;
}
function edges(p, world = game.state) {
  if (p.x < 0 || p.y < 0 || p.x > view.DESK_W || p.y > view.DESK_H) {
    if (world === game.state) kill(p, 'ringout');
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
      edges(p, world);
    }
    if (correction < 0.0001) break;
  }
}
function separated() {
  return living().every((p, i, list) => list.slice(i + 1).every((q) => !contact(p, q, -0.001)));
}

export { bodies, clack, edges, separated, solve };
