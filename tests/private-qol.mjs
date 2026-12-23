import assert from 'node:assert/strict';import * as R from '../server/room-model.mjs';import * as M from '../server/match-model.mjs';import {traitPower} from '../src/game/traits.js';import {validEnvelope} from '../server/protocol.mjs';
import {sfx} from '../src/audio.js';
const t=1000000;const id=n=>String(n).padStart(32,'0');
function lobby(){const r=R.makeRoom('ABCDE2',t);for(let n=1;n<=2;n++){assert.equal(R.addGuest(r,{id:id(n),hash:'h'+n,name:'Guest '+n},t),null);R.attachGuest(r,'h'+n,'c'+n,t);}return r;}
const cmd=(r,n,type,args={})=>M.roomCommand(r,id(n),{type,...args},t,19);
for(const [seats,fillCPU,powered,traits] of [[2,false,true,false],[5,true,false,true],[8,false,false,false],[8,true,true,true]]){
 const r=lobby();assert.ok(cmd(r,2,'settings',{difficulty:'easy',desk:'rain',seats,fillCPU,powered,traits}));
 assert.equal(cmd(r,1,'settings',{difficulty:'easy',desk:'rain',seats,fillCPU,powered,traits}),null);assert.equal(R.snapshot(r).capacity,seats);
 if(seats===2)assert.equal(R.addGuest(r,{id:id(3),hash:'h3',name:'Third'},t),'ROOM_FULL');
 for(let n=1;n<=2;n++)assert.equal(cmd(r,n,'ready',{ready:true}),null);
 assert.equal(cmd(r,1,'start'),null);const m=r.match;assert.equal(m.pens.length,fillCPU?seats:2);assert.equal(m.pens.every(p=>!!p.assignedPower===powered),true);assert.equal(m.pens.every(p=>p.traitsDisabled===!traits),true);
 for(const g of r.members)R.detachGuest(r,g.id,g.connection,t);M.repairDeadline(r,t);
 for(let n=0;n<m.pens.length;n++)assert.ok(M.automatic(r,m.due));
 assert.equal(m.phase,'aim');
 for(let n=0;n<m.pens.length;n++){const p=m.pens.find(p=>p.player===m.turn);assert.equal(M.doAction(r,{type:'relocate',x:p.x,y:p.y,angle:p.angle},t+n),null);}
 assert.equal(m.round,2);if(m.powered)for(const p of m.pens)assert.equal(traitPower(p,p.spec.passive||'velocity'),traits?1:0);
 for(const g of r.members)R.attachGuest(r,g.hash,'new'+g.id,t);m.phase='over';m.winner=1;m.due=null;
 assert.equal(M.roomCommand(r,id(1),{type:'restart',matchId:m.id},t+10,20),null);assert.notEqual(r.match.id,m.id);assert.equal(r.members.length,2);assert.equal(r.match.pens.length,fillCPU?seats:2);
}
const r=lobby();assert.ok(validEnvelope({type:'transfer-host',target:id(2)}));assert.ok(!validEnvelope({type:'kick',target:'bad'}));assert.ok(cmd(r,2,'kick',{target:id(1)}));assert.equal(cmd(r,1,'transfer-host',{target:id(2)}),null);assert.equal(r.hostId,id(2));assert.equal(cmd(r,2,'kick',{target:id(1)}),null);assert.equal(r.members.length,1);assert.equal(R.attachGuest(r,'h1','bad',t),null);
assert.equal(sfx.category('flick'),'gameplay');assert.equal(sfx.category('freezer'),'cinematics');assert.equal(sfx.category('ui'),'ui');
console.log('Variable seats, CPU fill, independent powers/traits, host permissions, same-room restart and sound routing passed.');
