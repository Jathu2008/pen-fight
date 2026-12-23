import assert from 'node:assert/strict';
import * as R from '../server/room-model.mjs';
import * as M from '../server/match-model.mjs';
// Interleave independent rooms with 2, 4, 8 players and all four spectators.
const t=1000000;
let snapshots=0,actions=0,maxBytes=0,maxStored=0;
const fixtures=[2,4,8].map((count,i)=>{
 const room=R.makeRoom(['ABCDE2','ABCDE3','ABCDE4'][i],t);
 room.settings={powered:i!==0,difficulty:['easy','medium','hard'][i],desk:'rain'};
 for(let p=0;p<count;p++){
  assert.equal(R.addGuest(room,{id:'u'+p,hash:'h'+p,name:'Player '+p},t),null);
  assert.equal(R.attachGuest(room,'h'+p,'c'+p,t),'u'+p);
  assert.equal(M.roomCommand(room,'u'+p,{type:'ready',ready:true},t,1),null);
 }
 assert.equal(M.roomCommand(room,'u0',{type:'start'},t,19+i),null);
 for(let s=0;s<4;s++){
  assert.equal(R.addGuest(room,{id:'v'+s,hash:'w'+s,name:'Viewer '+s,spectator:true},t),null);
  assert.equal(R.attachGuest(room,'w'+s,'s'+s,t),'v'+s);
 }
 assert.equal(R.addGuest(room,{id:'extra',hash:'extra',name:'Extra',spectator:true},t),'SPECTATORS_FULL');
 // Exercise scheduled CPU turns without timing out connected human players.
 for(const g of room.members.filter(g=>!g.spectator))R.detachGuest(room,g.id,g.connection,t);M.repairDeadline(room,t);
 return room;
});
for(let iteration=0;iteration<32;iteration++){
 for(const room of fixtures){
  const before=room.match.seq;
  if(room.match.phase!=='over'){
   assert.ok(Number.isFinite(room.match.due),'active match has deadline');
   assert.ok(M.automatic(room,room.match.due),'automatic action progresses');
   assert.ok(room.match.seq>before,'sequence advances');
   assert.ok(!room.match.fault,room.match.fault);
   actions++;
  }
  assert.equal(room.match.pens.length,8);
  const digest=R.snapshot(room,'u0').boardDigest;
  for(const guest of room.members){
   const snap=R.snapshot(room,guest.id);
   assert.equal(snap.boardDigest,digest,'public state agrees across viewers');
   const wire=JSON.stringify(snap),bytes=Buffer.byteLength(wire);
   assert.ok(!/"(?:hash|randomState|connection|bank|strings)"\s*:/.test(wire),'private state leaked');
   if(guest.spectator){
    assert.equal(snap.match.inventory?.length||0,0,'spectator sees no inventory');
    assert.equal(snap.match.canBind||false,false,'spectator cannot bind');
   }
   assert.ok(bytes<100000,'bounded snapshot');
   maxBytes=Math.max(maxBytes,bytes);snapshots++;
  }
  const stored=Buffer.byteLength(JSON.stringify(room));
  assert.ok(stored<100000,'bounded serialized room');
  maxStored=Math.max(maxStored,stored);
 }
}
console.log(JSON.stringify({rooms:fixtures.length,actions,snapshots,maxSnapshotBytes:maxBytes,maxRoomBytes:maxStored}));
