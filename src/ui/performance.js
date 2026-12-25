// Explicit opt-in local diagnostics. No analytics, remote writes, idle rAF or dependency.
export const perfEnabled=typeof location!=='undefined'&&new URLSearchParams(location.search).get('perf')==='1';
const CAP=180,frames=[],draw=[],work=[],long=[],stages=new Map();
export function recordStage(name,ms){if(!perfEnabled)return;if(!stages.has(name))stages.set(name,[]);add(stages.get(name),ms);}
const add=(a,n)=>{if(Number.isFinite(n)&&n>=0){a.push(n);if(a.length>CAP)a.shift();}};
const stats=a=>{if(!a.length)return null;const sorted=[...a].sort((a,b)=>a-b);return {count:a.length,p50:+sorted[Math.floor((a.length-1)*.5)].toFixed(2),p95:+sorted[Math.ceil(a.length*.95)-1].toFixed(2),max:+sorted.at(-1).toFixed(2),over33:a.filter(x=>x>33.4).length};};
let overlay,last=0,observer;
export function perfSnapshot(){return {presentation:{hidden:document.hidden,activeAnimations:document.getAnimations?.().filter(a=>a.playState==='running').length??null},frame:stats(frames),renderCPU:stats(draw),workCPU:stats(work),longTasks:stats(long),stages:Object.fromEntries([...stages].map(([k,a])=>[k,stats(a)])),network:document.getElementById('network-status')?.hidden?null:document.getElementById('network-status')?.textContent||null};}
export function recordFrame(elapsed,renderMs,totalMs){
 if(!perfEnabled)return;
 if(elapsed>0)add(frames,elapsed);if(renderMs!==null)add(draw,renderMs);add(work,totalMs);
 const now=performance.now();if(!overlay||now-last<500)return;last=now;
 const data=perfSnapshot(),fmt=x=>x==null?'—':x.toFixed(1)+' ms';
 overlay.textContent='Frame p95 '+fmt(data.frame?.p95)+'\nRender CPU p95 '+fmt(data.renderCPU?.p95)+'\nFrame work p95 '+fmt(data.workCPU?.p95)+'\n>33 ms '+(data.frame?.over33??0)+' / '+(data.frame?.count??0)+'\n'+(data.network||'Local');
}
export function initPerformance(){
 if(!perfEnabled)return;
 overlay=document.createElement('output');overlay.id='pf-perf';overlay.setAttribute('aria-label','Local performance diagnostics');overlay.textContent='Performance diagnostics: awaiting active frames';document.body.append(overlay);
 if(typeof PerformanceObserver!=='undefined'&&PerformanceObserver.supportedEntryTypes?.includes('longtask')){observer=new PerformanceObserver(list=>{for(const entry of list.getEntries())add(long,entry.duration);});observer.observe({type:'longtask',buffered:false});}
 globalThis.PentemonPerformance=Object.freeze({snapshot:perfSnapshot,reset(){for(const a of [frames,draw,work,long])a.length=0;stages.clear();}});
}
