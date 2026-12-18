import { MAX_PULL, MIN_PULL, game, view } from '../runtime.js';
import { sfx } from '../audio.js';
import { finishTurn, phase, ready, resetCredit } from '../game/match.js';
import { captureFrame, startClip } from '../game/replay.js';
import { active } from '../game/roster.js';
import { invI, lengthOf, massOf, moving, visible } from './body.js';
import { bodies, edges, separated, solve } from './collisions.js';
import { surfaceDrag } from './friction.js';
import { spawnSparks } from '../render/effects.js';
import { updateInk } from '../render/pens.js';

// Recompute the speed bound after every impulse. Even the fastest tip
// moves at most 2.5 units per step, below the smallest shrunk radius.
function integrate(world, duration = 0.5) {
  let remaining = duration;
  const objects = bodies(world);
  while (remaining > 1e-8) {
    let fastest = 0;
    for (const p of objects)
      if (!p.eliminated)
        fastest = Math.max(fastest, Math.hypot(p.vx, p.vy) + (Math.abs(p.omega) * lengthOf(p)) / 2);
    const dt = Math.min(remaining, 0.25, 2 / Math.max(1, fastest));
    for (const p of objects) {
      if (p.eliminated) continue;
      if (p.capless)
        p.rollAngle =
          (p.rollAngle || 0) +
          (2 * dt * (p.vy * Math.cos(p.angle) - p.vx * Math.sin(p.angle))) / p.spec.width;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.omega * dt;
      edges(p, world);
    }
    solve(world);
    remaining -= dt;
  }
  for (const p of objects)
    if (!p.eliminated) {
      surfaceDrag(p, duration);
      if (world === game.state) updateInk(p, duration);
      if (world === game.state && !view.reduced && moving(p) && game.state.ticks % 4 === 0) {
        const half = lengthOf(p) / 2,
          c = Math.cos(p.angle),
          sn = Math.sin(p.angle);
        for (const f of game.state.surface.features) {
          for (let j = -2; j <= 2; j++) {
            const dx = p.x + c * half * j * 0.48 - f.x,
              dy = p.y + sn * half * j * 0.48 - f.y;
            if (((dx * f.c + dy * f.s) / f.rx) ** 2 + ((dy * f.c - dx * f.s) / f.ry) ** 2 < 0.92) {
              f.pulse = game.clock + 320;
              f.contactX = dx * f.c + dy * f.s;
              break;
            }
          }
        }
      }
    }
}
function physics() {
  integrate(game.state);
  if (game.state.ticks % 2 === 0) captureFrame();
  if (!bodies(game.state).some((p) => !p.eliminated && moving(p)) && separated()) {
    if (game.state.rolling) {
      game.state.rolling = false;
      ready();
    } else finishTurn();
  }
}
function launchImpulse(p) {
  // sqrt(2 m E) for g and mJ gives g m/s. Convert to g mm per 60th.
  return (1.48 * Math.sqrt(2 * p.spec.energy * p.spec.mass) * 1000) / 60;
}
function launchMultiplier(p) {
  return (
    (p.overdrive ? 1.25 : 1) *
    (p.capless ? 0.58 : 1) *
    (p.linked ? 1.14 : 1) *
    (p.thunderRounds ? 0.46 : 1)
  );
}
function shoot(p, grab, dx, dy) {
  const pull = Math.hypot(dx, dy);
  if (
    !p ||
    !visible(p) ||
    p !== active() ||
    pull < MIN_PULL ||
    !['aim', 'ai_thinking'].includes(game.state.phase)
  )
    return;
  if (game.state.phase === 'ai_thinking' && !game.state.releasing) {
    game.state.plan = { p, grab, dx, dy, start: game.clock };
    phase('ai_lineup', 900);
    return;
  }
  resetCredit();
  startClip();
  const powerScale = Math.min(1, (MAX_PULL * game.state.limit) / pull);
  const ratio = launch(
    p,
    grab,
    dx * powerScale,
    dy * powerScale,
    p.capless ? (Math.random() - 0.5) * 0.28 : 0,
  );
  sfx.playFlick(ratio);
  spawnSparks(grab.x, grab.y, 8, p.colorAccent);
  phase('moving');
}
function launch(p, grab, dx, dy, wobble) {
  const pull = Math.hypot(dx, dy),
    ratio = Math.min(1, pull / MAX_PULL);
  // A finite flick budget is split between translation and spin.
  // The effective inverse mass at the strike point is 1/m + rCrossN²/I.
  let arm = ((grab.x - p.x) * dy - (grab.y - p.y) * dx) / pull;
  p.precise = p.spec.id === 'ten' && ratio < 0.55;
  if (p.precise) arm *= 0.6;
  if (p.spec.id === 'normal' && Math.abs(arm) < lengthOf(p) * 0.14) arm *= 0.4;
  const factor = Math.sqrt(1 + massOf(p) * invI(p) * arm * arm);
  const impulse = (launchImpulse(p) * ratio * launchMultiplier(p)) / factor;
  p.vx += ((dx / pull) * impulse) / massOf(p);
  p.vy += ((dy / pull) * impulse) / massOf(p);
  p.omega += arm * impulse * invI(p) + wobble;
  return ratio;
}

export { integrate, launch, launchImpulse, launchMultiplier, physics, shoot };
