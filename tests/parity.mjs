// Use the same headless environment as balance.mjs without playing any matches.
process.argv = [process.execPath, import.meta.filename, '0', '0'];
await import('./balance.mjs');
const { default: assert } = await import('node:assert/strict');
const { PEN_TYPES, chassis, traits } = await import('../src/data/pens.js');
const { game } = await import('../src/runtime.js');
const { surfaces } = await import('../src/data/desks.js');
const { makeSurface } = await import('../src/physics/terrain.js');
const { launch, integrate } = await import('../src/physics/motion.js');
const { massOf, lengthOf, bodyOffset, invI } = await import('../src/physics/body.js');
const all = Object.values(PEN_TYPES);
assert.equal(new Set(all.map((s) => s.passive)).size, 13);
assert.equal(new Set(Object.values(traits).map(([name]) => name)).size, 13);
game.state = {
  surface: makeSurface(
    surfaces.find((s) => s.kind === 'glass'),
    42,
  ),
};
// Exercise both directions of an impact, end-on and glancing hits, spin,
// edge braking and a high-speed slide, then compare the same chassis with no trait.
function probe(spec, capless) {
  const pen = { spec, capless, player: 1, x: 500, y: 360, angle: 0, vx: 0, vy: 0, omega: 0 };
  const stats = [massOf(pen), lengthOf(pen), bodyOffset(pen), invI(pen)];
  const neutral = { ...PEN_TYPES.normal, passive: null };
  for (const [x, angle, offset, force, defend] of [
    [500, 0, 0, 140, false],
    [500, Math.PI / 2, 12, 60, false],
    [1120, Math.PI / 2, 25, 65, false],
    [500, Math.PI / 2, 0, 80, true],
    [500, 0, 0, 100, true],
  ]) {
    const active = { ...pen, x, angle, player: 1, spec: defend ? neutral : spec };
    const target = {
      ...pen,
      x: x + (angle ? 22 : 155),
      y: angle ? 280 : 360,
      angle,
      player: 2,
      spec: defend ? spec : neutral,
    };
    const world = { pens: [active, target], contacts: new Set() };
    launch(active, { x, y: 360 + offset }, force, 8, 0);
    for (let i = 0; i < 10; i++) integrate(world);
    const q = defend ? target : active;
    stats.push(q.x, q.y, q.vx, q.vy, q.angle, q.omega);
  }
  assert.ok(stats.every(Number.isFinite));
  return stats;
}
for (const spec of all) {
  assert.ok(spec.passive && traits[spec.id]);
  for (const [key, value] of Object.entries(chassis)) assert.equal(spec[key], value);
  for (const capless of [false, true]) {
    const baseline = probe({ ...PEN_TYPES.normal, passive: null }, capless);
    assert.deepEqual(probe({ ...spec, passive: null }, capless), baseline, spec.name);
    if (!capless) assert.notDeepEqual(probe(spec, false), baseline, spec.passive);
  }
}
console.log('All 13 models match without passives. Each passive changes a tested outcome.');
