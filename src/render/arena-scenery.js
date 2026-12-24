import { scenery,sceneryKey,motif,envelope } from './power-scenery.js';
import { drawGpuScenery } from './webgl-scenery.js';
import {sceneScenery} from './gpu-scene.js';
import { visible } from '../physics/body.js';
const TAU=Math.PI*2;
const layers=new Map();
// CPU fallback uses the exact same motif, sampled to a small reusable raster.
function cpuLayer(c,w,h,event,t,profile,opacity,low){
 const size=low?40:64,ratio=size/Math.max(w,h),pw=Math.max(1,Math.round(w*ratio)),ph=Math.max(1,Math.round(h*ratio));
 const key=profile[0];
 let layer=layers.get(key);
 if(!layer){layer=c.canvas.ownerDocument.createElement('canvas');if(layers.size>=4)layers.delete(layers.keys().next().value);layers.set(key,layer);}
 if(layer.width!==pw)layer.width=pw;if(layer.height!==ph)layer.height=ph;
 const ctx=layer.getContext('2d'),im=ctx.createImageData(pw,ph),m=Math.min(w,h);
 const rgb=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
 const a=rgb(profile[1]),b=rgb(profile[2]);
 for(let y=0,i=0;y<ph;y++)for(let x=0;x<pw;x++,i+=4){
  const v=motif(key,(x/pw*w-event.x)/m,(y/ph*h-event.y)/m,t,profile[3],profile[4]);
  const edge=Math.max(0,Math.min(1,(v-.52)/.42)),blend=.22+.72*edge;
  for(let k=0;k<3;k++)im.data[i+k]=a[k]+(b[k]-a[k])*blend;
  im.data[i+3]=255*opacity*(.16+.32*edge+.06*(1+v));
 }
 ctx.putImageData(im,0,0);c.drawImage(layer,0,0,w,h);
}
export function paintScenery(c,w,h,event,t,{gpu=false,low=false,busy=false}={}){
 const profile=scenery[sceneryKey(event)];if(!profile||w<=0||h<=0)return;
 const opacity=envelope(t)*(event.weak?.62:1)*(busy?.36:1);
 if(!opacity)return;
 c.save();c.beginPath();c.rect(0,0,w,h);c.clip();
 if(!gpu||!(sceneScenery(c,w,h,event,t,profile,opacity,low)||drawGpuScenery(c,w,h,event,t,profile,opacity,low)))cpuLayer(c,w,h,event,t,profile,opacity,low);
 c.restore();
}
// Persistent accents represent already-public statuses only. Never inspect
// hypnosis, hidden targets, unspent cards, invisible positions or private fields.
// Keep them stationary so they cannot introduce a new animation loop.
export function statusMotifs(p,state){
 if(!visible(p)||p.eliminated)return [];
 const a=[];
 if(p.thunderRounds&&!p.silence)a.push('thunder');
 if(p.shieldRounds||p.echoShield)a.push('shield');
 if(p.sleepRounds)a.push('sleeper');
 if(p.silence)a.push('silencer');
 if(p.anchored||p.anchorTail)a.push('anchor');
 if(p.enraged)a.push('berserker');
 if(p.infinity)a.push('infinity');
 if(p.spirit)a.push('return');
 if(p.paralyzed)a.push('thunderburst');
 if(p.traitSuppression)a.push('erasure');
 if(p.rebirthDebuff)a.push('phoenix');
 if(p.deathPenalty)a.push('timeturner');
 if(p.borrowedImmune===state.round)a.push('borrowed');
 if(p.luckyBreak||p.badLuck)a.push('roulette');
 if(p.afterglow)a.push('shield');
 if(p.encore||p.overdrive||p.charged)a.push('berserker');
 if(p.dimensionVulnerable)a.push('dimension');
 return [...new Set(a)].slice(0,3);
}
export function paintStatusScenery(c,state,view){
 if(view.reduced)return;
 const busy=state.drag?.active||state.edit||['gravity_pick','select_target','redirect','melter_escape'].includes(state.phase);
 c.save();c.beginPath();c.rect(0,0,view.DESK_W,view.DESK_H);c.clip();
 for(const p of state.pens){
  const motifs=statusMotifs(p,state);if(!motifs.length)continue;
  c.save();c.translate(p.x,p.y);c.rotate(p.angle);
  c.globalAlpha*=busy?.35:.7;
  for(const [i,key] of motifs.entries()){
   const profile=scenery[key],r=12+5*i;
   c.strokeStyle=profile[2];c.lineWidth=1.5;
   // Small bracket accents, not circles or bounds that imply a power radius.
   for(const side of [-1,1]){
    c.beginPath();c.moveTo(side*(22+r),-r);c.lineTo(side*(30+r),-r);c.lineTo(side*(30+r),r);c.lineTo(side*(22+r),r);c.stroke();
   }
  }
  c.restore();
 }
 c.restore();
}
