import assert from 'node:assert/strict';
import {triangulateMesh} from '../src/render/webgl-pen.js';
const mesh={vertices:new Float32Array([0,0,0,1,0,0,1,1,0,0,1,0]),palette:{body:0x336699,emit:0xffffff},faces:[{ids:[0,1,2,3],material:'body',nx:0,ny:0,nz:1,x:0.5,decals:[{ids:[0,1,2],material:'emit',x:0.5}]}]};
const {data,count,lo,hi}=triangulateMesh(mesh,{body:[.3,.6,.2],emit:[.8,.2,.1]});
assert.equal(count,9);assert.equal(data.length,180);assert.ok(data.every(Number.isFinite));
assert.deepEqual(lo,[0,0,0]);assert.deepEqual(hi,[1,1,0]);
assert.equal(data[15],0);assert.equal(data[6*20+15],1);assert.equal(data[6*20+13],1);
console.log('GPU triangulation, inherited decal normal, materials and bounds passed.');

assert.ok(data[16]>=0 && data[16]<=1);
