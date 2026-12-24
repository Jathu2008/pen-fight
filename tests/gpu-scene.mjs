import assert from 'node:assert/strict';
import {projectedRect} from '../src/render/gpu-scene.js';
const p={origin:[0,0,0],rows:[[1,0,0],[0,1,0],[0,0,1]]};
const t={a:2,b:0,c:0,d:2,e:100,f:50};
assert.deepEqual(projectedRect([-10,-5,-2],[10,5,2],p,t,200,100),{x:78,y:38,pw:44,ph:24,bounds:[-11,-6,22,12]});
const clipped=projectedRect([-10,-5,-2],[10,5,2],p,{...t,e:3},200,100);
assert.equal(clipped.x,0);assert.equal(clipped.pw,25);
assert.equal(projectedRect([-1,-1,-1],[1,1,1],p,{...t,b:1},200,100),null);
console.log('Direct scene projection bounds and clipping passed.');
