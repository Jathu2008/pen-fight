// Default home decorative OffscreenCanvas renderer. No gameplay state or network traffic.
import {latticeEffectTarget} from './lattice-effects.js';
function workerMain(effectTarget){
 let canvas,ctx,w=0,h=0,ink='#b7a6ff',points=[],pointer=null,frame=null,last=0,enabled=false,active=false,dirty=null,revision=0,effect=null;
 const schedule=typeof self.requestAnimationFrame==='function'?fn=>self.requestAnimationFrame(fn):fn=>setTimeout(()=>fn(performance.now()),16);
 const cancel=typeof self.cancelAnimationFrame==='function'?id=>self.cancelAnimationFrame(id):id=>clearTimeout(id);
 function mark(value){if(active===value)return;active=value;self.postMessage({kind:'active',value});}
 function draw(full=false){if(!ctx||!w||!h)return;
  let next=null;for(const p of points){if(!p.dx&&!p.dy)continue;const x=p.x+p.dx,y=p.y+p.dy,b=[Math.min(p.x,x)-5,Math.min(p.y,y)-5,Math.max(p.x,x)+5,Math.max(p.y,y)+5];next=next?[Math.min(next[0],b[0]),Math.min(next[1],b[1]),Math.max(next[2],b[2]),Math.max(next[3],b[3])]:b;}
  const region=full?null:dirty&&next?[Math.min(dirty[0],next[0]),Math.min(dirty[1],next[1]),Math.max(dirty[2],next[2]),Math.max(dirty[3],next[3])]:dirty||next;dirty=next;if(!full&&!region)return;
  if(region){ctx.save();ctx.beginPath();ctx.rect(region[0],region[1],region[2]-region[0],region[3]-region[1]);ctx.clip();}
  ctx.clearRect(0,0,w,h);ctx.fillStyle=ink;ctx.beginPath();for(const p of points){const x=p.x+p.dx,y=p.y+p.dy;if(region&&(x+2<region[0]||x-2>region[2]||y+2<region[1]||y-2>region[3]))continue;ctx.moveTo(x+1.25,y);ctx.arc(x,y,1.25,0,Math.PI*2);}ctx.fill();if(region)ctx.restore();
 }
 function reset(){if(frame!==null)cancel(frame);frame=null;last=0;pointer=null;effect=null;for(const p of points){p.dx=0;p.dy=0;p.vx=0;p.vy=0;}draw(true);mark(false);}
 function tick(now){frame=null;if(!enabled)return reset();const dt=last?Math.min(.05,(now-last)/1000):1/60;last=now;if(effect&&effect.kind!=='orbit'&&now-effect.start>=1250)effect=null;let moving=!!effect;const w0=2*Math.PI*1.9,z=.72,wd=w0*Math.sqrt(1-z*z),decay=Math.exp(-z*w0*dt),c=Math.cos(wd*dt),s=Math.sin(wd*dt);const advance=(x,v,target)=>{const a=x-target,b=(v+z*w0*a)/wd,y=a*c+b*s;return [target+decay*y,decay*(-z*w0*y+wd*(-a*s+b*c))];};
  for(const p of points){let tx=0,ty=0;if(pointer){const dx=p.x-pointer.x,dy=p.y-pointer.y,d=Math.hypot(dx,dy);if(d>.01&&d<150){const f=22*(pointer.strength||1)*(1-d/150)**2;tx=dx/d*f;ty=dy/d*f;}}if(effect){const t=effectTarget(effect,p.x,p.y,now,w,h);tx=t.x;ty=t.y;}if(!tx&&!ty&&!p.dx&&!p.dy&&!p.vx&&!p.vy)continue;[p.dx,p.vx]=advance(p.dx,p.vx,tx);[p.dy,p.vy]=advance(p.dy,p.vy,ty);if(Math.abs(tx-p.dx)+Math.abs(ty-p.dy)>.025||Math.abs(p.vx)+Math.abs(p.vy)>.08)moving=true;else{p.dx=tx;p.dy=ty;p.vx=p.vy=0;}}
  draw();if(moving)frame=schedule(tick);else{last=0;mark(false);}
 }
 function wake(){if(enabled&&frame===null){mark(true);frame=schedule(tick);}}
 self.onmessage=event=>{const m=event.data;
  if(m.kind==='init'){canvas=m.canvas;ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas 2D unavailable');self.postMessage({kind:'ready'});return;}if(!ctx)return;
  if(m.kind==='resize'){w=m.w;h=m.h;ink=m.ink;const scale=m.scale;canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));ctx.setTransform(scale,0,0,scale,0,0);points=[];const step=Math.max(12,Math.sqrt(w*h/3800)*1.12);for(let y=step/2;y<h;y+=step)for(let x=step/2;x<w&&points.length<3800;x+=step)points.push({x,y,dx:0,dy:0,vx:0,vy:0});reset();self.postMessage({kind:'layout',count:points.length,scale,revision:++revision});}
  else if(m.kind==='enable'){enabled=!!m.value;if(!enabled)reset();}
  else if(m.kind==='pointer'){if(!enabled)return;pointer=m.point;if(m.impulse&&pointer){for(const p of points){const dx=p.x-pointer.x,dy=p.y-pointer.y,d=Math.hypot(dx,dy);if(d>.01&&d<150){const f=10*(pointer.strength||1)*(1-d/150)**2;p.dx=dx/d*f;p.dy=dy/d*f;}}draw();}wake();}
  else if(m.kind==='effect'){if(m.effect.kind==='clear'||m.effect.kind==='freeze')reset();else if(enabled){effect={...m.effect,start:performance.now()};pointer=null;wake();}}
  else if(m.kind==='reset')reset();
 };
}
export function installWorkerLattice(canvas,host,installFallback){
 if(!canvas||!host||typeof Worker==='undefined'||typeof canvas.transferControlToOffscreen!=='function')return false;
 let previous=null;let worker,url,transferred=false,failed=false,ready=false,timeout,ro,mo,touch=null,signature='',enabled=null,pendingPoint=null,pointerFrame=0;
 const abort=new AbortController(),signal=abort.signal,motion=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(hover:hover) and (pointer:fine)');
 function fallback(){if(failed)return;failed=true;cancelAnimationFrame(pointerFrame);pointerFrame=0;pendingPoint=null;clearTimeout(timeout);abort.abort();ro?.disconnect();mo?.disconnect();worker?.terminate();if(url)URL.revokeObjectURL(url);
  const replacement=transferred?canvas.cloneNode(false):canvas;
  if(transferred){replacement.removeAttribute('data-lattice-active');replacement.removeAttribute('data-dot-count');replacement.removeAttribute('data-render-scale');canvas.replaceWith(replacement);}
  replacement.dataset.latticeBackend='main';installFallback(replacement);
 }
 function post(message){if(failed)return;try{worker.postMessage(message);}catch{fallback();}}
 const shown=()=>host.isConnected&&host.getClientRects().length>0&&!host.hidden&&document.body.classList.contains('lobby')&&!document.hidden;
 const allowed=()=>shown()&&!document.querySelector('dialog[open]')&&!motion.matches&&!document.body.classList.contains('reduced')&&document.documentElement.dataset.motionSpeed!=='instant'&&document.documentElement.dataset.backgroundIntensity!=='off';
 function refresh(){if(failed||!ready)return;const visible=shown(),next=allowed();if(next!==enabled){enabled=next;post({kind:'enable',value:next});if(!next){touch=null;clearPointer();}}
  if(!visible)return;const r=canvas.getBoundingClientRect(),w=Math.round(r.width),h=Math.round(r.height);if(!w||!h)return;const ink=getComputedStyle(host).getPropertyValue('--action').trim()||'#b7a6ff',scale=Math.min(1.5,devicePixelRatio||1),key=[w,h,ink,scale].join('/');
  if(signature!==key){signature=key;post({kind:'resize',w,h,ink,scale});}
 }
 function clearPointer(){previous=null;if(pointerFrame)cancelAnimationFrame(pointerFrame);pointerFrame=0;pendingPoint=null;}
 function point(e,impulse=false){const r=canvas.getBoundingClientRect();const p={x:e.clientX-r.left,y:e.clientY-r.top};const now=performance.now(),speed=previous?Math.hypot(p.x-previous.x,p.y-previous.y)/Math.max(8,now-previous.t):0;previous={...p,t:now};p.strength=Math.min(1.65,(e.pointerType==='touch'?Math.max(.9,Math.min(1.35,.9+(e.pressure||.5)*.45)):1)+speed*.2);
  if(impulse){clearPointer();post({kind:'pointer',point:p,impulse:true});return;}
  pendingPoint=p;if(!pointerFrame)pointerFrame=requestAnimationFrame(()=>{pointerFrame=0;const next=pendingPoint;pendingPoint=null;if(next&&allowed())post({kind:'pointer',point:next});});
 }
 host.addEventListener('pf-lattice-effect',e=>{if(!ready)return;const m=e.detail,r=canvas.getBoundingClientRect();clearPointer();post({kind:'effect',effect:{kind:m.kind,x:(m.x||0)-r.left,y:(m.y||0)-r.top}});},{signal});
 function release(e){if(e.pointerType==='touch'&&e.pointerId===touch){touch=null;clearPointer();post({kind:'pointer',point:null});}}
 try{url=URL.createObjectURL(new Blob(['('+workerMain.toString()+')('+latticeEffectTarget.toString()+');'],{type:'text/javascript'}));worker=new Worker(url);const offscreen=canvas.transferControlToOffscreen();transferred=true;worker.onerror=fallback;worker.onmessageerror=fallback;worker.onmessage=event=>{const m=event.data;
  if(m.kind==='ready'){ready=true;clearTimeout(timeout);URL.revokeObjectURL(url);url=null;canvas.dataset.latticeBackend='worker';refresh();}
  else if(m.kind==='active')canvas.toggleAttribute('data-lattice-active',m.value);
  else if(m.kind==='layout'){canvas.dataset.dotCount=String(m.count);canvas.dataset.renderScale=String(m.scale);canvas.dataset.layoutRevision=String(m.revision);}
 };worker.postMessage({kind:'init',canvas:offscreen},[offscreen]);timeout=setTimeout(()=>{if(!ready)fallback();},4000);
 ro=new ResizeObserver(refresh);ro.observe(host);mo=new MutationObserver(refresh);mo.observe(host,{attributes:true,attributeFilter:['hidden','class']});mo.observe(document.body,{attributes:true,attributeFilter:['class']});mo.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-palette','data-motion-speed','data-background-intensity']});for(const d of document.querySelectorAll('dialog'))mo.observe(d,{attributes:true,attributeFilter:['open']});
 host.addEventListener('pointerdown',e=>{if(ready&&allowed()&&!host.hasAttribute('data-pf-frost')&&e.pointerType==='touch'&&e.isPrimary&&touch===null){touch=e.pointerId;point(e,true);}},{passive:true,signal});
 host.addEventListener('pointermove',e=>{if(!ready||!allowed()||host.hasAttribute('data-pf-frost'))return;if(e.pointerType==='touch'?e.pointerId===touch:e.pointerType==='mouse'&&fine.matches&&touch===null)point(e);},{passive:true,signal});
 host.addEventListener('pointerleave',e=>{if(e.pointerType==='touch')release(e);else if(touch===null){clearPointer();post({kind:'pointer',point:null});}},{passive:true,signal});
 for(const ev of ['pointerup','pointercancel'])window.addEventListener(ev,release,{capture:true,passive:true,signal});
 window.addEventListener('blur',()=>{touch=null;clearPointer();post({kind:'reset'});},{signal});document.addEventListener('visibilitychange',refresh,{signal});motion.addEventListener('change',refresh,{signal});fine.addEventListener('change',refresh,{signal});return true;
 }catch{if(transferred){fallback();return true;}worker?.terminate();if(url)URL.revokeObjectURL(url);abort.abort();return false;}
}
