// Closed-form damped harmonic oscillator; stable across irregular frame intervals.
// State lives solely in presentation; no connection to the simulation clock.
export function springStep(state,target,seconds,frequency=3.6,damping=.78){
 const t=Math.max(0,Math.min(.1,seconds)),w=2*Math.PI*frequency,z=Math.min(.99,Math.max(.01,damping)),d=w*Math.sqrt(1-z*z),a=state.x-target,b=(state.v+z*w*a)/d,decay=Math.exp(-z*w*t),c=Math.cos(d*t),s=Math.sin(d*t);
 const y=a*c+b*s;
 return {x:target+decay*y,v:decay*(-z*w*y+d*(-a*s+b*c))};
}
export function springRest(state,target){return Math.abs(state.x-target)<.015&&Math.abs(state.v)<.08;}
export function pointerTarget(x,y,w,h){
 return {x:Math.max(-1,Math.min(1,2*x/Math.max(1,w)-1)),y:Math.max(-1,Math.min(1,2*y/Math.max(1,h)-1))};
}
