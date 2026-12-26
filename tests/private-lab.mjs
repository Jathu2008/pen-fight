import assert from 'node:assert/strict';
import * as R from '../server/room-model.mjs';
import * as M from '../server/match-model.mjs';
import { POWER_KEYS } from '../src/data/powers.js';
import { PEN_TYPES } from '../src/data/pens.js';
import { traitPower } from '../src/game/traits.js';
import { boardDigest } from '../src/network/presentation.js';
const t=1000000, opts={labAllowed:true};
let checks=0;const ok=(x,s)=>{assert.ok(x,s);checks++;},eq=(a,b,s)=>{assert.deepEqual(a,b,s);checks++;};
function lobby(n=1){const r=R.makeRoom('ABCDE9',t);for(let i=0;i<n;i++){R.addGuest(r,{id:'u'+i,hash:'s'+i,name:'Guest '+i},t);R.attachGuest(r,'s'+i,'c'+i);r.members[i].ready=true;}return r;}
function command(r,type,args={},allowed=opts,id='u0',now=t,seed=17){return M.roomCommand(r,id,{type,matchId:r.match?.id,seq:r.match?.seq,...args},now,seed,allowed);}
function lab(args={}){const r=lobby();eq(command(r,'lab-start',{power:'freezer',targetPower:'shield',...args}),null,'solo lab start');return r;}
const deny=lobby();ok(command(deny,'start',{},opts)!==null,'normal solo start denied');ok(command(deny,'lab-start',{}, {})!==null,'flag required');eq(deny.match,undefined,'no unauthorized match');
const group=lobby(2);ok(command(group,'lab-start')!==null,'not a solo room');ok(command(group,'lab-start',{},opts,'u1')!==null,'not host');
for(const layout of ['cluster','spread','edge','duel']){const r=lab({layout}),m=r.match;eq(m.round,2,'round two');eq(m.pens.length,8,'eight pens');eq(m.pens[0].ownerId,'u0','host first');eq(m.pens.filter(p=>!p.ownerId).length,7,'seven CPUs');eq(m.due,null,'manual no deadline');ok(m.pens.filter(p=>!p.eliminated).every(p=>M.safePose(m,p,p.x,p.y,p.angle)),'legal '+layout);eq(m.pens.filter(p=>!p.eliminated).length,layout==='duel'?2:8,'survivor count');}
const all=lab();
for(const power of POWER_KEYS){eq(command(all,'lab-reset',{power,targetPower:'freezer'},opts,'u0',t,all.match.seq+100),null,power+' lab reset');eq(all.match.pens[0].assignedPower,power,power+' assigned');ok(!all.match.pens[0].powersLocked,power+' unlocked');}
for(const [model,spec] of Object.entries(PEN_TYPES)){eq(command(all,'lab-reset',{power:'freezer',model},opts,'u0',t,all.match.seq+100),null,model+' lab reset');eq(traitPower(all.match.pens[0],spec.passive),1,model+' trait active');}
const r=lab(),m=r.match;
ok(command(r,'lab-edit',{seat:2,model:'normal',power:'phoenix',x:420,y:315,angle:Math.PI/2})!==null,'overlap rejected');
eq(command(r,'lab-edit',{seat:2,model:'normal',power:'phoenix',x:1250,y:700,angle:0}),null,'edit position');eq(m.pens[1].phoenix,1,'passive initialized');eq(m.pens[1].x,1250,'position saved');
eq(command(r,'lab-turn',{seat:2}),null,'manual CPU selection');eq(m.turn,2,'turn selected');
const snap=R.snapshot(r,'u0',true);eq(snap.match.lab.controlSeat,2,'lab manual control');eq(snap.match.pens[1].ownerId,'u0','presentation owner only');eq(m.pens[1].ownerId,null,'real owner unchanged');eq(boardDigest(snap.match),snap.boardDigest,'digest agreement');ok(snap.diagnostics.payloadBytes>0,'payload size');
ok(!R.snapshot(r,'u0',false).labAvailable,'not authorized in snapshot');eq(R.snapshot(r,'u0',false).match.pens[1].ownerId,null,'no unauthorized control');
ok(command(r,'flick',{angle:0,strength:20,offset:0},{})!==null,'manual forbidden without flag');
eq(command(r,'flick',{angle:0,strength:20,offset:0}),null,'manual CPU shot');ok(r.match.seq>snap.match.seq,'manual move advances');
eq(command(r,'lab-turn',{seat:3}),null,'next CPU');const old=r.match.seq;eq(command(r,'lab-step'),null,'single step');ok(r.match.seq>old,'step advances');
eq(command(r,'lab-reset',{power:'pandora'}),null,'Pandora scenario');eq(command(r,'lab-cataclysm'),null,'forced original Cataclysm');eq(r.match.phase,'power_cinematic','rare event stages cinematic');ok(!M.automatic(r,r.match.due-1),'rare event cannot resolve early');ok(M.automatic(r,r.match.due),'rare event resolves on deadline');eq(r.match.phase,'over','rare event ended match');eq(r.match.winner,1,'correct winner');eq(command(r,'lab-end'),null,'return to lobby');eq(r.match,null,'lab ended');
function autoFixture(powered=false){const r=lobby(2);r.settings={powered,difficulty:'easy',desk:'rain'};M.makeMatch(r,19,t);for(const g of r.members)R.detachGuest(r,g.id,g.connection,t);M.repairDeadline(r,t);const m=r.match;for(let i=0;i<8;i++)ok(M.automatic(r,r.match.due),'placement');return r;}
for(const powered of [false,true]){
 const a=autoFixture(powered);const before=a.match.seq,due=a.match.due;
 ok(M.automatic(a,due,{planner(room){room.match.pens[0].x=99999;room.match.randomState=0;return false;}}),'rejected action recovery');
 ok(a.match.seq>before,'rejected action advances');ok(a.match.pens[0].x!==99999,'partial mutation rolled back');eq(a.match.diagnostics.recoveries,1,'recovery counted');
 const seq=a.match.seq;ok(M.automatic(a,a.match.due,{planner(){throw Error('synthetic planner failure');}}),'exception recovered');ok(a.match.seq>seq,'exception advances');eq(a.match.diagnostics.recoveries,2,'second recovery counted');
 const later=a.match.due;ok(!M.automatic(a,later-1),'early alarm does nothing');
 const prev=a.match.seq;ok(M.automatic(a,later,{forceFallback:true,planner(){throw Error('must not run');}}),'retry fallback');ok(a.match.seq>prev,'retry advances');
 a.match.due=null;ok(M.repairDeadline(a,t),'missing deadline repaired');ok(Number.isFinite(a.match.due),'finite new deadline');
}
const manual=lab();ok(!M.repairDeadline(manual,t),'manual pause intentional');ok(!M.automatic(manual,t),'manual pause no alarm');eq(R.nextAlarm(manual),manual.expiresAt,'no wasted alarms during manual mode');
const takeover=autoFixture();const p=takeover.match.pens.find(q=>q.ownerId);takeover.match.turn=p.player;
const g=takeover.members.find(q=>q.id===p.ownerId);R.attachGuest(takeover,g.hash,'reconnected',t);eq(takeover.match.due,null,'reconnected human has no deadline');ok(R.detachGuest(takeover,g.id,g.connection,t),'disconnect');ok(M.cpuTurn(takeover),'offline seat CPU');ok(takeover.match.due<=t+2500,'offline turn expedited');
console.log('Private Lab and recovery:',checks,'assertions passed');
