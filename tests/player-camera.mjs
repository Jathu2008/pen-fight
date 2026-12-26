import assert from 'node:assert/strict';
import {fitProjectedDesk,screenPoint,deskPoint,projectionY} from '../src/render/projection.js';
import {cameraSubject,targetPlayerPose,projectPlayerFrame,smoothPlayerPose,overviewPose,trackingPoint} from '../src/render/player-camera.js';
const own={player:1,isCPU:false,x:400,y:250},cpu={player:2,isCPU:true,x:1000,y:600};
const state={phase:'aim',turn:1,pens:[own,cpu]};
assert.equal(cameraSubject(state).subject,own);
assert.equal(cameraSubject({...state,phase:'moving',cameraSeat:2}).subject,cpu);
assert.equal(cameraSubject({...state,turn:2,pens:[own,{...cpu,invisibleTurns:1}]}),null);
assert.equal(cameraSubject({...state,practice:true,experiment:true}).subject,own);
assert.equal(trackingPoint(cpu,own,16,1),cpu);
assert.equal(trackingPoint(cpu,{...cpu,x:0},16,1),cpu);
assert.deepEqual(trackingPoint(cpu,{...cpu,x:984},16,1),{x:1050,y:600});
assert.equal(cameraSubject({...state,turn:2,phase:'ai_thinking'}).subject,cpu);
assert.equal(cameraSubject({...state,turn:2,phase:'moving'}).subject,cpu);
assert.equal(cameraSubject({...state,controlledPlayer:2}).subject,cpu);
for(const phase of ['placement','returning','relocate','select_target','gravity_pick','collab_move','melter_escape','redirect','match_over','replay','dice_roll'])assert.equal(cameraSubject({...state,phase}),null);
assert.equal(cameraSubject({...state,pens:[{...own,eliminated:true},cpu]}),null);
assert.equal(cameraSubject({...state,pens:[{...own,invisibleTurns:1},cpu]}),null);
assert.equal(cameraSubject({...state,practice:true}),null);
const nextHuman={...cpu,isCPU:false};
assert.equal(cameraSubject({...state,turn:2,pens:[own,nextHuman]}).subject,nextHuman);
let count=0;
for(const [width,height] of [[1920,1080],[1366,768],[1024,768],[768,1024],[390,844],[360,800],[844,390]])for(const elevation of [35,45,60,75,90])for(const vertical of [false,true])for(const compact of [false,true]){
 const fit={width,height,deskW:compact?800:1440,deskH:compact?500:900,tilt:projectionY('25d',elevation),top:36,bottom:width<height?150:22,right:width>=1000?280:0,inset:8,portrait:width<height,compact,orientation:vertical,zoom:1};
 const base=fitProjectedDesk(fit);
 assert.deepEqual(projectPlayerFrame(fit,base,overviewPose(fit)),base);
 for(const x of [0,70,fit.deskW/2,fit.deskW-70,fit.deskW])for(const y of [0,70,fit.deskH/2,fit.deskH-70,fit.deskH]){
  const subject={x,y};
  const goal=targetPlayerPose(fit,base,subject),frame=projectPlayerFrame(fit,base,goal);
  assert.ok(frame.scale>base.scale);
  const v={...frame,DESK_H:fit.deskH,tilt:fit.tilt},p=screenPoint(v,x,y),inv=deskPoint(v,p.x,p.y);
  assert.ok(Math.abs(inv.x-x)<1e-7&&Math.abs(inv.y-y)<1e-7);
  assert.ok(p.x+frame.offsetX>=-1e-7&&p.x+frame.offsetX<=width-fit.right+1e-7);
  assert.ok(p.y+frame.offsetY>=fit.top-1e-7&&p.y+frame.offsetY<=height-fit.bottom+1e-7);
  const other={x:fit.deskW-x,y:fit.deskH-y};
  const wide=targetPlayerPose(fit,base,subject,other);
  assert.ok(wide.zoom<=goal.zoom&&wide.zoom>=1);
  const both=projectPlayerFrame(fit,base,wide);
  for(const point of [subject,other]){
   const q=screenPoint({...both,DESK_H:fit.deskH,tilt:fit.tilt},point.x,point.y);
   assert.ok(q.x+both.offsetX>=-1e-7&&q.x+both.offsetX<=width-fit.right+1e-7);
   assert.ok(q.y+both.offsetY>=fit.top-1e-7&&q.y+both.offsetY<=height-fit.bottom+1e-7);
  }
  count++;
 }
}
const p={zoom:1,x:300,y:200},goal={zoom:1.85,x:800,y:600};
let n=p;const velocity={};
for(let i=0;i<100;i++)n=smoothPlayerPose(n,goal,16,false,velocity);
assert.deepEqual(n,goal);
assert.deepEqual(smoothPlayerPose(p,goal,16,true),goal);
assert.ok(smoothPlayerPose(p,goal,16).zoom>1&&smoothPlayerPose(p,goal,16).zoom<1.85);
// Equal elapsed times at 30 and 60 fps should give the same framing.
const advance=(dt,frames)=>{
 let pose=p;const speed={};
 for(let i=0;i<frames;i++)pose=smoothPlayerPose(pose,goal,dt,false,speed);
 return pose;
};
const a=advance(1000/30,6),b=advance(1000/60,12);
for(const key of ['zoom','x','y'])assert.ok(Math.abs(a[key]-b[key])<1e-8);
console.log('Player-camera active seats, edge framing, inverse mapping and damping:',count,'cases passed');
