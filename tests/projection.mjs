import assert from 'node:assert/strict';
import {projectionY,screenPoint,deskPoint,projectedLength} from '../src/render/projection.js';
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
