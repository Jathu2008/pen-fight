import assert from 'node:assert/strict';
process.argv = [process.execPath, import.meta.filename, '0', '0'];
await import('./balance.mjs');
const { config, game, MAX_PULL } = await import('../src/runtime.js');
const { startNewMatch, beginTurn, finishTurn, kill } = await import('../src/game/match.js');
const { createPen, seats } = await import('../src/game/roster.js');
const { usePower, pickTarget, options } = await import('../src/game/powers.js');
const { startEdit, commitEdit } = await import('../src/game/placement.js');
const { validate } = await import('../src/abilities/engine.js');
const { launch } = await import('../src/physics/kernel.js');
const { instrument } = await import('../src/audio.js');
const { POWER_KEYS } = await import('../src/data/powers.js');
config.humanCount = 6;
function setup(key) {
  startNewMatch();
  const s = game.state;
  Object.assign(s, {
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
function checkLimited(s, p) {
  assert.equal(s.limit, 0.3);
  assert.equal(s.phase, 'aim');
  startEdit('relocate', p);
  assert.equal(s.phase, 'aim');
  const sim = { ...p, overdrive: true },
    normal = { ...p, deathPenalty: 0, returnFlick: false };
  assert.equal(launch(sim, p, 2 * MAX_PULL, 0, 0), 0.3);
  launch(normal, p, MAX_PULL, 0, 0);
  assert.ok(Math.abs(sim.vx / normal.vx - 0.3) < 1e-6);
  assert.ok(Math.abs(launch({ ...p }, p, 0.1 * MAX_PULL, 0, 0) - 0.1) < 1e-6);
}
{
  const s = setup('timeturner'),
    p = s.pens[0];
  kill(p, 'ringout');
  assert.equal(p.deathPenalty, 2);
  for (let i = 2; i; i--) {
    advance(6);
    assert.equal(p.deathPenalty, i);
    checkLimited(s, p);
  }
  advance(6);
  assert.equal(p.deathPenalty, 0);
  assert.equal(s.limit, 1);
  startEdit('relocate', p);
  assert.equal(s.phase, 'relocate');
}
{
  const s = setup('invisible'),
    p = s.pens[0];
  usePower();
  advance(5);
  assert.equal(s.phase, 'away');
  advance(6);
  assert.equal(s.phase, 'returning');
  commitEdit();
  assert.equal(p.invisibleTurns, 0);
  checkLimited(s, p);
  assert.equal(options().length, 0);
  advance(6);
  assert.equal(s.limit, 1);
  assert.equal(p.returnFlick, false);
}
{
  const s = setup('switcheroo'),
    [a, b] = s.pens;
  const pos = [b.x, b.y, a.x, a.y];
  usePower();
  pickTarget(b);
  assert.deepEqual([a.x, a.y, b.x, b.y], pos);
  assert.equal(s.turn, 1);
  assert.equal(s.phase, 'aim');
  assert.equal(options().length, 0);
  finishTurn();
  assert.equal(s.turn, 2);
}
{
  const s = setup('switcheroo');
  usePower();
  pickTarget(s.pens[3]);
  assert.equal(s.turn, 2);
  assert.equal(s.pens[3].shieldRounds, 2);
}
{
  const s = setup('silencer'),
    [a, b, c, d] = s.pens;
  const cmd = { revision: s.revision, slot: 0, area: false, moves: [] };
  for (const ids of [[], [1], [2, 2], [2, 3, 4], [9]]) assert.equal(validate(s, { ...cmd, ids }, 1), null);
  usePower();
  pickTarget(b);
  assert.equal(s.picks.length, 1);
  assert.equal(a.used, false);
  pickTarget(c);
  assert.equal(b.silence, 2);
  assert.equal(c.silence, 2);
  for (const n of [2, 1]) {
    finishTurn();
    assert.equal(s.turn, 2);
    assert.equal(b.silence, n);
    assert.equal(options().length, 0);
    advance(5);
  }
  assert.equal(b.silence, 0);
  assert.equal(c.silence, 0);
  finishTurn();
  assert.equal(options()[0].key, 'freezer');
}
{
  const s = setup('silencer'),
    [a, b, c, d] = s.pens;
  usePower();
  pickTarget(c);
  pickTarget(d);
  assert.equal(d.shieldRounds, 2);
  assert.equal(d.silence, 0);
  kill(c, 'ringout', a);
  assert.ok(c.eliminated);
}
for (const rate of [44100, 48000]) {
  const seen = new Set();
  for (const key of [
    ...POWER_KEYS,
    'flick',
    'fall',
    'return',
    'metal',
    'wood',
    'plastic',
    'rubber',
    'win',
    'shuffle',
    'ui',
  ]) {
    const data = instrument(key, rate);
    assert.ok(data.every((v) => Number.isFinite(v) && Math.abs(v) < 1));
    assert.ok(data.some((v) => Math.abs(v) > 0.02));
    const signature = data.reduce((s, v) => s + v * v, 0);
    assert.ok(!seen.has(signature), key);
    seen.add(signature);
  }
}
console.log('Death Penalty, return, swap, multi-target silence, shielding and 24 sound cues passed.');
