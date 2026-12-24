import assert from 'node:assert/strict';
import {parsePath,fans,identity,multiply,inverse,transformPoint,strokeMesh} from '../src/render/vector-path.js';
const paths=parsePath('M0 0H10V10H0ZM2 2L2 8 8 8 8 2Z');
assert.equal(paths.length,2);assert.ok(paths.every(p=>p.closed));assert.equal(fans(paths,identity()).length,24);
const curve=parsePath('M0 0Q5 10 10 0T20 0C22 5 24 5 26 0S30 -5 32 0');
assert.deepEqual(curve[0].points.at(-1),[32,0]);assert.ok(curve[0].points.every(p=>p.every(Number.isFinite)));
const m=multiply([2,0,0,3,4,5],[1,0,0,1,7,8]);const p=[2,3];assert.deepEqual(transformPoint(inverse(m),transformPoint(m,p)),p);
assert.ok(strokeMesh(paths,identity(),2).length>0);
console.log('SVG contours, nonzero winding fans, curves, transforms and stroke geometry passed.');
