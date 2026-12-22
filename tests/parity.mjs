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
assert.equal(new Set(all.map((s) => s.passive)).size, 16);
assert.equal(new Set(Object.values(traits).map(([name]) => name)).size, 16);
game.state = {
  surface: makeSurface(
    surfaces.find((s) => s.kind === 'glass'),
    42,
  ),
};
// Exercise both directions of an impact, end-on and glancing hits, spin,
// edge braking and a high-speed slide, then compare the same chassis with no trait.
function probe(spec, capless, tier = 'standard') {
  const pen = { spec, capless, tier, player: 1, x: 500, y: 360, angle: 0, vx: 0, vy: 0, omega: 0 };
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
    const standard = probe(spec, capless);
    for (const tier of ['epic', 'mythic']) assert.deepEqual(probe(spec, capless, tier), standard);
  }
}
const { relocated, credited, hostileDuration, flickLimit, resistance } =
  await import('../src/game/traits.js');
const { launchMultiplier } = await import('../src/physics/kernel.js');
const pen = (name) => ({
  spec: all.find((s) => s.name === name),
  vx: 0,
  vy: 0,
  omega: 0,
  x: 400,
  y: 300,
  angle: 0,
});
const world = { pens: all, bounds: { w: 1200, h: 800 } };
const fired = pen('Velocity');
assert.equal(launchMultiplier(fired), 1.1);
launch(fired, fired, 100, 0, 0);
assert.equal(launchMultiplier(fired), 1);
assert.equal(resistance(pen('Origin'), world, false), 0.95);
assert.equal(resistance(pen('Titan'), world, true), 0.85);
assert.equal(resistance(pen('Titan'), world, false), 1);
const king = pen('Monarch');
credited(king);
assert.equal(launchMultiplier(king), 1.25);
const ghost = pen('Phantom');
assert.equal(hostileDuration(ghost, 2), 1);
assert.equal(hostileDuration(ghost, 3), 3);
const polar = pen('Aurora');
relocated(polar);
assert.equal(resistance(polar, world, false), 0.85);
const v = pen('Vanguard');
v.x = 20;
assert.ok(Math.abs(resistance(v, world, true) - 0.82) < 1e-12);
const mirage = pen('Mirage');
relocated(mirage);
assert.equal(launchMultiplier(mirage), 1.25);
launch(mirage, mirage, 80, 0, 0);
relocated(mirage);
assert.equal(launchMultiplier(mirage), 1);
assert.equal(resistance(pen('Sovereign'), { pens: all.slice(0, 3) }, true), 0.85);
for (const name of ['Oracle', 'Spectre', 'Legacy', 'Eclipse']) {
  const spec = pen(name).spec;
  assert.notDeepEqual(
    probe(spec, name === 'Legacy'),
    probe({ ...spec, passive: null }, name === 'Legacy'),
    name,
  );
}
const nova = pen('Nova');
nova.penalty = 2;
assert.equal(flickLimit(nova), 0.5);
nova.rekindled = true;
assert.equal(flickLimit(nova), 0.3);
function strike(name) {
  const a = pen(name),
    b = pen('Requiem');
  a.player = 1;
  b.player = 2;
  b.x = 550;
  launch(a, a, 140, 0, 0);
  integrate({ pens: [a, b], contacts: new Set() });
  assert.equal(launchMultiplier(b), 1.15);
  return b.vx;
}
assert.ok(strike('Ronin') > strike('Origin'));
console.log('16 passives, equal chassis and 48 skin comparisons passed.');
