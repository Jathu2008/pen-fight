import assert from 'node:assert/strict';
import { PEN_TYPES } from '../src/data/pens.js';
import { penMesh } from '../src/render/pen-meshes.js';
import { penProjection,gameplayMeshLow } from '../src/render/pen-mesh-renderer.js';

const models = Object.values(PEN_TYPES);
const tiers = ['standard', 'epic', 'mythic'];
const unique = new Set();
for (const spec of models) for (const tier of tiers) for (const capless of [false, true]) {
  const args = { spec, tier, capless };
  const full = penMesh(args);
  const low = penMesh(args, true);
  assert.equal(penMesh(args), full, 'reuse a mesh across players');
  assert.ok(low.faces.length < full.faces.length, spec.id + ' economy geometry');
  assert.equal(full.L, spec.length - (capless ? spec.loss : 0));
  const signature = full.vertices.join();
  assert.ok(!unique.has(signature), spec.id + ' must have distinct geometry for each edition');
  unique.add(signature);
  for (const mesh of [full, low]) {
    const x = mesh.vertices.filter((v, i) => i % 3 === 0);
    assert.ok(mesh.vertices.every(Number.isFinite));
    assert.ok(mesh.vertices.filter((v, i) => i % 3 === 2).some(z => z < -1));
    assert.ok(mesh.vertices.filter((v, i) => i % 3 === 2).some(z => z > 1));
    assert.equal(Math.max(...x), mesh.L / 2);
    assert.equal(Math.min(...x), -mesh.L / 2);
    assert.equal(mesh.faces.some(f => f.material === 'nib'), capless);
    assert.equal(mesh.faces.some(f => f.decals), tier !== 'standard');
    assert.ok(mesh.faces.every(f => f.ids.every(i => i * 3 + 2 < mesh.vertices.length)));
  }
}

function project(pose, p) {
  const { rows, origin } = penProjection(pose);
  return rows.map((r, i) => origin[i] + r.reduce((v, n, j) => v + n * p[j], 0));
}
for (const yaw of [0, 0.7, Math.PI / 2]) {
  const a = project({ yaw }, [25, 0, 0]);
  assert.ok(Math.abs(a[0] - 25 * Math.cos(yaw)) < 1e-6);
  assert.ok(Math.abs(a[1] - 25 * Math.sin(yaw) * Math.SQRT1_2) < 1e-6);
  const high = project({ yaw }, [25, 0, 10]);
  assert.ok(high[1] < a[1] && high[2] > a[2]);
  const rolled = project({ yaw, roll: Math.PI }, [25, 0, 10]);
  assert.ok(rolled[1] > a[1] && rolled[2] < a[2]);
  const pivot = [12, 2, 0], tipped = { yaw, pivotX: 12, pivotY: 2, pitch: 0.5 };
  assert.ok(project(tipped, pivot).every((v, i) => Math.abs(v - project({ yaw }, pivot)[i]) < 1e-6));
}
console.log('96 distinct capped/uncapped designs at two detail levels, roll and edge hinge verified.');

for(const spec of models){const p={spec};assert.equal(gameplayMeshLow(p,.2,1,false,'auto'),true);assert.equal(gameplayMeshLow(p,2,2,false,'auto'),false);assert.equal(gameplayMeshLow(p,.2,1,false,'high'),false);assert.equal(gameplayMeshLow(p,2,2,true,'low'),true);}
console.log('Gameplay mesh LOD tracks screen size and quality; close-up full geometry retained.');
