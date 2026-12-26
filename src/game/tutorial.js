import {$,canvas,game,view,center} from '../runtime.js';
import {startNewMatch,beginTurn} from './match.js';
import {createPen} from './roster.js';
import {startEdit} from './placement.js';
import {recordRound} from '../abilities/rounds.js';
import {surfaces,arenaFor} from '../data/desks.js';
import {makeSurface} from '../physics/terrain.js';
import {resizeCanvas} from '../render/viewport.js';
import {freeze,wake} from './loop.js';
import {trainingRoom,createSpotlight} from '../ui/tutorial-training.js';
import {updateHUD} from '../ui/hud.js';
import {sfx} from '../audio.js';
import {LESSONS,lessonResult} from './tutorial-lessons.js';
import {paintTutorialCue,clearTutorialCue,showArenaGhost,dismissArenaGhost,transitionTutorialCopy,cancelTutorialTransition} from '../ui/tutorial-cues.js';

export function initTutorial(){
 let index=0,initial=null,status=null;
 const panel=$('tutorial-panel'),next=$('tutorial-next'),retry=$('tutorial-retry'),exit=$('tutorial-exit');
 const spot=createSpotlight(panel);
 const room=trainingRoom({begin:()=>setup(0),finish:leave});
 function guide(){
  const s=game.state,id=LESSONS[index].id;
  if(!s.tutorial||status||game.paused||panel.dataset.lesson==='lab')return;
  if(s.edit){
   const {pt,degrees}=s.edit;
   if(!initial.point||!['place','move'].includes(id))return spot($('undo-place'),'Select Cancel to return to your flick.');
   const moved=Math.hypot(pt.x-initial.point.x,pt.y-initial.point.y)>10;
   if(!moved||$('apply-place').dataset.blocked==='true')return spot(canvas,$('apply-place').dataset.blocked==='true'?
    'Too close to a pen or edge. Pick an open spot on the desk.':'Tap or drag to an open spot on the desk.');
   if(id==='place'&&degrees===initial.angle)return spot($('angle').parentElement,'Rotate with the slider or the 15° buttons. You can also set an exact angle.');
   return spot($('apply-place'),id==='place'?'Select Place pen to lock in your position.':'Select Use move to relocate. This spends your turn.');
  }
  if(s.phase==='select_target')return spot(canvas,id==='team'?'Select rival P3 beside you. Your teammate P1 keeps their pen.':'Select the nearby rival P2 to silence them.');
  if(s.phase!=='aim'||s.drag.active)return spot(null);
  if(id==='move')return spot($('move-pen'),'Select Relocate to move without flicking.');
  if(id==='power'||id==='team'){
   const team=id==='team';
   const button=$('spell-panel').querySelector('[data-power-key="'+(team?'sleeper':'silencer')+'"]');
   return spot(button||$('active-power-btn'),team?'You are P2. Select Sleeper · Pick one to borrow P1’s power.':'Round 2 unlocks powers. Select Silencer from your vault.');
  }
  spot(canvas,LESSONS[index].instruction);
 }
 canvas.addEventListener('pointerdown',()=>{
  if(game.state.tutorial&&game.state.drag.active)spot(null);
 });
 for(const event of ['click','input','pointerup','keyup'])$('training').addEventListener(event,()=>{
  if(game.state.tutorial&&!game.paused)requestAnimationFrame(guide);
 });
 function display(){
  const l=LESSONS[index],wasHidden=panel.hidden;const update=()=>{panel.hidden=false;
  $('tutorial-count').textContent='Tutorial match · '+(index+1)+' / '+LESSONS.length+' · No XP';
  $('tutorial-progress').max=LESSONS.length;$('tutorial-progress').value=index+(status==='success'?1:0);
  $('tutorial-title').textContent=l.title;
  $('tutorial-instruction').textContent=status==='success'?l.success:status==='retry'?'Not quite. Reset this objective and try again. '+l.instruction:l.instruction;
  next.hidden=status!=='success';next.textContent=index===LESSONS.length-1?'Explore powers →':'Continue';
  retry.textContent=status==='retry'?'Try again':'Restart step';
  paintTutorialCue(panel,l.id,index,LESSONS.length,status);};
  if(wasHidden)update();else transitionTutorialCopy(panel,update);
  showArenaGhost(panel,l.id,status);
 }
 function setup(i){
  if(game.network)return;
  spot(null);$('arena-container').inert=false;$('training-pass').hidden=true;
  const previousLesson=!panel.hidden&&!!game.state?.tutorial;
  dismissArenaGhost();cancelTutorialTransition(panel);game.paused=false;freeze();startNewMatch(false,true);sfx.init();
  index=i;status=null;const l=LESSONS[i],s=game.state;const team=l.id==='team',seat=team?2:1,rival=team?3:2,count=team?4:l.id==='win'?2:3;
  s.tutorial=true;s.tutorialSeat=seat;s.progressTracking=false;s.round=l.round;s.mode=team?'team-paired':'classic';s.randomState=20261225;
  s.bounds={...arenaFor(count)};view.DESK_W=s.bounds.w;view.DESK_H=s.bounds.h;center.x=s.bounds.w/2;center.y=s.bounds.h/2;view.cache=null;
  s.surface=makeSurface(surfaces.find(d=>d.kind==='classroom')||surfaces[0],20261225);
  s.order=Array.from({length:count},(_,k)=>k+1);s.initiative=s.order.slice();s.remaining=new Set(s.order);s.turn=seat;
  s.models=['normal','glyde','heavy','jotter'].slice(0,count);s.editions=s.order.map(()=> 'standard');
  s.hand=Object.fromEntries(s.order.map(id=>[id,team?(id===1?'sleeper':id===2?'shield':'anchor'):'anchor']));
  if(l.id==='power')s.hand[1]='shield';
  const w=s.bounds.w,h=s.bounds.h,x=w/2,y=h/2,edge=l.id==='penalty'||l.id==='win';
  const points=team?[[x-270,y+160],[x-100,y],[x+35,y],[x+270,y+140]]:edge?[[w-180,y],[w-24,y],[x,y-180]]:[[x-100,y],[x+38,y],[x+300,y-160]];
  s.pens=s.order.map((id,k)=>{const p=createPen(id,...points[k],Math.PI/2);p.tier='standard';p.isCPU=false;return p;});
  if(l.id==='power')s.pens[0].bank=[{key:'silencer',weak:true,originKind:'tutorial'}];
  if(l.id==='place'){s.pens=s.pens.filter(p=>p.player!==seat);s.placementQueue=[seat];s.placementPlayer=seat;}
  recordRound(s);$('practice-tools').hidden=true;$('sandbox-controls').hidden=true;document.body.classList.add('tutorial-match');
  if(previousLesson)panel.hidden=false;display();resizeCanvas();
  if(l.id==='place')startEdit('placement',createPen(seat,x,y,0));else beginTurn();
  const p=s.pens.find(q=>q.player===seat);
  initial={seat,rival,serial:s.turnSerial,x:p?.x,y:p?.y,point:s.edit?{...s.edit.pt}:p&&{x:p.x,y:p.y},angle:s.edit?.degrees};
  if(l.id==='place'||l.id==='move')s.tutorialOrigin={...initial.point,angle:initial.angle};
  let phase=null;
  game.tutorialTick=()=>{
   if(game.state!==s||status)return;
   const outcome=lessonResult(l.id,s,initial);
   if(!outcome){if(phase!==s.phase){phase=s.phase;guide();}return;}
   spot(null);$('arena-container').inert=true;
   status=outcome;game.paused=true;display();if(outcome==='success')sfx.play('ui',.7,1.22);
   (outcome==='success'?next:retry).focus({preventScroll:true});
  };
  updateHUD();guide();wake();canvas.focus({preventScroll:true});
 }
 function leave(play){
  spot(null);dismissArenaGhost();cancelTutorialTransition(panel);clearTutorialCue(panel);
  game.paused=false;game.tutorialTick=null;freeze();startNewMatch();
  if(play)$('single').click();else $('rules-reference').focus({preventScroll:true});
 }
 exit.onclick=()=>room.close();
 retry.onclick=()=>panel.dataset.lesson==='lab'?room.trial():setup(index);
 next.onclick=()=>{
  if(panel.dataset.lesson==='lab')return room.browse();
  if(status!=='success')return;
  if(index+1<LESSONS.length)setup(index+1);
  else {dismissArenaGhost();cancelTutorialTransition(panel);room.browse();}
 };
 return room.open;
}
