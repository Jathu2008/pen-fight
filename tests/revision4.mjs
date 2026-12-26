import assert from 'node:assert/strict';
process.argv = [process.execPath, import.meta.filename, '0', '0'];
await import('./balance.mjs');
const {afterCinematic}=await import('./cast-fixture.js');
const { game, config, MAX_PULL, view } = await import('../src/runtime.js');
const { startNewMatch, beginTurn, finishTurn, kill } = await import('../src/game/match.js');
const { createPen } = await import('../src/game/roster.js');
const { options, resolveCast: raw_resolveCast } = await import('../src/game/powers.js');
const resolveCast=afterCinematic(raw_resolveCast);
const { definitions: D } = await import('../src/abilities/definitions.js');
const { POWER_KEYS } = await import('../src/data/powers.js');
const { launch, launchMultiplier, hitFactor, solve } = await import('../src/physics/kernel.js');
const { restoreTraits, settleContracts, stealTraits } = await import('../src/abilities/rounds.js');
const { gravityTarget } = await import('../src/ai/planner.js');
const { inside, contact } = await import('../src/physics/geometry.js');
config.humanCount = 4;
function setup(key, n = 4) {
  startNewMatch();
  const s = game.state;
  Object.assign(s, {
    order: [1, 2, 3, 4].slice(0, n),
    round: 2,
    turn: 1,
    remaining: new Set([1, 2, 3, 4].slice(0, n)),
    models: ['normal', 'speed', 'heavy', 'jotter'],
    hand: { 1: key, 2: 'freezer', 3: 'freezer', 4: 'shield' },
  });
  s.pens = [
    createPen(1, 200, 200, 0),
    createPen(2, 650, 400, 0),
    createPen(3, 1050, 350, 0),
    createPen(4, 1100, 700, 0),
  ].slice(0, n);
  beginTurn();
  return s;
}
function cast(targets = [], moves = []) {
  assert.ok(resolveCast(options()[0], targets, moves));
}
assert.equal(POWER_KEYS.length, 30);
assert.ok(!POWER_KEYS.includes('gates') && !D.gates);
{
  const s = setup('telesoul'),
    [p, q] = s.pens;
  q.enraged = 2;
  cast([q]);
  assert.equal(s.limit, 0.5);
  assert.ok(!q.pendingPenalty);
  assert.equal(p.pendingPenalty, 1);
  const a = { ...q, vx: 0, vy: 0, omega: 0 },
    b = { ...q, enraged: 0, vx: 0, vy: 0, omega: 0, flicked: true };
  launch(a, a, MAX_PULL * 0.5, 0, 0, 0.5);
  launch(b, b, MAX_PULL, 0, 0);
  assert.ok(Math.abs(a.vx / b.vx - 0.5) < 1e-8);
}
{
  const s = setup('rewind'),
    [p, q, r, g] = s.pens;
  s.previousRound = {
    round: 1,
    w: 1440,
    h: 900,
    poses: {
      1: { x: 400, y: 200, angle: 1 },
      2: { x: 750, y: 650, angle: 1 },
      3: { x: 1000, y: 350, angle: 0 },
      4: { x: 900, y: 700, angle: 0 },
    },
  };
  const pose = [p.x, p.y, p.angle];
  cast();
  assert.deepEqual([p.x, p.y, p.angle], pose);
  assert.equal(q.x, 750 * s.bounds.w / s.previousRound.w);
  assert.equal(q.angle, 1);
  assert.equal(g.x, 1100);
  assert.equal(g.shieldRounds, 2);
  assert.equal(p.freezerShotsLeft, 1);
  finishTurn();
  assert.equal(s.turn, 1);
}
{
  const s = setup('erasure'),
    [p, q, r, g] = s.pens;
  q.flicked = true;
  r.sleepRounds = 1;
  g.invisibleTurns = 1;
  const orig = s.pens.map((q) => q.spec.passive);
  cast();
  assert.ok(s.pens.slice(1).every((q) => q.spec.passive === null && q.traitSuppression.until === 4));
  assert.equal(g.shieldRounds, 3);
  assert.equal(r.sleepRounds, 1);
  for (const t of s.pens) restoreTraits(t, 3);
  assert.ok(s.pens.slice(1).every((q) => q.spec.passive === null));
  for (const t of s.pens) restoreTraits(t, 4);
  assert.deepEqual(
    s.pens.map((q) => q.spec.passive),
    orig,
  );
  assert.equal(q.flicked, true);
}
{
  const s = setup('erasure'),
    [p, q] = s.pens;
  q.flicked = true;
  cast();
  stealTraits(p, [q], 5, 1.5);
  assert.ok(!p.stolenTraits.velocity);
  restoreTraits(q, 4);
  stealTraits(p, [q], 7, 1.5);
  assert.equal(p.spec.passive, 'origin');
  assert.equal(p.stolenTraits.velocity.flags.flicked, true);
  restoreTraits(q, 7);
  assert.equal(q.spec.passive, 'velocity');
  assert.equal(q.flicked, true);
}
{
  const s = setup('blackhole'),
    [p, q] = s.pens;
  const pt = gravityTarget({ ...s, level: 'grandmaster' }, p);
  assert.ok(Math.min(pt.x, pt.y, s.bounds.w - pt.x, s.bounds.h - pt.y) >= 116 - 1e-8);
  cast([], [{ x: 300, y: 300 }]);
  assert.equal(p.vx, 0);
  assert.ok(Math.hypot(q.vx, q.vy) > 14);
}
{
  const s = setup('reaper'),
    [p, q, r] = s.pens;
  cast([q, r]);
  settleContracts(s, q.player);
  s.turn = 1;
  beginTurn();
  assert.equal(p.freezerShotsLeft, 1);
  assert.equal(launchMultiplier(p), 1.25);
  finishTurn();
  assert.equal(s.turn, 1);
  assert.equal(launchMultiplier(p), 1.25);
  finishTurn();
  assert.equal(p.overdrive, false);
}
{
  const s = setup('borrowed'),
    [p, q, r] = s.pens;
  cast();
  assert.equal(p.freezerShotsLeft, 1);
  assert.equal(p.borrowedImmune, 2);
  assert.equal(p.debt, true);
  assert.equal(launchMultiplier(p), 1);
  finishTurn();
  assert.equal(launchMultiplier(p), 1.25);
  p.x = -100;
  assert.equal(kill(p, 'ringout'), 'saved');
  assert.ok(inside(p));
  assert.ok(s.pens.every((q) => q === p || !contact(p, q, 0)));
  for (const cause of ['thunder', 'lava', 'penalty']) assert.equal(kill(p, cause), 'saved');
  finishTurn();
  while (s.round === 2) finishTurn();
  assert.equal(p.borrowedImmune, null);
  assert.equal(kill(p, 'thunder', q), 'out');
}
{
  const s = setup('berserker'),
    [p] = s.pens;
  cast();
  assert.equal(p.freezerShotsLeft, 1);
  assert.equal(hitFactor(p), 1.25);
  assert.equal(launchMultiplier(p), 1.5);
}
assert.equal(D.shield.resist, 0.2);
assert.equal(D.shield.reflect, 0);
for (const n of [2, 3, 4]) {
  const s = setup('thunder', n),
    [p, q] = s.pens;
  cast();
  s.turn = 2;
  function strike() {
    Object.assign(p, { x: 300, y: 300, angle: 0, vx: 0, vy: 0, omega: 0 });
    Object.assign(q, { x: 300, y: 309, angle: 0, vx: 0, vy: -5, omega: 0 });
    s.contacts.clear();
    solve(s);
  }
  strike();
  assert.equal(q.eliminated, n === 4);
  if (n <= 3) {
    assert.equal(p.thunderStrikes[q.player], 1);
    strike();
    assert.ok(q.eliminated);
  }
}
{
  const s = setup('phoenix'),
    [p] = s.pens;
  assert.equal(kill(p, 'ringout'), 'saved');
  assert.equal(hitFactor(p), 1.5);
  p.rebirthDebuff = 0;
  assert.equal(hitFactor(p), 1.1);
}
console.log(
  'Revision 4 regression checks: 30 powers, all 11 requested changes, trait restoration/theft, immunity and two-hit Thunder Crush passed.',
);
