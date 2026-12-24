import assert from 'node:assert/strict';
import {lightProfiles,lightingFrame,lightAt,penLighting} from '../src/render/scene-lighting.js';
import {surfaces} from '../src/data/desks.js';
import {screenPoint,projectionY} from '../src/render/projection.js';
const event={key:'freezer',x:400,y:300,start:0,duration:2000};
const v={DESK_W:1000,DESK_H:600,scale:.5,offsetX:30,offsetY:20,pixelRatio:2,tilt:projectionY('25d',60),vertical:false};
for(const s of surfaces){assert.ok(lightProfiles[s.kind]);const f=lightingFrame({surface:s,casts:[event,{...event,to:{x:10,y:10}}]},1000,v);assert.equal(f.lights.length,1);assert.ok(lightAt(f,.4,.5)[2]>lightAt(f,0,0)[2]);}
assert.equal(lightingFrame({casts:[event,event]},1000,{...v,economy:true}).lights.length,1);
assert.equal(lightingFrame({casts:[event]},1000,{...v,reduced:true}).lights.length,0);
assert.equal(lightingFrame({casts:[event]},1000,{...v,lighting:'classic'}).lights.length,0);
for(const vertical of [false,true]){const q={...v,vertical},s=screenPoint(q,400,300);const l=penLighting(lightingFrame({casts:[event]},1000,q),q,{e:(s.x+q.offsetX)*2,f:(s.y+q.offsetY)*2});assert.ok(Math.abs(l.uv[0]-.4)<1e-9&&Math.abs(l.uv[1]-.5)<1e-9);}
console.log('12 desk lights, bounded public power lighting, camera-space light mapping passed.');
