import assert from 'node:assert/strict';
import {PEN_TYPES} from '../src/data/pens.js';
import {finishes,penFinishes,materialProfile,finishFor} from '../src/render/pen-materials.js';
import {penMesh} from '../src/render/pen-meshes.js';
for(const spec of Object.values(PEN_TYPES)){
 assert.equal(penFinishes[spec.id].length,3);
 for(const tier of ['standard','epic','mythic'])for(const capless of [false,true]){
  const mesh=penMesh({spec,tier,capless});
  assert.equal(mesh.designId,spec.id);assert.equal(mesh.tier,tier);
  for(const face of mesh.faces){const profile=materialProfile(spec.id,tier,face.material);assert.equal(profile.length,4);assert.ok(profile.every(Number.isFinite));}
  assert.equal(mesh.L,spec.length-(capless?spec.loss:0));assert.equal(mesh.W,spec.width);
 }
}
assert.ok(Object.keys(finishes).length>=15);
assert.notEqual(finishFor('heavy','standard','body'),finishFor('akuru','standard','body'));
console.log('Cosmetic material profiles cover every pen and edition without changing model dimensions.');
