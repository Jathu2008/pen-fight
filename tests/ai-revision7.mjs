import assert from 'node:assert/strict';
import { PEN_TYPES } from '../src/data/pens.js';
import { consider, reaperTargets } from '../src/ai/abilities.js';
import { plan, chooseBend, bendMove, gravityTarget, trial } from '../src/ai/planner.js';
import { MAX_PULL, view } from '../src/runtime.js';
import { powerField } from '../src/abilities/engine.js';
import { definitions as D } from '../src/abilities/definitions.js';
const bounds = { w: 800, h: 500 };
view.DESK_W = bounds.w;
view.DESK_H = bounds.h;
const pen = (player, x, y, more = {}) => ({
  player,
  x,
  y,
  angle: 0,
  vx: 0,
  vy: 0,
  omega: 0,
  spec: PEN_TYPES.normal,
  shieldRounds: 0,
  sleepRounds: 0,
  silence: 0,
  knockouts: 0,
  aggression: 0,
  revenge: 0,
  shift: 0,
  activations: 0,
  ...more,
});
const p = pen(1, 300, 250),
  fragile = pen(2, 60, 250, { rebirthDebuff: 2, capless: true }),
  rescued = pen(3, 65, 430, { portals: 1 }),
  immune = pen(4, 60, 120, { borrowedImmune: 3 });
const state = {
  bounds,
  round: 3,
  revision: 12,
  style: 'Calculist',
  compact: true,
  me: 1,
  active: 1,
  order: [1, 2, 3, 4],
  level: 'grandmaster',
  limit: 1,
  pens: [p, fragile, rescued, immune],
  spells: [],
};
assert.equal(reaperTargets(state, p, [fragile, rescued, immune])[0].player, 2);
const reaper = consider(
  { ...state, spells: [{ key: 'reaper', slot: 0, policy: 'predict', single: true, eligibleIds: [2, 3, 4] }] },
  p,
  [fragile, rescued, immune],
  () => 0.5,
  -1000,
);
assert.equal(reaper.ids[0], 2);
assert.equal(reaper.ids.length, 2);
assert.ok(!reaper.ids.includes(4));
const silencer = consider(
  { ...state, spells: [{ key: 'silencer', slot: 0, policy: 'deny', single: true, eligibleIds: [3] }] },
  p,
  [fragile, rescued, immune],
  () => 0.5,
  -1000,
);
assert.equal(silencer.id, 3);
assert.deepEqual(silencer.ids, [3]);
for (const level of ['hard', 'expert', 'grandmaster']) {
  for (const condition of [
    { enraged: 2 },
    { timeScar: true },
    { ownField: powerField(p, D.zero), drifting: true },
    { luckyBreak: true },
  ]) {
    const s = { ...state, level, pens: [{ ...p, ...condition }, fragile, rescued, immune] };
    const old = structuredClone(s);
    const a = plan(structuredClone(s));
    assert.deepEqual(a, plan(structuredClone(s)));
    assert.deepEqual(s, old);
    assert.ok(['shot', 'move', 'wait'].includes(a.kind));
    if (a.kind === 'shot') assert.ok(Number.isFinite(a.dx + a.dy));
  }
}
const move = { kind: 'shot', grab: { x: fragile.x, y: fragile.y }, dx: MAX_PULL, dy: 0 };
for (const a of [-45, 0, 45]) {
  const b = bendMove(move, a);
  assert.ok(Math.abs(Math.hypot(b.dx, b.dy) - MAX_PULL) < 1e-9);
}
const before = structuredClone(state);
const bend = chooseBend(state, move, 2, 45, 1);
assert.ok(Number.isFinite(bend) && Math.abs(bend) <= 45);
assert.equal(bend, chooseBend(state, move, 2, 45, 1));
assert.deepEqual(state, before);
const controlled = { ...state, active: 2, limit: 0.5 };
const a = plan(structuredClone(controlled));
assert.equal(a.kind, 'shot');
assert.ok(Math.hypot(a.dx, a.dy) <= MAX_PULL * 0.5 + 1e-9);
const gravity = gravityTarget(state, p);
assert.ok(Math.min(gravity.x, gravity.y, bounds.w - gravity.x, bounds.h - gravity.y) >= 0.8 * 145 - 1e-9);
assert.deepEqual(gravity, gravityTarget(state, p));
assert.deepEqual(state, before);
console.log(
  'CPU tactical tests passed: Reaper/eligible targeting, 12 deterministic power states, redirect bounds and controlled-force cap.',
);
