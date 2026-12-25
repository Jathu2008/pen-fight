import assert from 'node:assert/strict';
import {sandboxSpeed,stableCheckpoint,saveCheckpoint,takeCheckpoint,MAX_CHECKPOINTS} from '../src/game/sandbox-tools.js';
const s={experiment:true,phase:'aim',drag:{active:false},pens:[{player:1,x:100,y:100,vx:0,vy:0,omega:0}],randomState:12,remaining:new Set([1]),particles:[{}],fxBolts:[{}],casts:[{}],sandboxSpeed:.25};
assert.equal(sandboxSpeed(s,null),.25);assert.equal(sandboxSpeed(s,{}),1);assert.equal(sandboxSpeed({...s,experiment:false},null),1);
assert.ok(stableCheckpoint(s));assert.ok(!stableCheckpoint({...s,phase:'moving'}));assert.ok(!stableCheckpoint({...s,network:true}));assert.ok(!stableCheckpoint({...s,pens:[{vx:1}]}));
const history=[];for(let i=0;i<10;i++){s.pens[0].x=i;assert.ok(saveCheckpoint(history,s,i));}
assert.equal(history.length,MAX_CHECKPOINTS);s.pens[0].x=999;const prior=takeCheckpoint(history);assert.equal(prior.state.pens[0].x,9);assert.equal(prior.clock,9);assert.ok(prior.state.remaining.has(1));assert.equal(prior.state.casts.length,0);assert.equal(prior.state.randomState,12);assert.equal(history.length,MAX_CHECKPOINTS-1);console.log('Local-only sandbox controls and bounded checkpoint isolation passed.');
