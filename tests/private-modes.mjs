import assert from 'node:assert/strict';
import * as R from '../server/room-model.mjs';
import * as M from '../server/match-model.mjs';
import {MODES,validCount,teamFor,shuffleMode,lastSide,friendlyElimination,initializeTeamPassives,changePassive,chaosRound} from '../src/game/modes.js';
import {inventory,eligible,transition} from '../src/abilities/engine.js';
import {definitions as D} from '../src/abilities/definitions.js';
import {POWER_KEYS} from '../src/data/powers.js';
import {PEN_TYPES} from '../src/data/pens.js';
const t=1000000;
for(const mode of MODES){
 const r=R.makeRoom('ABCDE2',t);
 for(let n=0;n<2;n++){assert.equal(R.addGuest(r,{id:'u'+n,hash:'h'+n,name:'Guest '+n},t),null);R.attachGuest(r,'h'+n,'c'+n,t);}
 const seats=mode==='classic'?2:mode==='chaos'?7:12;
 assert.equal(M.roomCommand(r,'u0',{type:'settings',mode,seats,fillCPU:true,powered:true,traits:true,desk:'rain',difficulty:'easy'},t,19),null);
 for(let n=0;n<2;n++)assert.equal(M.roomCommand(r,'u'+n,{type:'ready',ready:true},t,19),null);
 assert.equal(M.roomCommand(r,'u0',{type:'start'},t,19),null);
 const m=r.match;assert.equal(m.pens.length,seats);assert.equal(m.mode,mode);
 assert.equal(M.publicMatch(m,'u0').mode,mode);
 if(mode.startsWith('team-')){
  for(const p of m.pens)assert.equal(m.pens.filter(q=>q.team===p.team).length,2);
  assert.equal(m.pens.find(p=>p.ownerId==='u0').team,m.pens.find(p=>p.ownerId==='u1').team);
  if(mode==='team-paired')for(let i=0;i<seats;i+=2)assert.equal(teamFor(mode,m.order[i]),teamFor(mode,m.order[i+1]));
 }
 for(const g of r.members)R.detachGuest(r,g.id,g.connection,t);M.repairDeadline(r,t);
 for(let i=0;i<seats;i++)assert.ok(M.automatic(r,m.due),'automatic placement');
 assert.equal(m.phase,'aim');const openingOrder=[...m.order];
 for(let i=0;i<seats;i++){const p=m.pens.find(q=>q.player===m.turn);assert.equal(M.doAction(r,{type:'relocate',x:p.x,y:p.y,angle:p.angle},t+i),null);}
 assert.equal(m.round,2);assert.deepEqual(m.order,openingOrder,'fixed initiative');if(mode==='chaos')assert.equal(m.chaosDealt,2);
 if(mode.startsWith('team-'))assert.equal(m.teamPassivesReady,true);
}
assert.ok(!validCount('team-paired',2)&&!validCount('team-random',7)&&!validCount('chaos',5));
assert.deepEqual(shuffleMode([1,2,3,4,5,6],'team-paired',()=>0).map(n=>Math.ceil(n/2)),[1,1,2,2,3,3]);
const pen=(player,team,assignedPower)=>({player,team,assignedPower,bank:[],spec:PEN_TYPES.normal,x:300+player*150,y:450,angle:0,used:false,placed:true,eliminated:false,freezerShotsLeft:0,shieldRounds:0,phoenix:0,timeTurner:0,portals:0});
const a=pen(1,1,'freezer'),b=pen(2,1,'shield'),c=pen(3,2,'freezer'),d=pen(4,2,'phoenix');
b.shieldRounds=3;d.phoenix=1;
const state={mode:'team-paired',pens:[a,b,c,d],round:2,turn:2,phase:'aim',revision:0,bounds:{w:1440,h:900},randomState:1};
initializeTeamPassives(state);assert.equal(a.shieldRounds,3);assert.equal(b.shieldRounds,3);
D.shield.apply({p:a,s:state});assert.equal(a.shieldRounds,2);assert.equal(b.shieldRounds,2);
changePassive(state,b,'shieldRounds',-2);assert.equal(a.shieldRounds,0);assert.equal(b.used,true);
const options=inventory(state);assert.equal(options[0].sourceSeat,1);assert.equal(options[0].key,'freezer');
assert.ok(transition(state,{slot:0,revision:0,ids:[],area:false,moves:[]},2));assert.equal(a.used,true);assert.equal(inventory(state).length,0);
assert.ok(!eligible(state,'thunderburst').includes(a));assert.ok(eligible(state,'thunderburst').includes(c));
assert.ok(friendlyElimination(state,a,b,'ringout'));assert.ok(friendlyElimination(state,a,b,'pandora-cataclysm'));assert.ok(!friendlyElimination(state,b,b,'ringout'));assert.ok(lastSide([a,b]));assert.ok(!lastSide([a,b,c]));
const x=pen(1,null,'freezer'),y=pen(2,null,'freezer'),z=pen(3,null,'shield');z.eliminated=true;x.used=true;x.bank=[{key:'shield'}];x.sleepRounds=3;x.thunderRounds=2;x.deathPenalty=2;x.chaosDenseActive=true;
const chaos={mode:'chaos',round:2,pens:[x,y,z],randomState:2};const ix=POWER_KEYS.indexOf('freezer');const random=()=>((ix+.5)/POWER_KEYS.length);
assert.equal(chaosRound(chaos,random),true);assert.equal(x.assignedPower,'freezer');assert.equal(y.assignedPower,'freezer');assert.equal(x.used,false);assert.equal(x.bank.length,0);assert.equal(x.sleepRounds,3);assert.equal(x.thunderRounds,2);assert.equal(x.deathPenalty,2);assert.equal(x.dense,true);assert.equal(z.assignedPower,'shield');
assert.equal(chaosRound(chaos,random),false);chaos.round++;assert.equal(chaosRound(chaos,random),true);assert.equal(x.assignedPower,'freezer');
console.log('Mode configuration, pair membership, round transitions, shared power consumption, friendly protection and Chaos replacement passed.');

for(const n of [4,6,8,10,12]){let draws=0;const order=shuffleMode(Array.from({length:n},(_,i)=>i+1),'team-paired',()=>{draws++;return .73;});assert.equal(draws,n/2);assert.equal(new Set(order).size,n);for(let i=0;i<n;i+=2)assert.equal(teamFor('team-paired',order[i]),teamFor('team-paired',order[i+1]));}
assert.equal(validCount('team-paired',12,true),false);assert.equal(validCount('team-paired',12),true);assert.equal(validCount('classic',10,true),true);assert.equal(validCount('classic',10),false);assert.equal(validCount('chaos',9),false);
