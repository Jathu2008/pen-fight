import assert from 'node:assert/strict';
import {motionMs,sampleAt,samplePen,liveCasts,newCast} from '../src/network/timeline.js';
let checks=0;const eq=(a,b,s)=>{assert.deepEqual(a,b,s);checks++;},ok=(x,s)=>{assert.ok(x,s);checks++;};
const pose=(x,a=0,out=0,cap=0,tip=null)=>[x,100,a,out,4,2,1,3,cap,tip];
const frames=[[pose(0)],[pose(20)],[pose(100)]],ticks=[0,20,100];
let f=sampleAt(frames,ticks,.5),p={eliminated:false};samplePen(p,f.a[0],f.b[0],f.u);eq(p.x,50,'irregular samples use real tick offsets');
eq(sampleAt(frames,ticks,1).u,1,'last frame reached');
eq(motionMs(120),1000,'real time');eq(motionMs(2400),3000,'bounded slow action');eq(motionMs(0),120,'short action minimum');
samplePen(p,pose(50,0),pose(60,Math.PI*3),.5);eq(p.angle,Math.PI*1.5,'fast spin preserved');
samplePen(p,pose(10),pose(900),.5);eq(p.x,10,'teleport does not glide');samplePen(p,pose(10),pose(900),1);eq(p.x,900,'teleport lands');
samplePen(p,pose(10),[null,null,null,1],1);eq(p.invisibleTurns,1,'hidden never rendered');samplePen(p,[null,null,null,1],pose(20),1);eq(p.invisibleTurns,0,'return visible');eq(p.x,20,'return pose');
samplePen(p,pose(20),pose(25,0,1),1);eq(p.eliminated,true,'elimination');eq(p.fallProgress,0,'fall starts');samplePen(p,pose(25,0,1),pose(25,0,1),1);eq(p.fallProgress,0,'no repeat reset');
samplePen(p,pose(20,0,0,0,[1,2,0,1,.1,.1]),pose(30,0,0,1,[3,4,0,1,.3,.3]),.5);eq(p.tip.x,2,'smooth tipping');eq(p.capless,false,'cap remains until event');samplePen(p,pose(20),pose(30,0,0,1),1);eq(p.capless,true,'cap removed');
const cast=newCast({key:'freezer'},100,false,3),hit=newCast({key:'block',to:{player:1}},200,false,3);
eq(cast.duration,2100,'original cast duration');eq(hit.duration,2520,'original hit duration');eq(newCast({key:'freezer'},100,true,3).duration,950,'reduced motion');eq(liveCasts([cast,hit],2200),[hit],'next action retains active hit');eq(liveCasts([cast,hit],3000),[],'expired cleared');ok(liveCasts(Array.from({length:100},()=>cast),100).length<=64,'bounded FX memory');
// Explicit portal epochs must be discrete, but legitimate fast travel is continuous.
const longA=[...pose(10),0],longB=[...pose(910),0];samplePen(p,longA,longB,.5);eq(p.x,460,'fast motion with same epoch');
samplePen(p,longA,[...pose(910),1],.5);eq(p.x,10,'portal epoch prevents glide');
console.log('Network animation timeline:',checks,'assertions passed');
