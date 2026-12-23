import assert from 'node:assert/strict';
import * as R from '../server/room-model.mjs';
import * as M from '../server/match-model.mjs';
import { contact } from '../src/physics/geometry.js';
const t=1000000;
let checks=0;
const check=(v,label)=>{assert.ok(v,label);checks++;};
const eq=(a,b,label)=>{assert.deepEqual(a,b,label);checks++;};
function lobby(k){
  const r=R.makeRoom('ABCDE9',t);r.settings={difficulty:'medium',desk:'rain',powered:false};
  for(let i=0;i<k;i++){eq(R.addGuest(r,{id:'u'+i,hash:'s'+i,name:'Guest '+i},t),null,'join');R.attachGuest(r,'s'+i,'c'+i);}
  return r;
}
function ready(r){for(const q of r.members)eq(M.roomCommand(r,q.id,{type:'ready',ready:true},t,1),null,'ready');}
function start(k,seed=17){const r=lobby(k);ready(r);eq(M.roomCommand(r,'u0',{type:'start'},t,seed),null,'start');return r;}
function cmd(r,id,type,extra={}){return M.roomCommand(r,id,{type,matchId:r.match.id,seq:r.match.seq,...extra},Number.isFinite(r.match.due)?r.match.due-1:t+100000,1);}
const a=lobby(2);
check(M.roomCommand(a,'u0',{type:'start'},t,1)!==null,'not ready');
check(M.roomCommand(a,'u1',{type:'settings',difficulty:'hard',desk:'night',powered:false},t,1)!==null,'host-only settings');
eq(M.roomCommand(a,'u0',{type:'settings',difficulty:'hard',desk:'night',powered:false},t,1),null,'settings');
check(M.roomCommand(a,'u1',{type:'select',model:'bad',tier:'mythic'},t,1)!==null,'invalid model');
eq(M.roomCommand(a,'u1',{type:'select',model:'speed',tier:'mythic'},t,1),null,'valid selection');
ready(a);check(M.roomCommand(a,'u1',{type:'start'},t,1)!==null,'nonhost start rejected');
eq(M.roomCommand(a,'u0',{type:'start'},t,1),null,'start ready lobby');
eq(a.match.pens.find(p=>p.ownerId==='u1').model,'speed','model preserved');
eq(a.match.pens.find(p=>p.ownerId==='u1').tier,'mythic','tier preserved');
eq(a.match.settings.desk,'night','desk preserved');
for(let k=2;k<=8;k++){const r=start(k,k);eq(r.match.pens.length,8,'eight seats');eq(r.match.pens.filter(p=>p.ownerId).length,k,'human seats');eq(r.match.pens.filter(p=>!p.ownerId).length,8-k,'CPU seats');eq(R.addGuest(r,{id:'late',hash:'late',name:'Late'},t),'MATCH_ACTIVE','late join');}
const r=start(8),m=r.match;
let active=()=>m.pens.find(p=>p.player===m.turn);
const first=active();
check(cmd(r,'u'+((Number(first.ownerId.slice(1))+1)%8),'place',{x:200,y:200,angle:0})!==null,'wrong owner');
check(cmd(r,first.ownerId,'place',{x:-10,y:200,angle:0})!==null,'outside');
check(cmd(r,first.ownerId,'place',{x:200,y:200,angle:0,seq:99})!==null,'stale');
check(cmd(r,first.ownerId,'place',{x:200,y:200,angle:0,matchId:'old'})!==null,'wrong match');
eq(cmd(r,first.ownerId,'place',{x:200,y:200,angle:0}),null,'human place');
check(cmd(r,active().ownerId,'place',{x:200,y:200,angle:0})!==null,'overlap');
for(let i=1;i<8;i++)eq(cmd(r,active().ownerId,'place',{x:200+(i%4)*300,y:i<4?200:650,angle:0}),null,'human placement');
eq(m.phase,'aim','placement complete');
for(let i=0;i<8;i++){const p=active();eq(cmd(r,p.ownerId,'relocate',{x:p.x,y:p.y,angle:p.angle}),null,'round one');}
eq(m.round,2,'round two');
const p=active();check(cmd(r,p.ownerId,'flick',{angle:0,strength:101,offset:0})!==null,'invalid strength');
check(cmd(r,p.ownerId,'flick',{angle:0,strength:50,offset:100})!==null,'invalid offset');
check(cmd(r,p.ownerId,'flick',{angle:0,strength:60,offset:20,lateral:999})!==null,'off-body lateral rejected');
eq(cmd(r,p.ownerId,'flick',{angle:0,strength:60,offset:20,lateral:3}),null,'human lateral flick');
check(m.last.frames[0][0].length>=10,'extended visual replay');
check(m.last.frames.length<=48,'bounded animation payload');
check(m.last.frameTicks.length===m.last.frames.length,'timestamps align');
check(m.last.frameTicks.every((t,i,a)=>i===0||t>=a[i-1]),'ordered timestamps');
check(m.last.actionSeq===m.seq,'authoritative receipt identity');
check(m.last.frames.length<=49&&m.last.ticks>0,'bounded physics replay');
check(m.pens.every(q=>[q.x,q.y,q.angle].every(Number.isFinite)),'finite physics');
const snapshot=R.snapshot(r);check(!JSON.stringify(snapshot).includes('"hash"'),'no token hash');check(!JSON.stringify(snapshot).includes('"randomState"'),'no RNG leakage');
const old=active();eq(m.due,null,'connected human has no deadline');R.removeGuest(r,'s'+old.ownerId.slice(1),t+100000);check(Number.isFinite(m.due)&&m.due<=t+100850,'departed seat scheduled');check(M.automatic(r,m.due),'takeover action');
const cpu=start(2,44),cm=cpu.match;
// CPU-only smoke: disconnect the human fixtures explicitly instead of timing them out.
for(const g of cpu.members)R.detachGuest(cpu,g.id,g.connection,t);M.repairDeadline(cpu,t);
for(let i=0;i<8;i++)check(M.automatic(cpu,cm.due),'scheduled placement');
for(let i=0;i<8;i++)check(M.automatic(cpu,cm.due),'scheduled round one');
let flicks=0,ticks=0;
for(let i=0;i<120&&cm.phase!=='over';i++){check(M.automatic(cpu,cm.due),'scheduled move');if(cm.last.type==='flick'){flicks++;ticks+=cm.last.ticks;check(cm.last.frames.length<=49,'bounded replay');}check(cm.pens.every(p=>[p.x,p.y,p.angle].every(Number.isFinite)),'finite physics');}
check(flicks>0,'CPU flicked');
// Controlled collision fixture: an outward hit against a rival near the edge.
function edgeFixture(round){
  const r=start(2,19),m=r.match;
  m.phase='aim';m.round=round;m.turn=1;m.due=t+90000;
  for(const p of m.pens){p.placed=true;p.eliminated=p.player>2;p.x=p.player===1?100:15;p.y=450;p.angle=Math.PI/2;p.vx=p.vy=p.omega=0;p.tip=null;}
  return r;
}
const penalty=edgeFixture(1);
eq(M.doAction(penalty,{type:'flick',angle:Math.PI,strength:50,offset:0},t),null,'round-one collision');
check(penalty.match.pens[0].eliminated&&!penalty.match.pens[1].eliminated,'round-one opponent saved and shooter eliminated');
eq(penalty.match.winner,2,'round-one winner');
const knockout=edgeFixture(2);
eq(M.doAction(knockout,{type:'flick',angle:Math.PI,strength:50,offset:0},t),null,'round-two collision');
check(knockout.match.pens[1].eliminated&&!knockout.match.pens[0].eliminated,'round-two rival eliminated');
eq(knockout.match.winner,1,'round-two winner');
const shrink=edgeFixture(2);
for(let i=2;i<4;i++){Object.assign(shrink.match.pens[i],{eliminated:false,x:600+i*130,y:200,angle:0});}
eq(M.doAction(shrink,{type:'flick',angle:Math.PI,strength:50,offset:0},t),null,'shrink collision');
eq(shrink.match.bounds,{w:960,h:600},'final desk dimensions');
const alive=shrink.match.pens.filter(p=>!p.eliminated);
check(alive.every(p=>M.safePose(shrink.match,p,p.x,p.y,p.angle)),'legal final desk positions');
for(let i=0;i<alive.length;i++)for(let j=i+1;j<alive.length;j++)check(!contact(alive[i],alive[j],4),'no overlap after contraction');
const d1=edgeFixture(2),d2=edgeFixture(2);
for(const d of [d1,d2])M.doAction(d,{type:'flick',angle:Math.PI,strength:100,offset:20},t);
eq(M.publicMatch(d1.match),M.publicMatch(d2.match),'deterministic replay');
console.log('Private Rooms match:',checks,'assertions passed;',flicks,'CPU flicks;',ticks,'physics ticks; phase',cm.phase);
