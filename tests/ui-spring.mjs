import assert from 'node:assert/strict';
import {springStep,springFrame,springRest,pointerTarget} from '../src/ui/spring.js';
const initial={x:0,v:0};
const simulate=(hz,seconds,target=1)=>{let s=initial;for(let n=0;n<Math.round(hz*seconds);n++)s=springStep(s,target,1/hz);return s;};
for(const hz of [30,60,120,144]){const x=simulate(hz,1);assert(springRest(x,1));}
assert(Math.abs(simulate(30,.4).x-simulate(120,.4).x)<1e-9);
let x=initial,overshoot=0;for(let i=0;i<120;i++){x=springStep(x,1,1/120);overshoot=Math.max(overshoot,x.x);}assert(overshoot>1&&overshoot<1.05);
for(let i=0;i<120;i++)x=springStep(x,0,1/120);assert(springRest(x,0));
assert.deepEqual(pointerTarget(50,50,100,100),{x:0,y:0});assert.deepEqual(pointerTarget(200,-10,100,100),{x:1,y:-1});
assert(Number.isFinite(springStep(initial,1,12).x));
console.log('Analytic UI spring: frame-rate independence, overshoot, settling and bounded target passed');
// Batched coefficients preserve the original closed-form spring exactly.
function original(state,target,seconds,frequency,damping){
 const t=Math.max(0,Math.min(.1,seconds)),w=2*Math.PI*frequency,z=Math.min(.99,Math.max(.01,damping)),d=w*Math.sqrt(1-z*z),a=state.x-target,b=(state.v+z*w*a)/d,decay=Math.exp(-z*w*t),c=Math.cos(d*t),s=Math.sin(d*t),y=a*c+b*s;
 return {x:target+decay*y,v:decay*(-z*w*y+d*(-a*s+b*c))};
}
for(const dt of [0,1/144,1/60,1/25,.1,12])for(const freq of [1.9,2.7,3.6]){
 const advance=springFrame(dt,freq,.78);
 for(const target of [-22,0,22])for(const state of [{x:0,v:0},{x:1.5,v:-8},{x:-17,v:42}])assert.deepEqual(advance(state,target),original(state,target,dt,freq,.78));
}
console.log('Batched lattice springs preserve original trajectories');
