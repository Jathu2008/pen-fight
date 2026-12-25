import { $, game, view, config } from '../runtime.js';
import { prepareDesk } from '../render/desk.js';
import {displayPen} from '../render/pen-showcase.js';
import {PEN_TYPES} from '../data/pens.js';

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
 if($('desk-preview-pens')?.getAttribute('aria-pressed')==='true'){
 const count=Math.max(2,Math.min(12,Number($('solo-seats')?.value)||8)),models=Object.values(PEN_TYPES),scale=width/view.DESK_W;
 for(let i=0;i<count;i++){const a=2*Math.PI*i/count,p={spec:i===0?PEN_TYPES[config.p1Pen]||models[0]:models[i%models.length],tier:i===0?config.looks[1]?.tier||'standard':'standard',capless:false,colorPrimary:$('solo-mode')?.value.startsWith('team-')?['#86b77c','#7b9ec9','#d39b70','#b79bcf','#71b5b3','#d6c36b'][Math.floor(i/2)]:i===0?'#86b77c':'#87938b',colorAccent:'#e1e8dd'};c.save();c.translate(width*(.5+.32*Math.cos(a)),height*(.5+.31*Math.sin(a)));c.scale(scale,scale);displayPen(c,p,{yaw:a+.4,elevation:90,small:true});c.restore();}
 }
 canvas.setAttribute('aria-label',(s.name||'Desk')+($('desk-preview-pens')?.getAttribute('aria-pressed')==='true'?' · sample pen layout':''));
}
export {showDeskInfo};
