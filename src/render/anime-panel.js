import {cutIn,scenes,sceneMs} from './cinematic.js';
import {screenPoint} from './projection.js';
// Fit within the arena's available scene, never the reserved control rail.
export function animePanelLayout(v,w,h,event){
 const avail=Math.min(w,v.sceneWidth||w),floor=Math.min(h,v.sceneHeight||h);
 const dw=(v.vertical?v.DESK_H:v.DESK_W)*v.scale,dh=(v.vertical?v.DESK_W:v.DESK_H)*v.scale*v.tilt;
 const x=v.offsetX,y=v.offsetY;
 if(![avail,floor,dw,dh,x,y].every(Number.isFinite)||dw<=0||dh<=0)return null;
 const gaps=[
  {x:6,y:6,w:avail-12,h:y-12},
  {x:6,y:y+6,w:x-12,h:Math.min(dh-12,floor-y-12)},
  {x:x+dw+6,y:y+6,w:avail-x-dw-12,h:Math.min(dh-12,floor-y-12)}
 ];
 const candidates=gaps.map(r=>{
  const width=Math.min(290,r.w,r.h*1.65);
  return {...r,cardW:width,cardH:width/1.65};
 }).filter(r=>r.cardW>=125).sort((a,b)=>b.cardW-a.cardW);
 if(candidates.length){
  const r=candidates[0];return {x:r.x+(r.w-r.cardW)/2,y:r.y+(r.h-r.cardH)/2,w:r.cardW,h:r.cardH,outside:true};
 }
 // Phones with no spare margin get a limited footprint, behind the gameplay.
 const width=Math.min(224,dw*.56,dh*.28*1.65,avail-12),height=width/1.65;
 if(width<55||height<30)return null;
 const origin=screenPoint(v,event.x,event.y);
 const left=origin.x>dw*.5;
 return {x:Math.max(6,Math.min(avail-width-6,x+(left?5:dw-width-5))),y:Math.max(6,Math.min(floor-height-6,y+5)),w:width,h:height,outside:false};
}
export function paintAnimePanel(c,event,progress,v,busy=false){
 if(!scenes[event.key]||progress===null||progress<=0||progress>=1||v.reduced)return false;
 const d=v.pixelRatio||1;
 const panel=animePanelLayout(v,c.canvas.width/d,c.canvas.height/d,event);
 if(!panel||busy&&!panel.outside)return false;
 c.save();c.setTransform(d,0,0,d,0,0);c.translate(panel.x,panel.y);
 c.beginPath();c.rect(0,0,panel.w,panel.h);c.clip();
 c.globalAlpha*=panel.outside?1:.83;
 cutIn(c,event.key,progress*sceneMs,panel.w,panel.h,v.economy,event.heads??event.stolen,false,event.weak);
 c.restore();return true;
}
