import assert from 'node:assert/strict';
process.argv = [process.execPath, import.meta.filename, '0', '0'];
await import('./balance.mjs');
const {afterCinematic}=await import('./cast-fixture.js');
const { game, config, MAX_PULL } = await import('../src/runtime.js');
const { startNewMatch, beginTurn, finishTurn, kill } = await import('../src/game/match.js');
const { createPen } = await import('../src/game/roster.js');
const { usePower: raw_usePower } = await import('../src/game/powers.js');
const usePower=afterCinematic(raw_usePower);
const { definitions: D } = await import('../src/abilities/definitions.js');
const { POWER_KEYS, POWER_META } = await import('../src/data/powers.js');
const { PEN_TYPES } = await import('../src/data/pens.js');
const { launch, launchMultiplier, hitFactor, edges } = await import('../src/physics/kernel.js');
const { shoot } = await import('../src/physics/motion.js');
const { frictionCoefficient } = await import('../src/physics/friction.js');
const { flickLimit, traitPower, traitFlag, setTraitFlag, relocated, resistance, hostileDuration, credited } =
  await import('../src/game/traits.js');
const { stealTraits, expireStolen, restoreTraits, suppressTraits } =
  await import('../src/abilities/rounds.js');
const { powerField, intersectsField } = await import('../src/abilities/engine.js');
const { scenes } = await import('../src/render/cinematic.js');
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
config.humanCount = 4;
function setup(key) {
  startNewMatch();
  const s = game.state;
  Object.assign(s, {
    order: [1, 2, 3, 4],
    round: 2,
    turn: 1,
    remaining: new Set([1, 2, 3, 4]),
    models: ['normal', 'speed', 'heavy', 'jotter'],
    hand: { 1: key, 2: 'freezer', 3: 'freezer', 4: 'shield' },
  });
  s.pens = [
    createPen(1, 300, 300, 0),
    createPen(2, 480, 300, 0),
    createPen(3, 300, 450, 0),
    createPen(4, 300, 155, 0),
  ];
  beginTurn();
  return s;
}
assert.equal(POWER_KEYS.length, 30);
for (const k of ['switcheroo', 'quickclaw', 'gates']) {
  assert.ok(!POWER_KEYS.includes(k));
  assert.ok(!D[k]);
  assert.ok(!scenes[k]);
}
assert.equal(POWER_META.exchange.name, 'Soul Stealer');
// Phoenix has a distinct two-turn recovery, stricter than ordinary Penalty.
{
  const s = setup('phoenix'),
    p = s.pens[0];
  assert.equal(kill(p, 'ringout'), 'saved');
  assert.equal(p.rebirthDebuff, 2);
  assert.ok(p.reborn && p.capless);
  assert.equal(p.penalty, 0);
  assert.ok(!p.deathPenalty);
  close(flickLimit(p), 0.2);
  close(frictionCoefficient({ ...p, externalMotion: true }), 0.05);
  close(hitFactor(p), 1.5);
  finishTurn();
  for (let i = 2; i > 0; i--) {
    s.turn = 1;
    beginTurn();
    assert.equal(p.rebirthDebuff, i);
    finishTurn();
  }
  assert.equal(p.rebirthDebuff, 0);
  close(flickLimit(p), 0.7);
  close(frictionCoefficient(p), 0.23);
  close(hitFactor(p), 1.1);
  const a = { ...p, overdrive: true, vx: 0, vy: 0, omega: 0 },
    b = { ...a, overdrive: false, reborn: false };
  launch(a, a, MAX_PULL, 0, 0);
  launch(b, b, MAX_PULL, 0, 0);
  close(a.vx / b.vx, 0.7);
}
// Time scar persists after Death Penalty; aim error always at least 5 degrees.
{
  const s = setup('timeturner'),
    p = s.pens[0];
  assert.equal(kill(p, 'ringout'), 'saved');
  assert.equal(p.deathPenalty, 2);
  assert.equal(p.timeScar, true);
  assert.equal(p.rebirthDebuff, undefined);
  close(frictionCoefficient({ ...p, externalMotion: true }), 0.05);
  close(hitFactor(p), 1.15);
  finishTurn();
  for (let i = 2; i > 0; i--) {
    s.turn = 1;
    beginTurn();
    assert.equal(p.deathPenalty, i);
    finishTurn();
  }
  assert.equal(p.deathPenalty, 0);
  close(flickLimit(p), 0.8);
  close(hitFactor(p), 1.15);
  close(frictionCoefficient({ ...p, externalMotion: true }), 0.05);
  s.turn = 1;
  beginTurn();
  for (let i = 0; i < 100; i++) {
    s.randomState = (i * 271313 + 83190) >>> 0;
    s.phase = 'aim';
    p.vx = p.vy = p.omega = 0;
    shoot(p, p, MAX_PULL, 0);
    const deg = Math.abs((Math.atan2(p.vy, p.vx) * 180) / Math.PI);
    assert.ok(deg >= 5 - 1e-9 && deg <= 10 + 1e-9, deg);
  }
}
{
  const s = setup('dimension'),
    p = s.pens[0];
  p.x = -100;
  Object.assign(p, { vx: 8, vy: 12, omega: 0.2 });
  edges(p);
  assert.equal(p.portals, 0);
  assert.ok(!p.eliminated && p.dimensionSkip);
  close(p.vx, 0);
  close(p.vy, 0);
  close(p.omega, 0);
  close(hitFactor(p), 1.4);
  close(flickLimit(p), 0.8);
  p.vx = p.vy = p.omega = 0;
  finishTurn();
  s.turn = 1;
  beginTurn();
  assert.equal(s.phase, 'skip');
  assert.equal(p.dimensionSkip, false);
  finishTurn();
  s.turn = 1;
  beginTurn();
  assert.equal(s.phase, 'aim');
  close(s.limit, 0.8);
}
// Actual cast checks dual-pivot reach, shields, multiple captured traits and restoration.
{
  const s = setup('exchange'),
    [p, q, r, g] = s.pens;
  assert.ok([q, r, g].every((t) => intersectsField(powerField(p, D.exchange), t)));
  usePower();
  assert.equal(g.shieldRounds, 2);
  assert.equal(g.spec.passive, 'monarch');
  assert.equal(q.spec.passive, null);
  assert.equal(r.spec.passive, null);
  assert.equal(p.spec.passive, 'origin');
  assert.deepEqual(Object.keys(p.stolenTraits).sort(), ['titan', 'velocity']);
  close(launchMultiplier(p), 1.15);
  close(resistance(p, s, true), 0.95 * 0.775);
  for (const n of [3, 4]) {
    for (const t of s.pens) {
      restoreTraits(t, n);
      expireStolen(t, n);
    }
    assert.equal(q.spec.passive, null);
    assert.ok(p.stolenTraits.velocity);
  }
  for (const t of s.pens) {
    restoreTraits(t, 5);
    expireStolen(t, 5);
  }
  assert.equal(q.spec.passive, 'velocity');
  assert.equal(r.spec.passive, 'titan');
  assert.deepEqual(p.stolenTraits, {});
}
// All 16 intrinsic traits can be captured with their existing histories intact.
for (const spec of Object.values(PEN_TYPES)) {
  const p = { spec: { ...PEN_TYPES.normal, passive: null } },
    q = { spec, flicked: true, feint: true };
  stealTraits(p, [q], 5, 1.5);
  assert.equal(traitPower(p, spec.passive), 1.5);
  assert.equal(q.spec.passive, null);
  assert.ok(traitFlag(p, spec.passive, 'flicked'));
  assert.ok(traitFlag(p, spec.passive, 'feint'));
  suppressTraits(p, 4);
  assert.equal(traitPower(p, spec.passive), 0);
  restoreTraits(p, 4);
  assert.equal(traitPower(p, spec.passive), 1.5);
  expireStolen(p, 5);
  restoreTraits(q, 5);
  assert.equal(traitPower(p, spec.passive), 0);
  assert.equal(q.spec.passive, spec.passive);
  assert.ok(q.flicked && q.feint);
}
// Discrete benefits and representative scaled numeric effects.
{
  const p = { spec: { ...PEN_TYPES.normal, passive: null }, x: 20, y: 20 },
    get = (k) => Object.values(PEN_TYPES).find((t) => t.passive === k);
  stealTraits(
    p,
    ['phantom', 'nova', 'monarch', 'mirage', 'aurora', 'vanguard', 'sovereign', 'requiem'].map((k) => ({
      spec: get(k),
    })),
    5,
    1.5,
  );
  assert.equal(hostileDuration(p, 3), 1);
  assert.equal(hostileDuration(p, 3), 3);
  p.penalty = 1;
  close(flickLimit(p), 0.6);
  p.rebirthDebuff = 1;
  close(flickLimit(p), 0.2);
  p.penalty = p.rebirthDebuff = 0;
  credited(p);
  close(launchMultiplier(p), 1.375);
  relocated(p);
  close(launchMultiplier(p), 1.375);
  close(resistance(p, { pens: [p], bounds: { w: 800, h: 500 } }, true), 0.775 * 0.73 * 0.775);
}
console.log(
  'Revision 5: 30 powers; 100 Time Turner drift samples; Rebirth Debuff; permanent limits; all 16 trait captures, boosted effects, restoration, shields and suppression passed.',
);
