import assert from 'node:assert/strict';
import {poseSnapshot,interpolatePose,relocationPose,entrancePose,replayCamera,captureMotion,liveMotionPose} from '../src/render/motion-pose.js';
const p={player:1,x:0,y:0,angle:3.1,rollAngle:6.2,capless:true,eliminated:false,invisibleTurns:0,fallProgress:0,tip:null};
const q={...p,x:10,y:4,angle:-3.1,rollAngle:.1};
const a=interpolatePose(poseSnapshot(p),q,.5);
assert.equal(a.x,5);assert.equal(a.y,2);assert.ok(Math.abs(a.angle-Math.PI)<.01);assert.ok(a.rollAngle>6.2);
assert.equal(interpolatePose(poseSnapshot(p),{...q,x:400},.5).x,400);
assert.equal(interpolatePose(poseSnapshot(p),{...q,capless:false},.5).x,10);
assert.equal(interpolatePose(poseSnapshot(p),{...q,invisibleTurns:1},.5).x,10);
assert.equal(p.x,0);assert.equal(q.x,10);
const move={x:250,y:100,angle:0};assert.equal(relocationPose(p,move,0).x,0);assert.equal(relocationPose(p,move,1).x,250);assert.ok(relocationPose(p,move,.5).visualLift>20);
assert.equal(entrancePose(1,4).lift,0);
const state={phase:'moving',pens:[p]};captureMotion(state,0);assert.equal(liveMotionPose(q,state,8,8,4).x,5);state.phase='aim';assert.equal(liveMotionPose(q,state,8,8,4).x,10);
for(const elevation of [35,45,60,75,90])for(const vertical of [false,true]){
 const v={elevation,tilt:Math.sin(elevation*Math.PI/180),scale:.5,offsetX:10,offsetY:20,DESK_W:1600,DESK_H:1000,vertical};
 const c=replayCamera(v,.5);assert.ok(c.scale<=v.scale&&c.scale*c.tilt<=v.scale*v.tilt+1e-9);assert.ok(c.offsetX>=v.offsetX&&c.offsetY>=v.offsetY);
}
console.log('Presentation-only interpolation, visibility discontinuities, entrances, relocation and replay camera passed.');
