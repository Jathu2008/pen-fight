// Main menu only. Passive gestures; no account, gameplay or network mutations.
export function seasonalState(date){
 const m=date.getMonth()+1,d=date.getDate();
 return {season:m===12&&d>=22&&d<=28?'snow':(m===12&&d===31)||(m===1&&d<=2)?'new-year':m===10&&d>=25?'halloween':'',april:m===4&&d===1};
}
export function initHomeEasterEggs(home){
 const title=home.querySelector('#wordmark'),art=home.querySelector('.home-art'),avatar=home.querySelector('.account-entry-avatar');
 const motion=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(hover:hover) and (pointer:fine)');
 const layer=document.createElement('div');layer.className='pf-secret-layer';layer.setAttribute('aria-hidden','true');
 const seasonal=document.createElement('div');seasonal.className='pf-season-particles';
 const frost=document.createElement('div');frost.className='pf-secret-frost';
 const core=document.createElement('div');core.className='pf-secret-core';layer.append(seasonal,frost,core);home.prepend(layer);
 let idle=0,holdTimer=0,hoverTimer=0,dayTimer=0,fieldTimer=0,press=null,hovering=false,focused=true,enabled=false,seasonKey='',clicks=0,lastClick=0,melt=null;
 const shown=()=>!home.hidden&&home.getClientRects().length>0&&document.body.classList.contains('lobby')&&!document.hidden;
 const allowed=()=>shown()&&focused&&!document.querySelector('dialog[open]')&&!motion.matches&&!document.body.classList.contains('reduced')&&document.documentElement.dataset.motionSpeed!=='instant'&&document.documentElement.dataset.backgroundIntensity!=='off';
 const emit=(kind,p={})=>home.dispatchEvent(new CustomEvent('pf-lattice-effect',{detail:{kind,x:p.x,y:p.y}}));
 const empty=el=>!!el&&home.contains(el)&&!el.closest('.word,.home-art,.game-menu,.home-footer,button,a,input,select,textarea,[role=button],dialog');
 function thaw(){if(home.hasAttribute('data-pf-frost')){home.removeAttribute('data-pf-frost');emit('clear');}}
 function armIdle(){clearTimeout(idle);idle=0;thaw();if(!allowed()||press)return;idle=setTimeout(()=>{idle=0;if(!allowed()||press)return;home.setAttribute('data-pf-frost','');emit('freeze');},10000);}
 function clearField(reset=true){clearTimeout(fieldTimer);fieldTimer=0;home.removeAttribute('data-pf-anomaly');home.removeAttribute('data-pf-polarity');if(reset)emit('clear');}
 function clearPress(shock=false){clearTimeout(holdTimer);holdTimer=0;if(!press)return;const p=press;press=null;if(p.active){clearField(false);if(shock&&allowed()){emit('shock',p);home.setAttribute('data-pf-anomaly','shock');fieldTimer=setTimeout(()=>clearField(false),1250);}else clearField();}armIdle();}
 function clearMelt(){if(!melt)return;const m=melt;melt=null;for(const a of m.animations)a.cancel();m.overlay.remove();home.removeAttribute('data-pf-avatar-melt');}
 function meltAvatar(){
  if(!allowed()||!hovering||!avatar?.getClientRects().length)return;
  const source=avatar.querySelector('img:not([hidden])')||avatar.querySelector('svg');if(!source)return;
  clearMelt();const overlay=document.createElement('span');overlay.className='pf-avatar-droplets';overlay.setAttribute('aria-hidden','true');avatar.append(overlay);
  const animations=[];melt={overlay,animations};home.setAttribute('data-pf-avatar-melt','');
  animations.push(source.animate([{opacity:1,transform:'scale(1)'},{opacity:.12,transform:'translateY(4px) scale(1.08,.64)',offset:.32},{opacity:0,transform:'translateY(6px) scale(.9,.38)',offset:.57},{opacity:1,transform:'scale(1)'}],{duration:2000,easing:'cubic-bezier(.25,.7,.25,1)'}));
  for(let i=0;i<7;i++){
   const drop=document.createElement('span');drop.className='pf-avatar-drop';const copy=source.cloneNode(true);copy.removeAttribute('id');copy.removeAttribute('hidden');drop.append(copy);overlay.append(drop);
   const x=(i-3)*3.6,y=8+(i%3)*5;drop.style.left=(11+i*12)+'%';drop.style.top=(22+(i%3)*11)+'%';
   animations.push(drop.animate([{opacity:0,transform:'translate(-50%,0) scale(.5)'},{opacity:.95,transform:'translate(-50%,2px) scale(1)',offset:.25},{opacity:.8,transform:'translate(calc(-50% + '+x+'px),'+y+'px) scale(.8,1.3)',offset:.57},{opacity:0,transform:'translate(calc(-50% + '+x+'px),'+(y+8)+'px) scale(.2)'}],{duration:1500+i*65,easing:'cubic-bezier(.3,.7,.4,1)'}));
  }
  animations[0].onfinish=clearMelt;
 }
 function leaveAvatar(){clearTimeout(hoverTimer);hoverTimer=0;hovering=false;clearMelt();armIdle();}
 function updateSeason(){
  clearTimeout(dayTimer);dayTimer=0;const now=new Date(),state=seasonalState(now),label=state.april?'Pencilmon':'Pentemon';
  if(title&&title.textContent!==label)title.textContent=label;
  home.toggleAttribute('data-pf-april',state.april);
  const key=allowed()?state.season:'';
  if(key!==seasonKey){seasonKey=key;seasonal.replaceChildren();if(key){home.dataset.pfSeason=key;const count=key==='snow'?24:key==='new-year'?14:12;for(let i=0;i<count;i++){const p=document.createElement('i');p.style.setProperty('--x',((i*53.73+11)%96+2)+'%');p.style.setProperty('--y',((i*37.51+5)%94+3)+'%');p.style.setProperty('--size',(key==='snow'?1.6+i%4*.7:2+i%3)+'px');p.style.setProperty('--duration',(key==='snow'?9+i%7:key==='new-year'?4+i%6:8+i%7)+'s');p.style.setProperty('--delay',-(i*1.73%11)+'s');p.style.setProperty('--drift',((i%2?1:-1)*(12+i%6*7))+'px');seasonal.append(p);}}else delete home.dataset.pfSeason;}
  if(shown()){const next=new Date(now);next.setHours(24,0,0,0);dayTimer=setTimeout(updateSeason,Math.max(100,next-now+50));}
 }
 function refresh(){const next=allowed();if(!next){clearTimeout(idle);idle=0;clearTimeout(hoverTimer);hoverTimer=0;hovering=false;clearPress();clearField();clearMelt();thaw();clicks=0;}else if(!enabled)armIdle();enabled=next;updateSeason();}
 home.addEventListener('pointerdown',e=>{if(!allowed())return;armIdle();if(!e.isPrimary||e.button!==0||!empty(e.target)||press)return;clearField();press={id:e.pointerId,x:e.clientX,y:e.clientY,active:false};clearTimeout(idle);idle=0;holdTimer=setTimeout(()=>{holdTimer=0;if(!press||!allowed())return;press.active=true;const r=home.getBoundingClientRect();core.style.left=(press.x-r.left+home.scrollLeft)+'px';core.style.top=(press.y-r.top+home.scrollTop)+'px';home.setAttribute('data-pf-anomaly','orbit');emit('orbit',press);},7000);},{capture:true,passive:true});
 home.addEventListener('pointermove',e=>{if(!allowed())return;if(press&&e.pointerId===press.id&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>12)clearPress(false);if(!press)armIdle();},{capture:true,passive:true});
 window.addEventListener('pointerup',e=>{if(press&&e.pointerId===press.id)clearPress(true);},{capture:true,passive:true});
 window.addEventListener('pointercancel',e=>{if(press&&e.pointerId===press.id)clearPress(false);},{capture:true,passive:true});
 home.addEventListener('pointerleave',()=>{if(press)clearPress(false);},{passive:true});
 home.addEventListener('scroll',()=>{if(press)clearPress(false);armIdle();},{passive:true});
 home.addEventListener('keydown',armIdle,{capture:true,passive:true});home.addEventListener('focusin',armIdle);
 avatar?.addEventListener('pointerenter',e=>{if(e.pointerType!=='mouse'||!fine.matches||!allowed())return;hovering=true;armIdle();clearTimeout(hoverTimer);hoverTimer=setTimeout(()=>{hoverTimer=0;meltAvatar();},10000);},{passive:true});
 avatar?.addEventListener('pointerleave',leaveAvatar,{passive:true});
 home.addEventListener('click',e=>{
  if(!allowed())return;armIdle();if(!art?.contains(e.target)){clicks=0;return;}const now=performance.now();clicks=now-lastClick>2500?1:clicks+1;lastClick=now;
  if(clicks!==10)return;clicks=0;clearField();const r=art.getBoundingClientRect();home.setAttribute('data-pf-polarity','');emit('repel',{x:r.left+r.width/2,y:r.top+r.height/2});fieldTimer=setTimeout(()=>clearField(false),1250);
 },{passive:true});
 const observer=new MutationObserver(refresh);observer.observe(home,{attributes:true,attributeFilter:['hidden','class']});observer.observe(document.body,{attributes:true,attributeFilter:['class']});observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion-speed','data-background-intensity','data-theme']});for(const dialog of document.querySelectorAll('dialog'))observer.observe(dialog,{attributes:true,attributeFilter:['open']});
 window.addEventListener('blur',()=>{focused=false;refresh();});window.addEventListener('focus',()=>{focused=true;refresh();});document.addEventListener('visibilitychange',refresh);motion.addEventListener('change',refresh);fine.addEventListener('change',()=>{if(!fine.matches)leaveAvatar();});
 refresh();
}
