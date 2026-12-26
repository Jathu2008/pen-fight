import {symbol} from './symbols.js';
import {requestMotionFrame,cancelMotionFrame} from './motion-clock.js';
import {springFrame,springRest} from './spring.js';
import {motionDuration} from './kinetic-tokens.js';
import {installWorkerLattice} from './lattice-worker.js';
import {latticeEffectTarget} from './lattice-effects.js';
// Decorative only. No gameplay state, storage, network requests or input interception.
const reducedQuery=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const mouseQuery=globalThis.matchMedia?.('(hover:hover) and (pointer:fine)');
const motion=()=>document.documentElement.dataset.motionSpeed!=='instant'&&!document.hidden&&!document.body.classList.contains('reduced')&&!reducedQuery?.matches;
const mouse=()=>!!mouseQuery?.matches;
export function latticeTarget(dx,dy,radius=150,max=22){
 const d=Math.hypot(dx,dy);if(d<.01||d>=radius)return {x:0,y:0};
 const force=max*(1-d/radius)**2;return {x:dx/d*force,y:dy/d*force};
}
export function dotLayout(w,h,spacing,cap){
 const step=Math.max(spacing,Math.sqrt(w*h/Math.max(1,cap))*1.12);
 const points=[];for(let y=step/2;y<h;y+=step)for(let x=step/2;x<w;x+=step){if(points.length>=cap)return points;points.push({x,y});}return points;
}
function installLattice(canvas,host,options={}){
 if(!canvas||!host)return;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 const spacing=options.spacing||21,cap=options.cap||2400,radius=options.radius||150,max=options.max||22,dotRadius=options.dotRadius||1.55;
 let points=[],width=0,height=0,pointer=null,touchId=null,frame=0,last=0,ink='#7e69af',rect=null,dpr=1,slowFrames=0,dirty=null,disturbed=false,repaintPending=false,previous=null,effect=null;
 const shown=()=>host.isConnected&&host.getClientRects().length>0&&(!options.enabled||options.enabled())&&!document.hidden&&(!document.querySelector('dialog[open]')||host.matches('dialog[open]'));
 function paint(full=true){
  if(!width||!height)return;
  // Restore only the previous and current disturbed regions. At rest, repaint once
  // to guarantee the exact original grid. Dot density is independent of quality.
  let next=null;
  if(!full)for(const p of points){if(!p.sx.x&&!p.sy.x)continue;const x=p.x+p.sx.x,y=p.y+p.sy.x,margin=dotRadius+3;const b=[Math.min(p.x,x)-margin,Math.min(p.y,y)-margin,Math.max(p.x,x)+margin,Math.max(p.y,y)+margin];next=next?[Math.min(next[0],b[0]),Math.min(next[1],b[1]),Math.max(next[2],b[2]),Math.max(next[3],b[3])]:b;}
  let region=full?null:dirty&&next?[Math.min(dirty[0],next[0]),Math.min(dirty[1],next[1]),Math.max(dirty[2],next[2]),Math.max(dirty[3],next[3])]:dirty||next;
  dirty=full?null:next;
  if(!full&&!region)return;
  if(region){const [l,t,r,b]=region;region=[Math.max(0,Math.floor(l)),Math.max(0,Math.floor(t)),Math.min(width,Math.ceil(r)),Math.min(height,Math.ceil(b))];ctx.save();ctx.beginPath();ctx.rect(region[0],region[1],region[2]-region[0],region[3]-region[1]);ctx.clip();}
  ctx.clearRect(0,0,width,height);ctx.fillStyle=ink;
  ctx.beginPath();for(const p of points){const x=p.x+p.sx.x,y=p.y+p.sy.x;if(region&&(x+dotRadius<region[0]||x-dotRadius>region[2]||y+dotRadius<region[1]||y-dotRadius>region[3]))continue;ctx.moveTo(x+dotRadius,y);ctx.arc(x,y,dotRadius,0,Math.PI*2);}ctx.fill();
  if(region)ctx.restore();
 }
 function setResolution(value){dpr=value;canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);canvas.dataset.renderScale=String(dpr);}
 function reset(){
  if(frame)cancelMotionFrame(frame);frame=last=0;pointer=null;touchId=null;previous=null;effect=null;
  if(disturbed){for(const p of points){p.sx.x=p.sx.v=p.sy.x=p.sy.v=0;}disturbed=false;repaintPending=true;}
  canvas.removeAttribute('data-lattice-active');
  if(repaintPending&&shown()){paint();repaintPending=false;}
 }
 function resize(){
  if(!shown()){reset();return;}
  rect=canvas.getBoundingClientRect();const w=Math.round(rect.width),h=Math.round(rect.height);
  if(!w||!h)return;
  const nextInk=getComputedStyle(host).getPropertyValue('--action').trim()||'#7e69af';
  if(w===width&&h===height&&ink===nextInk){if(repaintPending){paint();repaintPending=false;}return;}
  reset();width=w;height=h;ink=nextInk;setResolution(Math.min(1.5,devicePixelRatio||1));slowFrames=0;
  points=dotLayout(w,h,spacing,cap).map(p=>({...p,sx:{x:0,v:0},sy:{x:0,v:0}}));canvas.dataset.dotCount=String(points.length);paint();repaintPending=false;
 }
 function tick(now){
  frame=0;if(!shown()||!motion()||document.documentElement.dataset.backgroundIntensity==='off'){reset();return;}
  const started=performance.now(),dt=last?Math.min(.1,(now-last)/1000):1/60;last=now;if(effect&&effect.kind!=='orbit'&&now-effect.start>=1250)effect=null;let moving=!!effect;const advance=springFrame(dt,1.9,.78);
  for(const p of points){
   const dx=pointer?p.x-pointer.x:0,dy=pointer?p.y-pointer.y:0,near=pointer&&dx*dx+dy*dy<radius*radius;
   if(!effect&&!near&&p.sx.x===0&&p.sx.v===0&&p.sy.x===0&&p.sy.v===0)continue;
   const target=effect?latticeEffectTarget(effect,p.x,p.y,now,width,height):near?latticeTarget(dx,dy,radius,max*(pointer?.strength||1)):{x:0,y:0};
   if(springRest(p.sx,target.x)&&springRest(p.sy,target.y)){p.sx.x=target.x;p.sx.v=0;p.sy.x=target.y;p.sy.v=0;continue;}
   p.sx=advance(p.sx,target.x);p.sy=advance(p.sy,target.y);moving=true;
  }
  paint(!moving);if(moving){slowFrames=performance.now()-started>7?slowFrames+1:Math.max(0,slowFrames-1);if(slowFrames>=5&&dpr>1){setResolution(1);paint();slowFrames=0;}frame=requestMotionFrame(tick);}else{last=0;canvas.removeAttribute('data-lattice-active');}
 }
 function wake(){if(!frame&&shown()&&motion()&&!host.hasAttribute('data-pf-frost')&&document.documentElement.dataset.backgroundIntensity!=='off'){canvas.setAttribute('data-lattice-active','');frame=requestMotionFrame(tick);}}

 // Home-only secret fields share this renderer and never affect the simulation.
 if(options.home)host.addEventListener('pf-lattice-effect',e=>{const m=e.detail;if(m.kind==='clear'||m.kind==='freeze'){reset();return;}if(!shown()||!motion()||host.hasAttribute('data-pf-frost'))return;const r=canvas.getBoundingClientRect();effect={kind:m.kind,x:m.x-r.left,y:m.y-r.top,start:performance.now()};pointer=null;disturbed=true;wake();});
 // Touch interaction is passive: no pointer capture, preventDefault, or touch-action override.
 // Native scrolling and buttons retain priority, and pointercancel springs the grid home.
 function locate(e){rect=canvas.getBoundingClientRect();const x=e.clientX-rect.left,y=e.clientY-rect.top,now=performance.now(),speed=previous?Math.hypot(x-previous.x,y-previous.y)/Math.max(8,now-previous.t):0;previous={x,y,t:now};pointer={x,y,strength:Math.min(1.65,(e.pointerType==='touch'?Math.max(.9,Math.min(1.35,.9+(e.pressure||.5)*.45)):1)+speed*.2)};disturbed=true;}
 host.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch'||!e.isPrimary||touchId!==null||!motion()||!shown()||host.hasAttribute('data-pf-frost')||document.documentElement.dataset.backgroundIntensity==='off')return;
  touchId=e.pointerId;locate(e);
  // A quick tap must visibly repel dots even if release precedes the next frame.
  const advance=springFrame(1/25,2.7,.78);for(const p of points){const dx=p.x-pointer.x,dy=p.y-pointer.y;if(dx*dx+dy*dy>=radius*radius)continue;const t=latticeTarget(dx,dy,radius,max*(pointer?.strength||1));p.sx=advance(p.sx,t.x);p.sy=advance(p.sy,t.y);}
  paint(false);wake();
 },{passive:true});
 host.addEventListener('pointermove',e=>{
  if(!motion()||!shown()||host.hasAttribute('data-pf-frost')||document.documentElement.dataset.backgroundIntensity==='off')return;
  if(e.pointerType==='touch'){if(e.pointerId!==touchId)return;}
  else if(e.pointerType!=='mouse'||!mouse()||touchId!==null)return;
  locate(e);wake();
 },{passive:true});
 function release(e){if(e.pointerType==='touch'&&e.pointerId===touchId){touchId=null;pointer=null;wake();}}
 window.addEventListener('pointerup',release,{passive:true,capture:true});
 window.addEventListener('pointercancel',release,{passive:true,capture:true});
 host.addEventListener('pointerleave',e=>{if(e.pointerType==='touch'){release(e);return;}if(touchId===null){pointer=null;wake();}},{passive:true});
 const refresh=()=>{if(!shown()||!motion()||document.documentElement.dataset.backgroundIntensity==='off')reset();resize();};
 const ro=new ResizeObserver(resize);ro.observe(host);
 const mo=new MutationObserver(refresh);mo.observe(host,{attributes:true,attributeFilter:['hidden','open','data-mode','data-sandbox']});
 mo.observe(document.body,{attributes:true,attributeFilter:['class']});mo.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-palette','data-background-intensity','data-motion-speed']});for(const d of document.querySelectorAll('dialog'))mo.observe(d,{attributes:true,attributeFilter:['open']});
 reducedQuery?.addEventListener('change',refresh);mouseQuery?.addEventListener('change',refresh);
 window.addEventListener('blur',reset);document.addEventListener('visibilitychange',refresh);resize();
}
export function installSandboxPicker(dialog){
 if(dialog.querySelector('.pf-picker-lattice'))return;
 const c=document.createElement('canvas');c.className='pf-picker-lattice pf-lattice';c.setAttribute('aria-hidden','true');dialog.prepend(c);
 installLattice(c,dialog,{spacing:18,cap:640,radius:105,max:14,dotRadius:1.25,enabled:()=>dialog.open&&dialog.dataset.sandbox==='true'});
}
export function initDecorativeFX(){
 const home=document.getElementById('home'),homeCanvas=document.getElementById('pf-home-lattice');
 const installHome=c=>{c.dataset.latticeBackend='main';installLattice(c,home,{spacing:12,cap:3800,dotRadius:1.25,home:true,enabled:()=>document.body.classList.contains('lobby')&&!home.hidden});};
 if(new URLSearchParams(location.search).get('lattice-worker')==='0'||!installWorkerLattice(homeCanvas,home,installHome))installHome(homeCanvas);
 installLattice(document.getElementById('pf-sandbox-lattice'),document.getElementById('practice-tools'),{spacing:17,cap:360,radius:92,max:12,dotRadius:1.25,enabled:()=>document.getElementById('practice-tools').dataset.mode==='experiment'});
 // Delegated cursor highlight. At most one selection card is active at a time.
 let target=null,point=null,frame=0;
 const clear=()=>{if(frame)cancelMotionFrame(frame);frame=0;if(target){target.removeAttribute('data-pf-select-glow');target.style.removeProperty('--pf-glow-x');target.style.removeProperty('--pf-glow-y');}target=null;point=null;};
 document.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||!motion()||!mouse()){clear();return;}
  const el=e.target.closest?.('#choice-dialog[open] .choice-item,#overlay-dice:not(.hidden) .difficulty-cards button,#practice-tools:not([hidden]) .choice-trigger');
  if(el!==target){clear();target=el;}if(!el)return;point={x:e.clientX,y:e.clientY};
  if(!frame)frame=requestMotionFrame(()=>{frame=0;if(!target||!target.isConnected||!motion())return clear();const r=target.getBoundingClientRect();target.style.setProperty('--pf-glow-x',point.x-r.left+'px');target.style.setProperty('--pf-glow-y',point.y-r.top+'px');target.setAttribute('data-pf-select-glow','');});
 },{passive:true});
 document.addEventListener('pointerout',e=>{if(target&&target.contains(e.target)&&!target.contains(e.relatedTarget))clear();},{passive:true});
 document.addEventListener('visibilitychange',clear);window.addEventListener('blur',clear);
 reducedQuery?.addEventListener('change',clear);
 const result=document.getElementById('overlay-result');
 if(result)new MutationObserver(()=>{if(result.classList.contains('hidden'))clearBursts();else if(result.dataset.unlockPending==='true'){delete result.dataset.unlockPending;converge(document.getElementById('result-progression'));}}).observe(result,{attributes:true,attributeFilter:['class','data-unlock-pending']});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clearBursts();});reducedQuery?.addEventListener('change',()=>{if(!motion())clearBursts();});const burstObserver=new MutationObserver(()=>{if(!motion())clearBursts();});burstObserver.observe(document.body,{attributes:true,attributeFilter:['class']});burstObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion-speed']});
}
export function bootStage(value,message){const label=document.getElementById('boot-stage');if(label)label.textContent=message;const pending=document.getElementById('pf-startup-message');if(pending)pending.textContent=message;}
export function endBoot(){
 // Readiness is informational only: it cannot terminate the fixed-duration intro.
 document.documentElement.dataset.appReady='true';const stage=document.getElementById('boot-stage');if(stage)stage.textContent='Entering Pentémon';document.dispatchEvent(new Event('pf-app-ready'));
}
const bursts=new Set();
function clearBursts(){for(const layer of bursts){for(const a of layer.getAnimations({subtree:true}))a.cancel();layer.remove();}bursts.clear();}
export function converge(host){
 if(!host||!motion()||!host.animate||!host.getClientRects().length)return;
 clearBursts();
 const layer=document.createElement('span');layer.className='pf-unlock-burst';layer.setAttribute('aria-hidden','true');host.append(layer);bursts.add(layer);
 const rarity=host.closest('#overlay-result')?.dataset.unlockRarity||'standard',base=rarity==='mythic'?27:rarity==='epic'?21:15,count=document.body.classList.contains('economy-ui')?Math.ceil(base/2):base;
 const colors=rarity==='mythic'?['#fff3b0','#e3ab51','var(--action)']:rarity==='epic'?['#c4a8ff','var(--action)','#e3ab51']:['var(--action)','#e3ab51','var(--m3-on-secondary-container)'];
 for(let i=0;i<count;i++){
  const p=document.createElement('span');p.className='pf-unlock-particle';p.style.background=colors[i%colors.length];layer.append(p);
  const angle=i*2*Math.PI/count,rx=32+(i%3)*22,ry=18+(i%3)*10,x=Math.cos(angle)*rx,y=Math.sin(angle)*ry;
  const anim=p.animate([{transform:'translate('+x+'px,'+y+'px) scale(.35)',opacity:0},{transform:'translate('+x*.48+'px,'+y*.48+'px) scale(1)',opacity:.9,offset:.34},{transform:'translate(0,0) scale(.15)',opacity:0}],{duration:motionDuration(1100+(i%3)*100),easing:'cubic-bezier(.16,1,.3,1)'});
  anim.onfinish=()=>{p.remove();if(!layer.childElementCount){layer.remove();bursts.delete(layer);}};
 }
}
export function setResultUnlocks(labels,levelUp=false){
 const result=document.getElementById('overlay-result'),host=document.getElementById('result-progression');
 if(!result||!host||!labels.length)return;
 const note=document.createElement('span');note.className='pf-unlock-note';note.setAttribute('aria-label','New rewards');for(const label of labels){const item=document.createElement('span');item.className='pf-reward-item';item.append(symbol('medal'),label);note.append(item);}host.append(note);
 result.dataset.levelUp=String(!!levelUp);result.dataset.unlockRarity=labels.some(s=>/\bMythic\b/.test(s))?'mythic':labels.some(s=>/\bEpic\b/.test(s))?'epic':'standard';result.dataset.unlockPending='true';
}
export function clearResultUnlocks(){
 clearBursts();
 const result=document.getElementById('overlay-result');if(result){delete result.dataset.levelUp;delete result.dataset.unlockPending;delete result.dataset.unlockRarity;}
}
