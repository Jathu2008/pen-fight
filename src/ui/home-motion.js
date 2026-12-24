import {springStep,springRest,pointerTarget} from './spring.js';
// One event-driven rAF, only for decorative artwork. Never transform a control,
// canvas, pointer target, or its layout ancestor. No timers or sensor permissions.
export function initHomeMotion(){
 const home=document.getElementById('home'),cover=document.getElementById('cover');
 if(!home||!cover)return;
 const motion=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(hover: hover) and (pointer: fine)');
 let x={x:0,v:0},y={x:0,v:0},target={x:0,y:0},frame=0,last=0;
 function allowed(){return fine.matches&&!motion.matches&&!document.body.classList.contains('reduced')&&!home.hidden&&document.body.classList.contains('lobby')&&!document.hidden;}
 function paint(){cover.style.setProperty('--pf-parallax-x',x.x.toFixed(4));cover.style.setProperty('--pf-parallax-y',y.x.toFixed(4));}
 function stop(){if(frame)cancelAnimationFrame(frame);frame=last=0;x={x:0,v:0};y={x:0,v:0};target={x:0,y:0};cover.style.removeProperty('--pf-parallax-x');cover.style.removeProperty('--pf-parallax-y');cover.removeAttribute('data-motion-active');}
 function tick(now){
  frame=0;if(!allowed()){stop();return;}
  const dt=last?(now-last)/1000:1/60;last=now;
  x=springStep(x,target.x,dt);y=springStep(y,target.y,dt);
  if(springRest(x,target.x)&&springRest(y,target.y)){x={x:target.x,v:0};y={x:target.y,v:0};paint();last=0;cover.removeAttribute('data-motion-active');return;}
  paint();frame=requestAnimationFrame(tick);
 }
 function wake(){if(frame||!allowed())return;cover.setAttribute('data-motion-active','');frame=requestAnimationFrame(tick);}
 function center(){target={x:0,y:0};if(allowed())wake();else stop();}
 home.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||!allowed()||document.querySelector('dialog[open]'))return;target=pointerTarget(e.clientX,e.clientY,innerWidth,innerHeight);wake();},{passive:true});
 home.addEventListener('pointerleave',center,{passive:true});
 home.addEventListener('click',center,true);
 window.addEventListener('blur',stop);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 const refresh=()=>{if(!allowed())stop();};
 motion.addEventListener('change',refresh);fine.addEventListener('change',refresh);
 const observer=new MutationObserver(refresh);
 observer.observe(home,{attributes:true,attributeFilter:['hidden']});
 observer.observe(document.body,{attributes:true,attributeFilter:['class']});
}
