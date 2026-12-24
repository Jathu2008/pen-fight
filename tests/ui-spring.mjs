import assert from 'node:assert/strict';
import {springStep,springRest,pointerTarget} from '../src/ui/spring.js';
const initial={x:0,v:0};
const simulate=(hz,seconds,target=1)=>{let s=initial;for(let n=0;n<Math.round(hz*seconds);n++)s=springStep(s,target,1/hz);return s;};
for(const hz of [30,60,120,144]){const x=simulate(hz,1);assert(springRest(x,1));}
assert(Math.abs(simulate(30,.4).x-simulate(120,.4).x)<1e-9);
let x=initial,overshoot=0;for(let i=0;i<120;i++){x=springStep(x,1,1/120);overshoot=Math.max(overshoot,x.x);}assert(overshoot>1&&overshoot<1.05);
for(let i=0;i<120;i++)x=springStep(x,0,1/120);assert(springRest(x,0));
assert.deepEqual(pointerTarget(50,50,100,100),{x:0,y:0});assert.deepEqual(pointerTarget(200,-10,100,100),{x:1,y:-1});
assert(Number.isFinite(springStep(initial,1,12).x));
console.log('Analytic UI spring: frame-rate independence, overshoot, settling and bounded target passed');