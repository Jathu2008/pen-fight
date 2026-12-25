import {cutIn,scenes,sceneMs} from './cinematic.js';
import {POWER_META} from '../data/powers.js';
// A presentation-only inset for timed reactions and live input. This canvas
// has no handlers, cannot intercept a flick, and never changes simulation time.
let lastKey=null;
export function paintReactionCinematic(event,progress,view){
 const root=document.getElementById('reaction-cinematic'),canvas=document.getElementById('reaction-cinematic-art');
 if(!root||!canvas)return false;
 if(!event||!scenes[event.key]||!(progress>0&&progress<1)||view.reduced||document.hidden||document.body.classList.contains('lobby')){
  if(!root.hidden)root.hidden=true;lastKey=null;return false;
 }
 const c=canvas.getContext('2d');if(!c)return false;
 const key=event.key+':'+event.start+':'+event.player;
 if(lastKey!==key){lastKey=key;document.getElementById('reaction-cinematic-title').textContent=(event.weak?'ECHO · ':'')+(POWER_META[event.key]?.name||event.key).toUpperCase();}
 if(root.hidden)root.hidden=false;
 c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.clearRect(0,0,canvas.width,canvas.height);
 c.fillStyle='#101110';c.fillRect(0,0,canvas.width,canvas.height);
 cutIn(c,event.key,progress*sceneMs,canvas.width,canvas.height,true,event.heads??event.stolen,true,event.weak);
 return true;
}
let match=null,castId=null,compact=false;
export function cinematicMode(state,event,seq,busy,enabled){
 if(match!==state){match=state;castId=null;compact=false;}
 if(!enabled||!event||!seq||seq.anime===null)return 'none';
 const id=event.key+':'+event.start+':'+event.player;
 if(id!==castId){castId=id;compact=!!busy;}
 if(busy)compact=true;
 return compact?'reaction':'foreground';
}
