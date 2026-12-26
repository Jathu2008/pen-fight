import assert from 'node:assert/strict';
import {seasonalState} from '../src/ui/home-easter-eggs.js';
import {latticeEffectTarget} from '../src/ui/lattice-effects.js';
const at=(m,d)=>seasonalState(new Date(2027,m-1,d,12));
for(const [m,d,season] of [[12,21,''],[12,22,'snow'],[12,25,'snow'],[12,28,'snow'],[12,29,''],[12,31,'new-year'],[1,1,'new-year'],[1,2,'new-year'],[1,3,''],[10,24,''],[10,25,'halloween'],[10,31,'halloween'],[11,1,'']])assert.equal(at(m,d).season,season);
assert.equal(at(4,1).april,true);assert.equal(at(4,2).april,false);
const field={x:300,y:300,start:0};
const target=(kind,x,y,t)=>latticeEffectTarget({...field,kind},x,y,t,1200,800);
assert.deepEqual(target('orbit',300,300,500),{x:0,y:0});
assert.deepEqual(target('orbit',750,300,500),{x:0,y:0});
const orbit=target('orbit',380,300,600);assert.ok(orbit.x<0&&Math.abs(orbit.y)>1);
for(const kind of ['repel','shock']){const outward=target(kind,450,300,250);assert.ok(outward.x>0);assert.equal(outward.y,0);assert.deepEqual(target(kind,450,300,1300),{x:0,y:0});}
console.log('Season boundaries and secret force fields passed.');
