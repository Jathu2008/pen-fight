import assert from 'node:assert/strict';
process.argv = [process.execPath, import.meta.filename, '0', '0'];
await import('./balance.mjs');
const { game, view } = await import('../src/runtime.js');
const { startNewMatch, kill, result } = await import('../src/game/match.js');
const { createPen } = await import('../src/game/roster.js');
function setup(round = 2) {
  startNewMatch();
  const s = game.state;
  s.turn = 1;
  s.round = round;
  s.hand = { 1: 'freezer', 2: 'melter', 3: 'telesoul' };
  s.pens = [1, 2, 3].map((id) => createPen(id, id * 200, 220, 0));
  return s.pens;
}
for (const reduced of [true, false]) {
  view.reduced = reduced;
  for (const first of [true, false]) {
    const [a, b, c] = setup();
    if (first) kill(a, 'ringout');
    kill(b, 'ringout', a);
    kill(c, 'ringout', a);
    if (!first) kill(a, 'ringout');
    assert.ok(result());
    assert.equal(game.state.finisher, a);
    assert.equal(a.knockouts, 2);
  }
  const [a, b] = setup(1);
  kill(b, 'ringout', a);
  assert.ok(a.eliminated && !b.eliminated);
  const [q] = setup();
  q.timeTurner = 1;
  kill(q, 'ringout');
  assert.ok(!q.eliminated && q.deathPenalty === 2 && !q.penalty && !q.timeTurner);
}
console.log('Final blow, round-one protection, Death Penalty and reduced-motion outcomes passed.');
