// Node 24. Stub rendering only. Drive the same match, AI, powers and fixed-step solver.
import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
const noop = () => {};
const el = {
  classList: { add: noop, remove: noop, toggle: noop },
  style: {},
  dataset: {},
  focus: noop,
  getContext: noop,
};
globalThis.document = { body: el, hidden: true, getElementById: () => el };
globalThis.matchMedia = () => ({ matches: true });
globalThis.cancelAnimationFrame = noop;
const skip = {
  'ui/hud': 'banner displayOrder hideBanner humanSlots showToast updateBar updateHUD',
  'ui/lobby': 'showDeskInfo',
  'render/viewport': 'resizeCanvas adapt stepCamera stepPlayerCamera syncCameraButton',
  'render/effects': 'spawnSparks',
  'render/scene': 'render cosmeticRandom roundRect',
  'render/pens': 'updateInk',
  'game/replay':
    'advanceFall applyCamera captureFrame endPlayback pace playFrame resetFilm showResult startClip',
};
registerHooks({
  load(url, ctx, next) {
    for (const [key, methods] of Object.entries(skip))
      if (url.endsWith('/src/' + key + '.js'))
        return {
          format: 'module',
          shortCircuit: true,
          source:
            'export const film={frames:[]}, ' +
            methods
              .split(' ')
              .map((n) => n + '=()=>{}')
              .join(',') +
            ';',
        };
    return next(url, ctx);
  },
});
const { config, game } = await import('../src/runtime.js');
const { startNewMatch } = await import('../src/game/match.js');
const { startPlacement } = await import('../src/game/placement.js');
const { types, seats, shuffle, survivors } = await import('../src/game/roster.js');
const { step } = await import('../src/game/loop.js');
const { sfx } = await import('../src/audio.js');
const { surfaces } = await import('../src/data/desks.js');
const { POWER_KEYS } = await import('../src/data/powers.js');
const { randomStream, makeSurface } = await import('../src/physics/terrain.js');
sfx.muted = true;
config.humanCount = 0;
const [start = 0, count = 12, mode = 'random'] = process.argv.slice(2);
function sample(pool) {
  const copy = [...pool];
  return seats.map(() => copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
}
for (let i = +start; i < +start + +count; i++) {
  Math.random = randomStream(351772 + i);
  const desk = surfaces[i % surfaces.length];
  config.aiDifficulty = ['hard', 'expert', 'grandmaster'][Math.floor(i / surfaces.length) % 3];
  const surface = makeSurface(desk);
  game.state = { surface, drag: {}, phase: 'dice_roll' };
  startNewMatch(true);
  const s = game.state;
  s.models = sample(types);
  if (mode === 'random') s.hand = Object.fromEntries(sample(POWER_KEYS).map((key, j) => [j + 1, key]));
  s.order = shuffle();
  startPlacement(s.order[0]);
  for (let t = 0; s.phase !== 'match_over' && t < 50000; t++) {
    if (s.due !== null) game.clock = s.due;
    step();
  }
  const winner = survivors()[0] || s.finisher;
  assert.ok(
    s.phase === 'match_over' &&
      winner &&
      survivors().length <= 1 &&
      s.pens.every((p) => Number.isFinite(p.x + p.y + p.angle)),
    'seed ' + i,
  );
  console.log(
    [
      i,
      desk.kind,
      config.aiDifficulty,
      s.round,
      ...s.order.map((id) => [s.hand[id], s.models[id - 1], Number(winner.player === id)].join('/')),
    ].join(' '),
  );
}
