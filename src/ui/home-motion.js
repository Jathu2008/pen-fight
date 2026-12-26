import {requestMotionFrame,cancelMotionFrame} from './motion-clock.js';
import {springStep,springRest,pointerTarget,magneticOffset} from './spring.js';
// One event-driven rAF for decorative artwork; magnetic icon offsets use CSS transitions.
// The button hitbox and text never move. No timers or sensor permissions.
export function initHomeMotion(){
 const home=document.getElementById('home'),cover=document.getElementById('cover');
 if(!home||!cover)return;
 const motion=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(hover: hover) and (pointer: fine)');
 let cardDirty=false;
 let x={x:0,v:0},y={x:0,v:0},target={x:0,y:0},frame=0,last=0,card=null,pointer=null,touch=null;
 function allowed(){return document.documentElement.dataset.motionSpeed!=='instant'&&(fine.matches||touch!==null)&&!motion.matches&&!document.body.classList.contains('reduced')&&!home.hidden&&document.body.classList.contains('lobby')&&!document.hidden&&!document.querySelector('dialog[open]');}
 function paint(){cover.style.setProperty('--pf-parallax-x',x.x.toFixed(4));cover.style.setProperty('--pf-parallax-y',y.x.toFixed(4));}
 function clearCard(){if(!card)return;for(const key of ['--pf-icon-x','--pf-icon-y','--pf-arrow-x','--pf-arrow-y','--pf-glow-x','--pf-glow-y','--kinetic-magnet-x','--kinetic-magnet-y'])card.style.removeProperty(key);card.removeAttribute('data-pf-hover');card=null;pointer=null;}
 function offsetFor(el,limit){
  if(!el||!el.getClientRects().length)return {x:0,y:0};
  // Subtract the *current interpolated* translation so animation never feeds
  // its own output back into the pointer calculation.
  const r=el.getBoundingClientRect(),v=getComputedStyle(el).translate.split(/\s+/);
  const tx=parseFloat(v[0])||0,ty=parseFloat(v[1])||0;
  return magneticOffset(pointer.x,pointer.y,r.left+r.width/2-tx,r.top+r.height/2-ty,limit);
 }
 function paintCard(){if(!card||!pointer)return;
  const icon=card.querySelector(':scope > svg,:scope > .account-entry-avatar'),arrow=card.querySelector(':scope > .menu-arrow');
  // Measure both untransformed centres before writing CSS variables.
  const leading=offsetFor(icon,3.5),trailing=offsetFor(arrow,2.5);
  for(const [name,v] of [['icon',leading],['arrow',trailing]]){card.style.setProperty('--pf-'+name+'-x',v.x.toFixed(3)+'px');card.style.setProperty('--pf-'+name+'-y',v.y.toFixed(3)+'px');}
  card.setAttribute('data-pf-hover','');
 }
 function stop(){clearCard();if(frame)cancelMotionFrame(frame);frame=last=0;x={x:0,v:0};y={x:0,v:0};target={x:0,y:0};cover.style.removeProperty('--pf-parallax-x');cover.style.removeProperty('--pf-parallax-y');cover.removeAttribute('data-motion-active');}
 function tick(now){
  frame=0;if(!allowed()){stop();return;}
  if(cardDirty){cardDirty=false;paintCard();}
  const dt=last?(now-last)/1000:1/60;last=now;
  x=springStep(x,target.x,dt,2.1,.8);y=springStep(y,target.y,dt,2.1,.8);
  if(springRest(x,target.x)&&springRest(y,target.y)){x={x:target.x,v:0};y={x:target.y,v:0};paint();last=0;cover.removeAttribute('data-motion-active');return;}
  paint();frame=requestMotionFrame(tick);
 }
 function wake(){if(frame||!allowed())return;cover.setAttribute('data-motion-active','');frame=requestMotionFrame(tick);}
 // Let short icon gestures settle even after a fast pass across rows.
 const gestures=[home,document.querySelector('.mode-cards')];
 for(const surface of gestures)surface?.addEventListener('animationstart',e=>{
  if(e.animationName.startsWith('pf-icon-')&&fine.matches)
   e.target.setAttribute('data-gesture','');
 });
 for(const surface of gestures)for(const event of ['animationend','animationcancel'])surface?.addEventListener(event,e=>{
  if(e.animationName.startsWith('pf-icon-'))e.target.removeAttribute('data-gesture');
 });
 function center(){clearCard();target={x:0,y:0};if(allowed())wake();else stop();}
 home.addEventListener('pointermove',e=>{if((e.pointerType!=='mouse'&&e.pointerId!==touch)||!allowed()||document.querySelector('dialog[open]'))return;const next=e.pointerType==='mouse'?e.target.closest('#home .game-menu>button:enabled,#home .links>button:enabled,#home #account-open:enabled'):null;const entering=next!==card;
  if(entering)clearCard();
  card=next;pointer=next?{x:e.clientX,y:e.clientY}:null;
  // Immediate feedback on entry, then at most one geometry read per frame.
  cardDirty=!!card&&!entering;
  if(entering&&card)paintCard();
  target=pointerTarget(e.clientX,e.clientY,innerWidth,innerHeight);wake();},{passive:true});
 home.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'||!e.isPrimary)return;touch=e.pointerId;if(!allowed()){touch=null;return;}target=pointerTarget(e.clientX,e.clientY,innerWidth,innerHeight);wake();},{passive:true});
 const touchEnd=e=>{if(e.pointerId!==touch)return;touch=null;center();};
 for(const ev of ['pointerup','pointercancel'])window.addEventListener(ev,touchEnd,{capture:true,passive:true});
 home.addEventListener('pointerleave',center,{passive:true});
 home.addEventListener('click',center,true);
 window.addEventListener('blur',stop);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 const refresh=()=>{if(!allowed())stop();};
 motion.addEventListener('change',refresh);fine.addEventListener('change',refresh);
 const observer=new MutationObserver(refresh);
 observer.observe(home,{attributes:true,attributeFilter:['hidden']});
 observer.observe(document.body,{attributes:true,attributeFilter:['class']});observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion-speed']});for(const d of document.querySelectorAll('dialog'))observer.observe(d,{attributes:true,attributeFilter:['open']});
}
