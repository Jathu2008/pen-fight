import assert from 'node:assert/strict';
process.argv=[process.execPath,import.meta.filename,'0','0'];
await import('./balance.mjs');
const {game,config,DT}=await import('../src/runtime.js');
const {startNewMatch,beginTurn}=await import('../src/game/match.js');
const {createPen}=await import('../src/game/roster.js');
const {usePower}=await import('../src/game/powers.js');
const {step}=await import('../src/game/loop.js');
const {CAST_INTRO_MS}=await import('../src/game/cinematic-clock.js');
config.humanCount=4;
for(const key of ['freezer','melter','polarity']){
 startNewMatch();
 const s=game.state;Object.assign(s,{order:[1,2,3,4],turn:1,round:2,remaining:new Set([1,2,3,4]),models:['normal','normal','normal','normal'],hand:{1:key,2:'freezer',3:'shield',4:'sleeper'}});
 s.pens=[createPen(1,300,300,0),createPen(2,510,300,0),createPen(3,1000,500,0),createPen(4,1100,700,0)];beginTurn();
 const start=game.clock, before=JSON.stringify(s.pens);
 usePower();assert.equal(s.phase,'power_cinematic');assert.equal(s.due-start,CAST_INTRO_MS);
 assert.equal(JSON.stringify(s.pens),before);assert.equal(s.melter,null);
 game.clock=s.due-DT-1;step();assert.equal(s.phase,'power_cinematic');assert.equal(JSON.stringify(s.pens),before);
 step();assert.notEqual(s.phase,'power_cinematic');assert.equal(s.cinematic,null);
 assert.ok(s.pens[0].used,'power consumed only after deadline');
 if(key==='freezer')assert.equal(s.pens[0].freezerShotsLeft,2); // Existing balance: two remaining boosted shots after current move is prepared.
 if(key==='melter'){assert.ok(s.melter);assert.equal(s.melter.end-game.clock,3000);}
 if(key==='polarity')assert.ok(s.pens[1].vx>0);
}
console.log('Local active cast deadline, immutable pre-cast pens and reaction duration passed.');
