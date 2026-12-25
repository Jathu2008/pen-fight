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
  'render/viewport': 'resizeCanvas adapt stepCamera',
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

const { minds } = await import('../src/ai/strategy.js');
const { view } = await import('../src/runtime.js');
view.economy = false;
const levels = ['hard', 'expert', 'grandmaster'];
const [worker = 0, stride = 1, batches = 1] = process.argv.slice(2).map(Number);
function rng(i) {
  let t = i + 845393;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
function permutation(pool, seed) {
  const a = [...pool],
    rand = rng(seed);
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function assignment(pool, n, level, base) {
  const k = pool.length,
    b = base + Math.floor(n / k) * 128 + level * 10;
  const offsets = permutation([...pool.keys()], b),
    keys = permutation(pool, b + 1);
  return seats.map((_, i) => keys[(n + offsets[i]) % k]);
}
for (let i = worker; i < 2160 * batches; i += stride) {
  const level = i % 3,
    n = Math.floor(i / 3);
  Math.random = rng(i);
  config.aiDifficulty = levels[level];
  const desk = surfaces[(n + level) % 12];
  game.state = { surface: makeSurface(desk), drag: {}, phase: 'dice_roll' };
  startNewMatch(true);
  const s = game.state,
    events = [];
  s.history = [];
  s.history.push = function (v) {
    events.push(v);
    return Array.prototype.push.call(this, v);
  };
  s.order = shuffle();
  const powers = assignment(POWER_KEYS, n, level, 1000000),
    models = assignment(types, n, level, 2000000);
  for (const [j, id] of s.order.entries()) {
    s.hand[id] = powers[j];
    s.models[id - 1] = models[j];
  }

  const start = performance.now();
  startPlacement(s.order[0]);
  let ticks = 0;
  while (s.phase !== 'match_over' && ticks++ < 50000) {
    if (s.due !== null) game.clock = s.due;
    try {
      step();
    } catch (error) {
      console.error(i, error.stack);
      break;
    }
  }
  const winner = survivors()[0] || s.finisher;
  const ok =
    !!winner &&
    s.pens.length === 8 &&
    s.phase === 'match_over' &&
    survivors().length <= 1 &&
    s.pens.every((p) => Number.isFinite(p.x + p.y + p.angle));
  const rows = s.order.map((id, j) => {
    const p = s.pens.find((p) => p.player === id);
    const cast = events.find((e) => e.kind === 'cast' && e.actor === id && e.key === powers[j]);
    return [
      powers[j],
      models[j],
      minds.get(id).name,
      +(winner?.player === id),
      cast?.round || 0,
      cast?.targets.length || 0,
      p.knockouts || 0,
    ];
  });
  console.log(
    JSON.stringify([i, desk.kind, config.aiDifficulty, s.round, ok, rows, ticks, performance.now() - start]),
  );
}
