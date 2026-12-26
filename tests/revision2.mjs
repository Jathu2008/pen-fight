import assert from 'node:assert/strict';
process.argv = [process.execPath, import.meta.filename, '0', '0'];
await import('./balance.mjs');
const {afterCinematic}=await import('./cast-fixture.js');
const { game, config, view } = await import('../src/runtime.js');
const { startNewMatch, beginTurn, finishTurn, kill } = await import('../src/game/match.js');
const { createPen } = await import('../src/game/roster.js');
const { options, resolveCast: raw_resolveCast, lavaStep, escapeLava } = await import('../src/game/powers.js');
const resolveCast=afterCinematic(raw_resolveCast);
const { definitions: D } = await import('../src/abilities/definitions.js');
const { frictionCoefficient, surfaceDrag } = await import('../src/physics/friction.js');
const { touchesCircle } = await import('../src/abilities/engine.js');
const { solve } = await import('../src/physics/kernel.js');
config.humanCount = 4;
function setup(key) {
  startNewMatch();
  const s = game.state;
  Object.assign(s, {
    order: [1, 2, 3, 4],
    round: 2,
    turn: 1,
    remaining: new Set([1, 2, 3, 4]),
    models: ['normal', 'normal', 'normal', 'normal'],
    hand: { 1: key, 2: 'freezer', 3: 'freezer', 4: 'freezer' },
  });
  s.pens = [
    createPen(1, 200, 200, 0),
    createPen(2, 750, 450, 0),
    createPen(3, 1050, 350, 0),
    createPen(4, 1100, 700, 0),
  ];
  beginTurn();
  return s;
}
{
  const s = setup('phoenix'),
    p = s.pens[0];
  assert.equal(kill(p, 'ringout'), 'saved');
  assert.ok(p.capless);
  assert.equal(p.rebirthDebuff, 2);
  assert.equal(s.servingRebirthDebuff, false);
  finishTurn();
  assert.equal(p.rebirthDebuff, 2);
  for (let i = 0; i < 2; i++) {
    s.turn = 1;
    beginTurn();
    assert.equal(p.rebirthDebuff, 2 - i);
    finishTurn();
  }
  assert.equal(p.rebirthDebuff, 0);
}
{
  const s = setup('timeturner'),
    p = s.pens[0];
  assert.equal(frictionCoefficient(p), 0.23);
  assert.equal(kill(p, 'ringout'), 'saved');
  assert.equal(frictionCoefficient({ ...p, externalMotion: true }), 0.05);
  const a = { ...p, externalMotion: true, x: 600, y: 400, vx: 10, vy: 0, omega: 0 },
    b = { ...a, deathPenalty: 0, timeScar: false };
  surfaceDrag(a, 0.5);
  surfaceDrag(b, 0.5);
  assert.ok(a.vx > b.vx);
  finishTurn();
  for (let i = 0; i < 2; i++) {
    s.turn = 1;
    beginTurn();
    assert.equal(frictionCoefficient({ ...p, externalMotion: true }), 0.05);
    finishTurn();
  }
  assert.equal(frictionCoefficient({ ...p, externalMotion: true }), 0.05);
}
{
  const s = setup('dimension'),
    p = s.pens[0];
  Object.assign(p, { vx: 10, vy: -20, omega: 0.1 });
  D.dimension.apply({ p });
  assert.ok(p.vx === 0 && p.vy === 0 && p.omega === 0);
}
{
  const s = setup('shield');
  const a = { ...s.pens[1], x: 400, y: 400, vx: 10, vy: 0, omega: 0 },
    b = { ...s.pens[0], x: 544, y: 400, vx: 0, vy: 0, omega: 0 };
  function collision(charges) {
    const p = { ...a },
      q = { ...b, shieldRounds: charges };
    solve({ pens: [p, q], contacts: new Set(), bounds: s.bounds, turn: 2 });
    return [p.vx, q.vx];
  }
  const plain = collision(0),
    shield = collision(3);
  assert.equal(plain[0], shield[0]);
  assert.ok(shield[1] < plain[1]);
  assert.equal(D.shield.reflect, 0);
}
assert.equal(D.berserker.aimDeviation, 5);
for (const difficulty of ['hard', 'expert', 'grandmaster']) {
  config.aiDifficulty = difficulty;
  const s = setup('melter'),
    q = s.pens[1];
  q.isCPU = true;
  const beforeCast = game.clock;
  assert.ok(resolveCast({ ...options()[0], area: false }, []));
  const start=game.clock;
  assert.ok(start-beforeCast>=1400&&start-beforeCast<1420,'Melter cinematic precedes the reaction clock');
  const pool = s.melter.targets.find((t) => t.player === q.player);
  assert.equal(pool.r, 116);
  assert.equal(pool.react, start + 2000);
  game.clock = start + 1999;
  lavaStep();
  assert.equal(q.x, pool.x);
  assert.equal(q.y, pool.y);
  game.clock = start + 2000;
  lavaStep();
  assert.equal(pool.react, null);
  assert.ok(q.x !== pool.x || q.y !== pool.y);
}
// Independent seeded placement drills (fixed layout with nearby, overlapping pools).
const levels = ['hard', 'expert', 'grandmaster'];
for (const difficulty of levels) {
  let escaped = 0;
  const n = 200;
  for (let i = 0; i < n; i++) {
    const s = setup('melter');
    const q = s.pens[1];
    const origin = { x: 750, y: 450, r: 116 };
    const pools = [origin, { x: 940, y: 430, r: 116 }, { x: 600, y: 300, r: 116 }];
    s.randomState = Math.imul(i + 400, 2654435761) >>> 0;
    escapeLava(q, origin, pools, difficulty);
    escaped += Number(pools.every((pool) => !touchesCircle(pool, pool.r, q)));
  }
  assert.equal(escaped, n);
  console.log(difficulty, escaped, n);
}
console.log('Six revision-2 changes passed targeted tests');
