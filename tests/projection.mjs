import assert from 'node:assert/strict';
import {projectionY,screenPoint,deskPoint,projectedLength,fitProjectedDesk} from '../src/render/projection.js';
let checks=0;
for(const elevation of [35,45,60,75,90])for(const renderer of ['2d','25d','25d-cpu'])for(const vertical of [false,true])for(const scale of [.2,.65,1.4])for(const DESK_H of [600,1000,1200]){
 const v={scale,vertical,DESK_H,tilt:projectionY(renderer,elevation)};
 for(const x of [-140,0,30,800,1920])for(const y of [-140,0,75,DESK_H,DESK_H+140]){
  const p=screenPoint(v,x,y),q=deskPoint(v,p.x,p.y);
  assert.ok(Math.abs(x-q.x)<1e-9&&Math.abs(y-q.y)<1e-9);checks++;
  const b=screenPoint(v,x+25,y-39);
  assert.ok(Math.abs(projectedLength(v,25,-39)-Math.hypot(b.x-p.x,b.y-p.y))<1e-9);
 }
}
assert.equal(projectionY('2d'),1);
assert.ok(Math.abs(projectionY('25d')-Math.SQRT1_2)<1e-12,'45 degree camera');
console.log('Projection and inverse pointer mapping:',checks,'round trips passed');

for(const [width,height] of [[1920,1080],[1828,955],[1536,864],[1366,768],[1280,720],[1024,768],[768,1024],[430,932],[390,844],[360,800],[844,390]])for(const elevation of [35,45,60,75,90])for(const zoom of [.75,.85,.95,1])for(const compact of [false,true]){
 const deskW=960,deskH=600,tilt=projectionY('25d',elevation),top=36,bottom=100,right=width>1000?260:0;
 const f=fitProjectedDesk({width,height,deskW,deskH,tilt,top,bottom,right,inset:8,portrait:width<height,zoom,compact});
 assert.ok(f.offsetX>=0&&f.offsetY>=top&&f.offsetX+f.projectedW<=width-right+1e-9&&f.offsetY+f.projectedH<=height-bottom+1e-9);
 const v={...f,DESK_H:deskH,tilt};
 for(const [x,y] of [[0,0],[deskW,0],[0,deskH],[deskW,deskH]]){
  const p=screenPoint(v,x,y),q=deskPoint(v,p.x,p.y);
  assert.ok(Math.abs(x-q.x)<1e-8&&Math.abs(y-q.y)<1e-8);
 }
}
console.log('Adaptive camera framing: all viewport, elevation, zoom and compact combinations passed');

for(let angle=35;angle<=90;angle+=.5){
 const tilt=projectionY('25d',angle);assert.ok(Math.abs(tilt-Math.sin(angle*Math.PI/180))<1e-12);
 for(const orientation of [true,false]){
  const f=fitProjectedDesk({width:390,height:844,deskW:1600,deskH:1000,tilt,top:36,bottom:184,inset:6,orientation});
  assert.equal(f.vertical,orientation);assert.ok(f.offsetX>=6-1e-9&&f.offsetY>=42-1e-9&&f.offsetX+f.projectedW<=384+1e-9&&f.offsetY+f.projectedH<=654+1e-9);
 }
}
console.log('Interpolated elevation framing and fixed orientation verified');
