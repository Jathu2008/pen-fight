import assert from 'node:assert/strict';
import * as R from '../server/room-model.mjs';
import * as M from '../server/match-model.mjs';
import { contact } from '../src/physics/geometry.js';
const t=1000000;
let checks=0;
const check=(v,label)=>{assert.ok(v,label);checks++;};
const eq=(a,b,label)=>{assert.deepEqual(a,b,label);checks++;};
function lobby(k){
  const r=R.makeRoom('ABCDE9',t);
  for(let i=0;i<k;i++){eq(R.addGuest(r,{id:'u'+i,hash:'s'+i,name:'Guest '+i},t),null,'join');R.attachGuest(r,'s'+i,'c'+i);}
  return r;
}
function ready(r){for(const q of r.members)eq(M.roomCommand(r,q.id,{type:'ready',ready:true},t,1),null,'ready');}
function start(k,seed=17){const r=lobby(k);ready(r);eq(M.roomCommand(r,'u0',{type:'start'},t,seed),null,'start');return r;}
function cmd(r,id,type,extra={}){return M.roomCommand(r,id,{type,matchId:r.match.id,seq:r.match.seq,...extra},r.match.due-1,1);}
const a=lobby(2);
check(M.roomCommand(a,'u0',{type:'start'},t,1)!==null,'not ready');
check(M.roomCommand(a,'u1',{type:'settings',difficulty:'hard',desk:'night'},t,1)!==null,'host-only settings');
eq(M.roomCommand(a,'u0',{type:'settings',difficulty:'hard',desk:'night'},t,1),null,'settings');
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
eq(cmd(r,p.ownerId,'flick',{angle:0,strength:60,offset:20}),null,'human flick');
check(m.last.frames.length<=49&&m.last.ticks>0,'bounded physics replay');
check(m.pens.every(q=>[q.x,q.y,q.angle].every(Number.isFinite)),'finite physics');
const snapshot=R.snapshot(r);check(!JSON.stringify(snapshot).includes('"hash"'),'no token hash');check(!JSON.stringify(snapshot).includes('"randomState"'),'no RNG leakage');
const old=active(),due=m.due;R.removeGuest(r,'s'+old.ownerId.slice(1),due-10000);check(m.due<due,'departed seat expedited');check(M.automatic(r,m.due),'takeover action');
const cpu=start(2,44),cm=cpu.match;
for(let i=0;i<8;i++)check(M.automatic(cpu,cm.due),'scheduled placement');
for(let i=0;i<8;i++)check(M.automatic(cpu,cm.due),'scheduled round one');
let flicks=0,ticks=0;
for(let i=0;i<120&&cm.phase!=='over';i++){check(M.automatic(cpu,cm.due),'scheduled move');if(cm.last.type==='flick'){flicks++;ticks+=cm.last.ticks;check(cm.last.frames.length<=49,'bounded replay');}check(cm.pens.every(p=>[p.x,p.y,p.angle].every(Number.isFinite)),'finite physics');}
check(flicks>0,'CPU flicked');
console.log('Private Rooms match:',checks,'assertions passed;',flicks,'CPU flicks;',ticks,'physics ticks; phase',cm.phase);
