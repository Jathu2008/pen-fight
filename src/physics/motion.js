import { snapshot } from '../ai/strategy.js';
import {masteryShotStart,masteryDisruption} from '../game/mastery-events.js';
import { chooseBend } from '../ai/planner.js';
import { nextRandom } from '../game/random.js';
import { definitions as D } from '../abilities/definitions.js';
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
  if (game.network) return game.network.shoot(p, grab, dx, dy);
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
// Compare a bounded set of trajectories using the committed shot and the
// observer's public snapshot. Never sample authoritative aim-error randomness.
function cpuBend(s) {
  const { p, grab, dx, dy, max, caster } = s.redirect;
  return chooseBend(snapshot(caster), { kind: 'shot', grab: { ...grab }, dx, dy }, p.player, max, s.limit);
}
export function redirect(seat, angle, commit = false) {
  if (game.network) return game.network.redirect(seat, angle, commit);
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
    release(r.p, r.grab, ...rotate(r.dx, r.dy, angle),angle!==0?r.caster:null);
    r.p.puppetProtected = angle !== 0;
  }
  return true;
}
function release(p, grab, dx, dy, puppet=null) {
  if(game.state.tutorial)game.state.tutorialAction='flick';
  masteryShotStart(game.state,p,puppet);
  const pull = Math.hypot(dx, dy);
  if (p.enraged) {
    // One authoritative sample per released flick, never during aim or planning.
    const a = (2 * nextRandom(game.state) - 1) * ((D.berserker.aimDeviation * Math.PI) / 180);
    [dx, dy] = [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
  }
  if (p.timeScar) {
    const u = nextRandom(game.state);
    const a = (u < 0.5 ? -1 : 1) * (5 + 10 * Math.abs(u - 0.5));
    [dx, dy] = rotate(dx, dy, a);
  }
  if (p.hypnosis) {
    masteryDisruption(game.state,p,'flick');dx = -dx;
    dy = -dy;
    sfx.play('reverse');
  }
  game.state.canBind = false;
  resetCredit();
  startClip();
  const powerScale = Math.min(1, (MAX_PULL * game.state.limit) / pull);
  const ratio = launch(
    p,
    grab,
    dx * powerScale,
    dy * powerScale,
    0,
    game.state.controlledPlayer ? game.state.controlLimit : Infinity,
  );
  sfx.playFlick(ratio);
  spawnSparks(grab.x, grab.y, 8, p.colorAccent);
  phase('moving');
}
export { integrate, launch, launchImpulse, launchMultiplier, physics, shoot };
