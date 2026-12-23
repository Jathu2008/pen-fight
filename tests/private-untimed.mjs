import assert from 'node:assert/strict';
import * as R from '../server/room-model.mjs';
import * as M from '../server/match-model.mjs';
const t=1000000;
for(const powered of [false,true]){
 const r=R.makeRoom('ABCDE9',t);r.settings={powered,difficulty:'easy',desk:'rain'};
 for(let i=0;i<8;i++){R.addGuest(r,{id:'u'+i,hash:'s'+i,name:'Guest '+i},t);R.attachGuest(r,'s'+i,'c'+i,t);r.members[i].ready=true;}
 assert.equal(M.roomCommand(r,'u0',{type:'start'},t,19),null);
 const m=r.match,owner=()=>m.pens.find(p=>p.player===m.turn),g=r.members.find(g=>g.id===owner().ownerId);
 assert.equal(m.due,null);assert.equal(R.nextAlarm(r),r.expiresAt);
 assert.equal(M.automatic(r,t+180000),false);assert.equal(m.seq,0);
 m.due=t+90000;assert.equal(M.automatic(r,t+180000),false,'legacy deadline cannot move connected player');
 assert.equal(M.repairDeadline(r,t+180000),true);assert.equal(m.due,null);
 assert.equal(M.roomCommand(r,g.id,{type:'place',matchId:m.id,seq:m.seq,x:200,y:200,angle:0},t+180000,1),null,'placement after three minutes');
 const h=r.members.find(g=>g.id===owner().ownerId);
 assert.equal(R.detachGuest(r,h.id,h.connection,t+180000),true);assert.equal(m.due,t+182500);
 assert.equal(R.attachGuest(r,h.hash,'rejoin',t+181000),h.id);assert.equal(m.due,null);
 assert.equal(M.automatic(r,t+190000),false);
 assert.equal(R.removeGuest(r,h.hash,t+190000),h.id);assert.equal(m.due,t+190850);
 assert.ok(M.automatic(r,m.due),'departed seat advances');
 assert.equal(m.due,null,'next connected human untimed');
}
console.log('Unlimited placement and turns, legacy deadline migration, disconnect/reconnect and departure passed.');
