import * as api from "../server/room-model.mjs";
function runModelTests(api) {
  const {normalizeCode,normalizeName,makeCode,makeRoom,prune,addGuest,attachGuest,detachGuest,removeGuest,snapshot,nextAlarm,allowMessage}=api;
  let tests=0;
  function eq(actual,expected,label){if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error(label+": "+JSON.stringify(actual)+" != "+JSON.stringify(expected));tests++;}
  const t=1000000, code=makeCode([0,1,2,3,4,31]);
  eq(code,"ABCDE9","secure byte mapping");eq(normalizeCode(" abcde9 "),"ABCDE9","code normalization");eq(normalizeCode("ABC0E9"),null,"ambiguous code");eq(normalizeCode("ABCIE9"),null,"ambiguous I");eq(normalizeName("  Jathu  "),"Jathu","trim name");eq(normalizeName(" தமிழ் "),"தமிழ்","unicode");eq(normalizeName("\u202eX"),null,"bidi rejected");eq(normalizeName("x".repeat(25)),null,"name length");eq(normalizeName(""),null,"empty name");
  const r=makeRoom(code,t), guest=(n)=>({id:"id"+n,hash:"secret"+n,name:"Player "+n});
  eq(addGuest(r,guest(1),t),null,"host join");eq(r.hostId,"id1","host assignment");
  eq(nextAlarm(r),t+120000,"reservation alarm");
  eq(addGuest(r,{...guest(2),name:"player 1"},t),"NAME_TAKEN","duplicate name");
  eq(attachGuest(r,"invalid","conn"),null,"unauthorized attach");
  eq(attachGuest(r,"secret1","c1"),"id1","authorized attach");
  eq(snapshot(r).members[0].online,true,"online state");
  eq(JSON.stringify(snapshot(r)).includes("secret1"),false,"no token hash leakage");
  eq(JSON.stringify(snapshot(r)).includes("c1"),false,"no connection leakage");
  for(let i=2;i<=8;i++)eq(addGuest(r,guest(i),t),null,"join "+i);
  eq(addGuest(r,guest(9),t),"ROOM_FULL","eight seat cap");
  eq(attachGuest(r,"secret1","c2"),"id1","reconnect");
  eq(detachGuest(r,"id1","c1",t+10),false,"stale close ignored");
  eq(detachGuest(r,"id1","c2",t+10),true,"disconnect");
  eq(snapshot(r).members[0].online,false,"offline state");
  eq(attachGuest(r,"secret2","other"),"id2","second connects");
  eq(prune(r,t+120011).members.length,1,"expired reservations removed");
  eq(r.hostId,"id2","host migration");
  eq(removeGuest(r,"bad"),null,"unauthorized leave");
  eq(removeGuest(r,"secret2"),"id2","authorized leave");
  eq(prune(r,t+120012),null,"empty room expires");
  const x=makeRoom(code,t);addGuest(x,guest(1),t);attachGuest(x,"secret1","a");
  eq(nextAlarm(x),t+3600000,"hard expiry alarm");eq(prune(x,t+3600000),null,"hard expiry");
  const a={};for(let i=0;i<12;i++)eq(allowMessage(a,t),true,"WS message allowance "+i);eq(allowMessage(a,t),false,"WS throttling");eq(allowMessage(a,t+10000),true,"WS window reset");
  return tests;
}
console.log("Private Rooms model:",runModelTests(api),"assertions passed");
