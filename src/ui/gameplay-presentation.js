import {motionDuration} from './kinetic-tokens.js';
const seen=new WeakMap(),live=new Set();
const allowed=()=>!document.hidden&&!document.body.classList.contains('lobby')&&!document.body.classList.contains('reduced')&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&motionDuration(100)>0;
function pulse(el,frames,ms){if(!el||!allowed()||!el.animate)return;seen.get(el)?.cancel();const a=el.animate(frames,{duration:motionDuration(ms),easing:'cubic-bezier(.22,1,.36,1)'});seen.set(el,a);live.add(a);a.onfinish=a.oncancel=()=>live.delete(a);}
let lastState=null,lastTurn=null,lastRound=null,lastMode=null;
export function presentHUD(state,island,dock){
 if(state!==lastState){lastState=state;lastTurn=lastRound=lastMode=null;}
 const turn=state.turn+':'+state.turnSerial+':'+island.dataset.state,round=state.round,mode=dock.dataset.mode;
 if(lastTurn!==turn){lastTurn=turn;pulse(island.querySelector('.turn-signal'),[{opacity:.45,scale:.72},{opacity:1,scale:1}],240);}
 if(lastRound!==round){if(lastRound!==null){for(const id of ['round-badge','round-badge-sm'])pulse(document.getElementById(id),[{opacity:.35,translate:'0 4px'},{opacity:1,translate:'0 0'}],400);}lastRound=round;}
 if(lastMode!==mode){lastMode=mode;if(mode!=='waiting')pulse(dock.querySelector('.dock-heading'),[{opacity:.45},{opacity:1}],180);}
}
export function presentNotice(el,kind){pulse(el,[{opacity:.45,translate:'0 -4px'},{opacity:1,translate:'0 0'}],kind==='knockout'?250:kind==='round'?380:160);}

if(typeof document!=='undefined'){document.addEventListener('visibilitychange',()=>{if(document.hidden)for(const a of live)a.cancel();});}
