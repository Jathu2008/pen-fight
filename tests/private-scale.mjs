import assert from 'node:assert/strict';
import {arenaFor,OPEN,FINAL,surfaces,surfaceMu} from '../src/data/desks.js';
import {makeSurface} from '../src/physics/terrain.js';
import {frictionCoefficient,surfaceDrag} from '../src/physics/friction.js';
import {PEN_TYPES} from '../src/data/pens.js';
import {PLAYER_COLORS} from '../src/data/players.js';
import {view} from '../src/runtime.js';
assert.deepEqual(arenaFor(4),{w:1440,h:900});assert.deepEqual(arenaFor(8),{w:1600,h:1000});assert.deepEqual(arenaFor(8),OPEN);assert.deepEqual(arenaFor(10),{w:1760,h:1100});assert.deepEqual(arenaFor(12),{w:1920,h:1200});assert.deepEqual(FINAL,{w:960,h:600});
assert.equal(Object.keys(PLAYER_COLORS).length,12);
assert.ok(new Set(surfaces.map(s=>s.mu)).size>6);
for(const s of surfaces){assert.ok(s.mu>=.20&&s.mu<=.26);assert.equal(makeSurface(s,1).mu,s.mu);assert.equal(frictionCoefficient({},false,{settings:{desk:s.kind}}),s.mu);assert.equal(frictionCoefficient({simulationMu:s.mu}),s.mu);}
view.DESK_W=1800;view.DESK_H=1125;
const p={player:1,spec:PEN_TYPES.normal,x:900,y:560,angle:0,vx:5,vy:0,omega:0,capless:false};
const a={...p},b={...p};
surfaceDrag(a,.5,{settings:{desk:'glass'}});surfaceDrag(b,.5,{settings:{desk:'mat'}});
assert.ok(a.vx>b.vx&&b.vx<p.vx,'higher base friction removes more speed');
assert.equal(surfaceMu('rain'),.23);assert.equal(frictionCoefficient({timeScar:true,externalMotion:true},false,{settings:{desk:'mat'}}),.05);
console.log('Arena dimensions, twelve-player palette, desk friction and special modifiers passed.');
