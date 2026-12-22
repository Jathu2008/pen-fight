import { nextRandom } from '../game/random.js';
import { integrate, launch, launchImpulse, launchMultiplier } from './kernel.js';
import { MAX_PULL, MIN_PULL, game } from '../runtime.js';
import { sfx } from '../audio.js';
import { beginTurn, finishTurn, phase, ready, resetCredit } from '../game/match.js';
import { captureFrame, startClip } from '../game/replay.js';
import { active, byID } from '../game/roster.js';
import { moving, visible } from './body.js';
import { bodies, separated } from './collisions.js';
import { spawnSparks } from '../render/effects.js';

function physics() {
  integrate(game.state);
  if (game.state.ticks % 2 === 0) captureFrame();
  const s = game.state;
  // Frictionless spin may never end. Pause the simulation for decisions
  // after three seconds of pure drift, retaining momentum until play resumes.
  const live = bodies(s).filter((p) => !p.eliminated && moving(p));
  const drifting = live.length && live.every((p) => !p.tip && p.floating);
  s.driftTicks = drifting ? (s.driftTicks || 0) + 1 : 0;
  if ((!live.length || s.driftTicks >= 360) && separated()) {
    s.driftTicks = 0;
    if (s.settling) {
      s.settling = false;
      return beginTurn();
    }
    if (game.state.rolling) {
      game.state.rolling = false;
      ready();
    } else finishTurn();
  }
}
function shoot(p, grab, dx, dy) {
  const pull = Math.hypot(dx, dy);
  if (
    !p ||
    p.infinity ||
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
  const caster = byID(p.strings?.id);
  if (caster) {
    const { max } = p.strings;
    p.strings = null;
    const s = game.state;
    s.redirect = { p, grab: { ...grab }, dx, dy, caster: caster.player, max, angle: 0 };
    phase('redirect');
    if (caster.isCPU) redirect(caster.player, cpuBend(s), true);
    return;
  }
  release(p, grab, dx, dy);
}
function rotate(dx, dy, degrees) {
  const a = (degrees * Math.PI) / 180;
  return [dx * Math.cos(a) - dy * Math.sin(a), dy * Math.cos(a) + dx * Math.sin(a)];
}
// Pick a heading from public geometry only, favouring an open path to an
// edge and keeping the committed shot away from the puppeteer.
function cpuBend(s) {
  const { p, dx, dy, max, caster } = s.redirect;
  const owner = byID(caster);
  let best = 0,
    cost = Infinity;
  for (let i = -max; i <= max; i += 5) {
    let [x, y] = rotate(dx, dy, i);
    const n = Math.hypot(x, y);
    x /= n;
    y /= n;
    const exit = Math.min(
      !x ? Infinity : x > 0 ? (s.bounds.w - p.x) / x : -p.x / x,
      !y ? Infinity : y > 0 ? (s.bounds.h - p.y) / y : -p.y / y,
    );
    const along = (owner.x - p.x) * x + (owner.y - p.y) * y;
    const risk = along > 0 && Math.abs((owner.x - p.x) * y - (owner.y - p.y) * x) < 100 ? 1000 : 0;
    if (exit + risk < cost) {
      cost = exit + risk;
      best = i;
    }
  }
  return best;
}
export function redirect(seat, angle, commit = false) {
  const s = game.state,
    r = s.redirect;
  if (
    game.paused ||
    s.phase !== 'redirect' ||
    !r ||
    seat !== r.caster ||
    !Number.isFinite(angle) ||
    Math.abs(angle) > r.max
  )
    return false;
  r.angle = angle;
  if (commit) {
    s.redirect = null;
    release(r.p, r.grab, ...rotate(r.dx, r.dy, angle));
  }
  return true;
}
function release(p, grab, dx, dy) {
  const pull = Math.hypot(dx, dy);
  if (p.enraged) {
    // One authoritative sample per released flick, never during aim or planning.
    const a = (2 * nextRandom(game.state) - 1) * Math.asin(0.2);
    [dx, dy] = [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
  }
  if (p.hypnosis) {
    dx = -dx;
    dy = -dy;
    sfx.play('reverse');
  }
  game.state.canBind = false;
  resetCredit();
  startClip();
  const powerScale = Math.min(1, (MAX_PULL * game.state.limit) / pull);
  const ratio = launch(p, grab, dx * powerScale, dy * powerScale, 0);
  sfx.playFlick(ratio);
  spawnSparks(grab.x, grab.y, 8, p.colorAccent);
  phase('moving');
}
export { integrate, launch, launchImpulse, launchMultiplier, physics, shoot };
