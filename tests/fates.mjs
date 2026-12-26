import assert from 'node:assert/strict';
process.argv = [process.execPath, import.meta.filename, '0', '0'];
await import('./balance.mjs');
const {afterCinematic}=await import('./cast-fixture.js');
const { config, game, MAX_PULL } = await import('../src/runtime.js');
const { startNewMatch, beginTurn, finishTurn, kill, edgeBandFraction } = await import('../src/game/match.js');
const { createPen } = await import('../src/game/roster.js');
const seats = [1, 2, 3, 4, 5, 6]; // Six-seat fixture with scripted turn order.
const { usePower: raw_usePower, pickTarget: raw_pickTarget, options } = await import('../src/game/powers.js');
const usePower=afterCinematic(raw_usePower);
const pickTarget=afterCinematic(raw_pickTarget);
const { startEdit } = await import('../src/game/placement.js');
const { launchMultiplier, hitFactor, integrate } = await import('../src/physics/kernel.js');
const { shoot, redirect, physics } = await import('../src/physics/motion.js');
const { contact } = await import('../src/physics/geometry.js');
const { PEN_TYPES } = await import('../src/data/pens.js');
config.humanCount = 6;
function setup(key, second = 'freezer') {
  startNewMatch();
  const s = game.state;
  Object.assign(s, {
    order: seats,
    turn: 1,
    round: 1,
    remaining: new Set(seats),
    models: ['normal', 'speed', 'heavy', 'jotter', 'glyde', 'safari'],
    hand: { 1: key, 2: second, 3: 'timeturner', 4: 'shield', 5: 'melter', 6: 'sleeper' },
  });
  s.pens = seats.map((id, i) => createPen(id, 180 + 310 * (i % 3), 160 + 300 * Math.floor(i / 3), 0));
  beginTurn();
  for (let i = 0; i < 6; i++) finishTurn();
  return s;
}
function cast(q) {
  usePower();
  pickTarget(q);
  if (game.state.pendingPower?.key === 'reaper') {
    const second = game.state.pens.find((p) => p.player >= 5 && p !== q);
    pickTarget(second);
  }
}
function until(id) {
  for (let i = 0; i < 12; i++) {
    if (game.state.turn === id) return;
    finishTurn();
  }
  assert.fail('turn did not advance');
}
{
  const s = setup('phoenix'),
    [p, q] = s.pens;
  Object.assign(q, { x: 720, y: 450 });
  assert.equal(options().length, 0);
  assert.equal(kill(p, 'ringout', q), 'saved');
  assert.ok(p.used && p.capless && p.reborn && !p.phoenix && !p.eliminated);
  assert.ok(edgeBandFraction(p, s.bounds) >= 0.5 - 1e-10 && !contact(p, q));
  assert.equal(hitFactor(p), 1.5);
  assert.equal(kill(p, 'lava', q), 'out');
}
{
  const s = setup('ringstealer', 'phoenix'),
    [p, q] = s.pens;
  cast(q);
  assert.ok(p.phoenix && q.used && !q.phoenix);
  p.silence = 1;
  assert.equal(kill(p, 'thunder', q), 'out');
}
{
  const s = setup('infinity'),
    [p, q] = s.pens;
  usePower();
  shoot(p, p, MAX_PULL, 0);
  assert.equal(s.phase, 'aim');
  assert.equal(p.vx, 0);
  finishTurn();
  assert.equal(s.turn, 2);
  function velocity(gap, v, guard = 1) {
    const a = { ...p, infinity: guard },
      b = { ...q, x: p.x + 145 + gap, vx: v };
    integrate({ pens: [a, b], contacts: new Set(), bounds: s.bounds }, 0.25);
    return Math.abs(b.vx);
  }
  assert.ok(velocity(15, -15) < velocity(100, -15));
  assert.equal(velocity(15, 15), velocity(15, 15, 0));
  assert.equal(velocity(160, -15), velocity(160, -15, 0));
  until(1);
  assert.ok(!p.infinity);
}
{
  const s = setup('rewind'),
    [p, q, r, guard, out] = s.pens;
  Object.assign(p, { x: 670, y: 210, angle: 1.6, capless: true });
  Object.assign(q, { x: 300, angle: 1.24, used: true, penalty: 1 });
  guard.y = 550;
  kill(out, 'ringout', q);
  usePower();
  assert.deepEqual([p.x, p.y, p.angle, q.x, q.angle], [670, 210, 1.6, 490, 0]);
  assert.ok(p.capless && p.used && q.used && q.penalty && out.eliminated && r.timeTurner);
  assert.equal(guard.y, 550);
  assert.equal(guard.shieldRounds, 2);
}
{
  const s = setup('rewind'),
    [p, q, r, guard, out, other] = s.pens;
  for (const t of [q, out, other]) kill(t, 'ringout', p);
  finishTurn();
  until(1);
  assert.ok(s.compact);
  p.x = 700;
  usePower();
  assert.equal(p.x, 700);
  assert.ok(s.pens.filter((t) => !t.eliminated).every((t) => t.x < s.bounds.w && t.y < s.bounds.h));
}
{
  const s = setup('puppet'),
    [p, q] = s.pens;
  cast(q);
  finishTurn();
  shoot(q, q, MAX_PULL, 0);
  assert.equal(s.phase, 'redirect');
  assert.ok(!redirect(2, 0, true) && !redirect(1, 46, true) && !redirect(1, NaN, true));
  assert.ok(redirect(1, -30) && q.vx === 0);
  assert.ok(redirect(1, 30, true));
  assert.ok(!q.strings && Math.abs(q.vy / q.vx - Math.tan(Math.PI / 6)) < 1e-8 && q.vx > 0);
  assert.ok(!redirect(1, 0, true));
}
{
  const s = setup('puppet'),
    [, q] = s.pens;
  cast(q);
  finishTurn();
  finishTurn();
  assert.ok(!q.strings);
}
{
  const s = setup('zero'),
    [p, q, r, guard] = s.pens;
  q.x = 390;
  guard.x = 180;
  guard.y = 225;
  usePower();
  for (const t of [p, q, r, guard]) t.vx = 5;
  integrate(s);
  assert.equal(p.vx, 5);
  assert.equal(q.vx, 5);
  assert.equal(guard.shieldRounds, 3);
  assert.equal(guard.vx, 5);
  assert.ok(r.vx < 5);
  for (const t of s.pens) t.vx = 0;
  guard.y = 440;
  p.omega = 0.025;
  s.phase = 'moving';
  for (let i = 0; i < 365 && s.phase === 'moving'; i++) physics();
  assert.equal(s.turn, 2);
  assert.equal(p.omega, 0.025);
  until(1);
  assert.equal(s.phase, 'moving');
  for (let i = 0; i < 300 && s.phase === 'moving'; i++) physics();
  assert.ok(!p.weightless && !p.omega && s.phase === 'aim');
}
{
  const s = setup('reaper'),
    [p, q, r] = s.pens;
  cast(q);
  kill(r, 'lava', p);
  assert.ok(p.contract && !p.reward);
  kill(q, 'ringout', r);
  assert.ok(p.reward && !p.contract);
  finishTurn();
  until(1);
  assert.equal(p.freezerShotsLeft, 1);
  finishTurn();
  assert.equal(s.turn, 1);
  finishTurn();
  assert.notEqual(s.turn, 1);
}
{
  const s = setup('reaper'),
    [p, q, , guard] = s.pens;
  cast(guard);
  assert.equal(guard.shieldRounds, 3);
  kill(q, 'lava', p);
  if (p.contract) {
    const notPredicted = s.pens.find(
      (t) => t !== p && !t.eliminated && !p.contract.ids.includes(t.player) && !t.timeTurner && !t.phoenix,
    );
    if (notPredicted) kill(notPredicted, 'lava', p);
  }
  finishTurn();
  for (const left of [1, 0]) {
    until(1);
    assert.equal(p.penalty, left);
    finishTurn();
  }
}
{
  const s = setup('exchange'),
    [p, q] = s.pens;
  q.x = p.x + 170;
  q.y = p.y;
  q.flicked = true;
  usePower();
  assert.equal(p.spec.passive, 'origin');
  assert.equal(q.spec.passive, null);
  assert.equal(p.stolenTraits.velocity.boost, 1.5);
  assert.equal(p.stolenTraits.velocity.flags.flicked, true);
  assert.equal(PEN_TYPES.normal.passive, 'origin');
}
{
  const s = setup('erasure'),
    [p, q, r, guard] = s.pens;
  Object.assign(q, { sleepRounds: 2, penalty: 1, spirit: true, bank: [{ key: 'freezer' }], x: p.x + 362.5 });
  Object.assign(r, { x: p.x + 362.500001 });
  guard.x = p.x;
  guard.y = p.y + 35;
  usePower();
  assert.ok(!q.spec.passive && q.penalty && q.sleepRounds && q.spirit);
  assert.ok(!q.used && q.bank.length === 1 && !r.spec.passive && !guard.spec.passive && p.spec.passive);
  assert.equal(guard.shieldRounds, 3);
  assert.equal(s.casts[0].radius, undefined);
}
console.log('Fates powers passed, including rebirth, turn order, shield, geometry and redirection checks.');
