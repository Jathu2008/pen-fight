import assert from 'node:assert/strict';
import * as R from '../server/room-model.mjs';
import * as M from '../server/match-model.mjs';
import { definitions as D } from '../src/abilities/definitions.js';
import { POWER_KEYS } from '../src/data/powers.js';
import { unlockPowers } from '../src/game/roster.js';
import { inventory } from '../src/abilities/engine.js';
import { dimensionOpen } from '../src/physics/body.js';
const now=1000000;
let checks=0;
const check=(v,label)=>{assert.ok(v,label);checks++;};
const eq=(a,b,label)=>{assert.deepEqual(a,b,label);checks++;};
function fixture(key){
 const r=R.makeRoom('ABCDE9',now);
 for(let i=0;i<8;i++){R.addGuest(r,{id:'u'+i,hash:'s'+i,name:'Guest '+i},now);R.attachGuest(r,'s'+i,'c'+i);r.members[i].ready=true;}
 r.settings={powered:true,difficulty:'medium',desk:'rain'};M.makeMatch(r,19,now);
 const m=r.match;m.phase='aim';m.round=2;m.turn=1;m.due=now+90000;m.previousRound={round:1,w:1440,h:900,poses:{}};
 for(const p of m.pens){Object.assign(p,{ownerId:'u'+(p.player-1),placed:true,x:600+(p.player%3)*120,y:250+Math.floor(p.player/3)*120,angle:Math.PI/2,assignedPower:p.player===1?key:'freezer',powersLocked:true});unlockPowers(p);m.previousRound.poses[p.player]={x:p.x,y:p.y,angle:p.angle};}
 return r;
}
function cast(r,key,extra={}){
 const d=D[key],ids=['one','choice'].includes(d.target)?['reaper','silencer'].includes(key)?[2,3]:[2]:[];
 const moves=d.target==='point'?[{x:700,y:500}]:d.target==='placement'?[{id:2,x:100,y:200},{id:3,x:1200,y:700}]:[];
 return M.roomCommand(r,'u0',{type:'cast',matchId:r.match.id,seq:r.match.seq,slot:0,area:d.target==='area',ids,moves,...extra},now,1);
}
eq(POWER_KEYS.length,30,'catalogue');
for(const key of POWER_KEYS){
 const r=fixture(key),m=r.match,p=m.pens[0],d=D[key];
 if(d.target==='passive'){
  eq(inventory(m).length,0,key+' automatic only');
  check(!!(p.phoenix||p.portals||p.shieldRounds||p.timeTurner),key+' automatic charge');
 }else{
  check(M.roomCommand(r,'u1',{type:'cast',matchId:m.id,seq:m.seq,slot:0,area:false,ids:[],moves:[]},now,1)!==null,key+' unauthorized cast');
  eq(cast(r,key),null,key+' accepted original transition');
  check(m.last.key===key||m.last.type==='flick',key+' event');
 }
 check(!JSON.stringify(R.snapshot(r,'u1')).includes('"randomState"'),key+' RNG private');
 check(!JSON.stringify(R.snapshot(r,'u1')).includes('"hash"'),key+' token private');
 check(JSON.stringify(r).length<100000,key+' persistable');
}
const f=fixture('freezer');eq(cast(f,'freezer'),null,'freezer');eq(f.match.pens[0].freezerShotsLeft,2,'two extra actions');eq(f.match.pens[0].freezeCount,3,'first strength');
const sh=fixture('silencer');sh.match.pens[1].shieldRounds=3;eq(cast(sh,'silencer'),null,'shielded attack');eq(sh.match.pens[1].shieldRounds,2,'shield spent');eq(sh.match.pens[1].silence,0,'shield blocks silence');eq(sh.match.pens[2].silence,2,'unshielded target');
const st=fixture('headstealer');eq(cast(st,'headstealer'),null,'cap removal');check(st.match.pens[1].capless,'capless');
const tel=fixture('telesoul');eq(cast(tel,'telesoul'),null,'control');eq(tel.match.controlledPlayer,2,'controlled seat');eq(M.publicMatch(tel.match,'u0').limit,.5,'controlled cap');eq(M.publicMatch(tel.match,'u1').limit,null,'no other owner input');check(M.roomCommand(tel,'u1',{type:'flick',matchId:tel.match.id,seq:tel.match.seq,angle:0,strength:20,offset:0},now,1)!==null,'target cannot act');eq(M.roomCommand(tel,'u0',{type:'bind',matchId:tel.match.id,seq:tel.match.seq},now,1),null,'bind');eq(tel.match.pens[0].host,2,'host bound');
const pu=fixture('puppet');eq(cast(pu,'puppet'),null,'puppet cast');check(!JSON.stringify(R.snapshot(pu,'u2')).includes('"strings"'),'strings private');
pu.match.turn=2;pu.match.phase='aim';pu.match.due=now+90000;
eq(M.roomCommand(pu,'u1',{type:'flick',matchId:pu.match.id,seq:pu.match.seq,angle:0,strength:20,offset:0},now,1),null,'committed flick');
const pr=pu.match.reaction;eq(pr.kind,'puppet','reaction started');
check(!M.publicMatch(pu.match,'u1').reaction.shot,'shot private to caster');
check(!!M.publicMatch(pu.match,'u0').reaction.shot,'caster sees shot');
const bend={type:'bend',matchId:pu.match.id,reactionId:pr.id,degrees:30};
check(M.roomCommand(pu,'u2',bend,now+1,1)!==null,'wrong reaction owner');
check(M.roomCommand(pu,'u0',{...bend,degrees:46},now+1,1)!==null,'invalid angle');
check(M.roomCommand(pu,'u0',bend,pr.end,1)!==null,'expired redirect');
eq(M.roomCommand(pu,'u0',bend,now+1,1),null,'valid redirect');check(!pu.match.reaction,'resolved');
const lava=fixture('melter');eq(cast(lava,'melter'),null,'lava');const lr=lava.match.reaction;
eq(lr.end-now,3000,'lava duration');check(M.roomCommand(lava,'u0',{type:'escape',matchId:lava.match.id,reactionId:lr.id,x:100,y:100},now+1,1)!==null,'caster cannot escape');
const escape={type:'escape',matchId:lava.match.id,reactionId:lr.id,x:100,y:100};
eq(M.roomCommand(lava,'u1',escape,now+1,1),null,'legal escape');
eq(M.roomCommand(lava,'u2',{...escape,x:1200,y:100},now+2,1),null,'simultaneous escape despite sequence change');
check(M.roomCommand(lava,'u3',{...escape,x:1200,y:800},lr.end,1)!==null,'late escape');
check(M.automatic(lava,lava.match.due),'CPU reaction alarm');check(M.automatic(lava,lava.match.due),'resolve lava alarm');
check(!lava.match.reaction,'lava resolved');check(!lava.match.pens[1].eliminated,'escaped guest safe');check(lava.match.pens[3].eliminated,'unescaped guest eliminated');
const invis=fixture('invisible');eq(cast(invis,'invisible'),null,'invisible cast');const ip=M.publicMatch(invis.match,'u1').pens[0];eq(ip.x,null,'hidden x');eq(ip.y,null,'hidden y');
const edge=(key,count=4)=>{
 const r=fixture(key),m=r.match,p=m.pens[0];m.turn=1;m.phase='aim';m.round=2;
 for(const q of m.pens){q.eliminated=q.player>count;q.placed=true;q.x=q.player===1?10:700+(q.player%3)*160;q.y=150+q.player*70;q.angle=Math.PI/2;}
 p.x=10;p.y=450;return r;
};
for(const [key,status] of [['phoenix','rebirthDebuff'],['timeturner','deathPenalty'],['dimension','dimensionVulnerable']]){
 const r=edge(key,4),p=r.match.pens[0];eq(M.doAction(r,{type:'flick',angle:Math.PI,strength:100,offset:0},now),null,key+' ringout');
 check(!p.eliminated,key+' rescue');check(!!p[status],key+' recovery status');check(JSON.stringify(r).length<100000,key+' serialized');
}
const closed=edge('dimension',3);check(!dimensionOpen(closed.match,closed.match.pens[0]),'collapse threshold');eq(M.doAction(closed,{type:'flick',angle:Math.PI,strength:100,offset:0},now),null,'closed dimension shot');check(closed.match.pens[0].eliminated,'closed dimension does not rescue');
const pan=fixture('pandora');pan.match.randomState=0;eq(cast(pan,'pandora'),null,'Pandora cast');check(pan.match.pens[0].bank.length===2||pan.match.phase==='over','draw or cataclysm');
console.log('Private Rooms powers:',checks,'assertions passed across',POWER_KEYS.length,'powers');
