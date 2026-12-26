import {profileMotion} from './performance.js';
import {requestMotionFrame,cancelMotionFrame} from './motion-clock.js';
import {motionDuration,timing} from './kinetic-tokens.js';
// Presentation only. Reference: IJSO Jathu_Redesign/smooth-animations.css,
// homepage-effects.js and Our-Team/gooeynav.js. No animation owns application state.
export const EASE=Object.freeze({smooth:'cubic-bezier(.16,1,.3,1)',bounce:'cubic-bezier(.34,1.56,.64,1)',snappy:'cubic-bezier(.22,1,.36,1)',gentle:'cubic-bezier(.25,.46,.45,.94)'});
const reduced=()=>document.documentElement.dataset.motionSpeed==='instant'||document.hidden||document.body.classList.contains('reduced')||matchMedia('(prefers-reduced-motion: reduce)').matches;
const visible=el=>el?.isConnected&&el.getClientRects().length>0;
const tabs=new WeakMap(),motions=new WeakMap(),running=new Set();
let surfaceMotion=null;
function forget(record){running.delete(record);if(motions.get(record.el)===record)motions.delete(record.el);}
export function cancelPresentation(el){if(!el)return;const record=motions.get(el);if(record){record.cancel();forget(record);}}
function track(el,cancel){const record={el,cancel};motions.set(el,record);running.add(record);return record;}
function play(el,frames,options,gsapFrom=null,gsapTo=null){
 cancelPresentation(el);if(reduced()||!visible(el))return;
 const duration=motionDuration(options.duration);if(!duration)return;
 const gsap=globalThis.gsap;
 if(gsap&&gsapFrom&&gsapTo){let tween;const cleanup=()=>{gsap.set(el,{clearProps:'opacity,transform,clipPath'});forget(record);};const record=track(el,()=>{tween?.kill();cleanup();});tween=gsap.fromTo(el,gsapFrom,{...gsapTo,duration:duration/1000,ease:'power3.out',overwrite:'auto',onComplete:cleanup});return;}
 if(!el.animate)return;const a=el.animate(frames,{...options,duration});const record=track(el,()=>a.cancel());a.onfinish=a.oncancel=()=>forget(record);
}
export function animatePreview(el){play(el,[{opacity:.82},{opacity:1}],{duration:timing.hover,easing:EASE.smooth},{opacity:.82},{opacity:1});}
// Give forward navigation a reading direction and return to the originating
// control. Native dialogs still own focus, dismissal and the top layer.
function initScreenMotion(){
 const home=document.getElementById('home'),setup=document.getElementById('overlay-dice');
 const enter=(el,x,y,ms=320)=>{
  if(!visible(el))return;
  play(el,[{opacity:.48,translate:x+'px '+y+'px'},{opacity:1,translate:'0 0'}],{duration:ms,easing:EASE.snappy});
 };
 const dialogs={settings:'open-config','progress-dialog':'progress-open','rooms-dialog':'private-rooms',
  'account-dialog':'account-open',academy:'rules-reference',training:'learn'};
 const modal=new MutationObserver(records=>{
  for(const dialog of new Set(records.map(r=>r.target))){
   const source=document.getElementById(dialogs[dialog.id]);
   if(dialog.open){
    // Small screens use a sheet. On wide screens enter from the menu side.
    const sheet=innerWidth<680;
    profileMotion(dialog.id,550);
    enter(dialog,sheet?0:-18,sheet?24:8);
   }else{
    cancelPresentation(dialog);
    if(visible(source)&&!document.querySelector('dialog[open]'))animatePreview(source);
   }
  }
 });
 for(const id of Object.keys(dialogs)){
  const dialog=document.getElementById(id);
  if(dialog)modal.observe(dialog,{attributes:true,attributeFilter:['open']});
 }
 let screen='home';
 function navigate(){
  const next=!document.body.classList.contains('lobby')?'arena':!home.hidden?'home':
    !setup.classList.contains('hidden')?'setup':'draw';
  if(next===screen)return;
  screen=next;
  profileMotion(next,650);
  if(next==='home')enter(home.querySelector('.home-layout'),-18,0,270);
  if(next==='setup')enter(setup.querySelector('.solo-layout'),24,0);
  if(next==='arena')enter(document.querySelector('.arena-hud'),0,-10,260);
 }
 const observer=new MutationObserver(navigate);
 observer.observe(home,{attributes:true,attributeFilter:['hidden']});
 observer.observe(setup,{attributes:true,attributeFilter:['class']});
 observer.observe(document.body,{attributes:true,attributeFilter:['class']});
}
export function initPresentationMotion(){
 initScreenMotion();
 const mq=matchMedia('(prefers-reduced-motion: reduce)');const stop=()=>{for(const [root,cancel] of metricRuns)if(reduced()||!visible(root))cancel();for(const record of [...running])if(reduced()||!visible(record.el)){record.cancel();forget(record);}if((reduced()||!visible(document.querySelector('#home'))&& !visible(document.querySelector('#overlay-dice')))&&surfaceMotion)surfaceMotion.cancel();if(reduced())for(const el of document.querySelectorAll('.pf-gooey-dot')){for(const a of el.getAnimations())a.cancel();el.remove();}};
 document.addEventListener('visibilitychange',stop);mq.addEventListener('change',stop);
 const observer=new MutationObserver(stop);observer.observe(document.body,{attributes:true,attributeFilter:['class']});observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion-speed']});const grid=document.getElementById('solo-grid');if(grid)observer.observe(grid,{attributes:true,attributeFilter:['data-step']});const home=document.getElementById('home');if(home)observer.observe(home,{attributes:true,attributeFilter:['hidden']});const overlay=document.getElementById('overlay-dice');if(overlay)observer.observe(overlay,{attributes:true,attributeFilter:['class']});
}
function gooeyLayer(nav,info){if(info.layer?.isConnected)return info.layer;const layer=document.createElement('span');layer.className='pf-gooey-layer';layer.setAttribute('aria-hidden','true');const blob=document.createElement('span');blob.className='pf-gooey-blob';layer.append(blob);nav.append(layer);info.layer=layer;nav.setAttribute('data-gooey-ready','');return layer;}
function gooeyBurst(layer,selected){
 for(const p of layer.querySelectorAll('.pf-gooey-dot'))p.remove();
 if(reduced()||!layer.animate||document.body.classList.contains('economy-ui')){layer.removeAttribute('data-burst');return;}
 layer.setAttribute('data-burst','');const x=selected.offsetLeft+selected.offsetWidth/2,y=selected.offsetTop+selected.offsetHeight/2;
 for(let i=0;i<6;i++){const p=document.createElement('span');p.className='pf-gooey-dot';p.style.left=x+'px';p.style.top=y+'px';const size=7+(i%4)*2;p.style.width=p.style.height=size+'px';layer.append(p);const angle=i*Math.PI*2/6,rx=selected.offsetWidth*.32+5+(i%3)*4,ry=selected.offsetHeight*.38;const dx=Math.cos(angle)*rx,dy=Math.sin(angle)*ry;
 const anim=p.animate([{transform:'translate(-50%,-50%) translate('+dx+'px,'+dy+'px) scale(.8)',opacity:0},{transform:'translate(-50%,-50%) translate('+dx*.55+'px,'+dy*.55+'px) scale(1.15)',opacity:1,offset:.24},{transform:'translate(-50%,-50%) scale(.35)',opacity:1}],{duration:motionDuration(320+(i%3)*40),easing:EASE.smooth});anim.onfinish=anim.oncancel=()=>{p.remove();if(!layer.querySelector('.pf-gooey-dot'))layer.removeAttribute('data-burst');};}
}
let surface=null;
export function syncSlidingTab(nav){
 if(!nav)return;
 let info=tabs.get(nav);
 if(!info){info={frame:0};tabs.set(nav,info);}
 const update=()=>{
  info.frame=0;if(!visible(nav)){nav.removeAttribute('data-sliding-ready');return;}
  const selected=nav.querySelector('button[aria-selected=true],button[aria-pressed=true]');
  if(!selected||!selected.offsetWidth){nav.removeAttribute('data-sliding-ready');return;}
  nav.style.setProperty('--pf-tab-x',selected.offsetLeft+'px');
  nav.style.setProperty('--pf-tab-y',selected.offsetTop+'px');
  nav.style.setProperty('--pf-tab-w',selected.offsetWidth+'px');
  nav.style.setProperty('--pf-tab-h',selected.offsetHeight+'px');
  nav.setAttribute('data-sliding-ready','');const layer=gooeyLayer(nav,info);if(info.selected&&info.selected!==selected)gooeyBurst(layer,selected);info.selected=selected;
 };
 if(info.frame)cancelMotionFrame(info.frame);
 update();info.frame=requestMotionFrame(update);
}
export function observeSlidingTab(nav){
 if(!nav)return ()=>{};
 const resize=new ResizeObserver(()=>syncSlidingTab(nav));resize.observe(nav);
 syncSlidingTab(nav);
 return ()=>{resize.disconnect();const info=tabs.get(nav);if(info?.frame)cancelMotionFrame(info.frame);info?.layer?.remove();nav.removeAttribute('data-gooey-ready');tabs.delete(nav);};
}
export function directionalEnter(el,direction=1){
 if(!el)return;const x=direction<0?-8:8;
 // Match setup remains a short functional panel transition, never a cinematic.
 play(el,[{opacity:.84,transform:'translateX('+x+'px)'},{opacity:1,transform:'none'}],{duration:300,easing:EASE.smooth},{opacity:.84,x},{opacity:1,x:0});
}
export function staggerCards(cards){
 for(const [i,el] of [...cards].entries()){
  play(el,[{opacity:.78,translate:'0 6px'},{opacity:1,translate:'0 0'}],{duration:300,delay:Math.min(i*35,140),easing:EASE.smooth,fill:'backwards'});
 }
}
export function captureSurface(el){
 if(reduced()||!visible(el))return null;const r=el.getBoundingClientRect(),s=getComputedStyle(el);
 return {x:r.x,y:r.y,w:r.width,h:r.height,color:s.backgroundColor==='rgba(0, 0, 0, 0)'?'var(--action)':s.backgroundColor,radius:s.borderRadius};
}
export function connectSurface(from,to){
 if(surfaceMotion){surfaceMotion.cancel();surfaceMotion=null;}if(surface){surface.remove();surface=null;}
 const end=captureSurface(to);if(!from||!end||reduced()||!Element.prototype.animate||from.w<=0||from.h<=0||end.w<=0||end.h<=0)return;
 // A shared decorative surface, not a page snapshot. Navigation is synchronous.
 const node=document.createElement('div');node.className='pf-navigation-surface';node.setAttribute('aria-hidden','true');
 Object.assign(node.style,{left:end.x+'px',top:end.y+'px',width:end.w+'px',height:end.h+'px',background:from.color,borderRadius:end.radius});
 document.body.append(node);surface=node;
 const anim=node.animate([{opacity:.22,transform:'translate('+(from.x-end.x)+'px,'+(from.y-end.y)+'px) scale('+from.w/end.w+','+from.h/end.h+')',borderRadius:from.radius},{opacity:0,transform:'none',borderRadius:end.radius}],{duration:motionDuration(400),easing:EASE.smooth});
 surfaceMotion=anim;const clean=()=>{node.remove();if(surface===node){surface=null;surfaceMotion=null;}};anim.onfinish=anim.oncancel=clean;
}
const metricRuns=new Map();
function stopMetrics(root){metricRuns.get(root)?.();}
export function animateMetrics(root){
 if(!root)return;stopMetrics(root);
 const items=[...root.querySelectorAll('[data-pf-count]')].map(el=>({el,value:Number(el.dataset.pfCount),final:el.textContent})).filter(x=>Number.isSafeInteger(x.value)&&x.value>0);
 if(reduced()||!items.length)return;
 // Keep the semantic final value accessible; only displayed counters interpolate.
 for(const item of items)item.el.setAttribute('aria-label',item.final);
 const begin=performance.now(),duration=Math.max(1,motionDuration(850));let lastPaint=-Infinity,frame=0;
 const stop=()=>{if(frame)cancelMotionFrame(frame);frame=0;for(const item of items)item.el.textContent=item.final;metricRuns.delete(root);};metricRuns.set(root,stop);
 function tick(now){
  frame=0;if(reduced()||!visible(root)){stop();return;}
  const t=Math.min(1,Math.max(0,(now-begin)/duration)),u=1-Math.pow(1-t,3);
  if(t===1||now-lastPaint>=32){lastPaint=now;for(const item of items){const value=t===1?item.final:Math.round(item.value*u).toLocaleString();if(item.el.textContent!==value)item.el.textContent=value;}}
  if(t<1)frame=requestMotionFrame(tick);else stop();
 }
 frame=requestMotionFrame(tick);
}
export function markBar(bar){bar.classList.add('pf-animated-meter');return bar;}
