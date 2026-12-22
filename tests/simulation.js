// Run in the page so the real clock, solver, AI and turn rules are exercised.
export async function simulate(rounds = 1) {
  const { game, config, view } = await import('../src/runtime.js');
  const { startNewMatch } = await import('../src/game/match.js');
  const { startPlacement } = await import('../src/game/placement.js');
  const { shuffle, types } = await import('../src/game/roster.js');
  const { surfaces } = await import('../src/data/desks.js');
  const { randomStream, makeSurface } = await import('../src/physics/terrain.js');
  const { step, freeze } = await import('../src/game/loop.js');
  const { sfx } = await import('../src/audio.js');
  const results = [];
  const random = Math.random;
  globalThis.PF_SYNC = true;
  try {
    config.humanCount = 0;
    sfx.muted = true;
    for (let n = 0; n < surfaces.length * rounds; n++) {
      const desk = surfaces[n % surfaces.length];
      Math.random = randomStream(20261218 + n);
      config.p1Pen = types[n % types.length];
      startNewMatch();
      freeze();
      game.state.surface = makeSurface(desk);
      view.cache = null;
      game.state.order = shuffle();
      startPlacement(game.state.order[0]);
      const state = game.state;
      if (new Set(Object.values(state.hand)).size !== 8) throw Error('Duplicate powers');
      let ticks = 0;
      while (state.phase !== 'match_over' && ticks++ < 50000) {
        if (state.due !== null) game.clock = state.due;
        step();
      }
      const left = state.pens.filter((p) => !p.eliminated);
      const winner = left[0] || state.finisher;
      if (
        state.phase !== 'match_over' ||
        left.length > 1 ||
        !winner ||
        state.pens.some((p) => ![p.x, p.y, p.angle, p.vx, p.vy, p.omega].every(Number.isFinite))
      ) {
        throw Error('Invalid match on ' + desk.kind + ' at seed ' + (20261218 + n));
      }
      results.push([
        desk.kind,
        state.round,
        winner.player,
        ticks,
        state.pens.map((p) => [p.x, p.y, p.angle]),
      ]);
    }
  } finally {
    delete globalThis.PF_SYNC;
    Math.random = random;
    freeze();
  }
  return results;
}
