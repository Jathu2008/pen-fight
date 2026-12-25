// Only public server state enters the shared arena. Never run the match engine on this projection.
import { PEN_TYPES } from '../data/pens.js';
import { PLAYER_COLORS } from '../data/players.js';
import { surfaces, FINAL } from '../data/desks.js';
import {makeSurface} from '../physics/terrain.js';
export function project(room,self,clock=0){
 const m=room.match, owned=m.pens.find(p=>p.ownerId===self),owner=m.pens.find(p=>p.player===m.turn);
 const mine=!!owner&&owner.ownerId===self;
 const active=m.active||m.turn, reaction=m.reaction;
 let phase=m.phase==='over'?'match_over':m.phase==='reaction'?(reaction?.kind==='melter'?'melter_escape':'redirect'):m.phase==='aim'&&!mine?'ai_thinking':m.phase;
 const allowedInventory=mine?(m.inventory||[]):[];
 const pens=m.pens.filter(p=>p.placed||p.eliminated).map(p=>hydrate(p,room,self,m.powered,allowedInventory,mine&&p.player===m.turn));
 const state={
  practice:false, network:true, networkMatchId:m.id, mode:m.mode||'classic', powered:!!m.powered, powersEnabled:m.settings.powered!==false, traitsEnabled:m.settings.traits!==false, bounds:{...m.bounds},compact:m.bounds.w<=FINAL.w,
  phase,round:m.round,turn:m.turn,placementPlayer:m.phase==='placement'?m.turn:null,
  order:m.order||m.pens.map(p=>p.player),initiative:m.order||m.pens.map(p=>p.player),remaining:new Set(),
  models:m.pens.map(p=>p.model),editions:m.pens.map(p=>p.tier),hand:Object.fromEntries(m.pens.map(p=>[p.player,p.assignedPower])),
  surface:makeSurface(surfaces.find(s=>s.kind===m.settings.desk)||surfaces[0],parseInt(m.id,16)>>>0),
  pens,limit:m.limit??1,controlledPlayer:active!==m.turn?active:null,canBind:!!m.canBind,
  revision:m.seq,turnSerial:m.seq,ticks:0,randomState:0x6b8b4567,particles:[],fxBolts:[],casts:[],
  picks:[],pendingPower:null,collabMovedIds:[],proposals:[],snapshot:null,contacts:new Set(),drag:{active:false},
  edit:null,due:null,melter:null,redirect:null,dice:null,toastUntil:0,messages:[],introUntil:0,
  winner:pens.find(p=>p.player===m.winner)||null,resultRows:m.phase==='over'?m.results:undefined,eliminationOrder:m.phase==='over'?m.eliminationOrder:undefined,lab:!!m.lab,
 };
 if(m.cinematic)state.cinematic={...m.cinematic,start:clock-Math.max(0,(room.serverTime||Date.now())-m.cinematic.start)};
 if(reaction?.kind==='melter')state.melter={casterId:reaction.caster,targets:reaction.targets,showCircles:true,end:clock+Math.max(0,reaction.end-(room.serverTime||Date.now()))};
 if(reaction?.kind==='puppet'&&owned?.player===reaction.caster&&reaction.shot){
   const p=pens.find(p=>p.player===reaction.victim),shot=reaction.shot;
   if(p){const c=Math.cos(p.angle),s=Math.sin(p.angle),l=shot.lateral||0;state.redirect={p,caster:reaction.caster,max:reaction.max,angle:0,grab:{x:p.x+c*shot.offset-s*l,y:p.y+s*shot.offset+c*l},dx:Math.cos(shot.angle)*shot.strength*1.4,dy:Math.sin(shot.angle)*shot.strength*1.4};}
 }
 return state;
}
export function hydrate(p,room,self,powered,spells=[],ownTurn=false){
 const base=PEN_TYPES[p.model],color=PLAYER_COLORS[p.player];
 const locked=!powered||!!p.powersLocked;
 const spec={...base,passive:locked||p.traitsDisabled||p.traitSuppression?null:base.passive};
 const bank=ownTurn?spells.filter((s,i)=>i>0||s.weak||s.key!==p.assignedPower||p.used).map(s=>({key:s.key,weak:s.weak,...(s.originKind!==undefined?{originKind:s.originKind}:{}),...(s.originSeat!==undefined?{originSeat:s.originSeat}:{}),...(s.sourceSeat!==undefined?{sourceSeat:s.sourceSeat}:{})})):[];
 return {...p,stolenTraits:p.stolenTraits?JSON.parse(JSON.stringify(p.stolenTraits)):undefined,spec,guestName:p.name,remoteCPU:!p.ownerId||!room.members.some(m=>m.id===p.ownerId&&m.online!==false),
  isCPU:p.ownerId!==self, x:p.x??0,y:p.y??0,angle:p.angle??0,
  colorPrimary:color.primary,colorAccent:color.accent,colorDark:color.dark,
  powersLocked:locked,assignedPower:p.assignedPower||null,bank,fallProgress:p.eliminated?1:0,
  vx:0,vy:0,omega:0,tip:null,rollAngle:p.rollAngle||0,
  freezerShotsLeft:p.freezerShotsLeft||0,shieldRounds:p.shieldRounds||0,
  thunderRounds:p.thunderRounds||0,traitSuppression:p.traitSuppression?{until:typeof p.traitSuppression==='object'?p.traitSuppression.until:room.match.round+1}:null,
 };
}
// Exact grab position in the local pen coordinate system, including lateral spin.
export function shotCommand(p,grab,dx,dy,maxPull=140){
 const c=Math.cos(p.angle),s=Math.sin(p.angle),x=grab.x-p.x,y=grab.y-p.y;
 return {angle:Math.atan2(dy,dx),strength:Math.min(100,100*Math.hypot(dx,dy)/maxPull),offset:x*c+y*s,lateral:y*c-x*s};
}

export function boardDigest(m){if(!m)return null;const board=JSON.stringify([m.id,m.seq,m.phase,m.turn,m.pens.map(p=>[p.player,p.x,p.y,p.angle,!!p.eliminated])]);let h=2166136261;for(let i=0;i<board.length;i++)h=Math.imul(h^board.charCodeAt(i),16777619);return(h>>>0).toString(16).padStart(8,'0');}
