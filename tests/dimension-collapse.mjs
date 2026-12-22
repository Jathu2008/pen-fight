import assert from 'node:assert/strict';
process.argv = [process.execPath, import.meta.filename, '0', '0'];
await import('./balance.mjs');
const { game, config } = await import('../src/runtime.js');
const { startNewMatch, beginTurn, kill } = await import('../src/game/match.js');
const { createPen } = await import('../src/game/roster.js');
const { edges } = await import('../src/physics/kernel.js');
const { dimensionOpen } = await import('../src/physics/body.js');
config.humanCount = 4;
function setup() {
  startNewMatch();
  const s = game.state;
  Object.assign(s, {
    order: [1, 2, 3, 4],
    round: 2,
    turn: 1,
    remaining: new Set([1, 2, 3, 4]),
    models: ['normal', 'speed', 'heavy', 'jotter'],
    hand: { 1: 'dimension', 2: 'freezer', 3: 'freezer', 4: 'shield' },
  });
  s.pens = [
    createPen(1, 300, 300, 0),
    createPen(2, 520, 300, 0),
    createPen(3, 1000, 450, 0),
    createPen(4, 1100, 700, 0),
  ];
  beginTurn();
  return s;
}
for (const others of [0, 1, 2, 3])
  for (const mode of ['live', 'predict']) {
    const s = setup();
    for (let i = others + 1; i < 4; i++) s.pens[i].eliminated = true;
    const world = mode === 'live' ? s : { ...s, pens: structuredClone(s.pens), contacts: new Set() };
    const p = world.pens[0];
    Object.assign(p, { x: -100, vx: -8, vy: 3, omega: 0.2 });
    assert.equal(dimensionOpen(world, p), others >= 3);
    edges(p, world);
    assert.equal(!p.eliminated, others >= 3);
    if (others >= 3) {
      assert.equal(p.portals, 0);
      assert.deepEqual([p.vx, p.vy, p.omega], [0, 0, 0]);
      assert.ok(p.dimensionSkip && p.dimensionVulnerable);
    }
  }
{
  const s = setup(),
    p = s.pens[0];
  s.pens[3].invisibleTurns = 2;
  assert.ok(dimensionOpen(s, p));
  const w = { ...s, pens: s.pens.slice(0, 3), hiddenSurvivors: 1 };
  assert.ok(dimensionOpen(w, p));
  w.pens[2].eliminated = true;
  assert.ok(!dimensionOpen(w, p));
}
// Even extra stolen charges must obey the same threshold.
{
  const s = setup(),
    p = s.pens[0];
  s.pens[3].eliminated = true;
  p.portals = 3;
  p.x = -100;
  edges(p);
  assert.ok(p.eliminated);
}
// Force a winning echo random draw, and verify it cannot bypass collapse.
const seed = Array.from({ length: 10000 }, (_, i) => i).find(
  (i) => ((Math.imul(i, 1664525) + 1013904223) >>> 0) / 4294967296 < 0.2,
);
for (const allowed of [true, false]) {
  const s = setup(),
    p = s.pens[0];
  p.portals = 0;
  p.echoRescue = 'dimension';
  s.randomState = seed;
  if (!allowed) s.pens[3].eliminated = true;
  assert.equal(kill(p, 'ringout') === 'saved', allowed);
  assert.equal(p.eliminated, !allowed);
}
console.log(
  'Dimension Collapse: live and predictor thresholds, invisible survivors and echo restriction passed.',
);

// Exercise the same Vault command and whole-shot rollout as a CPU, including
// hidden survivors counted by the observer without leaking their positions.
const { transition } = await import('../src/abilities/engine.js');
const { trial } = await import('../src/ai/planner.js');
const { snapshot } = await import('../src/ai/strategy.js');
for (const others of [0, 1, 2, 3]) {
  const s = setup(),
    [owner, thief] = s.pens;
  Object.assign(thief, { assignedPower: 'ringstealer', used: false });
  Object.assign(s, { turn: 2, phase: 'aim' });
  const result = transition(s, { slot: 0, ids: [1], area: false, moves: [], revision: s.revision }, 2);
  assert.equal(result?.events.find((e) => e.type === 'theft')?.count, 1);
  assert.equal(thief.portals, 1);
  assert.equal(owner.portals, 0);
  s.pens[3].invisibleTurns = 2;
  [owner, s.pens[2], s.pens[3]].slice(others).forEach((q) => (q.eliminated = true));
  Object.assign(thief, { x: -98, vx: -4 });
  const info = snapshot();
  assert.equal(info.hiddenSurvivors, Number(others === 3));
  assert.ok(!info.pens.some((t) => t.player === 4));
  const predicted = trial(
    info.pens.map((q) => ({
      ...q,
      simulationRound: s.round,
      simulationHiddenSurvivors: info.hiddenSurvivors,
    })),
    2,
    { kind: 'settle' },
  ).find((t) => t.player === 2);
  assert.equal(!!predicted.eliminated, others < 3);
  edges(thief);
  assert.equal(!!thief.eliminated, !!predicted.eliminated);
  assert.equal(predicted.portals, 0);
  assert.equal(thief.portals, Number(others < 3)); // Closed charges were never consumed.
}
console.log('Real stolen charges and CPU shot rollouts agree at each survivor count.');
