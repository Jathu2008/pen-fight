import { $, game, view } from '../runtime.js';
import { prepareDesk } from '../render/desk.js';

// A static, complete surface preview at the physical desk ratio. No live arena or
// simulated pens, no stretched textures, and no changes to friction or gameplay.
function showDeskInfo(){
 document.body.classList.add('lobby');$('learn').disabled=false;
 const s=game.state.surface,canvas=$('desk-sample');
 $('venue').value=s.kind;
 if($('desk-friction'))$('desk-friction').textContent=s.grip+' · μ '+s.mu.toFixed(3).replace(/0$/,'');
 $('btn-roll-dice').textContent='Start match →';
 canvas.setAttribute('aria-label',s.name||$('venue').selectedOptions[0]?.textContent||'Desk surface');
 prepareDesk();const tex=view.cache;
 const width=view.economy?640:960,height=Math.round(width*tex.height/tex.width);
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
 const c=canvas.getContext('2d');c.setTransform(1,0,0,1,0,0);c.imageSmoothingQuality=view.economy?'low':'high';c.clearRect(0,0,width,height);c.drawImage(tex,0,0,width,height);
}
export {showDeskInfo};
