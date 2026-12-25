import assert from 'node:assert/strict';
import * as R from '../server/room-model.mjs';
import * as M from '../server/match-model.mjs';
import { definitions as D } from '../src/abilities/definitions.js';
import { POWER_KEYS } from '../src/data/powers.js';
import { unlockPowers } from '../src/game/roster.js';
import { inventory, targetingPreview, transition, powerField, intersectsField } from '../src/abilities/engine.js';
import { dimensionOpen } from '../src/physics/body.js';
import { PEN_TYPES } from '../src/data/pens.js';
import { traitPower, relocated, credited, hostileDuration, flickLimit, resistance } from '../src/game/traits.js';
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
 const before=JSON.stringify(r.match.pens),error=M.roomCommand(r,'u0',{type:'cast',matchId:r.match.id,seq:r.match.seq,slot:0,area:d.target==='area',ids,moves,...extra},now,1);
 if(error===null){eq(r.match.phase,'power_cinematic',key+' intro phase');eq(JSON.stringify(r.match.pens),before,key+' pens unchanged');check(!M.automatic(r,r.match.due-1),key+' no early resolution');check(!M.publicMatch(r.match,'u1').cinematic.command,key+' no private command');check(M.roomCommand(r,'u0',{type:'flick',matchId:r.match.id,seq:r.match.seq,angle:0,strength:20,offset:0},now+1,1)!==null,key+' input locked');check(M.automatic(r,r.match.due),key+' resolves at deadline');}return error;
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
const fxRoom=fixture('polarity');eq(cast(fxRoom,'polarity'),null,'area cast');check(M.publicMatch(fxRoom.match,'u0').last.fx.some(x=>x.field),'caster sees field');check(!M.publicMatch(fxRoom.match,'u1').last.fx.some(x=>x.field),'other guest does not see field');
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
// A caster reconnecting before the CPU redirect alarm keeps the original reaction window.
const re=fixture('puppet');eq(cast(re,'puppet'),null,'reconnect puppet cast');
re.match.turn=2;re.match.phase='aim';re.match.due=now+90000;
check(R.detachGuest(re,'u0','c0',now),'caster disconnected');
eq(M.roomCommand(re,'u1',{type:'flick',matchId:re.match.id,seq:re.match.seq,angle:0,strength:20,offset:0},now,1),null,'offline caster committed shot');
const reactionId=re.match.reaction.id,end=re.match.reaction.end,early=re.match.due;
check(early<end,'CPU redirect scheduled');
eq(R.attachGuest(re,'s0','replacement',now+100),'u0','caster returns');
check(M.automatic(re,early),'early alarm rescheduled');
eq(re.match.reaction.id,reactionId,'reaction preserved');eq(re.match.due,end,'original reaction deadline retained');
eq(M.roomCommand(re,'u0',{type:'bend',matchId:re.match.id,reactionId,degrees:15},early+1,1),null,'returning caster can redirect');
check(!re.match.reaction,'redirect resolved');
const lava=fixture('melter');eq(cast(lava,'melter'),null,'lava');const lr=lava.match.reaction;
eq(lr.end-now,4400,'lava duration starts after intro');eq(lr.end-lr.cpuAt,1000,'original CPU reaction timing');check(M.roomCommand(lava,'u0',{type:'escape',matchId:lava.match.id,reactionId:lr.id,x:100,y:100},now+1401,1)!==null,'caster cannot escape');
const escape={type:'escape',matchId:lava.match.id,reactionId:lr.id,x:100,y:100};
eq(M.roomCommand(lava,'u1',escape,now+1401,1),null,'legal escape');
eq(M.roomCommand(lava,'u2',{...escape,x:1200,y:100},now+1402,1),null,'simultaneous escape despite sequence change');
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
// All catalogue traits are unlocked by the original round-two rules, not duplicated values.
const traitRoom=fixture('freezer'),tm=traitRoom.match,tp=tm.pens[0];
for(const [key,spec] of Object.entries(PEN_TYPES)){
 tp.spec=spec;tp.powersLocked=true;tp.traitSuppression=null;tp.silence=0;tp.stolenTraits={};
 eq(traitPower(tp,spec.passive),0,key+' locked in round one');
 unlockPowers(tp);eq(traitPower(tp,spec.passive),1,key+' round-two trait');
 tp.silence=1;eq(traitPower(tp,spec.passive),0,key+' silence');
}
tp.silence=0;tp.spec=PEN_TYPES.normal;eq(resistance(tp,tm,true),.95,'Origin resistance');
tp.spec=PEN_TYPES.heavy;eq(resistance(tp,tm,true),.85,'Titan rest');
tp.spec=PEN_TYPES.white;relocated(tp);check(tp.afterglow,'Aurora relocation');
tp.spec=PEN_TYPES.reynolds;tp.feint=false;tp.charged=false;relocated(tp);check(tp.feint&&tp.charged,'Mirage first relocation');
tp.spec=PEN_TYPES.jotter;tp.charged=false;credited(tp);check(tp.charged,'Monarch knockout');
tp.spec=PEN_TYPES.safari;tp.phased=false;eq(hostileDuration(tp,2),1,'Phantom first status');
tp.spec=PEN_TYPES.nova;tp.penalty=1;tp.rekindled=false;eq(flickLimit(tp),.5,'Nova penalty');
const forced=fixture('pandora');
// Find a reproducible RNG state whose next roll triggers the 0.1% branch.
for(let i=0;i<100000;i++){if(((Math.imul(i,1664525)+1013904223)>>>0)/4294967296<.001){forced.match.randomState=i;break;}}
eq(cast(forced,'pandora'),null,'forced Cataclysm');eq(forced.match.phase,'over','Cataclysm ends match');eq(forced.match.winner,1,'Cataclysm winner');
const online=fixture('freezer');online.match.pens[0].bank.push({key:'anchor',weak:true});
check(M.publicMatch(online.match,'u0').inventory.some(s=>s.key==='anchor'),'owner sees vault');
check(!M.publicMatch(online.match,'u1').inventory.length,'rival cannot see vault');
let movesDone=0, completed=0;
for(const [difficulty,seed] of [['easy',2],['medium',19],['hard',44]]){
 const r=R.makeRoom('ABCDE9',now);for(let i=0;i<2;i++){R.addGuest(r,{id:'u'+i,hash:'s'+i,name:'Guest '+i},now);R.attachGuest(r,'s'+i,'c'+i);r.members[i].ready=true;}
 r.settings={powered:true,difficulty,desk:'rain'};
 M.makeMatch(r,seed,now);
 for(const g of r.members)R.detachGuest(r,g.id,g.connection,now);M.repairDeadline(r,now);
 for(let i=0;i<240&&r.match.phase!=='over';i++){const old=r.match.seq;
   check(M.automatic(r,r.match.due),'automatic '+difficulty+' '+i);
   check(r.match.seq>old,'action advances');
   check(r.match.pens.every(p=>[p.x,p.y,p.angle].every(Number.isFinite)),'finite pose');
   check(JSON.stringify(r).length<100000,'bounded persisted state');movesDone++;
 }
 if(r.match.phase==='over')completed++;
}
console.log('Powered smoke:',movesDone,'actions;',completed,'of 3 matches completed');
console.log('Private Rooms powers:',checks,'assertions passed across',POWER_KEYS.length,'powers');

// Human target preview must use the same physical field as the authoritative cast.
for(const key of ['silencer','hypnosis']){
 const r=fixture('freezer'),m=r.match,p=m.pens[0],q=m.pens[1],far=m.pens[2],ally=m.pens[3];
 p.used=true;p.bank=[{key,weak:true,originKind:'ringstealer',originSeat:8}];
 Object.assign(p,{x:350,y:400,angle:0});Object.assign(q,{x:480,y:400,angle:0});Object.assign(far,{x:1300,y:800,angle:0});
 p.team=1;ally.team=1;ally.x=430;ally.y=420;ally.used=true;ally.bank=[];
 for(const other of m.pens.slice(4))other.invisibleTurns=1;
 const spell=inventory(m)[0],before=JSON.stringify(m),preview=targetingPreview(m,spell);
 check(preview.ids.includes(q.player),key+' near target');check(!preview.ids.includes(far.player),key+' far target');
 check(preview.rows.find(x=>x.player===far.player).reason==='Outside effective range',key+' range reason');
 check(preview.rows.find(x=>x.player===ally.player).reason==='Teammate',key+' friendly exclusion');
 eq(preview.field,powerField(p,D[key],true),key+' field parity');check(intersectsField(preview.field,q),key+' intersection parity');
 eq(JSON.stringify(m),before,key+' preview does not mutate match');
 const privateSpell=M.publicMatch(m,'u0').inventory[0];eq(privateSpell.originSeat,8,key+' owner provenance');eq(M.publicMatch(m,'u1').inventory.length,0,key+' no rival bank leak');
 const cmd={slot:0,revision:m.revision,ids:[999],area:false,moves:[]};
 eq(transition(m,cmd,1),null,key+' rejected target');eq(p.bank.length,1,key+' rejected cast keeps charge');
 const out=transition(m,{...cmd,ids:[q.player]},1);check(out?.hits.includes(q),key+' previewed cast hits');eq(p.bank.length,0,key+' valid cast consumes exact bank charge');
}
console.log('Weak targeting range, rejected-cast consumption, team exclusion and private provenance passed.');
