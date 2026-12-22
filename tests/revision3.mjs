import assert from 'node:assert/strict';
process.argv = [process.execPath, import.meta.filename, '0', '0'];
await import('./balance.mjs');
const { game, config, MAX_PULL, view } = await import('../src/runtime.js');
const { startNewMatch, beginTurn, finishTurn, kill, edgeBandFraction, phoenixPose } =
  await import('../src/game/match.js');
const { createPen, unlockPowers } = await import('../src/game/roster.js');
const { options } = await import('../src/game/powers.js');
const { definitions: D } = await import('../src/abilities/definitions.js');
const { frictionCoefficient } = await import('../src/physics/friction.js');
const { launch, launchMultiplier, hitFactor } = await import('../src/physics/kernel.js');
const { flickLimit } = await import('../src/game/traits.js');
const { contact, inside } = await import('../src/physics/geometry.js');
config.humanCount = 4;
function setup(key, round = 2) {
  startNewMatch();
  const s = game.state;
  Object.assign(s, {
    order: [1, 2, 3, 4],
    round,
    turn: 1,
    remaining: new Set([1, 2, 3, 4]),
    models: ['speed', 'normal', 'normal', 'normal'],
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
for (const key of ['phoenix', 'timeturner', 'dimension', 'shield', 'blackhole', 'polarity', 'freezer']) {
  const s = setup(key, 1),
    p = s.pens[0];
  assert.equal(p.spec.passive, null);
  assert.equal(launchMultiplier(p), 1);
  assert.ok(!p.phoenix && !p.timeTurner && !p.portals && !p.shieldRounds && !p.dense && !p.magnetic);
  assert.equal(options().length, 0);
  p.flicked = true;
  for (let i = 0; i < 4; i++) finishTurn();
  assert.equal(s.round, 2);
  assert.equal(p.spec.passive, 'velocity');
  assert.equal(launchMultiplier(p), 1.1);
  assert.equal(p.powersLocked, false);
  assert.equal(!!p.phoenix, key === 'phoenix');
  assert.equal(!!p.timeTurner, key === 'timeturner');
  assert.equal(!!p.portals, key === 'dimension');
  assert.equal(!!p.shieldRounds, key === 'shield');
  assert.equal(!!p.dense, key === 'blackhole');
  assert.equal(!!p.magnetic, key === 'polarity');
  if (key === 'freezer') assert.equal(options().length, 1);
  p.shieldRounds = 0;
  unlockPowers(p);
  assert.equal(p.shieldRounds, 0);
}
for (const key of ['phoenix', 'timeturner', 'dimension']) {
  const s = setup(key, 1);
  assert.equal(kill(s.pens[0], 'ringout'), 'out');
}
let poses = 0;
for (const [w, h] of [
  [1440, 900],
  [800, 500],
]) {
  const s = setup('phoenix'),
    p = s.pens[0];
  s.bounds = { w, h };
  view.DESK_W = w;
  view.DESK_H = h;
  p.capless = true;
  for (let i = 0; i < 500; i++) {
    s.randomState = i + 500;
    const pose = phoenixPose(s, p);
    assert.ok(pose);
    const q = { ...p, ...pose };
    assert.ok(inside(q));
    assert.ok(edgeBandFraction(q, s.bounds) >= 0.5 - 1e-10);
    assert.ok(s.pens.slice(1).every((r) => !contact(q, r, 4)));
    poses++;
  }
}
{
  const s = setup('phoenix'),
    p = s.pens[0];
  assert.equal(kill(p, 'ringout'), 'saved');
  assert.ok(edgeBandFraction(p, s.bounds) >= 0.5 - 1e-10);
  assert.equal(p.rebirthDebuff, 2);
  assert.ok(p.capless);
  assert.equal(hitFactor(p), 1.5);
}
{
  const s = setup('timeturner'),
    p = s.pens[0];
  assert.equal(kill(p, 'ringout'), 'saved');
  assert.equal(p.penalty, 0);
  assert.equal(p.deathPenalty, 2);
  assert.equal(frictionCoefficient({ ...p, externalMotion: true }), 0.05);
  assert.equal(flickLimit(p), 0.2);
  assert.equal(hitFactor(p), 1.15);
  assert.equal(launch({ ...p, overdrive: true }, p, MAX_PULL, 0, 0), 0.2);
  finishTurn();
  for (let i = 2; i > 0; i--) {
    s.turn = 1;
    beginTurn();
    assert.equal(p.deathPenalty, i);
    assert.equal(s.limit, 0.2);
    finishTurn();
  }
  assert.equal(p.deathPenalty, 0);
  assert.equal(frictionCoefficient({ ...p, externalMotion: true }), 0.05);
  assert.equal(hitFactor(p), 1.15);
}
{
  const s = setup('dimension'),
    p = s.pens[0];
  Object.assign(p, { vx: 10, vy: 20, omega: 0.1 });
  D.dimension.apply({ p });
  assert.deepEqual([p.vx, p.vy, p.omega], [0, 0, 0]);
  assert.equal(hitFactor(p), 1.4);
  assert.equal(p.dimensionSkip, true);
}
console.log(
  'Round-two lock/unlock, 1000 Phoenix respawn poses, independent Death Penalty and Dimension fatigue passed',
);
