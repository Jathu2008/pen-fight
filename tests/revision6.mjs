import assert from 'node:assert/strict';
process.argv = [process.execPath, import.meta.filename, '0', '0'];
await import('./balance.mjs');
const {afterCinematic}=await import('./cast-fixture.js');
const { game, config, MAX_PULL } = await import('../src/runtime.js');
const { startNewMatch, beginTurn, finishTurn, kill, bindSoul } = await import('../src/game/match.js');
const { createPen } = await import('../src/game/roster.js');
const { options, resolveCast: raw_resolveCast } = await import('../src/game/powers.js');
const resolveCast=afterCinematic(raw_resolveCast);
const { definitions: D } = await import('../src/abilities/definitions.js');
const { launch, launchMultiplier, hitFactor, edges, solve } = await import('../src/physics/kernel.js');
const { shoot, redirect } = await import('../src/physics/motion.js');
const { frictionCoefficient } = await import('../src/physics/friction.js');
const { flickLimit, traitPower } = await import('../src/game/traits.js');
const { settleContracts, restoreTraits, expireStolen } = await import('../src/abilities/rounds.js');
const { powerField, validate } = await import('../src/abilities/engine.js');
const { massOf } = await import('../src/physics/body.js');
const { POWER_KEYS } = await import('../src/data/powers.js');
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
config.humanCount = 4;
function setup(key, other = 'freezer') {
  startNewMatch();
  const s = game.state;
  Object.assign(s, {
    order: [1, 2, 3, 4],
    round: 2,
    turn: 1,
    remaining: new Set([1, 2, 3, 4]),
    models: ['normal', 'speed', 'heavy', 'jotter'],
    hand: { 1: key, 2: other, 3: 'freezer', 4: 'shield' },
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
function cast(targets = [], moves = [], area = false) {
  assert.ok(resolveCast({ ...options()[0], area }, targets, moves));
}
function seedFor(pred) {
  for (let i = 0; i < 100000; i++) {
    const x = ((Math.imul(i, 1664525) + 1013904223) >>> 0) / 4294967296;
    if (pred(x)) return i;
  }
  throw Error('no test seed');
}
assert.equal(POWER_KEYS.length, 30);
{
  const s = setup('dimension'),
    p = s.pens[0];
  Object.assign(p, { x: -100, vx: -8, vy: 3, omega: 0.2 });
  edges(p);
  assert.ok(p.x > s.bounds.w / 2 && !p.eliminated && p.dimensionSkip);
  assert.deepEqual([p.vx, p.vy, p.omega], [0, 0, 0]);
  close(hitFactor(p), 1.4);
  close(flickLimit(p), 0.8);
}
for (const key of ['phoenix', 'timeturner']) {
  const s = setup(key),
    p = s.pens[0];
  assert.equal(kill(p, 'ringout'), 'saved');
  close(frictionCoefficient(p), 0.23);
  close(flickLimit(p), 0.2);
  p.externalMotion = true;
  close(frictionCoefficient(p), 0.05);
  launch(p, p, MAX_PULL * 0.2, 0, 0);
  assert.ok(!p.externalMotion);
  close(frictionCoefficient(p), 0.23);
  const victim = { ...p, x: 500, y: 400, angle: 0, vx: 0, vy: 0, omega: 0, externalMotion: false },
    attacker = { ...s.pens[1], x: 500, y: 391, angle: 0, vx: 0, vy: 12, omega: 0, direct: false };
  solve({ pens: [attacker, victim], contacts: new Set(), bounds: s.bounds, turn: 2, round: 2 });
  assert.ok(victim.externalMotion);
  close(frictionCoefficient(victim), 0.05);
  if (key === 'phoenix') {
    close(hitFactor(p), 1.5);
    p.rebirthDebuff = 0;
    close(hitFactor(p), 1.1);
    close(flickLimit(p), 0.7);
  } else {
    close(hitFactor(p), 1.15);
    p.deathPenalty = 0;
    p.externalMotion = true;
    close(frictionCoefficient(p), 0.05);
    close(flickLimit(p), 0.8);
  }
}
{
  const s = setup('anchor'),
    p = s.pens[0];
  cast();
  close(hitFactor(p), 0.25);
}
for (const order of [
  [4, 3],
  [3, 4],
  [4, 5],
]) {
  const s = setup('reaper'),
    [p, q, r] = s.pens;
  cast([q, r]);
  settleContracts(s, order[0]);
  if (order[0] === 4) assert.ok(p.contract && !p.reward);
  settleContracts(s, order[1]);
  assert.equal(!!p.reward, order.includes(3));
  assert.equal(p.contract, null);
  if (!p.reward) assert.equal(p.pendingPenalty, 1);
}
{
  const s = setup('exchange'),
    [p, q] = s.pens;
  close(powerField(p, D.exchange).radius, 261);
  cast();
  close(traitPower(p, 'velocity'), 1.5);
  close(traitPower(q, 'velocity'), 0);
}
{
  const s = setup('pandora'),
    p = s.pens[0];
  s.randomState = 0;
  cast();
  assert.equal(p.bank.length, 2);
  close(frictionCoefficient(p), 0.43);
  close(launchMultiplier(p), 1.25);
}
{
  const s = setup('pandora', 'phoenix'),
    [p, q, r, g] = s.pens;
  q.borrowedImmune = 2;
  r.timeTurner = 1;
  g.invisibleTurns = 1;
  s.randomState = seedFor((x) => x < 0.001);
  cast();
  assert.equal(s.phase, 'match_over');
  assert.ok(s.pens.slice(1).every((t) => t.eliminated));
  assert.ok(!p.eliminated);
  assert.ok(s.casts.some((f) => f.stolen === 'cataclysm'));
}
for (const win of [true, false]) {
  const s = setup('roulette'),
    p = s.pens[0];
  s.randomState = seedFor((x) => x < 0.5 === win);
  cast();
  if (win) {
    assert.ok(p.luckyBreak);
    close(massOf(p), 13);
    close(launchMultiplier(p), 1.5);
    assert.equal(p.freezerShotsLeft, 2);
  } else {
    assert.ok(p.badLuck);
    close(flickLimit(p), 0.5);
  }
}
{
  const s = setup('sleeper'),
    p = s.pens[0];
  close(powerField(p, D.sleeper).radius, 174);
  cast([s.pens[2]]);
  assert.equal(s.pens[2].sleepRounds, 2);
}
{
  const s = setup('hypnosis'),
    [p, q] = s.pens;
  cast([q]);
  assert.ok(!p.pendingPenalty && q.hypnosis);
}
{
  const s = setup('puppet'),
    [p, q] = s.pens;
  cast([q]);
  assert.equal(q.strings.max, 45);
  finishTurn();
  shoot(q, q, MAX_PULL, 0);
  assert.equal(s.phase, 'redirect');
  assert.ok(!redirect(1, 46, true));
  assert.ok(redirect(1, 45, true));
  assert.ok(q.puppetProtected);
  q.x = -100;
  edges(q);
  assert.ok(!q.eliminated);
}
{
  const s = setup('silencer'),
    [p, q, r] = s.pens;
  cast([q, r]);
  assert.equal(q.silence, 2);
  assert.equal(traitPower(q, 'velocity'), 0);
  q.silence = 0;
  assert.equal(traitPower(q, 'velocity'), 1);
}
{
  const s = setup('blackhole'),
    [p, q] = s.pens;
  close(massOf(p), 14);
  const base = { revision: s.revision, slot: 0, area: false, ids: [] };
  assert.equal(validate(s, { ...base, moves: [{ x: 115, y: 300 }] }, 1), null);
  assert.ok(validate(s, { ...base, moves: [{ x: 116, y: 300 }] }, 1));
  cast([], [{ x: 116, y: 300 }]);
  assert.ok(Math.hypot(q.vx, q.vy) > 20);
}
{
  const s = setup('erasure'),
    [p, q, r, g] = s.pens;
  cast();
  close(traitPower(p, 'origin'), 1.5);
  close(traitPower(q, 'velocity'), 0);
  assert.equal(g.shieldRounds, 3);
  for (const t of s.pens) {
    restoreTraits(t, 4);
    expireStolen(t, 4);
  }
  close(traitPower(p, 'origin'), 1);
  close(traitPower(q, 'velocity'), 1);
}
{
  const s = setup('berserker'),
    p = s.pens[0];
  cast();
  assert.equal(p.freezerShotsLeft, 1);
  close(launchMultiplier(p), 1.5);
  close(hitFactor(p), 1.25);
  function outgoing(enraged) {
    const a = { ...p, x: 500, y: 391, angle: 0, vx: 0, vy: 12, omega: 0, direct: true, enraged },
      b = { ...s.pens[1], x: 500, y: 400, angle: 0, vx: 0, vy: 0, omega: 0 };
    solve({ pens: [a, b], contacts: new Set(), bounds: s.bounds, turn: 1, round: 2 });
    return b.vy;
  }
  assert.ok(outgoing(2) > outgoing(0));
}
{
  const s = setup('telesoul'),
    [p, q] = s.pens;
  cast([q]);
  assert.equal(s.limit, 0.5);
  assert.equal(s.controlledPlayer, q.player);
  assert.equal(p.bank[0].key, 'freezer');
  assert.ok(p.bank[0].weak);
  finishTurn();
  assert.equal(s.turn, p.player);
  assert.equal(s.controlledPlayer, null);
  assert.equal(s.limit, 1);
  assert.ok(options().some((t) => t.key === 'freezer'));
}
{
  const s = setup('telesoul', 'dimension'),
    [p, q] = s.pens;
  cast([q]);
  assert.equal(p.echoRescue, 'dimension');
  assert.ok(q.portals);
  bindSoul();
  assert.equal(p.host, q.player);
  assert.equal(s.turn, 2);
  assert.ok(p.penalty);
}
console.log(
  'Revision 6 targeted rule checks passed, including forced Pandora Cataclysm and Telesoul follow-up.',
);
