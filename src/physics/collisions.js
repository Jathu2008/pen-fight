import { events, bodies, solve, edges } from './kernel.js';
import { updateInk } from '../render/pens.js';
import { game } from '../runtime.js';
import { remember } from '../ai/memory.js';
import {masteryPassive} from '../game/mastery-events.js';
import { observeHit } from '../ai/strategy.js';
import { sfx } from '../audio.js';
import { kill } from '../game/match.js';
import { castFX, bolt, ward } from '../game/powers.js';
import { living } from '../game/roster.js';

import { contact } from './geometry.js';
import { spawnSparks } from '../render/effects.js';

function clack(speed, timbre) {
  if (speed > 1.2 && game.clock - game.state.lastClackTime >= 45) {
    game.state.lastClackTime = game.clock;
    sfx.playClack(speed, timbre);
  }
}
Object.assign(events, {
  observeHit,
  clack,
  spawnSparks,
  ward,
  bolt,
  kill,
  updateInk,
  portal(p) {
    remember('cast', p.player, [], 'dimension');masteryPassive(game.state,p,'dimension');
    castFX('dimension', p);
    sfx.playPower('dimension');
  },
});
function separated() {
  return living().every((p, i, list) => list.slice(i + 1).every((q) => !contact(p, q, -0.001)));
}

export { bodies, clack, edges, separated, solve };
