// Explicit opt-in local diagnostics. No analytics, remote writes, idle rAF or dependency.
export const perfEnabled=typeof location!=='undefined'&&new URLSearchParams(location.search).get('perf')==='1';
const CAP=180,frames=[],draw=[],work=[],long=[],stages=new Map();
export function recordStage(name,ms){if(!perfEnabled)return;if(!stages.has(name))stages.set(name,[]);add(stages.get(name),ms);}
const add=(a,n)=>{if(Number.isFinite(n)&&n>=0){a.push(n);if(a.length>CAP)a.shift();}};
const stats=a=>{if(!a.length)return null;const sorted=[...a].sort((a,b)=>a-b);return {count:a.length,p50:+sorted[Math.floor((a.length-1)*.5)].toFixed(2),p95:+sorted[Math.ceil(a.length*.95)-1].toFixed(2),max:+sorted.at(-1).toFixed(2),over33:a.filter(x=>x>33.4).length};};
let overlay,last=0,observer;
// Only diagnostic sessions sample short animation windows. A background tab,
// interrupted screen or reset ends the window instead of counting idle time.
const screens=new Map();
let pendingFrame=0,backend=null;
export function recordBackend(renderer){backend=renderer;}
function stopSample(){cancelAnimationFrame(pendingFrame);pendingFrame=0;}
export function profileMotion(name,duration=1000){
 if(!perfEnabled||document.hidden)return;
 stopSample();
 if(!screens.has(name))screens.set(name,[]);
 const samples=screens.get(name);
 let previous,start;
 const tick=now=>{
  pendingFrame=0;
  if(document.hidden)return;
  start??=now;
  if(previous!==undefined)add(samples,now-previous);
  previous=now;
  if(now-start<duration)pendingFrame=requestAnimationFrame(tick);
 };
 pendingFrame=requestAnimationFrame(tick);
}
function diagnostics(){
 const dialog=document.createElement('dialog');
 dialog.id='perf-report';dialog.setAttribute('aria-labelledby','perf-heading');
 dialog.innerHTML='<h2 id="perf-heading">Animation report</h2><p>Frame intervals in milliseconds. Smaller is smoother. This report stays on this device.</p><textarea aria-label="Report data" readonly></textarea><div><button type="button">Copy report</button><button type="button">Reset</button><button type="button">Close</button></div>';
 document.body.append(dialog);
 const data=dialog.querySelector('textarea'),[copy,reset,close]=dialog.querySelectorAll('button');
 const refresh=()=>{
  const {frame,renderCPU,workCPU,longTasks,stages,animations}=perfSnapshot();
  data.value=JSON.stringify({build:document.querySelector('meta[name="pf-build"]')?.content,
   viewport:[innerWidth,innerHeight],pixelRatio:devicePixelRatio,rendererSetting:document.getElementById('renderer')?.value,
   lastArenaRenderer:backend,
   economy:document.body.classList.contains('economy-ui'),motion:document.documentElement.dataset.motionSpeed,
   animations,frame,renderCPU,workCPU,longTasks,stages},null,2);
  copy.textContent='Copy report';
 };
 overlay.onclick=()=>{refresh();dialog.showModal();};
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(data.value);copy.textContent='Copied';}
  catch{data.focus();data.select();copy.textContent='Text selected';}
 };
 close.onclick=()=>dialog.close();
 reset.onclick=()=>{globalThis.PentemonPerformance.reset();refresh();};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopSample();});
}
export function perfSnapshot(){return {animations:Object.fromEntries([...screens].map(([name,samples])=>[name,stats(samples)])),presentation:{hidden:document.hidden,activeAnimations:document.getAnimations?.().filter(a=>a.playState==='running').length??null},frame:stats(frames),renderCPU:stats(draw),workCPU:stats(work),longTasks:stats(long),stages:Object.fromEntries([...stages].map(([k,a])=>[k,stats(a)])),network:document.getElementById('network-status')?.hidden?null:document.getElementById('network-status')?.textContent||null};}
export function recordFrame(elapsed,renderMs,totalMs){
 if(!perfEnabled)return;
 if(elapsed>0)add(frames,elapsed);if(renderMs!==null)add(draw,renderMs);add(work,totalMs);
 const now=performance.now();if(!overlay||now-last<500)return;last=now;
 const frame=stats(frames);
 overlay.textContent=frame?'Report · '+frame.p95+' ms':'Report';
}
export function initPerformance(){
 if(!perfEnabled)return;
 overlay=document.createElement('button');overlay.id='pf-perf';overlay.type='button';
 overlay.setAttribute('aria-label','Open animation report');overlay.setAttribute('aria-haspopup','dialog');
 overlay.textContent='Report';document.body.append(overlay);diagnostics();
 if(typeof PerformanceObserver!=='undefined'&&PerformanceObserver.supportedEntryTypes?.includes('longtask')){observer=new PerformanceObserver(list=>{for(const entry of list.getEntries())add(long,entry.duration);});observer.observe({type:'longtask',buffered:false});}
 globalThis.PentemonPerformance=Object.freeze({snapshot:perfSnapshot,reset(){stopSample();screens.clear();backend=null;overlay.textContent='Report';for(const a of [frames,draw,work,long])a.length=0;stages.clear();}});
}
