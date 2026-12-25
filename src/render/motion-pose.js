// Pure presentation functions. The simulation's pen objects are never mutated.
export const unit=x=>Math.max(0,Math.min(1,x));
export const smooth=x=>{const t=unit(x);return t*t*(3-2*t);};
export const smoother=x=>{const t=unit(x);return t*t*t*(10+t*(-15+6*t));};
export const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const lerp=(a,b,t)=>a+(b-a)*t;
export function poseSnapshot(p){
 return {player:p.player,x:p.x,y:p.y,angle:p.angle,rollAngle:p.rollAngle||0,capless:!!p.capless,
  eliminated:!!p.eliminated,invisibleTurns:p.invisibleTurns||0,fallProgress:p.fallProgress||0,
  tip:p.tip?{...p.tip}:null,fall:p.fall?{...p.fall}:null};
}
export function interpolatePose(a,b,t,maxJump=90){
 if(!a||!b||a.player!==b.player||a.eliminated!==!!b.eliminated||a.invisibleTurns!==(b.invisibleTurns||0)||
   !!a.capless!==!!b.capless||Math.hypot(b.x-a.x,b.y-a.y)>maxJump)return {...b};
 t=unit(t);
 const out={...b,x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),angle:a.angle+angleDelta(a.angle,b.angle)*t,
  rollAngle:(a.rollAngle||0)+angleDelta(a.rollAngle||0,b.rollAngle||0)*t,
  fallProgress:lerp(a.fallProgress||0,b.fallProgress||0,t)};
 if(a.tip&&b.tip&&Math.hypot(a.tip.x-b.tip.x,a.tip.y-b.tip.y)<4)out.tip={...b.tip,pitch:lerp(a.tip.pitch,b.tip.pitch,t),x:lerp(a.tip.x,b.tip.x,t),y:lerp(a.tip.y,b.tip.y,t)};
 else if(!a.tip&&b.tip)out.tip={...b.tip,pitch:b.tip.pitch*t};
 else if(a.tip&&!b.tip)out.tip=t<1?{...a.tip,pitch:a.tip.pitch*(1-t)}:null;
 return out;
}
let previous=null,owner=null,at=-1;
export function captureMotion(state,clock){
 owner=state;at=clock;previous=new Map(state.pens.map(p=>[p.player,poseSnapshot(p)]));
}
export function liveMotionPose(p,state,clock,dt,accumulator){
 if(owner!==state||!previous||state.phase!=='moving'||Math.abs(clock-at-dt)>.01)return p;
 return interpolatePose(previous.get(p.player),p,accumulator/dt,45);
}
export function relocationPose(p,shift,t){
 const u=smoother(t),arc=Math.sin(Math.PI*u),distance=Math.hypot(shift.x-p.x,shift.y-p.y);
 const height=Math.min(38,12+distance*.065)*arc;
 return {...p,x:lerp(p.x,shift.x,u),y:lerp(p.y,shift.y,u),
  angle:p.angle+angleDelta(p.angle,shift.angle)*u,visualLift:height,
  visualRoll:arc*.48*Math.sign(angleDelta(p.angle,shift.angle)||1),visualPitch:-Math.sin(2*Math.PI*u)*.16};
}
export function entrancePose(t,index){
 t=unit(t);const arrival=1-smooth(t/.66),wave=Math.sin(Math.PI*t),family=index%4;
 return {lift:(family===2?16:28)*arrival,roll:arrival*(family===0?1.4:family===1?-1.3:family===2?.35:.8),
  pitch:-.17*wave*Math.sign(family-1.5),charge:wave};
}
export function impactPose(p,reduced=false){
 if(reduced)return {roll:0,pitch:0};
 const co=Math.cos(p.angle),si=Math.sin(p.angle);
 const lateral=(p.vy||0)*co-(p.vx||0)*si,axial=(p.vx||0)*co+(p.vy||0)*si;
 const compression=unit(Math.abs(p.compression||0)),spin=(p.omega||0)*(p.spec?.length||100)*.5;
 return {roll:Math.atan((lateral+spin*.18)*.065)*.54,pitch:Math.atan(axial*.025)*(.12+.88*compression)*.12};
}
// A full-board replay-only dolly. Never changes live input projection.
export function replayCamera(v,progress){
 const a=v.elevation||45,t=unit(progress),wave=Math.sin(Math.PI*t);
 const elevation=Math.max(35,Math.min(90,a+(a>78?-8:8)*wave));
 const tilt=Math.sin(elevation*Math.PI/180),old=v.tilt||1,scale=v.scale*Math.min(1,old/tilt)*(1-.035*wave);
 const width=v.vertical?v.DESK_H:v.DESK_W,height=v.vertical?v.DESK_W:v.DESK_H;
 return {elevation,tilt,scale,offsetX:v.offsetX+width*(v.scale-scale)/2,
  offsetY:v.offsetY+height*(v.scale*old-scale*tilt)/2};
}

// Screen-space drop remains independent of the playable desk and collision geometry.
export function fallingPose(p){
 const u=unit(p.eliminated?p.fallProgress||0:0),t=u*32,drop=.5*(9810/3600)*t*t*.29;
 const fall=p.fall||{},side=(fall.vy||0)*Math.cos(p.angle)-(fall.vx||0)*Math.sin(p.angle);
 return {t,drop,spin:(fall.spin||0)*t,roll:Math.atan(side*.08)*u*1.5,pitch:.72*smoother(u),scale:1/(1+drop/270),alpha:1-smooth((u-.18)/.82)};
}
