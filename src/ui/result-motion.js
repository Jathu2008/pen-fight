import {profileMotion} from './performance.js';
import {requestMotionFrame,cancelMotionFrame} from './motion-clock.js';
import {motionDuration} from './kinetic-tokens.js';
export const rewardProgress=(elapsed,duration)=>duration<=0?1:1-Math.pow(1-Math.max(0,Math.min(1,elapsed/duration)),3);
let stopCurrent=()=>{};
const allowed=()=>!document.hidden&&!document.body.classList.contains('reduced')&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&motionDuration(100)>0;
export function presentResult(root,state){
 stopCurrent();if(!root||root.classList.contains('hidden')||!allowed())return;
 profileMotion('results',1600);
 const animations=[],reward=root.querySelector('#result-progression'),source=reward?.dataset.rewardText,match=source?.match(/^XP: \+(\d+)/);
 let frame=0,visual=null,original=null,observer=null;const query=matchMedia('(prefers-reduced-motion: reduce)');const visible=()=>root.isConnected&&!root.classList.contains('hidden')&&allowed();
 const cleanup=()=>{if(frame)cancelMotionFrame(frame);frame=0;for(const a of animations)a.cancel();observer?.disconnect();document.removeEventListener('visibilitychange',check);query.removeEventListener('change',check);if(visual&&original&&visual.isConnected)visual.textContent=original;stopCurrent=()=>{};};
 const check=()=>{if(!visible())cleanup();};stopCurrent=cleanup;document.addEventListener('visibilitychange',check);query.addEventListener('change',check);observer=new MutationObserver(check);observer.observe(root,{attributes:true,attributeFilter:['class']});observer.observe(document.body,{attributes:true,attributeFilter:['class']});observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion-speed']});
 for(const [i,node] of [...root.querySelectorAll('#result-summary>div')].entries()){const a=node.animate?.([{opacity:.4,translate:'0 5px'},{opacity:1,translate:'0 0'}],{duration:motionDuration(260),delay:motionDuration(i*65),fill:'backwards',easing:'ease-out'});if(a)animations.push(a);}
 if(!reward?.hidden&&match&&Number(match[1])>0&&reward.firstChild?.nodeType===Node.TEXT_NODE){
  const node=reward.firstChild,start=node.textContent.indexOf(match[0]);if(start>=0){const after=node.splitText(start+match[0].length),old=node.splitText(start);visual=document.createElement('span');visual.className='pf-result-xp';original=match[0];visual.textContent=original;visual.setAttribute('aria-label',original);old.replaceWith(visual);const begin=performance.now(),duration=motionDuration(720),value=Number(match[1]);const tick=now=>{frame=0;if(!visible())return cleanup();const u=rewardProgress(now-begin,duration);visual.textContent=u===1?original:'XP: +'+Math.round(value*u);if(u<1)frame=requestMotionFrame(tick);};frame=requestMotionFrame(tick);}
 }
};
