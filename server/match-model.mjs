import { PEN_TYPES } from '../src/data/pens.js';
import { OPEN, FINAL, surfaces } from '../src/data/desks.js';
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
  return inside(draft)&&m.pens.every(q=>q===p||!q.placed||q.eliminated||!contact(draft,q,4));
}
function place(m,p,x,y,angle){Object.assign(p,{x,y,angle,vx:0,vy:0,omega:0,tip:null,placed:true});}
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
function selection(member){return {model:member.model||'normal',tier:member.tier||'standard',ready:!!member.ready};}
function settings(room){return room.settings||{difficulty:'medium',desk:'rain'};}
function clearReady(room){for(const m of room.members)m.ready=false;}
function current(m){return m.pens.find(p=>p.player===m.turn);}
function cpuTurn(room){const p=current(room.match);return !p?.ownerId||!room.members.some(q=>q.id===p.ownerId);}
function setDeadline(room,now){const m=room.match;m.due=m.phase==='over'?null:now+(cpuTurn(room)?Math.max(850,Math.min(2500,(m.last?.frames?.length||0)*45+200)):90000);}
function makeMatch(room,seed,now){
  const m={id:(seed>>>0).toString(16).padStart(8,'0'),randomState:seed>>>0,bounds:{...OPEN},round:1,phase:'placement',turn:1,order:[],pens:[],seq:0,winner:null,last:null,settings:{...settings(room)},due:null};
  const choices=room.members.map(q=>({ownerId:q.id,name:q.name,...selection(q)}));
  while(choices.length<8)choices.push({ownerId:null,name:'CPU '+(choices.length-room.members.length+1),model:MODELS[Math.floor(rand(m)*MODELS.length)],tier:'standard'});
  for(let i=choices.length-1;i>0;i--){const j=Math.floor(rand(m)*(i+1));[choices[i],choices[j]]=[choices[j],choices[i]];}
  for(let i=0;i<8;i++){const c=choices[i];m.order.push(i+1);m.pens.push({player:i+1,ownerId:c.ownerId,name:c.name,model:c.model,tier:c.tier,spec:PEN_TYPES[c.model],powersLocked:true,placed:false,eliminated:false,x:0,y:0,angle:0,vx:0,vy:0,omega:0,tip:null});}
  room.match=m;setDeadline(room,now);return m;
}
function finish(m){
  const alive=m.pens.filter(p=>!p.eliminated);
  if(alive.length<=1){m.phase='over';m.winner=alive[0]?.player??null;m.turn=null;return;}
  // Same final desk dimensions as the original game, with bounded legal placement repair.
  if(alive.length<=3&&m.bounds.w===OPEN.w){
    const ratio=FINAL.w/OPEN.w,poses=alive.map(p=>[p,p.x*ratio,p.y*ratio,p.angle]);
    m.bounds={...FINAL};for(const p of alive)p.placed=false;
    for(const [p,x,y,a] of poses){if(safePose(m,p,x,y,a))place(m,p,x,y,a);else if(!autoPlace(m,p))throw Error('Final desk placement failed');}
  }
}
function advance(room,now){
  const m=room.match;
  if(m.phase==='placement'){
    const p=m.pens.find(q=>!q.placed);
    if(p)m.turn=p.player;else{m.phase='aim';m.turn=m.order[0];}
  }else{
    finish(m);
    if(m.phase!=='over'){
      const old=m.order.indexOf(m.turn);
      for(let i=1;i<=8;i++){const idx=(old+i)%8,p=m.pens.find(q=>q.player===m.order[idx]);if(!p.eliminated){if(idx<=old)m.round++;m.turn=p.player;break;}}
    }
  }
  m.seq++;setDeadline(room,now);
}
function simulate(m,p,angle,strength,offset){
  bounds(m);
  const before=m.pens.map(q=>({player:q.player,x:q.x,y:q.y,angle:q.angle,eliminated:q.eliminated}));
  const pull=MAX_PULL*strength/100;
  for(const q of m.pens){q.direct=false;q.externalMotion=false;}
  launch(p,{x:p.x+Math.cos(p.angle)*offset,y:p.y+Math.sin(p.angle)*offset},Math.cos(angle)*pull,Math.sin(angle)*pull,0);
  const world={pens:m.pens,round:m.round,turn:m.turn,bounds:m.bounds,contacts:new Set()};
  let ticks=0;const frames=[];
  const frame=()=>m.pens.map(q=>[Math.round(q.x*10)/10,Math.round(q.y*10)/10,Math.round(q.angle*1000)/1000,q.eliminated?1:0]);
  frames.push(frame());
  while(ticks<2400&&m.pens.some(q=>!q.eliminated&&moving(q))){
    integrate(world);ticks++;
    if(ticks%16===0)frames.push(frame());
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
  frames.push(frame());
  // Keep at most 48 sampled frames and one replay, never an unbounded history.
  const step=Math.max(1,Math.ceil((frames.length-1)/47));
  m.last={type:'flick',seat:p.player,capped,ticks,frames:frames.filter((_,i)=>i%step===0||i===frames.length-1)};
}
function doAction(room,cmd,now){
  const m=room.match,p=m&&current(m);
  if(!m||!p||m.phase==='over')return 'Match is not active.';
  if(cmd.type==='place'||cmd.type==='relocate'){
    if((cmd.type==='place')!==(m.phase==='placement'))return 'Wrong match phase.';
    if(![cmd.x,cmd.y,cmd.angle].every(finite)||Math.abs(cmd.angle)>TAU*2||!safePose(m,p,cmd.x,cmd.y,cmd.angle))return 'Place the entire pen inside the desk, without overlap.';
    place(m,p,cmd.x,cmd.y,cmd.angle);m.last={type:cmd.type,seat:p.player};
  }else if(cmd.type==='flick'){
    if(m.phase!=='aim'||![cmd.angle,cmd.strength,cmd.offset].every(finite)||Math.abs(cmd.angle)>TAU*2||cmd.strength<1||cmd.strength>100||Math.abs(cmd.offset)>70)return 'Invalid flick.';
    simulate(m,p,cmd.angle,cmd.strength,cmd.offset);
  }else return 'Unsupported action.';
  advance(room,now);return null;
}
function automatic(room,now){
  const m=room.match,p=current(m);if(!p||m.phase==='over'||now<m.due)return false;
  if(m.phase==='placement'||m.round===1){
    if(!autoPlace(m,p))throw Error('Automatic placement failed');m.last={type:m.phase==='placement'?'place':'relocate',seat:p.player};advance(room,now);return true;
  }
  const rivals=m.pens.filter(q=>q!==p&&!q.eliminated).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y));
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
function roomCommand(room,id,cmd,now,seed){
  const member=room.members.find(q=>q.id===id);
  if(!member||!cmd||typeof cmd!=='object'||Array.isArray(cmd))return 'Invalid command.';
  if(cmd.type==='select'){
    if(room.match||typeof cmd.model!=='string'||!Object.hasOwn(PEN_TYPES,cmd.model)||!TIERS.includes(cmd.tier))return 'Invalid selection.';
    member.model=cmd.model;member.tier=cmd.tier;member.ready=false;return null;
  }
  if(cmd.type==='ready'){
    if(room.match||typeof cmd.ready!=='boolean')return 'Invalid ready state.';member.ready=cmd.ready;return null;
  }
  if(cmd.type==='settings'){
    if(room.match||id!==room.hostId||!DIFFICULTIES.includes(cmd.difficulty)||!surfaces.some(s=>s.kind===cmd.desk))return 'Invalid host settings.';
    room.settings={difficulty:cmd.difficulty,desk:cmd.desk};clearReady(room);return null;
  }
  if(cmd.type==='start'){
    if(room.match||id!==room.hostId||room.members.length<2||room.members.some(q=>!q.connection||!q.ready))return 'At least two online, ready guests are required. Only the host can start.';
    makeMatch(room,seed,now);return null;
  }
  if(cmd.type==='rematch'){
    if(id!==room.hostId||room.match?.phase!=='over')return 'Only the host can return to the lobby after a match.';
    room.match=null;clearReady(room);return null;
  }
  const m=room.match,p=m&&current(m);
  if(!m||!p||p.ownerId!==id||cmd.matchId!==m.id||cmd.seq!==m.seq||now>=m.due)return 'Not your turn, or this action is stale.';
  return doAction(room,cmd,now);
}
function publicMatch(m){
  if(!m)return null;
  return {id:m.id,bounds:m.bounds,round:m.round,phase:m.phase,turn:m.turn,seq:m.seq,winner:m.winner,last:m.last,settings:m.settings,due:m.due,pens:m.pens.map(({player,ownerId,name,model,tier,placed,eliminated,x,y,angle})=>({player,ownerId,name,model,tier,placed,eliminated,x,y,angle}))};
}
export {selection,settings,roomCommand,automatic,publicMatch,cpuTurn,safePose,makeMatch,doAction};
