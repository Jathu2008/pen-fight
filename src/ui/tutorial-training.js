import {$,game,canvas,config,view} from '../runtime.js';
import {POWER_META,POWER_KEYS} from '../data/powers.js';
import {iconHTML} from './icons.js';
import {signaturePower,selectLocalSignature} from './progression.js';
import {practice} from '../game/practice.js';
import {freeze,wake} from '../game/loop.js';
import {screenPoint} from '../render/projection.js';
import {resizeCanvas} from '../render/viewport.js';

// Borrow the live arena for the duration of the modal. No second renderer or input system.
export function trainingRoom({begin,finish}){
 const modal=$('training'),page=$('training-page'),arena=$('arena-container'),panel=$('tutorial-panel');
 const intro=$('training-intro'),library=$('training-library'),list=$('training-list');
 const pick=$('training-pick'),search=$('training-search'),tryButton=$('training-try');
 const slot=document.createComment('arena'),panelSlot=document.createComment('lesson header');
 const keys=POWER_KEYS.slice().sort((a,b)=>POWER_META[a].name.localeCompare(POWER_META[b].name));
 let entry,selected,confirming=false;
 const visited=new Set();
 function open(button){
  if(game.network||game.paused||game.state.phase!=='dice_roll'||game.state.dice||modal.open)return;
  entry=button;
  if($('academy').open)$('academy').close();
  intro.hidden=false;library.hidden=true;page.hidden=false;
  selected=signaturePower()||'freezer';
  visited.clear();search.value='';
  modal.showModal();
  $('training-start').focus({preventScroll:true});
 }
 function mount(){
  if(!slot.isConnected){
   arena.before(slot);panel.before(panelSlot);
   modal.append(panel,arena);
  }
  page.hidden=true;arena.inert=false;panel.inert=false;
 }
 function close(play=false){
  const started=slot.isConnected;
  if(started){
   arena.inert=false;panel.inert=false;panel.hidden=true;
   slot.replaceWith(arena);panelSlot.replaceWith(panel);
  }
  modal.close();
  if(started)finish(play||entry===$('first-lesson'));
  else if(entry===$('learn'))$('rules-reference').click();
  else entry.focus();
 }
 modal.oncancel=e=>{e.preventDefault();if(confirming)review();else close();};
 $('training-exit').onclick=()=>close();
 $('training-start').onclick=()=>{mount();begin();};
 $('training-lab').onclick=()=>browse();
 function review(confirm=false){
  const saved=signaturePower(),meta=POWER_META[selected];
  confirming=confirm;
  for(const item of list.children)item.setAttribute('aria-pressed',String(item.dataset.key===selected));
  $('training-name').textContent=meta.name;
  $('training-description').textContent=meta.desc;
  $('training-note').textContent=saved?'Your signature is '+POWER_META[saved].name+'. Try anything here without changing it.':
   'Try any of the '+keys.length+' powers. Only your final choice is saved for local matches.';
  $('training-cost').hidden=!confirm;
  search.disabled=confirm;list.inert=confirm;
  $('training-cost').textContent='First choice is free. Switching before maximum mastery costs a reset token.';
  pick.textContent=saved?'Finish tutorial →':confirm?'Confirm signature':'Choose signature';
  tryButton.textContent=confirm?'Back':'Try on desk';
  if(confirm){pick.focus();pick.scrollIntoView({block:'nearest'});}
 }
 function renderList(){
  const query=search.value.trim().toLowerCase();
  const matches=keys.filter(k=>POWER_META[k].name.toLowerCase().includes(query));
  list.replaceChildren(...matches.map(key=>{
   const b=document.createElement('button');b.dataset.key=key;
   b.innerHTML=iconHTML(key);
   b.append(POWER_META[key].name);
   if(visited.has(key))b.setAttribute('aria-label',POWER_META[key].name+' · Practiced');
   b.onclick=()=>{selected=key;review();};
   return b;
  }));
  if(!matches.length)list.textContent='No powers found. Try another name.';
  else if(!matches.includes(selected))selected=matches[0];
  $('training-review').hidden=!matches.length;
  review();
 }
 search.oninput=renderList;
 function browse(){
  mount();freeze();game.paused=true;game.tutorialTick=null;
  panel.inert=true;arena.inert=true;
  intro.hidden=true;library.hidden=false;page.hidden=false;
  search.value='';renderList();
  const current=list.querySelector('[aria-pressed=true]');
  current.focus({preventScroll:true});current.scrollIntoView({block:'nearest'});
 }
 function trial(){
  mount();game.paused=false;
  practice(selected);
  const state=game.state;
  state.tutorial=true;state.tutorialSeat=1;
  visited.add(selected);
  $('practice-tools').hidden=true;
  document.body.classList.add('tutorial-match');
  panel.hidden=false;panel.dataset.lesson='lab';panel.dataset.outcome='active';
  $('tutorial-count').textContent='Power lab · '+visited.size+' / '+keys.length+' tried';
  $('tutorial-title').textContent=POWER_META[selected].name;
  $('tutorial-instruction').textContent='You control all four pens. Pass to test a rival’s response. Reset to try again.';
  $('tutorial-next').hidden=false;$('tutorial-next').textContent='Powers →';
  $('tutorial-retry').textContent='Reset';$('training-pass').hidden=false;
  game.tutorialTick=()=>{
   const ended=state.phase==='match_over';
   $('training-pass').disabled=state.phase!=='aim'||state.drag.active||!!state.controlledPlayer;
   if(ended)$('tutorial-instruction').textContent='Duel complete. Reset this power or try another.';
  };
  resizeCanvas();wake();canvas.focus({preventScroll:true});
 }
 $('training-pass').onclick=()=>$('practice-pass').click();
 tryButton.onclick=()=>confirming?review():trial();
 pick.onclick=()=>{
  if(!signaturePower()){
   if(!confirming)return review(true);
   if(!selectLocalSignature(selected))return review();
   config.humanPowers[1]=selected;
  }
  close(true);
 };
 return {open,close,browse,trial};
}

// The mask lives above the arena only. Keep the lesson and exit controls readable.
export function createSpotlight(panel){
 const mask=document.createElement('div'),hole=document.createElement('div');
 mask.id='training-mask';mask.append(hole);mask.hidden=true;
 $('training').append(mask);
 let target=null,frame=0;
 function position(){
  if(!target)return;
  // Follow camera movement in desk coordinates, including the portrait quarter-turn.
  const state=game.state,board=target===canvas;
  if(board&&view.playerCamera?.settling){
   cancelAnimationFrame(frame);frame=requestAnimationFrame(position);
  }
  const r=target.getBoundingClientRect(),base=$('arena-container').getBoundingClientRect();
  mask.style.top=base.top+'px';
  mask.hidden=!r.width||!r.height;
  let x=r.left-base.left-4,y=r.top-base.top-4,w=r.width+8,h=r.height+8;
  if(board){
   const id=panel.dataset.lesson;
   if(state.edit){
    w=view.sceneWidth+8;h=view.sceneHeight+8;
   }else{
    const rival=id==='team'?3:2;
    const ids=state.phase==='select_target'?[rival]:id==='flick'?[state.tutorialSeat]:[state.tutorialSeat,rival];
    const pts=state.pens.filter(p=>ids.includes(p.player)).map(p=>screenPoint(view,p.x,p.y));
    if(pts.length){
     const xs=pts.map(p=>p.x),ys=pts.map(p=>p.y),pad=Math.max(54,110*view.scale);
     x=view.offsetX+Math.min(...xs)-pad;y=view.offsetY+Math.min(...ys)-pad;
     w=Math.max(...xs)-Math.min(...xs)+2*pad;h=Math.max(...ys)-Math.min(...ys)+2*pad;
    }
   }
  }
  hole.style.borderRadius=board&&!state.edit?'50%':'16px';
  Object.assign(hole.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
 }
 const resize=new ResizeObserver(position);
 function focus(node,copy){
  if(copy&&$('tutorial-instruction').textContent!==copy)$('tutorial-instruction').textContent=copy;
  if(target===node)return;
  resize.disconnect();cancelAnimationFrame(frame);target=node;
  if(!node){mask.hidden=true;return;}
  resize.observe(node);resize.observe(panel);resize.observe($('arena-container'));
  frame=requestAnimationFrame(position);
 }
 return focus;
}
