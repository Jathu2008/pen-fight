import assert from 'node:assert/strict';
process.argv = [process.execPath, import.meta.filename, '0', '0'];
await import('./balance.mjs');
const {afterCinematic}=await import('./cast-fixture.js');
const { config, game, MAX_PULL } = await import('../src/runtime.js');
const { startNewMatch, beginTurn, finishTurn, kill } = await import('../src/game/match.js');
const { createPen } = await import('../src/game/roster.js');
const seats = [1, 2, 3, 4, 5, 6]; // Six-seat fixture with scripted turn order.
const { usePower: raw_usePower, pickTarget: raw_pickTarget, options } = await import('../src/game/powers.js');
const usePower=afterCinematic(raw_usePower);
const pickTarget=afterCinematic(raw_pickTarget);
const { startEdit, commitEdit } = await import('../src/game/placement.js');
const { validate } = await import('../src/abilities/engine.js');
const { launch, launchMultiplier } = await import('../src/physics/kernel.js');
const { sfx } = await import('../src/audio.js');
const { POWER_KEYS } = await import('../src/data/powers.js');
config.humanCount = 6;
function setup(key) {
  startNewMatch();
  const s = game.state;
  Object.assign(s, {
    order: seats,
    turn: 1,
    round: 2,
    remaining: new Set(seats),
    hand: { 1: key, 2: 'freezer', 3: 'timeturner', 4: 'shield', 5: 'melter', 6: 'sleeper' },
  });
  s.pens = seats.map((id, i) => createPen(id, 180 + 310 * (i % 3), 160 + 300 * Math.floor(i / 3), 0));
  beginTurn();
  return s;
}
function advance(n) {
  while (n--) finishTurn();
}
const { bindSoul } = await import('../src/game/match.js');
const { pickGravity: raw_pickGravity, resolveCast: raw_resolveCast } = await import('../src/game/powers.js');
const pickGravity=afterCinematic(raw_pickGravity);
const resolveCast=afterCinematic(raw_resolveCast);
const { hitFactor, edges, solve } = await import('../src/physics/kernel.js');
const { shoot } = await import('../src/physics/motion.js');
const { massOf, lengthOf } = await import('../src/physics/body.js');
const { snapshot, minds } = await import('../src/ai/strategy.js');
const approx = (v, x) => assert.ok(Math.abs(v - x) < 1e-6, v + ' vs ' + x);
{
  const s = setup('freezer'),
    p = s.pens[0];
  usePower();
  for (const boost of [1.5, 1.25, 1.2]) {
    assert.equal(launchMultiplier(p), boost);
    assert.equal(s.turn, 1);
    finishTurn();
  }
  assert.equal(s.turn, 2);
  advance(5);
  assert.equal(s.limit, 0.3);
  advance(6);
  assert.equal(s.limit, 1);
}
{
  const s = setup('thunderburst'),
    [p, q, r] = s.pens;
  q.x = p.x + 333.5;
  r.x = p.x;
  r.y = p.y + 266.000001;
  usePower();
  assert.ok(q.eliminated && !r.eliminated);
  approx(hitFactor(p), 1.2);
  assert.equal(s.limit, 0.7);
  advance(5);
  approx(hitFactor(p), 1);
}
{
  const s = setup('melter');
  usePower();
  assert.equal(s.pens[0].freezerShotsLeft, 1);
  assert.ok(s.melter.targets.every((t) => t.r === 0.8 * lengthOf(s.pens[t.player - 1])));
}
{
  const s = setup('polarity'),
    [p, q] = s.pens;
  q.x = p.x + 210;
  usePower();
  assert.ok(q.vx > 0);
  approx(hitFactor(p), 0.9);
  assert.equal(s.pens[2].vx, 0);
}
{
  const s = setup('blackhole'),
    [p, q] = s.pens;
  approx(massOf(p), 14);
  usePower();
  pickGravity({ x: 115, y: 200 });
  assert.equal(s.phase, 'gravity_pick');
  pickGravity({ x: 300, y: 200 });
  assert.ok(p.vx === 0 && p.vy === 0 && q.vx < 0);
  assert.equal(s.pens[3].vx, 0);
}
{
  const s = setup('anchor'),
    p = s.pens[0];
  usePower();
  assert.equal(s.turn, 2);
  approx(hitFactor(p), 0.25);
  p.x = -10;
  edges(p);
  assert.ok(!p.eliminated);
  assert.ok(p.x >= 0);
  advance(5);
  assert.equal(s.phase, 'skip');
  advance(6);
  assert.equal(s.phase, 'aim');
  approx(hitFactor(p), 1);
}
{
  const s = setup('borrowed');
  usePower();
  finishTurn();
  assert.equal(s.turn, 1);
  advance(6);
  assert.equal(s.phase, 'skip');
  advance(6);
  assert.equal(s.phase, 'aim');
}
{
  const s = setup('roulette');
  s.randomState = 0;
  usePower();
  assert.equal(options().length, 0);
  assert.equal(s.pens[0].freezerShotsLeft, 2);
  advance(8);
  s.randomState = 1000;
  usePower();
  assert.equal(s.limit, 0.5);
  advance(6);
  assert.equal(options().length, 0);
  assert.equal(s.limit, 1);
}
{
  const s = setup('hypnosis'),
    [p, q] = s.pens;
  usePower();
  pickTarget(q);
  assert.ok(q.hypnosis);
  assert.ok(s.casts.every((f) => !f.to));
  finishTurn();
  minds.set(2, { name: 'Guardian' });
  assert.ok(!JSON.stringify(snapshot().pens).includes('hypnosis":'));
  shoot(q, q, MAX_PULL, 0);
  assert.ok(q.vx < 0);
  assert.equal(p.penalty, 0);
}
{
  const s = setup('telesoul'),
    [p, q] = s.pens;
  q.x = p.x + 435; // Outer tips are exactly two lengths apart.
  usePower();
  pickTarget(q);
  assert.equal(s.limit, 0.5);
  assert.equal(options().length, 0);
  assert.equal(p.shieldRounds, 0);
  bindSoul();
  assert.equal(s.turn, 2);
  assert.equal(s.limit, 1);
  assert.equal(kill(p, 'ringout'), 'saved');
  assert.ok(q.eliminated && !p.eliminated);
  assert.equal(p.x, q.x);
  assert.equal(p.penalty, 1);
}
{
  const s = setup('telesoul'),
    [p, q] = s.pens;
  q.x = p.x + 435.000001;
  usePower();
  pickTarget(q);
  assert.equal(s.controlledPlayer, q.player);
  assert.equal(p.pendingPenalty, 1);
}
{
  const s = setup('ringstealer'),
    [p, q] = s.pens;
  usePower();
  pickTarget(q);
  assert.equal(p.bank.length, 1);
  assert.equal(s.casts[0].stolen, 1);
  finishTurn();
  assert.equal(s.turn, 1);
  finishTurn();
  assert.equal(p.penalty, 1);
}
{
  const s = setup('ringstealer');
  const [p, , , shield] = s.pens;
  usePower();
  pickTarget(shield);
  assert.equal(s.casts[0].stolen, 0);
  assert.equal(p.bank.length, 0);
  assert.equal(shield.shieldRounds, 2);
}
{
  const s = setup('ringstealer');
  const [p, q, , shield] = s.pens;
  q.bank.push({ key: 'borrowed' }, { key: 'polarity' });
  q.x = p.x + 180;
  shield.y = p.y + 75;
  usePower(options()[0], true);
  assert.equal(s.casts[0].stolen, 3);
  assert.equal(shield.shieldRounds, 2);
  assert.equal(p.bank.length, 3);
  assert.ok(!JSON.stringify(s.casts).includes('borrowed'));
}
{
  const s = setup('ringstealer');
  // Isolate the caster from every rival for a true empty-area cast.
  s.pens[0].x = 100;
  s.pens[0].y = 100;
  for (const q of s.pens.slice(1)) q.x += 350;
  const before=s.pens[0].used;
  usePower(options()[0], true);
  assert.equal(s.casts.length,0,'empty-area preview does not consume a cast');
  assert.equal(s.pens[0].used,before,'charge retained until confirmation');
  usePower(options()[0], true);
  assert.equal(s.casts[0].stolen, 0);
}
{
  const s = setup('collaboration'),
    [p, q] = s.pens;
  resolveCast(
    options()[0],
    [],
    [
      { id: 1, x: 190, y: 180 },
      { id: 2, x: 420, y: 180 },
    ],
  );
  assert.equal(p.shieldRounds, 0);
  for (const boost of [false, true]) {
    assert.equal(p.overdrive, boost);
    assert.equal(s.turn, 1);
    finishTurn();
  }
}
{
  const s = setup('thunder'),
    [p, q] = s.pens;
  usePower();
  assert.equal(s.limit, 0.3);
  q.y = p.y + 9;
  q.x = p.x;
  p.vy = 4;
  solve(s);
  assert.ok(!q.eliminated);
  finishTurn();
  s.contacts.clear();
  s.turn = 3;
  q.y = p.y + 9;
  q.vy = -5;
  p.vy = 0;
  solve(s);
  assert.ok(q.eliminated);
}
console.log(
  'Power sequences, status duration, control, gravity, stealth, initiative and reactive contact passed.',
);

{
  const s = setup('freezer');
  const p = s.pens[0];
  startEdit('relocate', p);
  s.edit.pt = { x: 230, y: 210 };
  commitEdit();
  assert.equal(p.x, 230);
  assert.equal(s.turn, 2);
  assert.equal(s.casts.length, 0);
  assert.equal(s.particles.length, 0);
}
for (const finalContact of [false, true]) {
  const { ward } = await import('../src/game/powers.js');
  const s = setup('headstealer');
  const [a, , , guard] = s.pens;
  const shields = () => s.casts.filter((f) => f.key === 'shield').length;
  a.y = guard.y - 9;
  a.vy = 6;
  solve(s);
  assert.equal(guard.shieldRounds, 3);
  assert.equal(shields(), 0);
  ward(guard);
  if (finalContact) {
    usePower();
    pickTarget(guard);
  } else ward(guard);
  assert.equal(guard.shieldRounds, 1);
  assert.equal(shields(), 2);
  if (finalContact) ward(guard);
  else {
    usePower();
    pickTarget(guard);
  }
  assert.equal(guard.shieldRounds, 0);
  assert.equal(shields(), 3);
  assert.equal(ward(guard), false);
  assert.equal(shields(), 3);
}
console.log('Quiet relocation, physical shield impacts and last-charge effects passed.');

const { powerField, intersectsField } = await import('../src/abilities/engine.js');
for (const key of ['sleeper', 'thunderburst', 'polarity', 'headstealer', 'ringstealer']) {
  const s = setup(key),
    [p, q] = s.pens;
  const r =
    lengthOf(p) *
    (key === 'thunderburst'
      ? 1.4
      : key === 'polarity'
        ? 1.8
        : ['headstealer', 'ringstealer', 'sleeper'].includes(key)
          ? 1.2
          : 1);
  const field = powerField(p, { key, reach: r / lengthOf(p) });
  q.x = p.x + lengthOf(p) / 2 + r + lengthOf(q) / 2;
  assert.ok(intersectsField(field, q));
  q.x += 1e-6;
  assert.ok(!intersectsField(field, q));
  q.x -= 2e-6;
  assert.equal(s.casts.length, 0);
  usePower(options()[0], true);
  assert.ok(s.casts.some((f) => f.radius === r));
  assert.ok(
    s.casts.some((f) => f.to && f.to.x === q.x),
    key,
  );
}
{
  const s = setup('sleeper'),
    [p, q] = s.pens;
  p.isCPU = true;
  minds.set(1, { name: 'Guardian', safety: 1 });
  resolveCast({ ...options()[0], area: true });
  assert.ok(!s.casts.some((f) => f.radius));
}
// A centre disk would incorrectly include this pen in the notch.
{
  const s = setup('sleeper'),
    [p, q, , guard] = s.pens;
  const field = powerField(p, { key: 'sleeper' });
  Object.assign(q, { angle: Math.PI / 2, x: p.x, y: p.y + lengthOf(q) / 2 + 170 });
  assert.ok(!intersectsField(field, q));
  Object.assign(guard, { x: p.x, y: p.y + 50 });
  usePower(options()[0], true);
  assert.equal(guard.shieldRounds, 2);
  assert.equal(q.sleepRounds, 0);
  assert.equal(s.casts.filter((f) => f.key === 'block').length, 1);
}
{
  const s = setup('sleeper'),
    [p, q] = s.pens;
  p.capless = true;
  p.angle = Math.PI / 2;
  const { bodyOffset } = await import('../src/physics/body.js');
  const field = powerField(p, { key: 'sleeper' });
  approx(field.right.y, p.y + bodyOffset(p) + lengthOf(p) / 2);
  approx(field.radius, lengthOf(p));
  for (const tip of [field.left, field.right]) {
    Object.assign(q, { x: tip.x + field.radius + q.spec.width / 2, y: tip.y, angle: Math.PI / 2 });
    assert.ok(intersectsField(field, q));
    q.x += 1e-6;
    assert.ok(!intersectsField(field, q));
  }
}
console.log('Power circle tangency, one-nanometre overlap and gap, and hidden CPU casts passed.');

// Capture the actual output calls without requiring browser audio.
{
  const play = sfx.play;
  const cues = [];
  sfx.play = (key, gain, pitch, result) => cues.push([key, result]);
  try {
    const s = setup('thunderburst');
    Object.assign(s.pens[1], { x: 360, y: 160 });
    Object.assign(s.pens[4], { x: 200, y: 255 });
    usePower();
    assert.ok(s.pens[1].eliminated && s.pens[4].eliminated);
    assert.deepEqual(cues.splice(0), [['thunderburst', undefined]]);
    const next = setup('ringstealer');
    next.pens[1].x = 350;
    next.pens[3].y = 260;
    usePower(options()[0], true);
    assert.deepEqual(cues.splice(0), [
      ['ringstealer', 1],
      ['shield', undefined],
    ]);
    const { ward } = await import('../src/game/powers.js');
    ward(next.pens[3]);
    ward(next.pens[3]);
    assert.deepEqual(cues.splice(0), [
      ['shield', undefined],
      ['shield', undefined],
    ]);
  } finally {
    sfx.play = play;
  }
}
console.log('Multi-hit burst, mixed theft and shield audio passed.');
