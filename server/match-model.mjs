import {castOutcome} from '../src/render/cast-outcome.js';
import {CAST_INTRO_MS} from '../src/game/cinematic-clock.js';
import {rankTargets,recordAttack,hostile} from '../src/ai/targeting.js';
import {trackSeat,trackSeats,captureMastery,masteryAction,masteryCast,masteryBlock,masteryPassive,masteryKO,masteryImmunity,masteryReturn,masteryShotStart,masteryDisruption} from '../src/game/mastery-events.js';
import {recordOut,resultRows} from '../src/game/progression-rules.js';
import {validEntitlement,prepareRewardMatch,recordServerCast,rewardSummary} from './progression.mjs';
import { trial } from '../src/ai/planner.js';
import { definitions as D } from '../src/abilities/definitions.js';
import { inventory, eligible, transition, validate, touchesCircle, powerField, intersectsField } from '../src/abilities/engine.js';
import { POWER_KEYS, passive } from '../src/data/powers.js';
import { restoreTraits, expireStolen, recordRound, settleContracts } from '../src/abilities/rounds.js';
import { flickLimit, relocated, credited, consumePenaltyTrait, setTraitFlag } from '../src/game/traits.js';
import { unlockPowers } from '../src/game/roster.js';
import { nextRandom } from '../src/game/random.js';
import {MODES,modeOf,teamMode,teamFor,validCount,shuffleMode,lastSide,friendlyElimination,allies,initializeTeamPassives,chaosRound} from '../src/game/modes.js';
import { lengthOf, bodyOffset, dimensionOpen, visible } from '../src/physics/body.js';
import { support } from '../src/physics/support.js';
import { events, edges } from '../src/physics/kernel.js';
import { game } from '../src/runtime.js';
import { PEN_TYPES } from '../src/data/pens.js';
import { OPEN, FINAL, surfaces, arenaFor, surfaceMu } from '../src/data/desks.js';
import { view, MAX_PULL } from '../src/runtime.js';
import { contact, inside } from '../src/physics/geometry.js';
import { moving } from '../src/physics/body.js';
import { integrate, launch } from '../src/physics/kernel.js';

const TIERS=['standard','epic','mythic'], DIFFICULTIES=['easy','medium','hard'];
const MODELS=Object.keys(PEN_TYPES);
const finite=(x)=>typeof x==='number'&&Number.isFinite(x);
const TAU=2*Math.PI;
function bounds(m){view.DESK_W=m.bounds.w;view.DESK_H=m.bounds.h;}
function rand(m){m.randomState=(Math.imul(m.randomState,1664525)+1013904223)>>>0;return m.randomState/4294967296;}
function safePose(m,p,x,y,angle){
  bounds(m);
  const draft={...p,x,y,angle,vx:0,vy:0,omega:0,tip:null};
  return inside(draft)&&m.pens.every(q=>q===p||!q.placed||q.eliminated||q.invisibleTurns||!contact(draft,q,4));
}
function place(m,p,x,y,angle){Object.assign(p,{x,y,angle,vx:0,vy:0,omega:0,tip:null,placed:true,visualEpoch:(p.visualEpoch||0)+1});delete p.visualFall;}
function autoPlace(m,p){
  // Bounded grid search: no unbounded random retry on crowded desks.
  const cells=[];
  for(let y=95;y<=m.bounds.h-95;y+=95)for(let x=95;x<=m.bounds.w-95;x+=110)cells.push([x,y]);
  const offset=Math.floor(rand(m)*cells.length);
  for(let i=0;i<cells.length;i++){
    const [x,y]=cells[(i+offset)%cells.length], a=rand(m)*TAU;
    if(safePose(m,p,x,y,a)){place(m,p,x,y,a);return true;}
  }
  return false;
}
function selection(member){return {model:member.model||'normal',tier:member.tier||'standard',ready:!!member.ready,power:member.power||'random'};}
function settings(room){const s=room.settings||{};return {mode:modeOf(s.mode),difficulty:DIFFICULTIES.includes(s.difficulty)?s.difficulty:'medium',desk:surfaces.some(d=>d.kind===s.desk)?s.desk:'rain',powered:s.powered!==false,traits:typeof s.traits==='boolean'?s.traits:s.powered!==false,seats:validCount(modeOf(s.mode),s.seats)?s.seats:8,fillCPU:s.fillCPU!==false};}
function clearReady(room){for(const m of room.members){m.ready=false;m.rematch=false;}}
const players=room=>room.members.filter(m=>!m.spectator);
function current(m){return m.pens.find(p=>p.player===m.turn);}
function cpuTurn(room){const p=room.match&&current(room.match);return !p?.ownerId||!room.members.some(q=>q.id===p.ownerId&&q.connection);}
function setDeadline(room,now){const m=room.match;m.due=m.phase==='over'||m.lab?.manual||!cpuTurn(room)?null:now+Math.max(500,Math.min(3000,(m.last?.ticks||0)*1000/120)+220,(m.last?.type==='power'||m.last?.fx?.length)?2400:0,m.last?.type==='relocate'?900:0);}
function makeMatch(room,seed,now){
  const rules=settings(room);const m={mode:rules.mode,powered:rules.powered||rules.traits||teamMode(rules.mode)||rules.mode==='chaos',revision:0,id:(seed>>>0).toString(16).padStart(8,'0'),randomState:seed>>>0,bounds:arenaFor(rules.fillCPU?rules.seats:players(room).length),round:1,phase:'placement',turn:1,order:[],pens:[],seq:0,winner:null,last:null,settings:{...settings(room)},due:null};
  const participants=players(room);clearReady(room);
  const choices=participants.map(q=>({ownerId:q.id,name:q.name,...selection(q)}));
  while(rules.fillCPU&&choices.length<rules.seats)choices.push({ownerId:null,name:'CPU '+(choices.length-participants.length+1),model:MODELS[Math.floor(rand(m)*MODELS.length)],tier:'standard',power:'random'});
  for(let i=teamMode(rules.mode)?0:choices.length-1;i>0;i--){const j=Math.floor(rand(m)*(i+1));[choices[i],choices[j]]=[choices[j],choices[i]];}
  for(let i=0;i<choices.length;i++){const c=choices[i];m.order.push(i+1);m.pens.push({player:i+1,team:teamFor(rules.mode,i+1),ownerId:c.ownerId,name:c.name,model:c.model,tier:c.tier,spec:PEN_TYPES[c.model],traitsDisabled:!rules.traits,assignedPower:rules.mode==='chaos'?POWER_KEYS[Math.floor(rand(m)*POWER_KEYS.length)]:rules.powered?(POWER_KEYS.includes(c.power)?c.power:POWER_KEYS[Math.floor(rand(m)*POWER_KEYS.length)]):null,bank:[],used:false,freezerShotsLeft:0,thunderRounds:0,shieldRounds:0,phoenix:0,portals:0,timeTurner:0,sleepRounds:0,penalty:0,silence:0,invisibleTurns:0,powersLocked:true,placed:false,eliminated:false,x:0,y:0,angle:0,vx:0,vy:0,omega:0,tip:null});}
  if(teamMode(m.mode)){m.order=shuffleMode(m.order,m.mode,()=>rand(m));m.turn=m.order[0];}
  prepareRewardMatch(m,room,now);room.match=m;setDeadline(room,now);return m;
}
function finish(m){
  const alive=m.pens.filter(p=>!p.eliminated);
  if(lastSide(alive)){m.phase='over';m.winner=alive[0]?.player??(m.powered?m.finisher??null:null);m.turn=null;return;}
  // Same final desk dimensions as the original game, with bounded legal placement repair.
  if(alive.length<=3&&m.bounds.w>FINAL.w){
    const ratio=FINAL.w/m.bounds.w,poses=alive.filter(p=>!p.invisibleTurns).map(p=>[p,p.x*ratio,p.y*ratio,p.angle]);
    m.bounds={...FINAL};for(const p of alive){if(!p.invisibleTurns)p.placed=false;if(p.weightless){for(const tip of [p.weightless.left,p.weightless.right]){tip.x*=ratio;tip.y*=ratio;}p.weightless.radius*=ratio;}}
    for(const [p,x,y,a] of poses){if(safePose(m,p,x,y,a))place(m,p,x,y,a);else if(!autoPlace(m,p))throw Error('Final desk placement failed');}
  }
}
function advance(room,now){
  const m=room.match;
  if(m.phase==='placement'){
    const p=m.order.map(id=>m.pens.find(q=>q.player===id)).find(q=>!q.placed);
    if(p)m.turn=p.player;else{m.phase='aim';m.turn=m.order[0];if(m.powered)beginPowered(room,now);}
  }else{
    finish(m);
    if(m.phase!=='over'){
      m.aiPreviousSeat=m.turn;m.aiTurn=(m.aiTurn||0)+1;
      const old=m.order.indexOf(m.turn);
      for(let i=1;i<=m.order.length;i++){const idx=(old+i)%m.order.length,p=m.pens.find(q=>q.player===m.order[idx]);if(!p.eliminated){if(idx<=old)m.round++;m.turn=p.player;break;}}
    }
  }
  m.seq++;setDeadline(room,now);
}
// Preserve the old four replay columns; append compact visual-only motion samples.
function visualSample(frames,frameTicks){const last=frames.length-1,indices=new Set([0,last]);for(let i=1;i<last&&indices.size<24;i++)if(frames[i].some((p,j)=>p[3]!==frames[i-1][j][3]||p[10]!==frames[i-1][j][10])){indices.add(i-1);indices.add(i);}for(let i=1;i<48&&indices.size<48;i++)indices.add(Math.round(i*last/47));const keep=[...indices].sort((a,b)=>a-b);return {frames:keep.map(i=>frames[i]),frameTicks:keep.map(i=>frameTicks[i])};}
const replayNumber=n=>Number.isFinite(n)?Math.round(n*1000)/1000:0;
function replayPose(q){
 if(q.invisibleTurns)return [null,null,null,1];
 const r=replayNumber;
 const motion=q.eliminated&&q.visualFall?q.visualFall:q,tip=motion.tip;
 return [r(q.x),r(q.y),r(q.angle),q.eliminated?1:0,r(motion.vx),r(motion.vy),r(motion.omega),r(q.rollAngle),q.capless?1:0,tip?[r(tip.x),r(tip.y),r(tip.nx),r(tip.ny),r(tip.pitch),r(tip.rate)]:null,q.visualEpoch||0];
}
function simulate(m,p,angle,strength,offset,lateral=0){
  bounds(m);
  const before=m.pens.map(q=>({player:q.player,x:q.x,y:q.y,angle:q.angle,eliminated:q.eliminated}));
  const pull=MAX_PULL*strength/100;
  for(const q of m.pens){q.direct=false;q.externalMotion=false;}
  launch(p,{x:p.x+Math.cos(p.angle)*offset-Math.sin(p.angle)*lateral,y:p.y+Math.sin(p.angle)*offset+Math.cos(p.angle)*lateral},Math.cos(angle)*pull,Math.sin(angle)*pull,0);
  let ticks=0;const frames=[],frameTicks=[],contacts=[];
  const world={pens:m.pens,round:m.round,turn:m.turn,bounds:m.bounds,settings:m.settings,contacts:new Set(),observeAttack(a,b){recordAttack(m,a.player,[b.player]);},visualContact(x,y,speed,timbre){if(contacts.length<32&&ticks-(contacts.at(-1)?.tick??-99)>=5)contacts.push({tick:ticks,x,y,speed,timbre});}};
  const frame=()=>m.pens.map(replayPose);
  frames.push(frame());frameTicks.push(ticks);
  while(ticks<2400&&m.pens.some(q=>!q.eliminated&&moving(q))){
    integrate(world);ticks++;
    if(ticks%8===0||m.pens.some((q,i)=>!!q.eliminated!==!!frames.at(-1)[i][3]||(!q.invisibleTurns&&(q.visualEpoch||0)!==frames.at(-1)[i][10]))){frames.push(frame());frameTicks.push(ticks);}
  }
  // Hard safety bound. Report rather than silently allowing unlimited physics work.
  const capped=m.pens.some(q=>!q.eliminated&&moving(q));
  for(const q of m.pens){q.vx=q.vy=q.omega=0;q.tip=null;}
  if(m.round===1){
    const victims=m.pens.filter((q,i)=>q!==p&&q.eliminated&&!before[i].eliminated);
    if(victims.length){
      p.eliminated=true;
      for(const q of victims){const old=before.find(b=>b.player===q.player);q.eliminated=false;q.placed=false;
        if(safePose(m,q,old.x,old.y,old.angle))place(m,q,old.x,old.y,old.angle);else if(!autoPlace(m,q))throw Error('Round one placement failed');}
    }
  }
  const newly=m.pens.filter((q,i)=>q.eliminated&&!before[i].eliminated);
  for(const q of newly){m.progressOutCount=(m.progressOutCount||0)+1;q.progressOut=m.progressOutCount;if(m.round>1&&q!==p)p.knockouts=(p.knockouts||0)+1;}
  frames.push(frame());frameTicks.push(ticks);
  m.last={type:'flick',seat:p.player,force:strength/100,capped,ticks,...visualSample(frames,frameTicks),contacts};
}
function doAction(room,cmd,now){
  const m=room.match,p=m&&current(m);
  if(m?.powered&&m.phase!=='placement')return poweredAction(room,cmd,now);
  if(!m||!p||m.phase==='over')return 'Match is not active.';
  if(cmd.type==='place'||cmd.type==='relocate'){
    if((cmd.type==='place')!==(m.phase==='placement'))return 'Wrong match phase.';
    if(![cmd.x,cmd.y,cmd.angle].every(finite)||Math.abs(cmd.angle)>TAU*2||!safePose(m,p,cmd.x,cmd.y,cmd.angle))return 'Place the entire pen inside the desk, without overlap.';
    place(m,p,cmd.x,cmd.y,cmd.angle);m.last={type:cmd.type,seat:p.player};
  }else if(cmd.type==='flick'){
    if(m.phase!=='aim'||![cmd.angle,cmd.strength,cmd.offset].every(finite)||Math.abs(cmd.angle)>TAU*2||cmd.strength<1||cmd.strength>100||!validContact(p,cmd))return 'Invalid flick.';
    simulate(m,p,cmd.angle,cmd.strength,cmd.offset,cmd.lateral||0);
  }else return 'Unsupported action.';
  advance(room,now);return null;
}
function planAutomatic(room,now){
  const m=room.match,p=current(m);if(!p||m.phase==='over'||!finite(m.due)||now<m.due)return false;
  if(m.powered&&m.phase!=='placement')return poweredAutomatic(room,now);
  if(m.phase==='placement'||m.round===1){
    if(!autoPlace(m,p))throw Error('Automatic placement failed');m.last={type:m.phase==='placement'?'place':'relocate',seat:p.player};advance(room,now);return true;
  }
  const rivals=rankTargets(m,p,m.pens);
  if(!rivals.length){finish(m);m.seq++;setDeadline(room,now);return true;}
  const target=rivals[0],distance=Math.hypot(target.x-p.x,target.y-p.y);
  // If the closest target is outside practical striking distance, approach from the centre-facing side.
  if(distance>240){
    const inward=Math.atan2(m.bounds.h/2-target.y,m.bounds.w/2-target.x);
    for(const radius of [105,145,190])for(const deviation of [0,.65,-.65,1.3,-1.3,2.1,-2.1,Math.PI]){
      const a=inward+deviation,x=target.x+radius*Math.cos(a),y=target.y+radius*Math.sin(a);
      if(safePose(m,p,x,y,a+Math.PI/2)){place(m,p,x,y,a+Math.PI/2);m.last={type:'relocate',seat:p.player};advance(room,now);return true;}
    }
  }
  const difficulty=m.settings.difficulty,spread=difficulty==='hard'?.06:difficulty==='medium'?.18:.4;
  const angle=Math.atan2(target.y-p.y,target.x-p.x)+(rand(m)-.5)*spread;
  const strength=Math.max(30,Math.min(100,Math.sqrt(distance/2)*9));
  return doAction(room,{type:'flick',angle,strength,offset:0},now)===null;
}
function roomCommand(room,id,cmd,now,seed,options={}){
  const old=room.match,prior=old?.last,seq=old?.seq;
  const error=applyRoomCommand(room,id,cmd,now,seed,options);
  if(!error&&room.match&&(room.match!==old||room.match.seq!==seq))markPresentation(room,prior,now);
  return error;
}
function markPresentation(room,prior,now){
  const m=room.match;if(!m)return;
  if(m.last&&m.last!==prior&&(m.last.actionSeq===undefined||m.last.actionSeq===m.seq)){m.last.actionSeq=m.seq;
    // Alarms cannot overtake a recorded clip, including late collision-triggered cinematics.
    if(!m.reaction&&!m.cinematic&&m.phase!=='over'&&Number.isFinite(m.due)&&cpuTurn(room)){
      const motion=m.last.frames?.length>1?Math.min(3000,Math.max(120,(m.last.ticks||0)*1000/120)):0;
      const fx=m.last.fx||[];
      const tail=fx.reduce((max,f)=>Math.max(max,(m.last.ticks?motion*Math.min(1,(f.tick||0)/m.last.ticks):0)+(f.to?0:1820)),0);
      const intro=m.last.type==='place'&&m.pens.find(p=>p.player===m.last.seat)?.tier==='mythic'?1350:0;
      m.due=Math.max(m.due,now+Math.max(motion,tail,intro, m.last.type==='relocate'?620:0)+180);
    }
  }
}
function applyRoomCommand(room,id,cmd,now,seed,{labAllowed=false}={}){
  const member=room.members.find(q=>q.id===id);
  if(!member||!cmd||typeof cmd!=='object'||Array.isArray(cmd))return 'Invalid command.';
  if(cmd.type==='role'){
    if(room.match||typeof cmd.spectator!=='boolean'||id===room.hostId)return 'Role can only be changed in the lobby by a non-host guest.';
    if(cmd.spectator===!!member.spectator)return null;
    if(cmd.spectator?room.members.filter(q=>q.spectator).length>=4:players(room).length>=settings(room).seats)return 'That role is full.';
    member.spectator=cmd.spectator;member.ready=false;member.rematch=false;return null;
  }
  if(member.spectator)return 'Spectators cannot control the match.';
  if(typeof cmd.type==='string'&&cmd.type.startsWith('lab-'))return labCommand(room,id,cmd,now,seed,labAllowed);
  if(room.match?.lab&&!labAllowed)return 'Testing mode unavailable.';
  if(cmd.type==='transfer-host'||cmd.type==='kick'){
    if(room.match||id!==room.hostId||typeof cmd.target!=='string'||cmd.target===id)return 'Only the host can manage other guests in the lobby.';
    const target=room.members.find(q=>q.id===cmd.target);if(!target)return 'Guest not found.';
    if(cmd.type==='transfer-host'){if(target.spectator||!target.connection)return 'Choose an online player.';room.hostId=target.id;}
    else room.members=room.members.filter(q=>q!==target);
    clearReady(room);return null;
  }
  if(cmd.type==='select'){
    if(room.match||typeof cmd.model!=='string'||!Object.hasOwn(PEN_TYPES,cmd.model)||!TIERS.includes(cmd.tier))return 'Invalid selection.';
    if(cmd.power!==undefined&&cmd.power!=='random'&&!POWER_KEYS.includes(cmd.power))return 'Invalid power.';
    if(!validEntitlement(member,cmd.model,cmd.tier,cmd.power||'random',settings(room).mode))return 'Signature power or pen edition is locked.';
    member.model=cmd.model;member.tier=cmd.tier;member.power=cmd.power||'random';member.ready=false;return null;
  }
  if(cmd.type==='ready'){
    if(room.match||typeof cmd.ready!=='boolean')return 'Invalid ready state.';
    if(cmd.ready&&cmd.model!==undefined){if(typeof cmd.model!=='string'||!Object.hasOwn(PEN_TYPES,cmd.model)||!TIERS.includes(cmd.tier)||!(cmd.power==='random'||POWER_KEYS.includes(cmd.power)))return 'Invalid selection.';if(!validEntitlement(member,cmd.model,cmd.tier,cmd.power,settings(room).mode))return 'Signature power or pen edition is locked.';member.model=cmd.model;member.tier=cmd.tier;member.power=cmd.power;}
    member.ready=cmd.ready;return null;
  }
  if(cmd.type==='settings'){
    if(room.match||id!==room.hostId||!DIFFICULTIES.includes(cmd.difficulty)||!surfaces.some(s=>s.kind===cmd.desk))return 'Invalid host settings.';
    if(cmd.powered!==undefined&&typeof cmd.powered!=='boolean')return 'Invalid game mode.';
    const priorRules=settings(room);
    if(cmd.traits!==undefined&&typeof cmd.traits!=='boolean'||cmd.fillCPU!==undefined&&typeof cmd.fillCPU!=='boolean'||cmd.seats!==undefined&&(!Number.isInteger(cmd.seats)||cmd.seats<2||cmd.seats>12||cmd.seats<players(room).length))return 'Invalid room size or rules.';
    const next={mode:cmd.mode??priorRules.mode,difficulty:cmd.difficulty,desk:cmd.desk,powered:cmd.powered??priorRules.powered,traits:cmd.traits??(cmd.powered!==undefined?cmd.powered:priorRules.traits),seats:cmd.seats??priorRules.seats,fillCPU:cmd.fillCPU??priorRules.fillCPU};
    if(!MODES.includes(next.mode)||!validCount(next.mode,next.seats))return 'Choose a valid seat count for this mode.';
    if(next.mode==='chaos')next.powered=true;
    const prior=settings(room);room.settings=next;if(Object.keys(next).some(k=>next[k]!==prior[k]))clearReady(room);return null;
  }
  if(cmd.type==='start'){
    if(room.match||id!==room.hostId||players(room).length<2||players(room).length>settings(room).seats||players(room).some(q=>!q.connection||!q.ready))return 'At least two online, ready guests are required. Only the host can start.';
    const rules=settings(room);if(!validCount(rules.mode,rules.fillCPU?rules.seats:players(room).length))return 'This mode requires more players or CPU fillers.';
    if(players(room).some(q=>!validEntitlement(q,q.model||'normal',q.tier||'standard',q.power||'random',rules.mode)))return 'A player selected a locked power or edition.';
    makeMatch(room,seed,now);return null;
  }
  if(cmd.type==='restart'){
    if(room.match?.phase!=='over'||room.match.lab||cmd.matchId!==room.match.id||id!==room.hostId)return 'Only the host can restart a finished normal match.';
    if(players(room).length<2||players(room).some(q=>!q.connection))return 'All returning players must be online.';
    const rules=settings(room);if(!validCount(rules.mode,rules.fillCPU?rules.seats:players(room).length))return 'Not enough players for this mode. Return to the lobby to adjust settings.';
    if(players(room).some(q=>!validEntitlement(q,q.model||'normal',q.tier||'standard',q.power||'random',rules.mode)))return 'A player selected a locked power or edition.';
    makeMatch(room,seed,now);return null;
  }
  if(cmd.type==='rematch'){
    if(room.match?.phase!=='over'||(cmd.matchId!==undefined&&cmd.matchId!==room.match.id))return 'The match is not finished.';
    if(id!==room.hostId){member.rematch=true;return null;}
    room.match=null;clearReady(room);return null;
  }
  const m=room.match,p=m&&current(m);
  if(m?.cinematic)return 'Power cinematic in progress.';
  if(m?.powered&&m.reaction)return reactionCommand(room,id,cmd,now);
  if(!m||!p||(p.ownerId!==id&&!(labAllowed&&m.lab?.manual&&id===room.hostId&&!p.ownerId))||cmd.matchId!==m.id||cmd.seq!==m.seq||(cpuTurn(room)&&finite(m.due)&&now>=m.due))return 'Not your turn, or this action is stale.';
  return doAction(room,cmd,now);
}
function publicMatch(m,viewer=null,labHost=null){
  if(!m)return null;
  if(m.powered){
    // Only the authenticated solo lab host can drive a CPU seat through normal arena controls.
    if(m.lab?.manual&&viewer&&viewer===labHost&&!m.reaction&&!m.cinematic){
      const p=current(m);
      if(p&&!p.ownerId){
        const projected={...m,pens:m.pens.map(q=>q===p?{...q,ownerId:viewer}:q)};
        const out=poweredPublic(projected,viewer);out.lab.controlSeat=p.player;return out;
      }
    }
    return poweredPublic(m,viewer);
  }
  return {id:m.id,...(m.phase==='over'&&!m.fault?{results:resultRows(m,m.winner),eliminationOrder:m.pens.filter(p=>p.progressOut).sort((a,b)=>a.progressOut-b.progressOut).map(p=>p.player),reward:rewardSummary(m,viewer)}:{}),mode:m.mode||'classic',order:m.order,powered:false,bounds:m.bounds,round:m.round,phase:m.phase,turn:m.turn,seq:m.seq,winner:m.winner,last:m.last,fault:m.fault||null,settings:m.settings,due:m.due,pens:m.pens.map(({player,ownerId,name,model,tier,placed,eliminated,x,y,angle})=>({player,ownerId,name,model,tier,placed,eliminated,x,y,angle}))};
}


function edgeBandFraction(p, bounds, width = lengthOf(p)) {
  const L = lengthOf(p),
    c = Math.cos(p.angle),
    d = Math.sin(p.angle);
  const x = p.x + bodyOffset(p) * c - (L * c) / 2,
    y = p.y + bodyOffset(p) * d - (L * d) / 2;
  let lo = 0,
    hi = 1;
  for (const [a, v, min, max] of [
    [x, L * c, width, bounds.w - width],
    [y, L * d, width, bounds.h - width],
  ]) {
    if (max <= min) return 1;
    if (Math.abs(v) < 1e-12) {
      if (a < min || a > max) return 1;
      continue;
    }
    const t = (min - a) / v,
      u = (max - a) / v;
    lo = Math.max(lo, Math.min(t, u));
    hi = Math.min(hi, Math.max(t, u));
  }
  return 1 - Math.max(0, hi - lo);
}
function phoenixPose(s, p) {
  const L = lengthOf(p),
    { w, h } = s.bounds;
  const rivals = s.pens.filter((q) => q !== p && visible(q));
  const valid = (q) =>
    inside(q) && edgeBandFraction(q, s.bounds, L) >= 0.5 - 1e-10 && rivals.every((r) => !contact(q, r, 4));
  for (let i = 0; i < 2048; i++) {
    const angle = nextRandom(s) * Math.PI * 2,
      side = Math.floor(nextRandom(s) * 4);
    const a = nextRandom(s),
      b = nextRandom(s) * L;
    const q = {
      ...p,
      angle,
      x: side === 0 ? b : side === 1 ? w - b : a * w,
      y: side === 2 ? b : side === 3 ? h - b : a * h,
    };
    if (valid(q)) return { x: q.x, y: q.y, angle };
  }
  for (let x = 5; x < w; x += 10)
    for (let y = 5; y < h; y += 10)
      for (let a = 0; a < 16; a++) {
        if (Math.min(x, y, w - x, h - y) > L) continue;
        const q = { ...p, x, y, angle: (a * Math.PI) / 8 };
        if (valid(q)) return { x, y, angle: q.angle };
      }
  return null;
}


function validContact(p,cmd){
  if(cmd.lateral===undefined)return Math.abs(cmd.offset)<=70&&(!p.capless||Math.abs(cmd.offset)<=lengthOf(p)/2-2);
  return finite(cmd.lateral)&&Math.abs(cmd.offset-bodyOffset(p))<=lengthOf(p)/2+1e-6&&Math.abs(cmd.lateral)<=p.spec.width/2+1e-6;
}
function activePen(m){return m.pens.find(p=>p.player===(m.controlledPlayer||m.turn)&&!p.eliminated);}
function fx(m,key,p,q=null,extra={}){
  if(!p)return;
  (m.visuals??=[]).push({tick:m.visualTick||0,key,x:p.x,y:p.y,angle:p.angle,player:p.player,length:lengthOf(p),to:q?{x:q.x,y:q.y,angle:q.angle,player:q.player}:null,...extra});
}
function clean(m){for(const p of m.pens)delete p.hitBy;delete m.contacts;delete m.visuals;delete m.visualTick;delete m.visualContacts;delete m.visualClack;}
function context(m,fn){
  const old=game.state,prior={...events};bounds(m);m.contacts=new Set();m.visuals=[];m.visualContacts=[];m.visualTick=0;
  game.state=m;
  Object.assign(events,{observeHit(a,b){b.hitBy=a;recordAttack(m,a.player,[b.player]);},clack(speed,timbre){m.visualClack={speed,timbre};},spawnSparks(x,y,count,color){const tick=m.visualTick||0;if(m.visualContacts.length<32&&tick-(m.visualContacts.at(-1)?.tick??-99)>=5)m.visualContacts.push({tick,x,y,count,color,...m.visualClack});},updateInk(){},portal(p){recordServerCast(m,p,'dimension');trackSeat(m,p.player,s=>masteryPassive(s,p,'dimension'));p.visualEpoch=(p.visualEpoch||0)+1;fx(m,'dimension',p);},bolt(a,b){fx(m,'thunder',a,b);},ward(p){if(p.echoShield)p.echoShield=0;else {D.shield.apply({p,s:m});recordServerCast(m,p,'shield');trackSeat(m,p.player,s=>masteryBlock(s,p));}fx(m,'block',p,p);fx(m,'shield',p);},kill(p,cause,source){eliminate(m,p,cause,source||p.hitBy);}});
  try{return fn();}finally{
    if(m.last){if(m.visuals.length)m.last.fx=m.visuals.slice(0,32);if(m.visualContacts.length)m.last.contacts=m.visualContacts.slice(0,32);}
    clean(m);game.state=old;for(const k of Object.keys(events))delete events[k];Object.assign(events,prior);
  }
}
function respawn(m,p,edge=false){
  if(edge){
    const pose=phoenixPose(m,p);
    if(pose){place(m,p,pose.x,pose.y,pose.angle);delete p.hitBy;return;}
  }
  if(!autoPlace(m,p))throw Error('No legal online respawn');
  delete p.hitBy;
}
function rewardKO(m,source,cause,victim){trackSeats(m,(s,p)=>{const keys=masteryKO(s,source,cause,victim)||[];const mastered=m.rewardMastered?.[p.player]||[];const key=keys.find(k=>mastered.includes(k));if(key)fx(m,key,p,victim,{mastery:true});});}
function eliminate(m,p,cause,source){
  if(!p||p.eliminated)return;
  if(friendlyElimination(m,p,source,cause)){if(cause==='ringout'||!support(p).stable)respawn(m,p);delete p.hitBy;return;}
  const fatal=cause==='pandora-cataclysm';
  if(!fatal&&(p.borrowedImmune===m.round||(cause==='ringout'&&p.puppetProtected&&!p.externalMotion))){
    if(p.borrowedImmune===m.round)trackSeat(m,p.player,s=>masteryImmunity(s,p));if(cause==='ringout'||!support(p).stable)respawn(m,p);return;
  }
  if(m.round===1&&p.player!==m.turn){respawn(m,p);eliminate(m,current(m),'penalty',null);return;}
  if(!fatal&&!p.silence&&p.hostRound===m.round){
    const q=m.pens.find(q=>q.player===p.host&&!allies(p,q)&&visible(q)&&q.borrowedImmune!==m.round);
    if(q){p.host=null;const pos={x:q.x,y:q.y,angle:q.angle};
      if(q.phoenix&&!q.silence){D.phoenix.apply({p:q,s:m});recordServerCast(m,q,'phoenix');trackSeat(m,q.player,s=>masteryPassive(s,q,'phoenix'));respawn(m,q,true);fx(m,'phoenix',q);}
      else{recordOut(m,q);q.eliminated=true;settleContracts(m,q.player);credited(p);rewardKO(m,p,'telesoul',q);m.finisher=p.player;}
      place(m,p,pos.x,pos.y,pos.angle);if(!safePose(m,p,p.x,p.y,p.angle))respawn(m,p);fx(m,'telesoul',p,q);return;
    }
  }
  if(!fatal&&p.echoRescue&&!p.silence){const echo=p.echoRescue;p.echoRescue=null;
    if((echo!=='dimension'||cause==='ringout'&&dimensionOpen(m,p))&&rand(m)<.2){respawn(m,p);p.deathPenalty=3;p.timeScar=true;fx(m,'timeturner',p);if(p.player===m.turn)m.servingDeathPenalty=false;return;}
  }
  if(!fatal&&!p.silence&&m.round>=2&&p.timeTurner){D.timeturner.apply({p,s:m});recordServerCast(m,p,'timeturner');trackSeat(m,p.player,s=>masteryPassive(s,p,'timeturner'));respawn(m,p,true);if(p.player===m.turn)m.servingDeathPenalty=false;fx(m,'timeturner',p);return;}
  if(!fatal&&!p.silence&&m.round>=2&&p.phoenix){D.phoenix.apply({p,s:m});recordServerCast(m,p,'phoenix');trackSeat(m,p.player,s=>masteryPassive(s,p,'phoenix'));respawn(m,p,true);if(p.player===m.turn)m.servingRebirthDebuff=false;fx(m,'phoenix',p);return;}
  if(m.round>1&&source&&source!==p){credited(source);rewardKO(m,source,cause,p);m.finisher=source.player;}
  p.visualFall={vx:p.vx||0,vy:p.vy||0,omega:p.omega||0,tip:p.tip?{...p.tip}:null};recordOut(m,p);p.eliminated=true;settleContracts(m,p.player);p.vx=p.vy=p.omega=0;p.tip=null;
}
function settle(m){
  const frames=[],frameTicks=[],frame=()=>m.pens.map(replayPose);
  frames.push(frame());frameTicks.push(0);let ticks=0,drift=0,active=m.pens.some(q=>visible(q)&&moving(q));
  while(ticks<2400&&active){
    m.visualTick=ticks+1;integrate(m);ticks++;
    // Reuse the same moving-state scan for drift detection and the next iteration.
    // No simulation ticks, collision checks, or numerical thresholds are removed.
    active=false;let allFloating=true;
    for(const q of m.pens)if(visible(q)&&moving(q)){active=true;if(!q.floating||q.tip)allFloating=false;}
    drift=active&&allFloating?drift+1:0;
    if(ticks%8===0||m.pens.some((q,i)=>!q.invisibleTurns&&(!!q.eliminated!==!!frames.at(-1)[i][3]||(q.visualEpoch||0)!==frames.at(-1)[i][10]))){frames.push(frame());frameTicks.push(ticks);}
    if(drift>=360)break;
  }
  const capped=ticks===2400;
  if(capped)for(const q of m.pens){q.vx=q.vy=q.omega=0;q.tip=null;}
  frames.push(frame());frameTicks.push(ticks);m.visualTick=0;
  return {ticks,capped,...visualSample(frames,frameTicks)};
}
function clock(room,now){
  room.match.seq++;setDeadline(room,now);
}
function resetTurn(m,p){
  if(!p)return;
  if(p.enraged)p.enraged--;
  if(p.sleepRounds)p.sleepRounds--;
  consumePenaltyTrait(p,m.servingPenalty);
  if(m.servingPenalty&&p.penalty)p.penalty--;
  if(m.servingDeathPenalty&&p.deathPenalty)p.deathPenalty--;
  if(m.servingRebirthDebuff&&p.rebirthDebuff)p.rebirthDebuff--;
  if(p.pendingPenalty){p.penalty=Math.max(p.penalty||0,p.pendingPenalty);p.pendingPenalty=0;}
  if(p.silence)p.silence--;
  if(p.anchored&&--p.anchored===0)p.anchorTail=true;
  p.hypnosis=p.strings=null;
  p.badLuck=p.luckyBreak=p.flipped=p.finalBoost=p.weakBorrow=p.overdrive=false;
  p.freezeCount=p.freezerShotsLeft=0;
}
function nextSeat(m){
  m.aiPreviousSeat=m.turn;m.rewardTurn=(m.rewardTurn||0)+1;trackSeats(m,s=>masteryAction(s));
  const old=m.order.indexOf(m.turn);
  for(let i=1;i<=m.order.length;i++){const idx=(old+i)%m.order.length,p=m.pens.find(q=>q.player===m.order[idx]);if(!p.eliminated){if(idx<=old){m.round++;for(const q of m.pens)q.host=null;}m.turn=p.player;return;}}
}
function beginPowered(room,now){
  const m=room.match;
  for(let loops=0;loops<64;loops++){
    finish(m);if(m.phase==='over')return;
    if(m.round>=2)for(const q of m.pens.filter(q=>!q.eliminated)){unlockPowers(q);restoreTraits(q,m.round);expireStolen(q,m.round);if(q.borrowedImmune!==m.round)q.borrowedImmune=null;}
    initializeTeamPassives(m);chaosRound(m,()=>rand(m));
    recordRound(m);const p=current(m);m.phase='aim';
    p.infinity=0;if(p.weightless){p.weightless=null;if(m.pens.some(q=>visible(q)&&moving(q))){const clip=settle(m);m.last={type:'flick',seat:p.player,...clip};finish(m);if(m.phase==='over')return;if(p.eliminated){nextSeat(m);continue;}}}
    if(p.thunderRounds&&--p.thunderRounds===0)p.thunderStrikes={};
    if(p.pendingPenalty){p.penalty=Math.max(p.penalty||0,p.pendingPenalty);p.pendingPenalty=0;}
    m.servingPenalty=!!p.penalty;m.servingDeathPenalty=!!p.deathPenalty;m.servingRebirthDebuff=!!p.rebirthDebuff;
    p.afterglow=false;setTraitFlag(p,'aurora','afterglow',false);p.anchorTail=p.paralyzed=p.spirit=false;
    if(p.anchored||p.debt||p.dimensionSkip||p.sleepRounds||(p.invisibleTurns>1)){
      if(p.invisibleTurns>1&&!p.anchored&&!p.debt&&!p.dimensionSkip)p.invisibleTurns--;
      p.dimensionSkip=p.debt=false;resetTurn(m,p);nextSeat(m);continue;
    }
    if(p.invisibleTurns){m.phase='returning';return;}
    if(p.reward){p.reward=false;p.freezerShotsLeft++;p.overdrive=p.finalBoost=true;}
    return;
  }
  // Bounded guard against corrupted or unexpectedly long status chains.
  m.phase='aim';
}
function endPowered(room,now,force=false){
  const m=room.match,p=current(m);finish(m);if(m.phase==='over'){clock(room,now);return;}
  if(!force&&p&&!p.eliminated&&m.controlledPlayer&&m.controlFollowup){
    m.controlledPlayer=null;m.controlFollowup=m.canBind=false;m.controlLimit=null;m.phase='aim';clock(room,now);return;
  }
  if(!force&&p&&!p.eliminated&&p.freezerShotsLeft>0){
    p.freezerShotsLeft--;if(p.freezeCount&&--p.freezeCount===1)p.overdrive=false;
    if(p.finalBoost&&!p.freezerShotsLeft)p.overdrive=true;m.phase='aim';clock(room,now);return;
  }
  resetTurn(m,p);m.controlledPlayer=null;m.controlFollowup=m.canBind=false;m.controlLimit=null;m.reaction=null;
  nextSeat(m);beginPowered(room,now);clock(room,now);
}
function advanceOrContinue(room,now){finish(room.match);if(room.match.phase==='over')clock(room,now);else{room.match.phase='aim';clock(room,now);}}
function restrictedMove(p){return !!(p.deathPenalty||p.rebirthDebuff||p.penalty||p.badLuck||p.weakBorrow);}
function limit(m){const p=current(m),a=activePen(m);return p?Math.min(m.controlledPlayer?m.controlLimit||.5:1,flickLimit(p),a?flickLimit(a):1):1;}
function released(room,p,cmd,now,redirect=0,puppet=null){
  const m=room.match;trackSeats(m,s=>masteryShotStart(s,p,redirect!==0?puppet:null));let a=cmd.angle+redirect*Math.PI/180;
  if(p.enraged)a+=(2*rand(m)-1)*D.berserker.aimDeviation*Math.PI/180;
  if(p.timeScar){const u=rand(m);a+=(u<.5?-1:1)*(5+10*Math.abs(u-.5))*Math.PI/180;}
  if(p.hypnosis){trackSeats(m,s=>masteryDisruption(s,p,'flick'));a+=Math.PI;}
  for(const q of m.pens){q.direct=false;q.externalMotion=false;q.puppetProtected=false;delete q.hitBy;}
  p.puppetProtected=redirect!==0;
  const pull=MAX_PULL*Math.min(cmd.strength/100,limit(m));
  const lateral=cmd.lateral||0,grab={x:p.x+Math.cos(p.angle)*cmd.offset-Math.sin(p.angle)*lateral,y:p.y+Math.sin(p.angle)*cmd.offset+Math.cos(p.angle)*lateral};
  launch(p,grab,Math.cos(a)*pull,Math.sin(a)*pull,0,m.controlledPlayer?m.controlLimit:Infinity);
  m.canBind=false;m.last={type:'flick',seat:p.player,force:pull/MAX_PULL,...settle(m)};
  p.puppetProtected=false;endPowered(room,now);return null;
}
function poweredAction(room,cmd,now,resolveIntro=false){
  const m=room.match,p=current(m),a=activePen(m);
  if(!p||p.eliminated||m.reaction||m.cinematic||m.phase==='over')return 'No active action.';
  // All validation that can fail is performed before mutating a persistent room.
  if(cmd.type==='cast'){
    if(m.phase!=='aim'||!Number.isInteger(cmd.slot)||!Array.isArray(cmd.ids)||cmd.ids.length>2||!Array.isArray(cmd.moves)||cmd.moves.length>2||cmd.moves.some(x=>!x||typeof x!=='object')||typeof cmd.area!=='boolean')return 'Invalid cast.';
    if(!resolveIntro){
      const request={revision:m.revision,slot:cmd.slot,ids:cmd.ids,area:cmd.area,moves:cmd.moves},check=validate(m,request,p.player);
      if(!check)return 'Illegal power or target.';
      m.cinematic={key:check.d.feedback,player:p.player,weak:check.weak,start:now,end:now+CAST_INTRO_MS,command:{type:'cast',slot:cmd.slot,ids:[...cmd.ids],area:cmd.area,moves:cmd.moves.map(q=>({...q}))}};
      m.phase='power_cinematic';m.seq++;m.due=m.cinematic.end;m.last={type:'cinematic',seat:p.player,key:check.d.feedback};return null;
    }
    return context(m,()=>{
      const origin=a&&{...a},before=new Map(m.pens.map(q=>[q.player,{...q}]));
      const masteryBefore=trackSeat(m,p.player,s=>captureMastery(s,p,inventory(m)[cmd.slot]));
      const out=transition(m,{revision:m.revision,slot:cmd.slot,ids:cmd.ids,area:cmd.area,moves:cmd.moves},p.player);
      if(!out)return 'Illegal power or target.';
      const {key,hits,blocked,events:ev,next,weak}=out;recordAttack(m,p.player,[...hits.map(q=>q.player),...blocked]);recordServerCast(m,p,key);trackSeats(m,s=>masteryCast(s,p,key,hits,ev,masteryBefore));
      m.last={type:'power',seat:p.player,key};
      const flip=ev.find(e=>e.type==='flip'),theft=ev.find(e=>e.type==='theft'),cataclysm=ev.some(e=>e.type==='cataclysm');
      const focus=key==='blackhole'?{...origin,...cmd.moves[0]}:origin;
      const receipt=['hypnosis','puppet'].includes(key)?{}:{outcome:castOutcome({hits:hits.length,blocked:blocked.length,expectsTargets:!!cmd.area||!!cmd.ids?.length,draw:ev.find(e=>e.type==='draw')?.count||0,theft:theft?.count||0,cataclysm})};
      fx(m,key,focus,null,{introPlayed:true,weak,heads:flip?.win,stolen:cataclysm?'cataclysm':theft?.count,...receipt,...(key==='pandora'&&receipt.outcome?.draw?{drawKeys:p.bank.slice(-receipt.outcome.draw).map(card=>card.key)}:{}),...(out.field&&key!=='hypnosis'?{field:out.field,radius:out.field.radius}:{})});
      if(!['hypnosis','puppet'].includes(key))for(const q of hits)fx(m,key,focus,key==='collaboration'||key==='rewind'?before.get(q.player)||q:q,{weak});
      for(const id of blocked){const q=m.pens.find(q=>q.player===id);recordServerCast(m,q,'shield');trackSeat(m,q.player,s=>masteryBlock(s,q));fx(m,'block',q,q);fx(m,'shield',q);}
      for(const e of ev)if(e.type==='knockout'||e.type==='cataclysmKO')eliminate(m,m.pens.find(q=>q.player===e.id),e.type==='cataclysmKO'?'pandora-cataclysm':'thunder',p);
      if(next==='roll'){for(const q of hits)edges(q,m);m.last={...m.last,...settle(m)};}
      if(next==='heat'){
        m.reaction={id:m.seq+1,kind:'melter',caster:p.player,end:now+3000,cpuAt:now+2000,cpuDone:false,targets:hits.map(q=>({player:q.player,x:q.x,y:q.y,r:weak?D.melter.weakRadius:D.melter.radius(q)}))};
        m.phase='reaction';m.seq++;m.due=m.reaction.cpuAt;return null;
      }
      if(next==='finish')endPowered(room,now,true);else advanceOrContinue(room,now);
      return null;
    });
  }
  if(cmd.type==='bind'){
    if(!m.canBind||!m.controlledPlayer||!a||m.phase!=='aim')return 'Cannot bind.';
    return context(m,()=>{p.host=a.player;p.hostRound=m.round;p.freezerShotsLeft=0;m.last={type:'power',seat:p.player,key:'telesoul'};fx(m,'telesoul',p,a);endPowered(room,now,true);return null;});
  }
  if(cmd.type==='hold'){
    if(!p.infinity||m.phase!=='aim')return 'Cannot hold.';
    return context(m,()=>{m.last={type:'hold',seat:p.player};endPowered(room,now);return null;});
  }
  if(cmd.type==='relocate'||cmd.type==='return'){
    if(!a||m.controlledPlayer||(cmd.type==='return'?m.phase!=='returning':m.phase!=='aim'||restrictedMove(p))||![cmd.x,cmd.y,cmd.angle].every(finite)||Math.abs(cmd.angle)>TAU*2||!safePose(m,p,cmd.x,cmd.y,cmd.angle))return 'Illegal relocation or return.';
    return context(m,()=>{
      place(m,p,cmd.x,cmd.y,cmd.angle);
      if(cmd.type==='return'){trackSeat(m,p.player,s=>masteryReturn(s,p));p.invisibleTurns=0;p.spirit=true;p.freezerShotsLeft=0;m.last={type:'return',seat:p.player};fx(m,'return',p);endPowered(room,now,true);return null;}
      if(p.hypnosis==='full'){
        const others=m.pens.filter(q=>q!==p&&visible(q)),anchor=others.length&&rand(m)<.5?others[Math.floor(rand(m)*others.length)]:{x:m.bounds.w/2,y:m.bounds.h/2};
        for(let i=0;i<128;i++){const ang=rand(m)*TAU,d=rand(m)*180,x=anchor.x+Math.cos(ang)*d,y=anchor.y+Math.sin(ang)*d;if(safePose(m,p,x,y,p.angle)){place(m,p,x,y,p.angle);trackSeats(m,s=>masteryDisruption(s,p,'relocate'));break;}}
      }
      relocated(p);m.last={type:'relocate',seat:p.player};endPowered(room,now);return null;
    });
  }
  if(cmd.type!=='flick'||!a||a.infinity||m.phase!=='aim'||![cmd.angle,cmd.strength,cmd.offset].every(finite)||Math.abs(cmd.angle)>TAU*2||cmd.strength<1||cmd.strength>100||!validContact(a,cmd))return 'Invalid flick.';
  return context(m,()=>{
    const caster=m.pens.find(q=>q.player===a.strings?.id&&!q.eliminated);
    if(caster){m.reaction={id:m.seq+1,kind:'puppet',caster:caster.player,victim:a.player,max:a.strings.max,shot:{angle:cmd.angle,strength:cmd.strength,offset:cmd.offset,lateral:cmd.lateral||0},end:now+10000};a.strings=null;m.phase='reaction';m.seq++;m.due=(!caster.ownerId||!room.members.some(x=>x.id===caster.ownerId&&x.connection))?now+850:now+10000;m.last={type:'reaction',seat:a.player};return null;}
    return released(room,a,cmd,now);
  });
}
function reactionCommand(room,id,cmd,now){
  const m=room.match,r=m.reaction;if(cmd.matchId!==m.id||cmd.reactionId!==r.id||now>=r.end)return 'Reaction expired or stale.';
  if(r.kind==='puppet'){
    const caster=m.pens.find(q=>q.player===r.caster),p=m.pens.find(q=>q.player===r.victim&&!q.eliminated);
    if(cmd.type!=='bend'||caster?.ownerId!==id||!p||!finite(cmd.degrees)||Math.abs(cmd.degrees)>r.max)return 'Only the Puppet Strings caster can redirect this shot.';
    return context(m,()=>{m.reaction=null;return released(room,p,r.shot,now,cmd.degrees,r.caster);});
  }
  const p=m.pens.find(q=>q.ownerId===id&&visible(q)&&r.targets.some(t=>t.player===q.player));
  if(cmd.type!=='escape'||!p||p.sleepRounds||p.anchored||![cmd.x,cmd.y].every(finite)||!safePose(m,p,cmd.x,cmd.y,p.angle))return 'Illegal escape.';
  place(m,p,cmd.x,cmd.y,p.angle);m.seq++;m.last={type:'escape',seat:p.player};return null;
}
function escapeCPU(m,p,r){
  const origin=r.targets.find(t=>t.player===p.player);if(!origin)return;
  for(let i=0;i<256;i++){const a=rand(m)*TAU,d=60+rand(m)*200,x=origin.x+d*Math.cos(a),y=origin.y+d*Math.sin(a);if(safePose(m,p,x,y,p.angle)&&r.targets.every(pool=>!touchesCircle(pool,pool.r,{...p,x,y}))){place(m,p,x,y,p.angle);return;}}
}
function poweredAutomatic(room,now){
  const m=room.match,p=current(m),a=activePen(m);
  if(m.cinematic){if(now<m.cinematic.end)return false;const cmd=m.cinematic.command;m.cinematic=null;m.phase='aim';const error=poweredAction(room,cmd,now,true);if(error)throw Error(error);return true;}
  if(m.reaction){
    const r=m.reaction;
    return context(m,()=>{
      if(r.kind==='puppet'){const q=m.pens.find(q=>q.player===r.victim),caster=m.pens.find(q=>q.player===r.caster);const isCPU=!caster?.ownerId||!room.members.some(x=>x.id===caster.ownerId&&x.connection);if(!isCPU&&now<r.end){m.due=r.end;m.seq++;m.last={type:'reaction',seat:r.victim};return true;}m.reaction=null;let bend=0;if(isCPU){const target=Math.atan2(q.y-m.bounds.h/2,q.x-m.bounds.w/2);const delta=Math.atan2(Math.sin(target-r.shot.angle),Math.cos(target-r.shot.angle))*180/Math.PI;bend=Math.max(-r.max,Math.min(r.max,delta));}released(room,q,r.shot,now,bend,r.caster);return true;}
      if(!r.cpuDone){for(const t of r.targets){const q=m.pens.find(q=>q.player===t.player&&visible(q));if(q&&!q.sleepRounds&&!q.anchored&&(!q.ownerId||!room.members.some(x=>x.id===q.ownerId&&x.connection)))escapeCPU(m,q,r);}r.cpuDone=true;if(now<r.end){m.due=r.end;m.seq++;m.last={type:'reaction',seat:r.caster};return true;}}
      m.reaction=null;m.last={type:'power',seat:r.caster,key:'melter'};
      for(const t of r.targets){const q=m.pens.find(q=>q.player===t.player&&visible(q));if(q&&r.targets.some(pool=>touchesCircle(pool,pool.r,q)))eliminate(m,q,'lava',p);}
      advanceOrContinue(room,now);return true;
    });
  }
  if(m.phase==='returning'){
    return context(m,()=>{respawn(m,p);trackSeat(m,p.player,s=>masteryReturn(s,p));p.invisibleTurns=0;p.spirit=true;p.freezerShotsLeft=0;m.last={type:'return',seat:p.player};fx(m,'return',p);endPowered(room,now,true);return true;});
  }
  if(!a){return context(m,()=>{m.last={type:'hold',seat:p.player};endPowered(room,now,true);return true;});}
  if(p.infinity&&!m.controlledPlayer)return poweredAction(room,{type:'hold'},now)===null;
  if(a.infinity)return context(m,()=>{m.last={type:'hold',seat:p.player};endPowered(room,now);return true;});
  const rivals=rankTargets(m,a,m.pens.filter(q=>hostile(p,q)&&visible(q)));
  if(!rivals.length){return context(m,()=>{m.last={type:'hold',seat:p.player};endPowered(room,now,true);return true;});}
  if(m.round>=2&&!m.controlledPlayer){
    for(const [slot,spell] of inventory(m).entries()){
      const d=D[spell.key],single=['one','choice'].includes(d.target),area=d.target==='area',limited=area||d.range==='near'||(spell.weak&&single&&d.range==='any');
      const field=limited?powerField(a,d,spell.weak):null,pool=rankTargets(m,a,eligible(m,spell.key,spell.weak).filter(q=>!field||intersectsField(field,q)),spell.key);
      
      const ids=single?pool.slice(0,!spell.weak&&(spell.key==='reaper'||spell.key==='silencer')?2:1).map(q=>q.player):[];
      if(['one','choice'].includes(d.target)&&!ids.length)continue;
      if(area&&!pool.length)continue;
      const moves=d.target==='point'?[{x:m.bounds.w/2,y:m.bounds.h/2}]:[];
      if(d.target==='placement'){
        const candidates=[...pool.filter(q=>!q.anchored),p];
        const need=spell.weak?1:2;
        for(const q of candidates){
          if(moves.length===need)break;
          for(let i=0;i<24;i++){
            const a=rand(m)*TAU,dist=spell.weak?20+rand(m)*45:110+rand(m)*130;
            const x=spell.weak?q.x+Math.cos(a)*dist:m.bounds.w/2+Math.cos(a)*dist;
            const y=spell.weak?q.y+Math.sin(a)*dist:m.bounds.h/2+Math.sin(a)*dist;
            if(safePose(m,q,x,y,q.angle)&&moves.every(v=>Math.hypot(v.x-x,v.y-y)>155)){moves.push({id:q.player,x,y});break;}
          }
        }
        if(moves.length!==need)continue;
      }
      if(poweredAction(room,{type:'cast',slot,area,ids,moves},now)===null)return true;
    }
  }
  const target=rivals[0],distance=Math.hypot(target.x-a.x,target.y-a.y);
  if(!m.controlledPlayer&&!restrictedMove(p)&&(m.round===1||distance>240)){
    for(let i=0;i<48;i++){const ang=rand(m)*TAU,x=target.x+140*Math.cos(ang),y=target.y+140*Math.sin(ang);if(safePose(m,p,x,y,ang+Math.PI/2))return poweredAction(room,{type:'relocate',x,y,angle:ang+Math.PI/2},now)===null;}
  }
  const spread=m.settings.difficulty==='hard'?.06:m.settings.difficulty==='medium'?.18:.4;
  let cmd={type:'flick',angle:Math.atan2(target.y-a.y,target.x-a.x)+(rand(m)-.5)*spread,strength:Math.max(20,Math.min(100,Math.sqrt(distance/2)*9)),offset:0};
  // Reuse the original tactical trial solver, but cap online branching; no future RNG or hidden coordinates.
  if(m.settings.difficulty!=='easy'){
    bounds(m);
    const visiblePens=m.pens.filter(visible).map(q=>({...q,hitBy:undefined,bank:undefined,strings:undefined,hypnosis:undefined,simulationRound:m.round,simulationMu:surfaceMu(m.settings.desk),simulationHiddenSurvivors:m.pens.filter(p=>!p.eliminated&&p.invisibleTurns).length}));
    const start=globalThis.performance?.now?.()??0;
    let best=-Infinity;const baseAngle=cmd.angle,baseStrength=cmd.strength;
    for(const [delta,scale] of [[0,1],[.12,.8],[-.12,.75]].slice(0,m.settings.difficulty==='hard'?3:2)){
      if(best!==-Infinity&&globalThis.performance&&performance.now()-start>8)break;
      const angle=baseAngle+delta,strength=baseStrength*scale,pull=MAX_PULL*Math.min(strength/100,limit(m));
      let result;try{result=trial(visiblePens,a.player,{kind:'shot',grab:{x:a.x,y:a.y},dx:Math.cos(angle)*pull,dy:Math.sin(angle)*pull},m.controlLimit??Infinity);}catch{break;}
      const self=result.find(q=>q.player===a.player);if(!self||!finite(self.x)||!finite(self.y))continue;
      const score=result.reduce((sum,q)=>sum+(q.player!==a.player&&q.eliminated?(m.round===1?-600:allies(p,q)?-900:200):0),0)-(self.eliminated?500:0)+Math.min(150,self.x,self.y,m.bounds.w-self.x,m.bounds.h-self.y)*.25;
      if(score>best){best=score;cmd={type:'flick',angle,strength,offset:0};}
    }
  }
  return poweredAction(room,cmd,now)===null;
}
function poweredPublic(m,viewer){
  const owner=current(m),actor=activePen(m),mine=!!viewer&&owner?.ownerId===viewer;
  const r=m.reaction;
  const reaction=r?{id:r.id,kind:r.kind,caster:r.caster,end:r.end,...(r.kind==='melter'?{targets:r.targets}:{victim:r.victim,max:r.max,...(viewer&&m.pens.find(p=>p.player===r.caster)?.ownerId===viewer?{shot:r.shot}:{})})}:null;
  const publicKeys=['team','traitsDisabled','capless','invisibleTurns','shieldRounds','thunderRounds','sleepRounds','silence','anchored','anchorTail','penalty','deathPenalty','rebirthDebuff','reborn','timeScar','dimensionVulnerable','dimensionSkip','portals','phoenix','timeTurner','paralyzed','spirit','dense','magnetic','enraged','overdrive','freezeCount','freezerShotsLeft','badLuck','luckyBreak','debt','borrowedImmune','powersLocked','traitSuppression','erasureBoostUntil','echoShield','infinity','weightless','used','assignedPower','rollAngle','afterglow','charged','encore','pendingPenalty','host','echoRescue','flips','flipped','reward','stolenTraits','flicked','feint','rekindled','glide','pandoraGrip','weakBorrow','finalBoost'];
  const pens=m.pens.map(p=>({player:p.player,ownerId:p.ownerId,name:p.name,model:p.model,tier:p.tier,placed:p.placed,eliminated:p.eliminated,bankCount:p.bank?.length||0,x:p.invisibleTurns?null:p.x,y:p.invisibleTurns?null:p.y,angle:p.invisibleTurns?null:p.angle,...Object.fromEntries(publicKeys.filter(k=>p[k]!==undefined).map(k=>[k,k==='traitSuppression'?(p[k]?{until:p[k].until}:null):k==='weightless'?!!p[k]:p[k]]))}));
  return {id:m.id,...(m.phase==='over'&&!m.fault&&!m.lab?{results:resultRows(m,m.winner),eliminationOrder:m.pens.filter(p=>p.progressOut).sort((a,b)=>a.progressOut-b.progressOut).map(p=>p.player),reward:rewardSummary(m,viewer)}:{}),mode:m.mode||'classic',order:m.order,powered:true,lab:m.lab?{manual:!!m.lab.manual,layout:m.lab.layout}:null,bounds:m.bounds,round:m.round,phase:m.phase,turn:m.turn,active:actor?.player,seq:m.seq,winner:m.winner,fault:m.fault||null,last:m.last?{...m.last,fx:m.last.fx?.map(f=>viewer&&m.pens.find(p=>p.player===f.player)?.ownerId===viewer?f:(({field,radius,drawKeys,...publicFx})=>publicFx)(f))}:null,settings:m.settings,due:m.due,cinematic:m.cinematic?{key:m.cinematic.key,player:m.cinematic.player,weak:m.cinematic.weak,start:m.cinematic.start,end:m.cinematic.end}:null,reaction,pens,limit:mine&&owner?limit(m):null,canBind:!!(mine&&m.canBind),inventory:mine&&m.phase==='aim'?inventory(m).map((spell,slot)=>({slot,key:spell.key,weak:!!spell.weak,sourceSeat:spell.sourceSeat,bankIndex:spell.bankIndex??owner?.bank.indexOf(spell),originKind:spell.originKind,originSeat:spell.originSeat,target:D[spell.key].target,eligible:eligible(m,spell.key,spell.weak).map(q=>q.player)})):[]};
}

// Automatic actions must either commit a new sequence or explicitly stop with a visible fault.
// A rejected candidate is rolled back before the fallback, including RNG and status mutations.
function repairDeadline(room,now){
  const m=room.match;
  if(!m)return false;
  // Null is intentional for connected humans, manual lab turns and completed games.
  // Clear legacy 90-second deadlines on persisted rooms after deployment.
  if(m.cinematic){if(m.due!==m.cinematic.end){m.due=m.cinematic.end;return true;}return false;}
  if(m.phase==='over'||(!m.reaction&&(m.lab?.manual||!cpuTurn(room)))){if(m.due!==null){m.due=null;return true;}return false;}
  if(finite(m.due))return false;
  m.due=m.reaction&&finite(m.reaction.end)?Math.max(now,m.reaction.end):now+100;
  return true;
}
function automatic(room,now,{forceFallback=false,planner=planAutomatic}={}){
  const m=room.match;
  if(!m||m.phase==='over'||(!m.reaction&&!m.cinematic&&!cpuTurn(room))||!finite(m.due)||now<m.due)return false;
  const prior=m.last,before=structuredClone(m),start=Date.now();
  let fallback=forceFallback,reason=forceFallback?'alarm-retry':null;
  if(!fallback){
    try{
      if(!planner(room,now)||room.match.seq<=before.seq)throw Error('No advancing CPU action');
    }catch(e){fallback=true;reason=String(e).slice(0,120);}
  }
  if(fallback){
    room.match=structuredClone(before);
    try{
      if(!fallbackAutomatic(room,now)||room.match.seq<=before.seq)throw Error('Fallback made no progress');
    }catch(e){
      room.match=structuredClone(before);
      Object.assign(room.match,{phase:'over',turn:null,winner:null,reaction:null,cinematic:null,due:null,fault:'CPU recovery failed. Return to the room to start again.',seq:before.seq+1,last:{type:'fault'}});
      reason='Fallback failed: '+String(e).slice(0,100);
    }
  }
  markPresentation(room,prior,now);
  const out=room.match;
  const autoSeat=before.pens.find(p=>p.player===before.turn);if(before.rewardAccounts?.[autoSeat?.ownerId]&&!before.reaction&&!before.cinematic&&!room.members.some(q=>q.id===autoSeat.ownerId&&q.connection))out.rewardDisqualified=true;
  const old=before.diagnostics||{};
  out.diagnostics={actions:(old.actions||0)+1,recoveries:(old.recoveries||0)+Number(fallback),lastReason:fallback?reason:old.lastReason||null,elapsedMs:Math.max(0,Date.now()-start)};
  return true;
}
function fallbackAutomatic(room,now){
  const m=room.match,p=current(m);
  if(m.cinematic)return poweredAutomatic(room,now);
  if(m.reaction){
    // Reactions retain their original authoritative expiry; no premature elimination.
    if(m.reaction.kind==='melter'&&now<m.reaction.end){
      m.reaction.cpuDone=true;m.due=m.reaction.end;m.seq++;m.last={type:'reaction'};return true;
    }
    return poweredAutomatic(room,now);
  }
  if(!p){finish(m);if(m.phase!=='over')throw Error('Missing active seat');m.seq++;setDeadline(room,now);return true;}
  if(m.phase==='placement'){
    if(!autoPlace(m,p))throw Error('No legal placement');m.last={type:'place',seat:p.player};advance(room,now);return true;
  }
  if(m.powered){
    if(m.phase==='returning')return poweredAutomatic(room,now);
    const a=activePen(m);
    // A simple bounded shot, without the tactical search. Do not break power restrictions.
    if(a&&!a.infinity&&!p.eliminated&&m.phase==='aim'){
      const target=rankTargets(m,a,m.pens.filter(q=>hostile(p,q)&&visible(q)))[0];
      if(target){
        const angle=Math.atan2(target.y-a.y,target.x-a.x);
        if(poweredAction(room,{type:'flick',angle,strength:Math.max(10,Math.min(45,limit(m)*100)),offset:0},now)===null)return true;
      }
    }
    return context(m,()=>{m.last={type:'hold',seat:p.player,recovered:true};endPowered(room,now,true);return true;});
  }
  if(!p.eliminated&&autoPlace(m,p)){m.last={type:'relocate',seat:p.player,recovered:true};advance(room,now);return true;}
  m.last={type:'hold',seat:p.player,recovered:true};advance(room,now);return true;
}
const LAB_LAYOUTS=['spread','cluster','edge','duel'];
function labSetup(room,cmd,seed,now){
  const layout=cmd.layout||'cluster';
  if(!LAB_LAYOUTS.includes(layout))return 'Unknown test layout.';
  const host=room.members[0],power=cmd.power||host.power||'freezer';
  if(power!=='random'&&!POWER_KEYS.includes(power))return 'Invalid power.';
  const targetPower=cmd.targetPower||'freezer';
  if(!POWER_KEYS.includes(targetPower))return 'Invalid opponent power.';
  const model=cmd.model||host.model||'normal';
  if(!MODELS.includes(model))return 'Invalid pen.';
  // The match seed is server-generated; fixed layouts are reproducible, and a reset gets a fresh match identity.
  const saved=room.settings;room.settings={...settings(room),mode:'classic',powered:true,traits:true,seats:8,fillCPU:true};
  const m=makeMatch(room,seed,now);room.settings=saved;
  const h=m.pens.find(p=>p.ownerId===host.id),first=m.pens[0];
  if(h!==first){const fields=['ownerId','name','model','tier','spec','assignedPower'];for(const k of fields)[h[k],first[k]]=[first[k],h[k]];}
  m.lab={manual:cmd.manual!==false,layout};
  m.round=2;m.phase='aim';m.turn=1;m.last={type:'lab-reset'};
  for(const p of m.pens){
    const i=p.player-1;
    p.assignedPower=i===0?(power==='random'?'freezer':power):targetPower;
    if(i===0){p.model=model;p.spec=PEN_TYPES[model];}
    const pos=layout==='cluster'?[420+(i%4)*165,315+Math.floor(i/4)*205]:
      layout==='edge'?[i===0?120:i===1?22:470+((i-2)%3)*240,i<2?450:200+Math.floor((i-2)/3)*440]:
      layout==='duel'?[i===0?500:i===1?690:300+i*100,450]:
      [220+(i%4)*320,220+Math.floor(i/4)*450];
    place(m,p,pos[0],pos[1],Math.PI/2);
    p.eliminated=layout==='duel'&&i>1;
    unlockPowers(p);
  }
  if(layout==='duel'){m.bounds={...FINAL};place(m,m.pens[0],300,250,Math.PI/2);place(m,m.pens[1],480,250,Math.PI/2);}
  // Fixed layouts must remain legal even if future chassis dimensions change.
  if(m.pens.some(p=>!p.eliminated&&!safePose(m,p,p.x,p.y,p.angle)))throw Error('Invalid lab layout');
  recordRound(m);m.seq++;setDeadline(room,now);return null;
}
function labCommand(room,id,cmd,now,seed,allowed){
  if(!allowed||id!==room.hostId||room.members.length!==1||!room.members[0].connection)return 'Testing Lab requires a solo host on the development Worker.';
  const m=room.match;
  if(cmd.type==='lab-start'){
    if(m)return 'Leave the current match before starting the lab.';
    return labSetup(room,cmd,seed,now);
  }
  if(!m?.lab||cmd.matchId!==m.id||cmd.seq!==m.seq)return 'Testing command is stale or outside the lab.';
  if(cmd.type==='lab-reset')return labSetup(room,cmd,seed,now);
  if(cmd.type==='lab-end'){room.match=null;clearReady(room);return null;}
  if(m.cinematic)return 'Power cinematic in progress.';
  if(cmd.type==='lab-manual'){
    if(typeof cmd.manual!=='boolean'||m.reaction||m.phase==='over')return 'Cannot change CPU control during a reaction or finished match.';
    m.lab.manual=cmd.manual;m.last={type:'lab-manual'};m.seq++;setDeadline(room,now);return null;
  }
  if(cmd.type==='lab-step'){
    if(m.phase==='over'||m.reaction||!cpuTurn(room))return 'Only an active CPU can be stepped.';
    m.due=now;automatic(room,now);return null;
  }
  if(cmd.type==='lab-turn'){
    const q=m.pens.find(p=>p.player===cmd.seat&&visible(p));
    if(m.phase!=='aim'||m.reaction||!q)return 'Choose a visible living pen during aim.';
    m.controlledPlayer=null;m.controlFollowup=m.canBind=false;m.controlLimit=null;m.turn=q.player;
    m.lab.manual=true;m.last={type:'lab-turn',seat:q.player};m.seq++;setDeadline(room,now);return null;
  }
  if(cmd.type==='lab-edit'){
    const q=m.pens.find(p=>p.player===cmd.seat&&!p.eliminated&&!p.invisibleTurns);
    if(m.phase!=='aim'||m.reaction||!q||!MODELS.includes(cmd.model)||!POWER_KEYS.includes(cmd.power)||![cmd.x,cmd.y,cmd.angle].every(finite)||Math.abs(cmd.angle)>TAU*2)return 'Invalid test pen edit.';
    const fresh={player:q.player,ownerId:q.ownerId,name:q.name,model:cmd.model,tier:q.tier,spec:PEN_TYPES[cmd.model],assignedPower:cmd.power,bank:[],used:false,freezerShotsLeft:0,thunderRounds:0,shieldRounds:0,phoenix:0,portals:0,timeTurner:0,sleepRounds:0,penalty:0,silence:0,invisibleTurns:0,powersLocked:true,placed:true,eliminated:false,x:cmd.x,y:cmd.y,angle:cmd.angle,vx:0,vy:0,omega:0,tip:null};
    // Check against the old object identity while using the new pen geometry.
    const idx=m.pens.indexOf(q);m.pens[idx]=fresh;
    if(!safePose(m,fresh,fresh.x,fresh.y,fresh.angle)){m.pens[idx]=q;return 'Test position overlaps another pen or the desk edge.';}
    unlockPowers(fresh);m.last={type:'lab-edit',seat:q.player};m.seq++;setDeadline(room,now);return null;
  }
  if(cmd.type==='lab-cataclysm'){
    const p=current(m);
    if(m.phase!=='aim'||m.reaction||p?.assignedPower!=='pandora'||p.used)return 'Select an unused Pandora Box pen first.';
    // Deterministically choose a state for the original 0.1% RNG branch, then use the ordinary cast.
    let state=0;while(state<100000&&((Math.imul(state,1664525)+1013904223)>>>0)/4294967296>=.001)state++;
    if(state===100000)return 'Cannot prepare rare-event test.';
    m.randomState=state;
    const slot=inventory(m).findIndex(s=>s.key==='pandora'&&!s.weak);
    if(slot<0)return 'Pandora Box is unavailable.';
    return doAction(room,{type:'cast',slot,area:false,ids:[],moves:[]},now);
  }
  return 'Unknown testing command.';
}

export {selection,settings,roomCommand,automatic,repairDeadline,publicMatch,cpuTurn,safePose,makeMatch,doAction};
