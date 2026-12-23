import { $, canvas, center, game, view, MAX_PULL, MIN_PULL } from '../runtime.js';
import { project, hydrate, shotCommand, boardDigest } from './presentation.js';
import { startNewMatch } from '../game/match.js';
import { startEdit } from '../game/placement.js';
import { cancelDrag } from '../ui/input.js';
import { banner, hideBanner, updateHUD, updateBar, showToast } from '../ui/hud.js';
import { resizeCanvas } from '../render/viewport.js';
import { wake, freeze } from '../game/loop.js';
import { showResult, resetFilm } from '../game/replay.js';
import { sfx } from '../audio.js';
export function createNetworkController(send,{onLeave,onLobby,onDiagnostics=()=>{}}){
 let room=null,self=null,online=false,pending=false,clip=null,lastSeq=-1,matchId=null,clockOffset=0,statusTimer=null,lastSync=0,pendingSince=0,rtt=null,lastPing=0,digestOK=true,lastDiagnostics=0,displayFault=false;
 const owns=()=>!!room?.match?.pens.some(p=>p.player===room.match.turn&&p.ownerId===self);
 const playable=()=>game.network===api&&online&&!pending&&!clip&&!game.paused;
 const reactionMine=()=>{const m=room?.match,r=m?.reaction,p=m?.pens.find(q=>q.ownerId===self);return !!(r&&p&&!p.eliminated&&(r.kind==='puppet'?p.player===r.caster:r.targets.some(t=>t.player===p.player)&&!p.sleepRounds&&!p.anchored));};
 const canAct=()=>playable()&&owns()&&room.match.phase==='aim';
 const canInput=()=>playable()&&(reactionMine()||owns()&&['aim','placement','returning'].includes(room.match.phase));
 function connection(){
  if(game.network!==api||!room?.match)return;
  const m=room.match,r=m.reaction;const due=r?.end??m.due;
  const now=Date.now(),seconds=due==null?null:Math.max(0,Math.ceil((due-(now+clockOffset))/1000));
  const overdue=Number.isFinite(due)&&now+clockOffset>due+2000;
  const missingDue=!m.lab?.manual&&m.phase!=='over'&&!Number.isFinite(due);
  if(online&&(overdue||missingDue||displayFault||(pending&&now-pendingSince>5000)||!digestOK)&&now-lastSync>=5000){lastSync=now;send({type:'sync'});}
  if(online&&room.labAvailable&&m.lab&&now-lastPing>=10000){lastPing=now;send({type:'ping',nonce:now});}
  if(clip&&now-clip.wallStart>Math.max(3500,clip.duration+1500)&&!document.hidden){const target=clip.state;clip=null;showSnapshot(target);return;}
  if(m.lab&&room.labAvailable&&now-lastDiagnostics>=250){lastDiagnostics=now;onDiagnostics({rtt,digestOK,digest:room.boardDigest,seq:m.seq,due,serverTime:room.serverTime,...room.diagnostics});}
  $('network-status').textContent=(!online?'Reconnecting…':pending?'Sending…':r?reactionMine()?'Your reaction':'Reaction':owns()?'Your turn':'Waiting')+(m.lab?' · LAB':'')+(displayFault?' · UI resync':overdue||missingDue?' · Recovering':seconds==null?'':' · '+seconds+'s');
  if(r?.kind==='melter')$('action-banner-text').textContent='Escape the heat · '+Math.max(0,(r.end-(Date.now()+clockOffset))/1000).toFixed(1)+'s';
 }
 function sendAction(type,args={}){
  if(!playable())return false;
  const m=room.match,r=m.reaction;
  if(['bend','escape'].includes(type)){if(!reactionMine())return false;}
  else if(!owns()||r)return false;
  const command={type,matchId:m.id,seq:m.seq,...args,...(r?{reactionId:r.id}:{})};
  if(!send(command))return false;
  pending=true;pendingSince=Date.now();connection();updateBar();return true;
 }
 function showSnapshot(state,openEdit=true){
  game.state=state;document.body.dataset.phase=state.phase;game.keyboard=null;game.hover=false;
  hideBanner();
  if(state.melter)banner(reactionMine()?'Escape the heat · Drag your pen':'Melter · Reaction window',false);
  if(state.phase==='redirect')banner(state.redirect?'Bend the committed flick':'Puppet Strings · Waiting for caster',false);
  updateHUD();
  if(openEdit&&owns()&&online&&!pending&&['placement','returning'].includes(state.phase)){
    const p=room.match.pens.find(q=>q.player===room.match.turn);
    if(p)startEdit(state.phase,hydrate(p,room,self,room.match.powered));
  }
  if(state.phase==='match_over'){
    $('overlay-result').classList.toggle('victory',!!state.winner);
    $('overlay-result').classList.toggle('reveal',!view.reduced);
    $('result-badge').textContent=state.winner?'Match victory':'Match drawn';
    $('result-title').textContent=state.winner?(state.winner.guestName||api.tag(state.winner.player))+' wins!':'Draw';
    $('result-subtitle').textContent=room.match.fault||'Online match · Round '+state.round;
    $('btn-replay').hidden=true;
    $('btn-play-again').textContent=room.hostId===self?'Return to room':'Leave room';
    showResult();
  }
  displayFault=false;connection();wake();
 }
 function apply(roomValue,viewer,connected){
  const prev=room?.match,wasOnline=online,first=game.network!==api||roomValue.match?.id!==matchId;
  room=roomValue;self=viewer;online=connected;
  digestOK=!room.boardDigest||room.boardDigest===boardDigest(room.match);
  if(Number.isFinite(room.serverTime))clockOffset=room.serverTime-Date.now();
  if(!room.match){if(game.network===api)exit();return;}
  const m=room.match;
  if(first){
    freeze();resetFilm();game.network=api;game.paused=false;game.clock=game.accumulator=0;game.lastFrame=null;
    $('home').hidden=true;$('overlay-dice').classList.add('hidden');$('practice-tools').hidden=true;
    $('overlay-result').classList.add('hidden');$('network-status').hidden=false;
    $('network-leave').hidden=false;$('network-sync').hidden=false;document.body.classList.remove('lobby');document.body.classList.add('online-match');
    onLobby(false);clearInterval(statusTimer);statusTimer=setInterval(connection,250);sfx.init();matchId=m.id;lastSeq=-1;clip=null;
  }
  if(!first&&m.seq===lastSeq&&!displayFault){
    if(room.syncAck&&pending&&Date.now()-pendingSince>4000){pending=false;if(!clip)showSnapshot(project(room,self,game.clock));}
    if(online&&!wasOnline&&!clip){pending=false;cancelDrag();showSnapshot(project(room,self,game.clock));return;}
    if(online&&!pending&&!clip&&owns()&&['placement','returning'].includes(m.phase)&&!game.state.edit)showSnapshot(project(room,self,game.clock));
    connection();updateBar();wake();return;
  }
  const priorDrag=game.state.drag;
  const keepEscapeDrag=!first&&priorDrag?.active&&!priorDrag.aim&&prev?.reaction?.kind==='melter'&&m.reaction?.id===prev.reaction.id&&m.reaction?.kind==='melter'&&priorDrag.pen?.ownerId===self&&online&&!pending;
  if(!keepEscapeDrag)cancelDrag();pending=false;clip=null;
  const state=project(room,self,game.clock),changedBounds=first||prev?.bounds.w!==m.bounds.w||prev?.bounds.h!==m.bounds.h;
  if(changedBounds){view.DESK_W=m.bounds.w;view.DESK_H=m.bounds.h;center.x=m.bounds.w/2;center.y=m.bounds.h/2;view.cache=null;}
  if(keepEscapeDrag){const p=state.pens.find(q=>q.player===priorDrag.pen.player);if(p&&!p.eliminated)state.drag={...priorDrag,pen:p};else cancelDrag();}
  const last=m.last;
  if(!first&&m.seq===lastSeq+1){
    state.casts=(last?.fx||[]).map(f=>({...f,start:game.clock,duration:view.reduced?950:2100,turnSerial:m.seq,showUntil:game.clock+2100}));
    for(const f of state.casts.filter(f=>!f.to).slice(0,3))sfx.playPower(f.key==='block'?'shield':f.key,f.heads??f.stolen);
    if(last?.type==='flick')sfx.playFlick(.7);
    if(last?.type==='place'){const p=state.pens.find(p=>p.player===last.seat);if(p&&p.tier==='mythic'){p.entrance=game.clock;state.introUntil=game.clock+1350;}}
    if(m.phase==='over'&&prev?.phase!=='over'&&state.winner)sfx.playWin();
    if(!changedBounds&&!view.reduced&&last?.frames?.length>1&&!m.reaction){
      const frames=last.frames, duration=Math.min(2000,Math.max(100,(last.ticks||frames.length*16)*1000/120));
      clip={state,frames,start:game.clock,duration,wallStart:Date.now()};
      const visual={...state,phase:'moving',pens:state.pens.map(p=>({...p,eliminated:!!frames[0][p.player-1]?.[3],fallProgress:frames[0][p.player-1]?.[3]?1:0})),controlledPlayer:null,edit:null,drag:{active:false}};
      showSnapshot(visual,false);lastSeq=m.seq;return;
    }
  }
  if(changedBounds){game.state=state;resizeCanvas();}
  showSnapshot(state);lastSeq=m.seq;
 }
 function step(){
  if(clip){
    const {state,frames,start,duration}=clip,progress=Math.min(1,(game.clock-start)/duration);
    if(progress>=1){clip=null;state.casts=game.state.casts;showSnapshot(state);}
    else{
      const f=progress*(frames.length-1),i=Math.floor(f),a=frames[i],b=frames[Math.min(i+1,frames.length-1)],u=f-i;
      for(const p of game.state.pens){const x=a[p.player-1],y=b[p.player-1];if(!x||!y||x[0]===null||y[0]===null)continue;
        p.x=x[0]+(y[0]-x[0])*u;p.y=x[1]+(y[1]-x[1])*u;
        const d=y[2]-x[2];p.angle=x[2]+Math.atan2(Math.sin(d),Math.cos(d))*u;
        const out=!!x[3];if(out&&!p.eliminated){p.fallProgress=0;p.fall={vx:p.vx,vy:p.vy,spin:p.omega};sfx.playFall();}
        if(!out)p.fallProgress=0;p.eliminated=out;
        if(x.length>=10){p.vx=x[4];p.vy=x[5];p.omega=x[6];p.rollAngle=x[7];p.capless=!!x[8];const tip=x[9];p.tip=tip?{x:tip[0],y:tip[1],nx:tip[2],ny:tip[3],pitch:tip[4],rate:tip[5]}:null;}
      }
    }
  }
  connection();
 }
 function exit(){
  if(game.network!==api)return;
  freeze();clearInterval(statusTimer);statusTimer=null;game.network=null;clip=null;matchId=null;lastSeq=-1;pending=false;online=false;
  $('network-status').hidden=true;$('network-leave').hidden=true;$('network-sync').hidden=true;displayFault=false;document.body.classList.remove('online-match');
  $('overlay-result').classList.add('hidden');$('settings')?.open&&$('settings').close();game.paused=false;startNewMatch();
 }
 function reset(){exit();room=null;self=null;pending=false;clip=null;}
 function cancel(){
  if(!canInput()||!['relocate','collab_move','gravity_pick','select_target'].includes(game.state.phase))return;
  cancelDrag();showSnapshot(project(room,self,game.clock));canvas.focus({preventScroll:true});
 }
 const api={
  apply,reset,step,pong(nonce){if(Number.isFinite(nonce)&&nonce<=Date.now())rtt=Date.now()-nonce;},needsFrame:()=>!!clip||!!room?.match?.reaction,
  canAct,canInput,canEdit:(kind,p)=>canInput()&&owns()&&p?.ownerId===self&&((kind==='placement'&&room.match.phase==='placement')||(kind==='returning'&&room.match.phase==='returning')||(kind==='relocate'&&canAct())),
  selectable:p=>canInput()&&(room.match.reaction?.kind==='melter'?p.ownerId===self:!room.match.reaction),
  action:sendAction,
  shoot(p,grab,dx,dy){if(!canAct()||game.state.phase!=='aim'||p.player!==(room.match.active||room.match.turn)||Math.hypot(dx,dy)<MIN_PULL)return false;return sendAction('flick',shotCommand(p,grab,dx,dy,MAX_PULL));},
  redirect(seat,angle,commit){const r=game.state.redirect;if(!playable()||!reactionMine()||!r||seat!==r.caster||!Number.isFinite(angle)||Math.abs(angle)>r.max)return false;if(commit)return sendAction('bend',{degrees:angle});r.angle=angle;return true;},
  options:()=>canInput()&&owns()?(room.match.inventory||[]):[],
  candidates(spell){const ids=room.match.inventory?.find(s=>s.slot===spell.slot)?.eligible||[];return game.state.pens.filter(p=>ids.includes(p.player));},
  cancel,tag(id,rank){const p=room?.match?.pens.find(p=>p.player===id);return !rank?'—':p?.ownerId===self?'You · P'+rank:!p?.ownerId||!room.members.some(m=>m.id===p.ownerId)?'CPU'+rank:'P'+rank;},
  offline(){online=false;pending=false; if(game.network===api){cancelDrag();connection();updateBar();}},
  error(message){pending=false;if(game.network===api&&room?.match){clip=null;showSnapshot(project(room,self,game.clock));showToast(message||'Action rejected');}},
  rematch(){if(room?.hostId===self&&room.match.phase==='over'&&online){send({type:'rematch'});return;}onLeave();},
  leave(){onLeave();},
  labCommand(type,args={}){const m=room?.match;if(!online||!room?.labAvailable||!m?.lab||room.hostId!==self)return false;return send({type,matchId:m.id,seq:m.seq,...args});},
  sync(){if(online&&Date.now()-lastSync>=1000){lastSync=Date.now();send({type:'sync'});}},
  renderError(){if(game.network===api){displayFault=true;pending=false;clip=null;connection();}},
 };
 $('network-leave').onclick=()=>api.leave();$('network-sync').onclick=()=>api.sync();
 return api;
}
