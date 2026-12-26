import { $, canvas, center, game, view, MAX_PULL, MIN_PULL } from '../runtime.js';
import { project, hydrate, shotCommand, boardDigest } from './presentation.js';
import { startNewMatch } from '../game/match.js';
import { startEdit } from '../game/placement.js';
import { cancelDrag } from '../ui/input.js';
import { banner, hideBanner, updateHUD, updateBar, showToast, pushHudEvent } from '../ui/hud.js';
import { resizeCanvas } from '../render/viewport.js';
import { wake, freeze } from '../game/loop.js';
import { showResult, resetFilm } from '../game/replay.js';
import { sfx } from '../audio.js';
import {POWER_META} from '../data/powers.js';
import { motionMs, sampleAt, samplePen, liveCasts, newCast, visualAction, queueSnapshot } from './timeline.js';
import { spawnSparks } from '../render/effects.js';
import {createPredictor} from './predictor.js';
import {clearMatchStats,showMatchStats} from '../ui/progression.js';
export function createNetworkController(send,{onLeave,onLobby,onReconnect=()=>{},onDiagnostics=()=>{}}){
 let room=null,self=null,online=false,pending=false,clip=null,lastSeq=-1,matchId=null,clockOffset=0,statusTimer=null,resultUntil=0,deferred=null,lastSync=0,pendingSince=0,rtt=null,lastPing=0,digestOK=true,lastDiagnostics=0,displayFault=false,pendingFlick=null,flickRTT=null;
 const predictor=createPredictor();let correction=null,predictionError=null;
 const spectator=()=>!!room?.members.find(m=>m.id===self)?.spectator;
 const owns=()=>!!room?.match?.pens.some(p=>p.player===room.match.turn&&p.ownerId===self);
 const playable=()=>game.network===api&&online&&!spectator()&&!pending&&!clip&&!game.paused;
 const reactionMine=()=>{const m=room?.match,r=m?.reaction,p=m?.pens.find(q=>q.ownerId===self);return !!(r&&p&&!p.eliminated&&(r.kind==='puppet'?p.player===r.caster:r.targets.some(t=>t.player===p.player)&&!p.sleepRounds&&!p.anchored));};
 const canAct=()=>playable()&&owns()&&room.match.phase==='aim';
 const canInput=()=>playable()&&(reactionMine()||owns()&&['aim','placement','returning'].includes(room.match.phase));
 function connection(){
  if(game.network!==api||!room?.match)return;
  const m=room.match,r=m.reaction;const due=r?.end??m.due;
  const owner=m.pens.find(p=>p.player===m.turn)?.ownerId;
  const scheduled=!!r||!!m.cinematic||(!m.lab?.manual&&m.phase!=='over'&&(!owner||!room.members.some(q=>q.id===owner&&q.online!==false)));
  const now=Date.now(),seconds=r&&Number.isFinite(due)?Math.max(0,Math.ceil((due-(now+clockOffset))/1000)):null;
  const overdue=scheduled&&Number.isFinite(due)&&now+clockOffset>due+2000;
  const missingDue=scheduled&&!Number.isFinite(due);
  if(online&&!clip&&(overdue||missingDue||displayFault||(pending&&now-pendingSince>5000)||!digestOK)&&now-lastSync>=5000){lastSync=now;send({type:'sync'});}
  if(online&&room.labAvailable&&m.lab&&now-lastPing>=10000){lastPing=now;send({type:'ping',nonce:now});}
  if(clip&&now-clip.wallStart>Math.max(4500,clip.duration+1500)&&!document.hidden){finishClip();return;}
  if(m.lab&&room.labAvailable&&now-lastDiagnostics>=250){lastDiagnostics=now;onDiagnostics({rtt,flickRTT,predictionError,digestOK,digest:room.boardDigest,seq:m.seq,due,serverTime:room.serverTime,...room.diagnostics});}
  const syncNode=$('network-sync'),syncText=online?'Resync':'Reconnect now';if(syncNode.textContent!==syncText)syncNode.textContent=syncText;
  const statusText=(!online?'Reconnecting…':pending?'Sending…':m.cinematic?'Power cinematic':r?reactionMine()?'Your reaction':'Reaction':spectator()?'Spectating':owns()?'Your turn':'Waiting')+(online&&rtt!==null?' · '+Math.round(rtt)+'ms':'')+(m.lab?' · LAB':'')+(displayFault?' · UI resync':overdue||missingDue?' · Recovering':seconds==null?'':' · '+seconds+'s');
  const statusNode=$('network-status');if(statusNode.textContent!==statusText)statusNode.textContent=statusText;statusNode.dataset&&(statusNode.dataset.quality=!online?'offline':rtt===null?'unknown':rtt>=250?'poor':rtt>=120?'fair':'good');statusNode.title=!online?'Connection lost; reconnecting':m.phase==='placement'&&m.mode==='team-paired'?'Team draws · '+Array.from({length:m.order.length/2},(_,i)=>m.order.slice(i*2,i*2+2).map(id=>'P'+id).join(' + ')).join(' → '):rtt>=250?'High latency; moves may be delayed':rtt>=120?'Moderate latency':'Room connection';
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
 function syncResultReward(){
  const mine=room.match.pens.find(p=>p.ownerId===self),row=room.match.results?.find(r=>r.player===mine?.player);
    if(row){const reward=room.match.reward;showMatchStats(row,reward?.status==='awarded'?reward.xp:0,reward?.status==='awarded'?'Verified account reward · Power XP +'+(reward.power_xp||0)+' · Tokens +'+(reward.tokens||0):reward?.status==='limited'?'Reward limit reached':reward?.status==='duplicate'?'Already credited':'Server result · No verified reward',reward?.status==='awarded'?reward.pen_xp:0);}else clearMatchStats();
 }
 function showSnapshot(state,openEdit=true){
  if(!state.hudEvents&&state.networkMatchId===game.state.networkMatchId)state.hudEvents=game.state.hudEvents||[];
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
    syncResultReward();
    $('overlay-result').classList.toggle('victory',!!state.winner);
    $('overlay-result').classList.toggle('reveal',!view.reduced);
    $('result-badge').textContent=state.winner?'Match victory':'Match drawn';
    $('result-title').textContent=state.winner?(state.winner.team!=null?'Team '+state.winner.team:state.winner.guestName||api.tag(state.winner.player))+' wins!':'Draw';
    $('result-subtitle').textContent=room.match.fault||'Online match · Round '+state.round;
    $('btn-replay').hidden=true;
    $('btn-open-setup-from-result').textContent='Leave room';
    $('btn-play-again').textContent=spectator()?'Leave room':room.hostId===self?'Play again':room.members.find(m=>m.id===self)?.rematch?'Waiting for host…':'Request rematch';
    $('btn-play-again').disabled=!online||(!spectator()&&room.hostId!==self&&!!room.members.find(m=>m.id===self)?.rematch);
    const wait=view.reduced?0:Math.max(state.pens.some(p=>p.eliminated&&p.fallProgress<1)?620:0,...state.casts.filter(f=>!f.to&&f.stolen==='cataclysm').map(f=>Math.max(0,1820-(game.clock-f.start))));
    if(wait){resultUntil=game.clock+wait;}else{resultUntil=0;if(state.networkWinSound){state.networkWinSound=false;sfx.playWin();}showResult();}
  }
  displayFault=false;connection();wake();
 }
 function apply(roomValue,viewer,connected){
  // One bounded pending snapshot: let a short clip finish, but never hide a timed reaction.
  if(connected&&roomValue.match?.id===matchId&&roomValue.match.seq<lastSeq)return;
  if(clip&&connected&&online&&roomValue.match?.id===matchId){
    if(roomValue.match.seq===lastSeq){if(!deferred){room=roomValue;self=viewer;online=connected;connection();}return;}
    const next=queueSnapshot(deferred,{roomValue,viewer,connected},matchId,lastSeq);
    if(next){deferred=next;return;}
  }
  deferred=null;
  const prev=room?.match,wasOnline=online,first=game.network!==api||roomValue.match?.id!==matchId;
  room=roomValue;self=viewer;online=connected;
  digestOK=!room.boardDigest||room.boardDigest===boardDigest(room.match);
  if(Number.isFinite(room.serverTime))clockOffset=room.serverTime-Date.now();
  if(!room.match){if(game.network===api)exit();return;}
  const m=room.match;
  if(first){
    freeze();resetFilm();game.network=api;game.paused=false;game.clock=game.accumulator=0;game.lastFrame=null;
    $('home').hidden=true;$('overlay-dice').classList.add('hidden');$('practice-tools').hidden=true;
    clearMatchStats();$('overlay-result').classList.add('hidden');$('network-status').hidden=false;
    $('network-leave').hidden=false;$('network-sync').hidden=false;document.body.classList.remove('lobby');document.body.classList.add('online-match');
    onLobby(false);resultUntil=0;deferred=null;clearInterval(statusTimer);statusTimer=setInterval(connection,250);sfx.init();sfx.warmPowers?.(m.pens.map(p=>p.assignedPower).filter(Boolean));matchId=m.id;lastSeq=-1;clip=null;pendingFlick=null;flickRTT=null;predictor.clear();correction=null;predictionError=null;predictor.warm();
  }
  if(!first&&m.seq===lastSeq&&!displayFault){
    for(const p of game.state.pens)p.remoteCPU=!p.ownerId||!room.members.some(q=>q.id===p.ownerId&&q.online!==false);
    if(m.phase==='over'){syncResultReward();$('btn-play-again').textContent=spectator()?'Leave room':room.hostId===self?'Play again':room.members.find(m=>m.id===self)?.rematch?'Waiting for host…':'Request rematch';$('btn-play-again').disabled=!online||(!spectator()&&room.hostId!==self&&!!room.members.find(m=>m.id===self)?.rematch);$('result-subtitle').textContent=room.match.fault||'Online match · Round '+m.round+' · '+room.members.filter(q=>q.rematch&&!q.spectator).length+' rematch requests';}
    if(room.syncAck&&pending&&Date.now()-pendingSince>4000){pending=false;pendingFlick=null;predictor.clear();correction=null;if(!clip)showSnapshot(project(room,self,game.clock));}
    if(online&&!wasOnline&&!clip){pending=false;pendingFlick=null;predictor.clear();correction=null;cancelDrag();showSnapshot(project(room,self,game.clock));return;}
    if(online&&!pending&&!clip&&owns()&&['placement','returning'].includes(m.phase)&&!game.state.edit)showSnapshot(project(room,self,game.clock));
    connection();updateBar();wake();return;
  }
  const priorDrag=game.state.drag;
  const keepEscapeDrag=!first&&priorDrag?.active&&!priorDrag.aim&&prev?.reaction?.kind==='melter'&&m.reaction?.id===prev.reaction.id&&m.reaction?.kind==='melter'&&priorDrag.pen?.ownerId===self&&online&&!pending;
  const oldVisual=game.state,oldCasts=first?[]:liveCasts(oldVisual.casts,game.clock);
  if(!keepEscapeDrag)cancelDrag();pending=false;clip=null;
  const state=project(room,self,game.clock),changedBounds=first||prev?.bounds.w!==m.bounds.w||prev?.bounds.h!==m.bounds.h;
  state.casts=oldCasts;
  if(state.cinematic&&(!prev?.cinematic||prev.cinematic.start!==m.cinematic.start)&&!['roulette','ringstealer'].includes(state.cinematic.key))sfx.playPower(state.cinematic.key);
  if(!first){state.particles=oldVisual.particles||[];state.fxBolts=oldVisual.fxBolts||[];state.introUntil=oldVisual.introUntil||0;state.networkWinSound=!!oldVisual.networkWinSound;}
  if(!first&&!changedBounds)for(const p of state.pens){const q=oldVisual.pens.find(q=>q.player===p.player);if(p.eliminated&&q?.eliminated&&q.fallProgress<1){p.fallProgress=q.fallProgress;p.fall=q.fall;}}
  if(!first&&!changedBounds){for(const p of state.pens){const q=oldVisual.pens.find(q=>q.player===p.player);if(q?.entrance!=null&&game.clock-q.entrance<1350)p.entrance=q.entrance;}}
  const resizeTo=s=>{view.DESK_W=s.bounds.w;view.DESK_H=s.bounds.h;center.x=s.bounds.w/2;center.y=s.bounds.h/2;view.cache=null;game.state=s;resizeCanvas();};
  if(keepEscapeDrag){const p=state.pens.find(q=>q.player===priorDrag.pen.player);if(p&&!p.eliminated)state.drag={...priorDrag,pen:p};else cancelDrag();}
  const last=m.last;
  state.hudEvents=first?[]:[...(oldVisual.hudEvents||[])];
  if(!first&&m.seq>lastSeq){
    if(m.round!==prev.round)pushHudEvent(state,'Round '+m.round);
    if(last?.key&&m.seq===lastSeq+1)pushHudEvent(state,'P'+last.seat+' · '+(POWER_META[last.key]?.name||last.key));
    for(const p of state.pens){const old=prev.pens.find(q=>q.player===p.player);if(p.eliminated&&old&&!old.eliminated)pushHudEvent(state,'P'+p.player+' out');}
  }
  const predicted=pendingFlick?predictor.pose(pendingFlick.seat,game.clock):null;
  predictor.clear();correction=null;
  const localReceipt=!!pendingFlick&&pendingFlick.matchId===m.id&&m.seq===pendingFlick.seq+1&&last?.type==='flick'&&last.seat===pendingFlick.seat;
  if(pendingFlick&&m.seq>pendingFlick.seq){flickRTT=Math.max(0,Date.now()-pendingFlick.start);pendingFlick=null;}
  if(!first&&wasOnline&&m.seq===lastSeq+1&&visualAction(last,m.seq)){
    const fx=last?.fx||[],timed=fx.filter(f=>f.tick>0).sort((a,b)=>a.tick-b.tick),immediate=fx.filter(f=>!f.tick);
    appendFX(state,immediate);
    if(last?.type==='flick'&&!localReceipt)sfx.playFlick(last.force??.7);
    if(last?.type==='place'){const p=state.pens.find(p=>p.player===last.seat);if(p&&p.tier==='mythic'){p.entrance=game.clock;state.introUntil=game.clock+1350;}}
    if(m.phase==='over'&&prev?.phase!=='over'&&state.winner)state.networkWinSound=true;
    if(!view.reduced&&!m.reaction&&last?.frames?.length>1){
      const frames=last.frames,duration=motionMs(last.ticks||frames.length*8);
      // Keep the old desk until the recorded motion finishes; shrinking is a separate visual transition.
      const visual={...state,bounds:{...prev.bounds},compact:prev.bounds.w<=960,phase:'moving',cameraSeat:last.seat,pens:state.pens.map(p=>({...p,fallProgress:1,eliminated:!!frames[0][p.player-1]?.[3]})),controlledPlayer:null,edit:null,drag:{active:false}};
      for(const p of visual.pens){const old=prev.pens.find(q=>q.player===p.player);if(old&&p.freezeCount!==old.freezeCount&&last.type==='flick')p.freezeCount=old.freezeCount||0;samplePen(p,frames[0][p.player-1],frames[0][p.player-1],0);if(p.eliminated&&old&&!old.eliminated&&!p.invisibleTurns){p.fallProgress=0;p.fall={vx:p.vx||0,vy:p.vy||0,spin:p.omega||0};sfx.playFall();}}
      if(localReceipt&&predicted){
        const seat=last.seat,initial=visual.pens.find(p=>p.player===seat&&!p.eliminated&&!p.invisibleTurns);
        if(initial){
          predictionError=Math.round(Math.hypot(predicted.x-initial.x,predicted.y-initial.y)*10)/10;
          correction={seat,dx:predicted.x-initial.x,dy:predicted.y-initial.y,da:Math.atan2(Math.sin(predicted.angle-initial.angle),Math.cos(predicted.angle-initial.angle)),start:game.clock};
        }
      }
      clip={state,frames,frameTicks:last.frameTicks,start:game.clock,duration,wallStart:Date.now(),timed,contacts:(last.contacts||[]).slice().sort((a,b)=>a.tick-b.tick),ticks:last.ticks||1,changedBounds};
      showSnapshot(visual,false);lastSeq=m.seq;return;
    }
    if(!view.reduced&&!m.reaction&&!changedBounds&&last?.type==='relocate'){
      const p=state.pens.find(q=>q.player===last.seat),old=prev.pens.find(q=>q.player===last.seat);
      if(p&&old&&old.x!=null){
        const visual={...state,phase:'ai_move',pens:state.pens.map(q=>q===p?{...q,x:old.x,y:old.y,angle:old.angle}:({...q})),edit:null};
        visual.shift={p:visual.pens.find(q=>q.player===last.seat),x:p.x,y:p.y,angle:p.angle,start:game.clock};
        clip={state,start:game.clock,duration:620,wallStart:Date.now(),timed:[],contacts:[],ticks:1,changedBounds:false};
        showSnapshot(visual,false);lastSeq=m.seq;return;
      }
    }
    appendFX(state,timed);
    if(!view.reduced&&!m.reaction&&!changedBounds&&['rewind','collaboration'].includes(last?.key)){
      const moves=state.pens.filter(p=>!p.eliminated&&!p.invisibleTurns).map(p=>({p,old:prev.pens.find(q=>q.player===p.player)})).filter(({p,old})=>old&&old.x!=null&&Math.hypot(p.x-old.x,p.y-old.y)>1);
      if(moves.length){const visual={...state,phase:'ai_move',pens:state.pens.map(p=>({...p})),edit:null};visual.shifts=moves.map(({p,old})=>({p:visual.pens.find(q=>q.player===p.player),from:old,x:p.x,y:p.y,angle:p.angle,start:game.clock}));for(const a of visual.shifts)Object.assign(a.p,{x:a.from.x,y:a.from.y,angle:a.from.angle});clip={state,start:game.clock,duration:620,wallStart:Date.now(),timed:[],contacts:[],ticks:1,changedBounds:false};showSnapshot(visual,false);lastSeq=m.seq;return;}
    }
    // Instant eliminations also get the original fall animation, not a vanished pen.
    if(!view.reduced)for(const p of state.pens){const q=prev.pens.find(q=>q.player===p.player);if(p.eliminated&&q&&!q.eliminated){p.fallProgress=0;p.fall={vx:0,vy:0,spin:0};sfx.playFall();}}
  }
  if(changedBounds){if(!first){state.particles=[];state.fxBolts=[];state.casts=state.casts.map(f=>({...f,x:f.x*m.bounds.w/prev.bounds.w,y:f.y*m.bounds.h/prev.bounds.h,to:f.to?{...f.to,x:f.to.x*m.bounds.w/prev.bounds.w,y:f.to.y*m.bounds.h/prev.bounds.h}:null,field:undefined,radius:undefined}));}resizeTo(state);}
  showSnapshot(state);lastSeq=m.seq;
 }
 function appendFX(state,events){
   const serial=state.turnSerial;
   state.casts=liveCasts(state.casts,game.clock).concat(events.map(f=>newCast(f,game.clock,view.reduced,serial))).slice(-64);
   for(const f of events.filter(f=>!f.to&&(!f.introPlayed||['roulette','ringstealer'].includes(f.key))).slice(0,6))sfx.playPower(f.key==='block'?'shield':f.key,f.heads??f.stolen);
   for(const f of events.filter(f=>f.key==='thunder'&&f.to))state.fxBolts.push({x1:f.x,y1:f.y,x2:f.to.x,y2:f.to.y,life:1});
 }
 function finishClip(){
   if(!clip)return;const {state,timed,contacts,changedBounds}=clip;clip=null;correction=null;
   state.casts=liveCasts(game.state.casts,game.clock);if(timed.length)appendFX(state,timed);
   state.particles=game.state.particles;state.fxBolts=game.state.fxBolts;
   for(const p of state.pens){const q=game.state.pens.find(q=>q.player===p.player);if(p.eliminated&&q?.eliminated&&q.fallProgress<1){p.fallProgress=q.fallProgress;p.fall=q.fall;}}
   if(changedBounds){const old=game.state.bounds,rx=state.bounds.w/old.w,ry=state.bounds.h/old.h;state.particles=[];state.fxBolts=[];state.casts=state.casts.map(f=>({...f,x:f.x*rx,y:f.y*ry,to:f.to?{...f.to,x:f.to.x*rx,y:f.to.y*ry}:null,field:undefined,radius:undefined}));view.DESK_W=state.bounds.w;view.DESK_H=state.bounds.h;center.x=state.bounds.w/2;center.y=state.bounds.h/2;view.cache=null;game.state=state;resizeCanvas();}
   showSnapshot(state);
   if(deferred){const next=deferred;deferred=null;apply(next.roomValue,next.viewer,next.connected);}
 }
 function step(){
   if(clip){
     const progress=view.reduced?1:Math.min(1,(game.clock-clip.start)/clip.duration),tick=progress*clip.ticks;
     if(clip.frames){const sample=sampleAt(clip.frames,clip.frameTicks,progress);if(sample)for(const p of game.state.pens)if(samplePen(p,sample.a[p.player-1],sample.b[p.player-1],sample.u))sfx.playFall();}
     const ready=[];while(clip.timed.length&&clip.timed[0].tick<=tick)ready.push(clip.timed.shift());if(ready.length)appendFX(game.state,ready);
     let impacts=0;while(clip.contacts.length&&clip.contacts[0].tick<=tick){const e=clip.contacts.shift();if(impacts++>=3)continue;if(!view.reduced)spawnSparks(e.x,e.y,e.count||6,e.color||'#fde68a',{material:e.timbre,angle:e.angle});sfx.playClack(e.speed||3,e.timbre);}
     if(progress>=1)finishClip();
   }
   if(resultUntil&&game.clock>=resultUntil){resultUntil=0;if(game.state.networkWinSound){game.state.networkWinSound=false;sfx.playWin();}showResult();}
 }
 function exit(){
  if(game.network!==api)return;
  freeze();clearInterval(statusTimer);statusTimer=null;game.network=null;clip=null;deferred=null;resultUntil=0;matchId=null;lastSeq=-1;pending=false;online=false;pendingFlick=null;flickRTT=null;predictor.clear();correction=null;
  if($('network-actions'))$('network-actions').hidden=true;$('network-menu')?.setAttribute?.('aria-expanded','false');$('network-status').hidden=true;$('network-leave').hidden=true;$('network-sync').hidden=true;displayFault=false;document.body.classList.remove('online-match');
  $('btn-open-setup-from-result').textContent='Home';$('btn-play-again').disabled=false;$('overlay-result').classList.add('hidden');$('settings')?.open&&$('settings').close();game.paused=false;startNewMatch();
 }
 function reset(){exit();room=null;self=null;pending=false;clip=null;}
 function cancel(){
  if(!canInput()||!['relocate','collab_move','gravity_pick','select_target'].includes(game.state.phase))return;
  const old=game.state,state=project(room,self,game.clock);state.casts=liveCasts(old.casts,game.clock);state.particles=old.particles||[];state.fxBolts=old.fxBolts||[];cancelDrag();showSnapshot(state);canvas.focus({preventScroll:true});
 }
 const api={
  apply,reset,step,pong(nonce){if(Number.isFinite(nonce)&&nonce<=Date.now())rtt=rtt===null?Date.now()-nonce:rtt*.7+(Date.now()-nonce)*.3;},needsFrame:()=>!!clip||!!resultUntil||!!room?.match?.reaction||!!room?.match?.cinematic||predictor.active(game.clock),
  visualPose(p){if(view.reduced)return null;const pose=predictor.pose(p.player,game.clock);if(pose)return pose;if(correction?.seat===p.player&&!p.eliminated&&!p.invisibleTurns&&!p.tip){const u=Math.max(0,1-(game.clock-correction.start)/Math.min(160,Math.max(100,(rtt||0)*.5)));if(u>0){const ease=u*u*(3-2*u);return {x:p.x+correction.dx*ease,y:p.y+correction.dy*ease,angle:p.angle+correction.da*ease};}}return null;},
  canAct,canInput,canEdit:(kind,p)=>canInput()&&owns()&&p?.ownerId===self&&((kind==='placement'&&room.match.phase==='placement')||(kind==='returning'&&room.match.phase==='returning')||(kind==='relocate'&&canAct())),
  selectable:p=>canInput()&&(room.match.reaction?.kind==='melter'?p.ownerId===self:!room.match.reaction),
  action:sendAction,
  shoot(p,grab,dx,dy){
   if(!canAct()||game.state.phase!=='aim'||p.player!==(room.match.active||room.match.turn)||Math.hypot(dx,dy)<MIN_PULL)return false;
   const command=shotCommand(p,grab,dx,dy,MAX_PULL),start=Date.now();
   if(!sendAction('flick',command))return false;
   pendingFlick={matchId:room.match.id,seq:room.match.seq,seat:p.player,start};
   // Immediate cosmetic feedback; position, collisions and RNG remain server-owned.
   sfx.playFlick(Math.min(command.strength/100,room.match.limit??1));
   if(!view.reduced)spawnSparks(grab.x,grab.y,5,'#8eead7');
   if(!view.reduced)predictor.start(room.match,p.player,command,game.clock);
   wake();return true;
  },
  redirect(seat,angle,commit){const r=game.state.redirect;if(!playable()||!reactionMine()||!r||seat!==r.caster||!Number.isFinite(angle)||Math.abs(angle)>r.max)return false;if(commit)return sendAction('bend',{degrees:angle});r.angle=angle;return true;},
  options:()=>canInput()&&owns()?(room.match.inventory||[]):[],
  candidates(spell){const ids=room.match.inventory?.find(s=>s.slot===spell.slot)?.eligible||[];return game.state.pens.filter(p=>ids.includes(p.player));},
  cancel,tag(id,rank){const p=room?.match?.pens.find(p=>p.player===id);return !rank?'—':room?.match?.lab?.controlSeat===id&&!p?.ownerId?'Lab control · P'+rank:p?.ownerId===self?'You · P'+rank:!p?.ownerId?'CPU'+rank:'P'+rank;},
  offline(){online=false;pending=false;pendingFlick=null;predictor.clear();correction=null;deferred=null;clip=null; if(game.network===api){if(room?.match?.phase==='over')$('btn-play-again').disabled=true;cancelDrag();connection();updateBar();}},
  error(message){pending=false;pendingFlick=null;predictor.clear();correction=null;if(game.network===api&&room?.match){if(!clip){const old=game.state,state=project(room,self,game.clock);state.casts=liveCasts(old.casts,game.clock);state.particles=old.particles||[];state.fxBolts=old.fxBolts||[];showSnapshot(state);}showToast(message||'Action rejected');}},
  rematch(){if(spectator()){onLeave();return;}if(room?.match?.phase==='over'&&online)send({type:room.hostId===self&&!room.match.lab?'restart':'rematch',matchId:room.match.id});},
  leave(){onLeave();},
  labCommand(type,args={}){const m=room?.match;if(!online||!room?.labAvailable||!m?.lab||room.hostId!==self)return false;return send({type,matchId:m.id,seq:m.seq,...args});},
  sync(){if(!online){onReconnect();return;}if(Date.now()-lastSync>=1000){lastSync=Date.now();send({type:'sync'});}},
  renderError(){if(game.network===api){displayFault=true;pending=false;pendingFlick=null;predictor.clear();correction=null;clip=null;deferred=null;connection();}},
 };
 $('network-leave').onclick=()=>api.leave();$('network-sync').onclick=()=>api.sync();
 const menu=$('network-menu');if(menu)menu.onclick=()=>{const panel=$('network-actions');panel.hidden=!panel.hidden;menu.setAttribute('aria-expanded',String(!panel.hidden));};
 document.addEventListener?.('pointerdown',e=>{if(!e.target?.closest?.('#network-hud')){const panel=$('network-actions');if(panel)panel.hidden=true;menu?.setAttribute?.('aria-expanded','false');}});
 for(const id of ['network-leave','network-sync','network-lab'])$(id)?.addEventListener?.('click',()=>{const panel=$('network-actions');if(panel)panel.hidden=true;menu?.setAttribute?.('aria-expanded','false');});
 return api;
}
