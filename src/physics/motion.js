import { nextRandom } from '../game/random.js';
import { integrate, launch, launchImpulse, launchMultiplier } from './kernel.js';
import { MAX_PULL, MIN_PULL, game, view } from '../runtime.js';
import { sfx } from '../audio.js';
import { finishTurn, phase, ready, resetCredit } from '../game/match.js';
import { captureFrame, startClip } from '../game/replay.js';
import { active } from '../game/roster.js';
import { moving, visible } from './body.js';
import { bodies, separated } from './collisions.js';
import { surfaceDrag } from './friction.js';
import { spawnSparks } from '../render/effects.js';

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
  if (p.enraged) {
    // One authoritative sample per released flick, never during aim or planning.
    const a = (2 * nextRandom(game.state) - 1) * Math.asin(0.2);
    [dx, dy] = [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
  }
  if (p.hypnosis) {
    dx = -dx;
    dy = -dy;
    sfx.playPower('hypnosis');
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
