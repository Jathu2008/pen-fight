// Exercise real Worker alarm/WS orchestration with fake durable storage and model ports.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validEnvelope,syncAllowed} from '../server/protocol.mjs';
export async function runAlarmHarness(source,assert,protocol={validEnvelope,syncAllowed}){
 let checks=0;const ok=(x,s)=>{assert.ok(x,s);checks++;},eq=(a,b,s)=>{assert.deepEqual(a,b,s);checks++;};
 let now=1000000,stored=null,scheduled=null,attempts=[],messages=[];
 const clone=x=>JSON.parse(JSON.stringify(x));
 const storage={kv:{get:()=>stored&&clone(stored),put:(k,v)=>{stored=clone(v);}},async setAlarm(at){scheduled=at;},async deleteAlarm(){scheduled=null;},async deleteAll(){stored=null;}};
 const att={id:'u0',connection:'c0',lab:false},ws={deserializeAttachment:()=>({...att}),serializeAttachment(a){Object.assign(att,a);},send(v){messages.push(JSON.parse(v));},close(){}};
 const ctx={storage,getWebSockets:()=>[ws]},bindings={
  ...protocol,DurableObject:class{},Date:{now:()=>now},prune:r=>r,
  repairDeadline(r,t){if(r.match&&r.match.phase!=='over'&&r.match.due==null&&!r.match.lab?.manual){r.match.due=t+100;return true;}return false;},
  nextAlarm:r=>Math.min(r.expiresAt,r.match?.due??Infinity),
  snapshot:(r,id,allowed)=>({revision:r.revision,match:r.match,labAvailable:allowed}),
  allowMessage:()=>true,
  automatic(r,t,opts){attempts.push(opts.forceFallback);if(r.match.phase==='over'||r.match.due==null||t<r.match.due)return false;r.match.seq++;r.match.due=t+850;return true;},
  roomCommand(){return 'not used';},normalizeCode(){},normalizeName(){},makeRoom(){},pruneGuest(){},addGuest(){},attachGuest(){},detachGuest(){},removeGuest(){},makeCode(){},
  console:{error(){}},crypto:{getRandomValues:x=>x}};
 const body=source.replace(/^import .*?;\n/gm,'').replace('export default','const workerDefault =').replace('export class GameRoom','class GameRoom');
 const GameRoom=new Function(...Object.keys(bindings),body+'\nreturn GameRoom;')(...Object.values(bindings));
 const obj=new GameRoom(ctx,{PENTEMON_LAB:'enabled'}),normal=new GameRoom(ctx,{});
 eq(obj.labAllowed({lab:true}),true,'authorized staging attachment');eq(obj.labAllowed({lab:false}),false,'no attachment grant');eq(normal.labAllowed({lab:true}),false,'production rejects lab');
 stored={expiresAt:now+3600000,revision:1,members:[{id:'u0',connection:'c0'}],match:{phase:'aim',seq:5,due:now-1}};
 await obj.alarm();eq(stored.match.seq,6,'alarm advances');eq(scheduled,now+850,'future deadline');eq(attempts.at(-1),false,'normal planner');
 now+=900;await obj.alarm({isRetry:true,retryCount:1});eq(stored.match.seq,7,'retry advances');eq(attempts.at(-1),true,'retry uses fallback');
 now+=900;await obj.handleMessage(ws,JSON.stringify({type:'sync'}));eq(stored.match.seq,8,'authenticated sync advances overdue match');eq(messages.at(-1).room.match.seq,8,'authoritative broadcast acknowledges advance');
 const seq=stored.match.seq,count=messages.length;await obj.handleMessage(ws,JSON.stringify({type:'sync'}));eq(stored.match.seq,seq,'early sync does not double-advance');eq(messages.length,count,'duplicate sync throttled');ok(scheduled>now,'future schedule');
 await obj.handleMessage(ws,'[]');eq(messages.at(-1).type,'error','malformed envelope rejected');
 stored.match.due=null;await obj.alarm();eq(stored.match.due,now+100,'repair missing deadline');
 stored.match.lab={manual:true};stored.match.due=null;await obj.alarm();eq(scheduled,stored.expiresAt,'manual lab idle until expiry');
 await normal.alarm();eq(stored.match.phase,'over','disabled lab cannot continue');eq(stored.match.due,null,'disabled lab no pending turn');
 return checks;
}
console.log('Worker alarm harness:',await runAlarmHarness(readFileSync(new URL('../server/worker.mjs',import.meta.url),'utf8'),assert),'assertions passed');
