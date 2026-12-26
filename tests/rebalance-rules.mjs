import assert from 'node:assert/strict';
process.argv = [process.execPath, import.meta.filename, '0', '0'];
await import('./balance.mjs');
const {afterCinematic}=await import('./cast-fixture.js');
const { game, config, MAX_PULL } = await import('../src/runtime.js');
const { startNewMatch, beginTurn, finishTurn, kill } = await import('../src/game/match.js');
const { createPen } = await import('../src/game/roster.js');
const { options, resolveCast: raw_resolveCast, ward } = await import('../src/game/powers.js');
const resolveCast=afterCinematic(raw_resolveCast);
const { powerField, validate } = await import('../src/abilities/engine.js');
const { definitions: D } = await import('../src/abilities/definitions.js');
const { launchMultiplier, hitFactor, launch } = await import('../src/physics/kernel.js');
const { shoot } = await import('../src/physics/motion.js');
const { settleContracts } = await import('../src/abilities/rounds.js');
const { PEN_TYPES } = await import('../src/data/pens.js');
const { massOf, lengthOf } = await import('../src/physics/body.js');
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
    hand: { 1: key, 2: 'freezer', 3: 'freezer', 4: 'shield' },
  });
  s.pens = [
    createPen(1, 200, 200, 0),
    createPen(2, 1150, 650, 0),
    createPen(3, 750, 450, 0),
    createPen(4, 900, 200, 0),
  ];
  beginTurn();
  return s;
}
function cast(s, targets = [], moves = [], area = false) {
  assert.ok(resolveCast({ ...options()[0], area }, targets, moves));
}
{
  const s = setup('sleeper'),
    [p, q] = s.pens;
  cast(s, [q]);
  assert.equal(q.sleepRounds, 2);
  assert.equal(D.sleeper.range, 'any');
  assert.equal(powerField(p, D.sleeper).radius, 174);
}
{
  const s = setup('freezer'),
    p = s.pens[0];
  cast(s);
  for (const v of [1.5, 1.25, 1.2]) {
    assert.equal(launchMultiplier(p), v);
    finishTurn();
  }
  assert.equal(p.penalty, 1);
}
{
  const s = setup('polarity'),
    p = s.pens[0];
  assert.ok(p.magnetic);
  assert.equal(hitFactor(p), 0.9);
  assert.equal(powerField(p, D.polarity).radius, 1.8 * 145);
}
{
  const s = setup('blackhole'),
    [p, q] = s.pens;
  assert.equal(massOf(p), 14);
  const cmd = { revision: s.revision, slot: 0, area: false, ids: [], moves: [{ x: 115, y: 300 }] };
  assert.equal(validate(s, cmd, 1), null);
  cast(s, [], [{ x: 300, y: 300 }]);
  assert.equal(p.vx, 0);
  assert.equal(p.vy, 0);
  assert.ok(q.vx < 0);
}
{
  const s = setup('berserker'),
    p = s.pens[0];
  cast(s);
  assert.equal(p.enraged, 2);
  assert.equal(launchMultiplier(p), 1.5);
  assert.equal(hitFactor(p), 1.25);
}
{
  const s = setup('phoenix'),
    p = s.pens[0];
  assert.equal(kill(p, 'ringout'), 'saved');
  assert.ok(p.capless);
  assert.equal(hitFactor(p), 1.5);
}
{
  const s = setup('telesoul'),
    [p, q] = s.pens;
  q.enraged = 2;
  cast(s, [q]);
  assert.equal(s.limit, 0.5);
  assert.equal(options().length, 0);
  assert.equal(q.pendingPenalty || 0, 0);
  assert.equal(p.pendingPenalty, 1);
  const control = { ...q, vx: 0, vy: 0, omega: 0 };
  const normal = { ...q, enraged: 0, vx: 0, vy: 0, omega: 0 };
  launch(control, control, MAX_PULL * 0.5, 0, 0, 0.5);
  launch(normal, normal, MAX_PULL, 0, 0);
  assert.ok(Math.abs(control.vx / normal.vx - 0.5) < 1e-8);
}
{
  const s = setup('puppet'),
    q = s.pens[1];
  cast(s, [q]);
  assert.equal(q.strings.max, 45);
}
{
  const s = setup('shield'),
    p = s.pens[0];
  for (let i = 1; i <= 3; i++) {
    assert.ok(ward(p));
    assert.equal(s.casts.filter((f) => f.key === 'shield').length, i);
  }
  assert.equal(ward(p), false);
}
{
  const s = setup('collaboration'),
    p = s.pens[0];
  cast(
    s,
    [],
    [
      { id: 1, x: 250, y: 220 },
      { id: 2, x: 850, y: 650 },
    ],
  );
  assert.equal(p.freezerShotsLeft, 1);
  finishTurn();
  assert.equal(launchMultiplier(p), 1.25);
  finishTurn();
  assert.equal(s.turn, 2);
}
{
  const s = setup('thunder'),
    p = s.pens[0];
  cast(s);
  assert.equal(p.thunderRounds, 2);
  assert.equal(s.limit, 0.3);
  assert.equal(hitFactor(p, true), 1.2);
  assert.equal(hitFactor(p, false), 1);
}
{
  const s = setup('ringstealer'),
    p = s.pens[0];
  assert.equal(powerField(p, D.ringstealer).radius, 174);
  cast(s, [s.pens[1]]);
  assert.equal(p.bank.length, 1);
  assert.equal(p.freezerShotsLeft, 1);
  assert.equal(p.pendingPenalty, 1);
}
{
  const s = setup('headstealer'),
    [p, q] = s.pens;
  const pose = [q.x, q.y, q.angle];
  cast(s, [q]);
  assert.deepEqual([q.x, q.y, q.angle], pose);
  assert.equal(q.vx, 0);
  assert.equal(q.vy, 0);
  assert.equal(lengthOf(q), 133);
  assert.equal(powerField(p, D.headstealer).radius, 174);
}
{
  const s = setup('thunderburst'),
    p = s.pens[0];
  assert.equal(powerField(p, D.thunderburst).radius, 1.4 * 145);
  cast(s, [], [], true);
  assert.equal(s.limit, 0.7);
  assert.equal(hitFactor(p), 1.2);
  assert.equal(hitFactor(p, false), 1);
}
for (const correct of [true, false]) {
  const s = setup('reaper'),
    [p, q, r, t] = s.pens;
  const cmd = { revision: s.revision, slot: 0, area: false, ids: [q.player], moves: [] };
  assert.equal(validate(s, cmd, 1), null);
  cast(s, [q, r]);
  assert.deepEqual(p.contract.ids, [2, 3]);
  settleContracts(s, correct ? 3 : 4);
  if (!correct) settleContracts(s, 5);
  assert.equal(p.contract, null);
  assert.equal(!!p.reward, correct);
  assert.equal(p.pendingPenalty || 0, correct ? 0 : 1);
}
console.log('All 15 revised power rules passed targeted regression checks.');
