// Closed-form damped harmonic oscillator; stable across irregular frame intervals.
// State lives solely in presentation; no connection to the simulation clock.
// Reuse time-dependent coefficients across every spring in a decorative frame.
export function springFrame(seconds,frequency=3.6,damping=.78){
 const t=Math.max(0,Math.min(.1,seconds)),w=2*Math.PI*frequency,z=Math.min(.99,Math.max(.01,damping)),d=w*Math.sqrt(1-z*z),decay=Math.exp(-z*w*t),c=Math.cos(d*t),s=Math.sin(d*t);
 return (state,target)=>{
  const a=state.x-target,b=(state.v+z*w*a)/d,y=a*c+b*s;
  return {x:target+decay*y,v:decay*(-z*w*y+d*(-a*s+b*c))};
 };
}
export function springStep(state,target,seconds,frequency=3.6,damping=.78){
 return springFrame(seconds,frequency,damping)(state,target);
}
export function springRest(state,target){return Math.abs(state.x-target)<.015&&Math.abs(state.v)<.08;}
export function pointerTarget(x,y,w,h){
 return {x:Math.max(-1,Math.min(1,2*x/Math.max(1,w)-1)),y:Math.max(-1,Math.min(1,2*y/Math.max(1,h)-1))};
}

// Attractive displacement from the untransformed icon centre, not the button centre.
// A smooth radial cap keeps distant pointers from displacing icons excessively.
export function magneticOffset(px,py,cx,cy,limit=7){
 const dx=px-cx,dy=py-cy,d=Math.hypot(dx,dy);
 if(!Number.isFinite(d)||d===0||limit<=0)return {x:0,y:0};
 const strength=limit*Math.tanh(d/55)/d;
 return {x:dx*strength,y:dy*strength};
}
