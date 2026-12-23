import {roomPacket} from '../src/network/delta.js';
import {packReplay} from '../src/network/replay-codec.js';
import { validEnvelope, syncAllowed } from './protocol.mjs';
import {accountRewardsEnabled,verifiedAccount,chooseSignature,settleRewards,refreshEntitlements,setVerifiedTitle,adminRequest} from './progression.mjs';
import { roomCommand, automatic, repairDeadline } from './match-model.mjs';
import { DurableObject } from "cloudflare:workers";
import { normalizeCode, normalizeName, makeCode, makeRoom, prune, addGuest, attachGuest, detachGuest, removeGuest, snapshot, nextAlarm, allowMessage } from "./room-model.mjs";

const PROTOCOL = "pentemon.rooms.v1";
const TOKEN = /^[a-f0-9]{64}$/;
const errors = {MATCH_ACTIVE:[409,"A match is in progress."],INVALID_NAME:[400,"Enter a guest name of 1–24 characters."], ROOM_FULL:[409,"All eight player seats are occupied."],SPECTATORS_FULL:[409,"All four spectator seats are occupied."], NAME_TAKEN:[409,"That guest name is already in the room."], CONFLICT:[409,"Room code unavailable."], NOT_FOUND:[404,"Room not found or expired."], UNAUTHORIZED:[401,"Your guest session has expired."], RATE_LIMIT:[429,"Too many requests. Try again in a minute."], BAD_REQUEST:[400,"Invalid request."], FORBIDDEN:[403,"Cross-origin requests are not allowed."], UNAVAILABLE:[503,"Private Rooms is temporarily unavailable."]};
function json(value,status=200) {
  return new Response(JSON.stringify(value),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff",...(status===429?{"Retry-After":"60"}:{})}});
}
function fail(code) { const [status,message]=errors[code]||errors.BAD_REQUEST;return json({error:code,message},status); }
const randomHex = n => Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,"0")).join("");
async function hashToken(token) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,"0")).join("");
}
async function smallJSON(request) {
  if(!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json") || !request.body)throw Error("body");
  if(Number(request.headers.get("Content-Length")||0)>1024)throw Error("size");
  const reader=request.body.getReader(), chunks=[];let size=0;
  try { while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>1024){await reader.cancel();throw Error("size");}chunks.push(value);} }
  finally {reader.releaseLock();}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  const data=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));if(!data||typeof data!=="object"||Array.isArray(data))throw Error("shape");return data;
}
function roomStub(env,code){return env.GAME_ROOMS.get(env.GAME_ROOMS.idFromName(code));}
export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    if(!url.pathname.startsWith("/api/"))return env.ASSETS.fetch(request);
    if(request.headers.get("Origin")!==url.origin)return fail("FORBIDDEN");
    if(url.pathname==='/api/admin'&&request.method==='POST'){
      if(!accountRewardsEnabled(env))return fail('UNAVAILABLE');
      try{const ip=request.headers.get('CF-Connecting-IP')||'local';if(!(await env.ROOM_ACCESS_LIMIT.limit({key:'admin:'+ip})).success)return fail('RATE_LIMIT');const body=await smallJSON(request);return json(await adminRequest(env,request.headers.get('X-Pentemon-Account'),body));}catch{return json({error:'ADMIN_REJECTED',message:'Admin access denied or invalid request.'},403);}
    }
    if((url.pathname==='/api/progression/signature'||url.pathname==='/api/progression/title')&&request.method==='POST'){
      if(!accountRewardsEnabled(env))return json({error:'UNAVAILABLE',message:'Verified progression is not enabled on this Worker.'},503);
      try{const ip=request.headers.get('CF-Connecting-IP')||'local';if(!(await env.ROOM_ACCESS_LIMIT.limit({key:ip})).success)return fail('RATE_LIMIT');const body=await smallJSON(request);const token=request.headers.get('X-Pentemon-Account');return json(url.pathname.endsWith('/title')?{title:await setVerifiedTitle(env,token,body.power)}:await chooseSignature(env,token,body.power));}catch{return json({error:'SIGNATURE_REJECTED',message:'Sign in again or check your reset tokens and mastery requirements.'},403);}
    }
    const create=url.pathname==="/api/rooms" && request.method==="POST";
    const match=url.pathname.match(/^\/api\/rooms\/([A-HJ-NP-Z2-9]{6})\/(join|socket|leave)$/);
    if(!create && !match)return fail("NOT_FOUND");
    const route=create?"create":match[2];
    if((route==="socket" && (request.method!=="GET"||request.headers.get("Upgrade")?.toLowerCase()!=="websocket")) || (route!=="socket"&&request.method!=="POST"))return fail("BAD_REQUEST");
    try {
      // Guests have no durable identity yet. The edge limit uses the connecting IP as an abuse-control fallback.
      const ip=request.headers.get("CF-Connecting-IP")||"local";
      const limiter=route==="create"?env.ROOM_CREATE_LIMIT:env.ROOM_ACCESS_LIMIT;
      if(!(await limiter.limit({key:ip})).success)return fail("RATE_LIMIT");
      if(route==="socket"){
        const headers=new Headers(request.headers);
        headers.set("X-Pentemon-Lab",env.PENTEMON_LAB==="enabled"&&url.origin==="https://pen-fight.myuranjathu.workers.dev"?"yes":"no");
        return roomStub(env,match[1]).fetch(new Request("https://room.internal/socket",{method:"GET",headers}));
      }
      if(route==="leave") {
        const token=request.headers.get("Authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
        if(!token)return fail("UNAUTHORIZED");
        return roomStub(env,match[1]).fetch(new Request("https://room.internal/leave",{method:"POST",headers:{"Authorization":"Bearer "+token}}));
      }
      let data;try{data=await smallJSON(request);}catch{return fail("BAD_REQUEST");}
      const name=normalizeName(data.name);if(!name)return fail("INVALID_NAME");
      let account=null;const access=request.headers.get('X-Pentemon-Account');if(access&&accountRewardsEnabled(env)){try{account=await verifiedAccount(access);}catch{return json({error:'ACCOUNT_SETUP',message:'Choose a verified signature power in Progression, then rejoin.'},403);}}
      for(let attempt=0;attempt<(create?4:1);attempt++){
        const code=create?makeCode(crypto.getRandomValues(new Uint8Array(6))):normalizeCode(match[1]);
        const response=await roomStub(env,code).fetch(new Request("https://room.internal/"+route,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code,name,spectator:!create&&data.spectator===true,account})}));
        if(!create||response.status!==409)return response;
      }
      return fail("UNAVAILABLE");
    } catch {return fail("UNAVAILABLE");}
  }
};

export class GameRoom extends DurableObject {
  constructor(ctx,env) {super(ctx,env);this.state=ctx;this.storage=ctx.storage;this.kv=ctx.storage.kv;this.queue=Promise.resolve();this.baselines=new WeakMap();this.labEnabled=env.PENTEMON_LAB==='enabled';this.rewardEnv=env;}
  serial(fn){const task=this.queue.then(fn);this.queue=task.catch(()=>{});return task;}
  read(){return this.kv.get("room")||null;}
  async clear(){
    for(const ws of this.state.getWebSockets())try{ws.close(4001,"Room expired");}catch{}
    await this.storage.deleteAlarm();
    await this.storage.deleteAll();
  }
  async save(room){
    if(!room||!room.members.length){await this.clear();return;}
    if(room.match?.phase==='over'&&room.match.rewardId)room.match.rewardCompleted??=Date.now();
    this.kv.put("room",room);
    if(room.match?.phase==='over'&&room.match.rewardId&&!room.match.rewardClosed){await settleRewards(this.rewardEnv,room,Date.now());this.kv.put("room",room);}
    await this.schedule(room);
  }
  async schedule(room){await this.storage.setAlarm(Math.max(Date.now()+100,nextAlarm(room)));}
  labAllowed(a){return this.labEnabled&&a?.lab===true;}
  async load(){
    const old=this.read();if(!old)return null;
    const before=old.revision,room=prune(old,Date.now());
    if(!room){await this.clear();return null;}
    if(repairDeadline(room,Date.now()))room.revision++;
    if(room.revision!==before){await this.save(room);this.broadcast(room);}
    return room;
  }
  send(ws,value){try{ws.send(JSON.stringify(value));return true;}catch{return false;}}
  sendRoom(ws,room,a,full=false,syncAck=false){
    const next=snapshot(room,a.id,this.labAllowed(a));
    if(syncAck)next.syncAck=true;
    const packet=a.delta&&!full?roomPacket(this.baselines.get(ws),next):{type:'lobby',room:next};
    if(this.send(ws,a.replay?packReplay(packet):packet)&&a.delta)this.baselines.set(ws,JSON.parse(JSON.stringify(next)));else this.baselines.delete(ws);
  }
  broadcast(room){
    
    for(const ws of this.state.getWebSockets()){
      const a=ws.deserializeAttachment();
      if(room.members.some(m=>m.id===a?.id&&m.connection===a?.connection))this.sendRoom(ws,room,a);
    }
  }
  closeGuest(id,reason){
    for(const ws of this.state.getWebSockets(id))try{ws.close(4002,reason);}catch{}
  }
  fetch(request){return this.serial(()=>this.handleFetch(request));}
  async handleFetch(request){
    const path=new URL(request.url).pathname;
    // Parse and hash before reading the mutable room; no external I/O between read and mutation.
    if(path==="/create"||path==="/join"){
      const {name,code,spectator,account}=await request.json();
      if(!normalizeName(name)||!normalizeCode(code))return fail("BAD_REQUEST");
      const token=randomHex(32),id=randomHex(16),hash=await hashToken(token);
      let room=await this.load();
      if(path==="/create"&&room)return fail("CONFLICT");
      if(path==="/join"&&!room)return fail("NOT_FOUND");
      if(!room)room=makeRoom(code,Date.now());
      const error=addGuest(room,{id,hash,name,spectator:path==='/join'&&spectator===true,account},Date.now());if(error)return fail(error);
      await this.save(room);this.broadcast(room);
      return json({code:room.code,id,token,room:snapshot(room,id)},201);
    }
    if(path==="/leave"){
      const token=request.headers.get("Authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
      if(!token)return fail("UNAUTHORIZED");
      const hash=await hashToken(token),room=await this.load();if(!room)return fail("NOT_FOUND");
      const id=removeGuest(room,hash);if(!id)return fail("UNAUTHORIZED");
      this.closeGuest(id,"Left room");await this.save(room);if(room.members.length)this.broadcast(room);
      return json({ok:true});
    }
    if(path==="/socket"){
      if(request.headers.get("Upgrade")?.toLowerCase()!=="websocket")return fail("BAD_REQUEST");
      const protocols=(request.headers.get("Sec-WebSocket-Protocol")||"").split(",").map(s=>s.trim());
      const token=protocols.find(p=>p.startsWith("session."))?.slice(8);
      if(!protocols.includes(PROTOCOL)||!TOKEN.test(token||""))return fail("UNAUTHORIZED");
      const hash=await hashToken(token),room=await this.load();if(!room)return fail("NOT_FOUND");
      const connection=randomHex(12),id=attachGuest(room,hash,connection);if(!id)return fail("UNAUTHORIZED");
      const [client,server]=Object.values(new WebSocketPair());
      // Persist the new connection before replacing the old socket; stale close events cannot evict it.
      this.kv.put("room",room);
      this.closeGuest(id,"Session replaced");
      this.state.acceptWebSocket(server,[id]);
      server.serializeAttachment({id,connection,window:Date.now(),count:0,delta:protocols.includes("pentemon.delta.v1"),replay:protocols.includes("pentemon.replay.v1"),lab:this.labEnabled&&request.headers.get("X-Pentemon-Lab")==="yes"});
      await this.schedule(room);
      this.broadcast(room);
      return new Response(null,{status:101,webSocket:client,headers:{"Sec-WebSocket-Protocol":PROTOCOL}});
    }
    return fail("NOT_FOUND");
  }
  webSocketMessage(ws,message){return this.serial(()=>this.handleMessage(ws,message));}
  async handleMessage(ws,message){
    const a=ws.deserializeAttachment();
    if(!a||typeof a.id!=="string"||typeof a.connection!=="string"){ws.close(1008,"Invalid session");return;}
    if(typeof message!=="string"||message.length>1024){ws.close(1008,"Invalid message");return;}
    if(!allowMessage(a,Date.now())){ws.close(1008,"Message rate exceeded");return;}
    ws.serializeAttachment(a);
    const room=await this.load();
    if(!room||!room.members.some(m=>m.id===a.id&&m.connection===a.connection)){try{ws.close(4001,"Session expired");}catch{}return;}
    let cmd;try{cmd=JSON.parse(message);}catch{this.send(ws,{type:"error",message:"Invalid command."});return;}
    if(!validEnvelope(cmd)){this.send(ws,{type:"error",message:"Invalid command."});return;}
    if(cmd?.type==="ping"){this.send(ws,{type:"pong",nonce:typeof cmd.nonce==="number"?cmd.nonce:null,serverTime:Date.now()});return;}
    if(cmd?.type==="sync"){
      if(!syncAllowed(a,Date.now()))return;
      this.baselines.delete(ws);ws.serializeAttachment(a);
      if(room.match&&Number.isFinite(room.match.due)&&Date.now()>=room.match.due){
        // The authoritative broadcast is the reply if the turn advanced.
        if(await this.advanceDue(room))return;
      }
      this.sendRoom(ws,room,a,true,true);return;
    }
    const started=Date.now();
    if((cmd.type==='start'||cmd.type==='restart')&&a.id===room.hostId){try{await refreshEntitlements(this.rewardEnv,room);}catch{this.send(ws,{type:'error',message:'Account entitlements could not be refreshed. Retry or rejoin.'});return;}}
    let error;try{error=roomCommand(room,a.id,cmd,Date.now(),crypto.getRandomValues(new Uint32Array(1))[0],{labAllowed:this.labAllowed(a)});}catch(e){console.error("Room action failed",String(e));this.send(ws,{type:"error",message:"Action could not be resolved. The last saved state is unchanged."});return;}
    if(error){this.send(ws,{type:"error",message:error});return;}
    if(room.match?.rewardAccounts?.[a.id]&&['flick','relocate','cast','bend','escape'].includes(cmd.type)){const counts=room.match.rewardParticipation??={};const entry=counts[a.id]??={actions:0,flicks:0};entry.actions=Math.min(100,entry.actions+1);if(cmd.type==='flick')entry.flicks=Math.min(100,entry.flicks+1);}
    if(room.match?.lab){room.match.diagnostics={...room.match.diagnostics,commandElapsedMs:Math.max(0,Date.now()-started)};}
    room.revision++;await this.save(room);if(cmd.type==='kick')this.closeGuest(cmd.target,'Removed by host');this.broadcast(room);
  }
  webSocketClose(ws,code,reason,wasClean){return this.serial(()=>this.handleClose(ws,code,reason,wasClean));}
  async handleClose(ws,code,reason,wasClean){
    const a=ws.deserializeAttachment(),room=await this.load();
    if(room&&a&&detachGuest(room,a.id,a.connection,Date.now())){await this.save(room);this.broadcast(room);}
    // Required for compatibility dates before automatic close replies.
    try{ws.close(code===1005||code===1006?1000:code,reason);}catch{}
  }
  async webSocketError(ws){await this.webSocketClose(ws,1011,"Socket error",false);}
  async advanceDue(room,forceFallback=false){
    const m=room.match,now=Date.now();
    if(m?.lab&&!this.labEnabled&&m.phase!=="over"){Object.assign(m,{phase:"over",winner:null,turn:null,reaction:null,due:null,fault:"Testing Lab is disabled.",seq:m.seq+1});room.revision++;await this.save(room);this.broadcast(room);return true;}
    if(m&&automatic(room,now,{forceFallback})){room.revision++;await this.save(room);this.broadcast(room);return true;}
    await this.schedule(room);return false;
  }
  alarm(info){return this.serial(()=>this.handleAlarm(info));}
  async handleAlarm(info){
    const room=await this.load();
    if(room)await this.advanceDue(room,!!info?.isRetry||Number(info?.retryCount)>0);
    else if(!this.read())await this.clear();
  }
}
