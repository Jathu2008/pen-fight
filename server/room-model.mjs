import { selection, settings, publicMatch } from './match-model.mjs';
import {initialAccountSelection} from './progression.mjs';
// Room state is persisted by the SQLite-backed Durable Object; tokens never enter public snapshots.
const ALPHABET="ABCDEFGHJKLMNPQRSTUVWXYZ23456789", ROOM_MS=3600000, GRACE_MS=120000, MAX_MEMBERS=12, MAX_SPECTATORS=4;
const players=room=>room.members.filter(m=>!m.spectator);
function normalizeCode(value) { return typeof value==="string" && /^[A-HJ-NP-Z2-9]{6}$/.test(value.trim().toUpperCase()) ? value.trim().toUpperCase() : null; }

function normalizeName(value) {
  if(typeof value!=="string") return null;
  const name=value.trim().normalize("NFC");
  return [...name].length>=1 && [...name].length<=24 && !/[\p{Cc}\p{Cf}\u2028\u2029]/u.test(name) ? name : null;
}

function makeCode(bytes) {
  if(bytes.length!==6) throw new Error("Six random bytes required");
  return Array.from(bytes, b=>ALPHABET[b&31]).join("");
}

function makeRoom(code,now) {
  return {code,createdAt:now,expiresAt:now+ROOM_MS,revision:0,hostId:null,members:[]};
}

function touch(room) { room.revision++; const eligible=players(room);room.hostId=eligible.some(m=>m.id===room.hostId)?room.hostId:eligible[0]?.id??null; }

function prune(room,now) {
  if(!room || now>=room.expiresAt) return null;
  const kept=room.members.filter(m=>m.connection!==null || now<m.until);
  if(kept.length!==room.members.length){room.members=kept;touch(room);expediteCPU(room,now);}
  return players(room).length?room:null;
}

function addGuest(room,{id,hash,name,spectator=false,account=null},now) {
  if(!normalizeName(name)||name!==normalizeName(name)) return "INVALID_NAME";
  if(room.match&&(!spectator||room.match.lab))return "MATCH_ACTIVE";
  if(spectator&&!players(room).length)return "NOT_FOUND";
  if(spectator?room.members.filter(m=>m.spectator).length>=MAX_SPECTATORS:players(room).length>=settings(room).seats)return spectator?"SPECTATORS_FULL":"ROOM_FULL";
  if(room.members.some(m=>m.name.toLowerCase()===name.toLowerCase())) return "NAME_TAKEN";
  if(room.members.some(m=>m.id===id||m.hash===hash||account&&m.account?.id===account.id)) return "CONFLICT";
  const member={id,hash,name,spectator:!!spectator,connection:null,until:Math.min(room.expiresAt,now+GRACE_MS),...(account?{account}:{})};initialAccountSelection(member);room.members.push(member);
  touch(room);return null;
}

function attachGuest(room,hash,connection,now=Date.now()) {
  const m=room?.members.find(m=>m.hash===hash);
  if(!m)return null;
  const reconnect=m.connection===null;m.connection=connection;m.until=null;touch(room);
  if(reconnect&&room.match&&!room.match.reaction&&!room.match.cinematic&&room.match.pens.find(p=>p.player===room.match.turn)?.ownerId===m.id)room.match.due=null;
  return m.id;
}

function detachGuest(room,id,connection,now) {
  const m=room?.members.find(m=>m.id===id && m.connection===connection);
  if(!m)return false;
  m.connection=null;m.until=Math.min(room.expiresAt,now+GRACE_MS);touch(room);if(room.match&&room.match.phase!=='over'&&!room.match.reaction&&!room.match.cinematic&&!room.match.lab?.manual&&room.match.pens.find(p=>p.player===room.match.turn)?.ownerId===id)room.match.due=Math.min(Number.isFinite(room.match.due)?room.match.due:Infinity,now+2500);return true;
}

function expediteCPU(room,now){const m=room.match,p=m?.pens.find(q=>q.player===m.turn);if(m&&m.phase!=='over'&&!m.reaction&&!m.cinematic&&!m.lab?.manual&&p?.ownerId&&!room.members.some(q=>q.id===p.ownerId))m.due=Math.min(Number.isFinite(m.due)?m.due:Infinity,now+850);}

function removeGuest(room,hash,now=Date.now()) {
  const m=room?.members.find(m=>m.hash===hash);
  if(!m)return null;
  room.members=room.members.filter(x=>x.id!==m.id);if(!players(room).length)room.members=[];touch(room);expediteCPU(room,now);return m.id;
}

function snapshot(room,viewer=null,labAllowed=false) {
  const match=publicMatch(room.match,viewer,labAllowed?room.hostId:null);
  const board=match?JSON.stringify([match.id,match.seq,match.phase,match.turn,match.pens.map(p=>[p.player,p.x,p.y,p.angle,!!p.eliminated])]):'';
  let hash=2166136261;for(let i=0;i<board.length;i++)hash=Math.imul(hash^board.charCodeAt(i),16777619);
  return {labAvailable:!!labAllowed,boardDigest:match?(hash>>>0).toString(16).padStart(8,'0'):null,diagnostics:match&&labAllowed?{...room.match.diagnostics,payloadBytes:new TextEncoder().encode(JSON.stringify(match)).length}:null,serverTime:Date.now(),code:room.code,revision:room.revision,hostId:room.hostId,expiresAt:room.expiresAt,capacity:settings(room).seats,spectatorCapacity:MAX_SPECTATORS,settings:settings(room),match,members:room.members.map(m=>({id:m.id,name:m.name,spectator:!!m.spectator,rematch:!!m.rematch,online:m.connection!==null,...(m.id===viewer&&m.account?{signatureLocked:!m.account.free,signaturePower:m.account.signature}:{}),...selection(m)}))};
}

function nextAlarm(room) {
  return Math.min(room.expiresAt,Number.isFinite(room.match?.due)?room.match.due:Infinity,...room.members.filter(m=>m.connection===null).map(m=>m.until));
}

function allowMessage(attachment,now) {
  if(!attachment||typeof attachment!=="object") return false;
  if(!Number.isFinite(attachment.window)||now-attachment.window>=10000){attachment.window=now;attachment.count=0;}
  if(attachment.count>=12)return false;
  attachment.count++;return true;
}
export { normalizeCode, normalizeName, makeCode, makeRoom, touch, prune, addGuest, attachGuest, detachGuest, removeGuest, snapshot, nextAlarm, allowMessage };
