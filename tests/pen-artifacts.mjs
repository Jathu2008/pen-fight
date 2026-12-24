import assert from 'node:assert/strict';
import {PEN_TYPES} from '../src/data/pens.js';
import {artifacts} from '../src/render/pen-artifacts.js';
import {opticalProfile,hasTransmission} from '../src/render/pen-materials.js';
import {penMesh} from '../src/render/pen-meshes.js';
assert.equal(Object.keys(artifacts).length,16);
for(const spec of Object.values(PEN_TYPES)){
 const a=artifacts[spec.id];assert.ok(a.name&&a.profile.length===4);
 const m=penMesh({spec,tier:'mythic'});
 assert.equal(m.L,spec.length);assert.equal(m.W,spec.width);
 assert.ok(m.faces.some(f=>f.material==='emit'));
 if(a.transmission){assert.ok(hasTransmission(m));assert.ok(a.ior>1&&a.transmission<1);}
 assert.deepEqual(opticalProfile(spec.id,'standard','body'),[0,1]);
}
console.log('16 Mythic artifact profiles, optical materials and regulation chassis verified.');
