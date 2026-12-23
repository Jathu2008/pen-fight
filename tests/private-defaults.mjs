import assert from 'node:assert/strict';
import * as R from '../server/room-model.mjs';
import * as M from '../server/match-model.mjs';
import {POWER_KEYS} from '../src/data/powers.js';
import {traitPower} from '../src/game/traits.js';
const t=1000000;let n=0;const eq=(a,b,s)=>{assert.deepEqual(a,b,s);n++;},ok=(v,s)=>{assert.ok(v,s);n++;};
function lobby(){const r=R.makeRoom('ABCDE9',t);for(let i=0;i<2;i++){eq(R.addGuest(r,{id:'u'+i,hash:'s'+i,name:'Guest '+i},t),null,'join');R.attachGuest(r,'s'+i,'c'+i,t);}return r;}
function cmd(r,id,type,extra={}){return M.roomCommand(r,id,{type,...extra},t,19);}
function start(r){for(const q of r.members)eq(cmd(r,q.id,'ready',{ready:true}),null,'ready');eq(cmd(r,'u0','start'),null,'start');return r.match;}
const normal=lobby();eq(M.settings(normal),{mode:'classic',difficulty:'medium',desk:'rain',powered:true,traits:true,seats:8,fillCPU:true},'powered default');
eq(R.snapshot(normal).settings.powered,true,'lobby shows powered');
eq(cmd(normal,'u0','ready',{ready:true,model:'normal',tier:'standard',power:'freezer'}),null,'explicit power');
const m=start(normal);eq(m.powered,true,'normal start powered');ok(m.pens.every(p=>POWER_KEYS.includes(p.assignedPower)),'all seats get power');ok(m.pens.every(p=>p.powersLocked),'round one locked');
// Explicitly simulate offline seats for the automated placement fixture.
for(const g of normal.members)R.detachGuest(normal,g.id,g.connection,t);M.repairDeadline(normal,t);
for(let i=0;i<8;i++)ok(M.automatic(normal,normal.match.due),'placement');
for(const g of normal.members)R.attachGuest(normal,g.hash,'rejoin-'+g.id,t);
eq(m.phase,'aim','placement done');eq(m.round,1,'round one');
ok(m.pens.every(p=>p.powersLocked),'still locked after placement');
for(let i=0;i<8;i++){const q=m.pens.find(p=>p.player===m.turn);eq(M.doAction(normal,{type:'relocate',x:q.x,y:q.y,angle:q.angle},Number.isFinite(m.due)?m.due-1:t+100000),null,'round one relocation');}
eq(m.round,2,'round two');ok(m.pens.every(p=>p.eliminated||!p.powersLocked),'unlocked round two');
const own=m.pens.find(p=>p.ownerId==='u0');eq(own.assignedPower,'freezer','selection retained');eq(traitPower(own,own.spec.passive),1,'intrinsic unlocked');
ok(M.publicMatch(m,own.ownerId).powered,'public powered state');
const classic=lobby();eq(cmd(classic,'u0','settings',{difficulty:'easy',desk:'night',powered:false}),null,'explicit physics-only');
eq(M.settings(classic).powered,false,'opt-out retained');eq(cmd(classic,'u0','settings',{difficulty:'medium',desk:'rain'}),null,'legacy setting preserves mode');
eq(M.settings(classic).powered,false,'legacy update cannot accidentally switch mode');
const cm=start(classic);eq(cm.powered,false,'physics-only start');ok(cm.pens.every(p=>p.assignedPower===null),'no assigned powers');eq(M.publicMatch(cm,'u0').powered,false,'explicit public mode');
const stale=lobby();stale.settings={difficulty:'hard',desk:'night'};eq(M.settings(stale).powered,true,'missing historical flag defaults on');eq(cmd(stale,'u0','settings',{difficulty:'hard',desk:'night',powered:'false'}), 'Invalid game mode.','reject malformed flag');
eq(cmd(stale,'u0','ready',{ready:true}),null,'ready');
eq(cmd(stale,'u0','settings',{difficulty:'hard',desk:'night',powered:true}),null,'unchanged settings');eq(stale.members[0].ready,true,'unchanged settings preserve ready');
eq(cmd(stale,'u0','settings',{difficulty:'hard',desk:'night',powered:false}),null,'mode changed');ok(stale.members.every(p=>!p.ready),'changed mode invalidates ready');
console.log('Alpha 1.0 powered defaults:',n,'assertions passed');
