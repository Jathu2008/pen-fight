import assert from 'node:assert/strict';
import { definitions as D } from '../src/abilities/definitions.js';
import { transition, validate } from '../src/abilities/engine.js';
import { PEN_TYPES } from '../src/data/pens.js';
import { POWER_KEYS, echoText } from '../src/data/powers.js';
import { support, tipping } from '../src/physics/support.js';
import { integrate } from '../src/physics/kernel.js';
import { plan, budgets } from '../src/ai/planner.js';
import { profiles } from '../src/data/personalities.js';
import { makeSurface } from '../src/physics/terrain.js';
import { surfaces, OPEN } from '../src/data/desks.js';
const pen = (id, x, y, key) => ({
  player: id,
  x,
  y,
  vx: 0,
  vy: 0,
  omega: 0,
  angle: 0,
  spec: PEN_TYPES.normal,
  assignedPower: key,
  used: false,
  bank: [],
  shieldRounds: 0,
  timeTurner: 0,
  freezerShotsLeft: 0,
  thunderRounds: 0,
  sleepRounds: 0,
  silence: 0,
  invisibleTurns: 0,
  capless: false,
  knockouts: 0,
  shift: 0,
  revenge: 0,
  aggression: 0,
  activations: 0,
});
function state(key) {
  return {
    phase: 'aim',
    bounds: OPEN,
    pens: [pen(1, 300, 250, key), pen(2, 300, 310, 'freezer'), pen(3, 730, 530, 'thunder')],
    turn: 1,
    round: 2,
    revision: 10,
    contacts: new Set(),
  };
}
assert.deepEqual(Object.keys(D).sort(), POWER_KEYS.sort());
for (const d of Object.values(D)) {
  for (const k of 'activation target range duration uses turn status counter shield stacking collision elimination cpu network feedback audio apply'.split(
    ' ',
  ))
    assert.ok(k in d, d.key + ' ' + k);
  const s = state(d.key),
    cmd = {
      slot: 0,
      area: d.target === 'area',
      ids: d.key === 'reaper' ? [2, 3] : ['one', 'choice'].includes(d.target) ? [2] : [],
      moves:
        d.target === 'point'
          ? [{ x: 250, y: 240 }]
          : d.target === 'placement'
            ? [
                { id: 1, x: 200, y: 530 },
                { id: 2, x: 300, y: 410 },
              ]
            : [],
      revision: 10,
    };
  assert.equal(validate(s, cmd, 2), null);
  for (const patch of [
    { slot: 2 },
    { revision: 9 },
    { ids: [2, 2] },
    { weak: true },
    { moves: [{ id: 1, x: NaN, y: 0 }] },
  ])
    assert.equal(validate(s, { ...cmd, ...patch }, 1), null);
  if (d.target === 'passive') {
    assert.equal(transition(s, cmd, 1), null);
    const p = s.pens[0];
    p.shieldRounds = 3;
    p.timeTurner = 1;
    if (d.key === 'phoenix') {
      p.phoenix = 1;
      d.apply({ p });
      assert.ok(p.used && p.reborn && p.capless && !p.phoenix);
      continue;
    }
    if (d.key === 'dimension') {
      p.portals = 1;
      d.apply({ p });
      assert.equal(p.portals, 0);
      assert.equal(p.dimensionSkip, true);
      continue;
    }
    d.apply({ p });
    assert.ok(d.key === 'shield' ? p.shieldRounds === 2 : p.deathPenalty === 2 && p.used);
    continue;
  }
  assert.equal(validate({ ...s, round: 1 }, cmd, 1), null);
  // Weakness comes from the Vault, never from a client flag.
  assert.ok(echoText[d.key], d.key);
  const vault = state('ringstealer');
  Object.assign(vault.pens[0], { used: true, bank: [{ key: d.key, weak: true }] });
  const weakCmd = {
    ...cmd,
    ids: d.key === 'reaper' ? [2] : cmd.ids,
    moves: d.target === 'placement' ? [{ id: 2, x: 300, y: 350 }] : cmd.moves,
  };
  const copy = structuredClone(vault);
  const outcome = transition(vault, weakCmd, 1);
  assert.ok(outcome?.weak, d.key);
  assert.deepEqual(outcome, transition(copy, weakCmd, 1));
  assert.deepEqual(vault, copy);
  assert.equal(transition(vault, weakCmd, 1), null);
  const other = structuredClone(s),
    a = transition(s, cmd, 1);
  assert.ok(a, d.key);
  assert.deepEqual(a, transition(other, cmd, 1));
  assert.deepEqual(s, other);
  assert.equal(transition(s, cmd, 1), null);
  if (d.target !== 'self' && !['reaper', 'erasure'].includes(d.key)) {
    const guard = state(d.key);
    guard.pens[1].shieldRounds = 2;
    const res = transition(guard, cmd, 1);
    assert.ok(res.blocked.includes(2), d.key);
    assert.equal(guard.pens[1].shieldRounds, 1);
  }
  const ghost = state(d.key);
  ghost.pens[1].invisibleTurns = 2;
  assert.ok(!transition(ghost, cmd, 1)?.hits.some((q) => q.player === 2));
}
const sweep = state('ringstealer');
sweep.pens[2].x = 490;
sweep.pens[2].y = 250;
const outcome = transition(sweep, { slot: 0, area: true, ids: [], moves: [], revision: 10 }, 1);
assert.equal(outcome.hits.length, 2);
assert.equal(sweep.pens[0].bank.length, 2);
const p = pen(1, 1, 250, 'shield');
assert.ok(support(p).stable && !support(p).whole);
p.x = -1;
assert.ok(!support(p).stable);
assert.equal(tipping(p, 0.25), false);
assert.ok(p.tip.rate > 0);
let fell = false;
for (let n = 0; n < 400 && !fell; n++) fell = tipping(p, 0.25);
assert.ok(fell);
assert.ok(support({ ...p, angle: Math.PI / 2, x: -2 }).lost);
assert.ok(support({ ...p, x: 840 }, 800, 500).stable === false);
assert.ok(support({ ...p, x: 840 }, 1200, 750).stable);
const recover = { ...p, tip: null, vx: 4 };
for (let i = 0; i < 40; i++) {
  assert.ok(!tipping(recover, 0.25));
  recover.x++;
}
assert.equal(recover.tip, null);
const deskRuns = surfaces.map((d) => {
  const world = {
    surface: makeSurface(d),
    pens: [{ ...p, x: 400, vx: 12, vy: 5, omega: 0.1, tip: null }],
    contacts: new Set(),
  };
  for (let i = 0; i < 100; i++) integrate(world);
  return world.pens[0];
});
assert.equal(deskRuns.length, 12);
assert.ok(new Set(deskRuns.map(q=>JSON.stringify([q.x,q.y,q.vx,q.vy,q.omega]))).size>1,'desk friction affects trajectories');
assert.deepEqual(deskRuns[2],deskRuns[5],'equal-friction desks have identical physics');
for (const [style] of profiles)
  for (const level in budgets) {
    const test = { ...state('shield'), order: [1, 2, 3], active: 1, me: 1, level, style, spells: [] };
    assert.deepEqual(plan(structuredClone(test)), plan(structuredClone(test)));
  }
console.log(
  'Passed 30 definitions, command checks, sweep, support, desk friction and 48 deterministic planner cases.',
);
