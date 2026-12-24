// Presentation only. Reference: IJSO Jathu_Redesign/smooth-animations.css,
// homepage-effects.js and Our-Team/gooeynav.js. No animation owns application state.
export const EASE=Object.freeze({smooth:'cubic-bezier(.16,1,.3,1)',bounce:'cubic-bezier(.34,1.56,.64,1)',snappy:'cubic-bezier(.22,1,.36,1)',gentle:'cubic-bezier(.25,.46,.45,.94)'});
const reduced=()=>document.hidden||document.body.classList.contains('reduced')||matchMedia('(prefers-reduced-motion: reduce)').matches;
const visible=el=>el?.isConnected&&el.getClientRects().length>0;
const tabs=new WeakMap(),motions=new WeakMap();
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
  nav.setAttribute('data-sliding-ready','');
 };
 if(info.frame)cancelAnimationFrame(info.frame);
 update();info.frame=requestAnimationFrame(update);
}
export function observeSlidingTab(nav){
 if(!nav)return ()=>{};
 const resize=new ResizeObserver(()=>syncSlidingTab(nav));resize.observe(nav);
 syncSlidingTab(nav);
 return ()=>{resize.disconnect();const info=tabs.get(nav);if(info?.frame)cancelAnimationFrame(info.frame);tabs.delete(nav);};
}
export function directionalEnter(el,direction=1){
 if(!el)return;
 motions.get(el)?.cancel();
 if(reduced()||!visible(el)||!el.animate)return;
 const anim=el.animate([{opacity:.55,translate:(direction<0?-8:8)+'px 0'},{opacity:1,translate:'0 0'}],{duration:260,easing:EASE.smooth});
 motions.set(el,anim);
}
export function staggerCards(cards){
 for(const [i,el] of [...cards].entries()){
  motions.get(el)?.cancel();
  if(reduced()||!visible(el)||!el.animate)continue;
  // Only the six currently shown cards are animated; cap total delay at 240ms.
  const anim=el.animate([{opacity:.4,translate:'0 6px'},{opacity:1,translate:'0 0'}],{duration:280,delay:Math.min(i*48,240),easing:EASE.smooth,fill:'backwards'});
  motions.set(el,anim);
 }
}
export function captureSurface(el){
 if(reduced()||!visible(el))return null;const r=el.getBoundingClientRect(),s=getComputedStyle(el);
 return {x:r.x,y:r.y,w:r.width,h:r.height,color:s.backgroundColor==='rgba(0, 0, 0, 0)'?'var(--action)':s.backgroundColor,radius:s.borderRadius};
}
export function connectSurface(from,to){
 if(surface){surface.remove();surface=null;}
 const end=captureSurface(to);if(!from||!end||reduced()||!Element.prototype.animate||from.w<=0||from.h<=0||end.w<=0||end.h<=0)return;
 // A shared decorative surface, not a page snapshot. Navigation is synchronous.
 const node=document.createElement('div');node.className='pf-navigation-surface';node.setAttribute('aria-hidden','true');
 Object.assign(node.style,{left:end.x+'px',top:end.y+'px',width:end.w+'px',height:end.h+'px',background:from.color,borderRadius:end.radius});
 document.body.append(node);surface=node;
 const anim=node.animate([{opacity:.22,transform:'translate('+(from.x-end.x)+'px,'+(from.y-end.y)+'px) scale('+from.w/end.w+','+from.h/end.h+')',borderRadius:from.radius},{opacity:0,transform:'none',borderRadius:end.radius}],{duration:380,easing:EASE.smooth});
 const clean=()=>{node.remove();if(surface===node)surface=null;};anim.onfinish=anim.oncancel=clean;
}
export function animateMetrics(root){
 if(!root)return;
 const items=[...root.querySelectorAll('[data-pf-count]')].map(el=>({el,value:Number(el.dataset.pfCount),final:el.textContent})).filter(x=>Number.isSafeInteger(x.value)&&x.value>0);
 if(reduced()||!items.length)return;
 // Keep the semantic final value accessible; only displayed counters interpolate.
 for(const item of items)item.el.setAttribute('aria-label',item.final);
 const begin=performance.now(),duration=700;
 function tick(now){
  if(reduced()||!visible(root)){for(const item of items)item.el.textContent=item.final;return;}
  const t=Math.min(1,Math.max(0,(now-begin)/duration)),u=1-Math.pow(1-t,3);
  for(const item of items)item.el.textContent=t===1?item.final:Math.round(item.value*u).toLocaleString();
  if(t<1)requestAnimationFrame(tick);
 }
 requestAnimationFrame(tick);
}
export function markBar(bar){bar.classList.add('pf-animated-meter');return bar;}
