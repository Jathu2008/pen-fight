import assert from 'node:assert/strict';import {latticeTarget,dotLayout} from '../src/ui/decorative-fx.js';
assert.deepEqual(latticeTarget(150,0),{x:0,y:0});assert.deepEqual(latticeTarget(0,0),{x:0,y:0});
const right=latticeTarget(30,0),left=latticeTarget(-30,0);assert(right.x>0&&left.x<0&&right.x===-left.x&&right.x<=22);
for(const [w,h] of [[320,568],[1280,800],[3840,2160]]){const p=dotLayout(w,h,21,2400);assert(p.length>0&&p.length<=2400&&p.every(q=>q.x<w&&q.y<h));}
console.log('Decorative lattice radius, repulsion direction and bounded dot count passed');
assert(dotLayout(390,844,21,2400).length>=650);assert(dotLayout(1280,800,21,2400).length>=1000);
