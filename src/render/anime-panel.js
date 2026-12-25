import {cinematicOpacity} from './cast-outcome.js';
import {cutIn,scenes,sceneMs} from './cinematic.js';
import {scenery,sceneryKey} from './power-scenery.js';
import {drawGpuAnime} from './webgl-scenery.js';
import {sceneAnime,sceneNativeAnime} from './gpu-scene.js';
// Restore the original wide central cut-in, within the scene/control bounds.
export function animePanelLayout(v,w,h){
 const width=Math.min(w,v.sceneWidth||w),height=Math.min(h,v.sceneHeight||h);
 if(!Number.isFinite(width+height)||width<60||height<60)return null;
 return {x:0,y:0,w:width,h:height};
}
let source;
export function paintAnimePanel(c,event,progress,v,busy=false){
 if(!scenes[event.key]||progress===null||progress<=0||progress>=1||v.reduced)return false;
 const d=v.pixelRatio||1,panel=animePanelLayout(v,c.canvas.width/d,c.canvas.height/d);
 if(!panel)return false;
 c.save();c.setTransform(d,0,0,d,0,0);
 c.beginPath();c.rect(panel.x,panel.y,panel.w,panel.h);c.clip();
 // A moving board's pens are painted above the cinematic. The same original
 // artwork is still recognizable, without covering live collision feedback.
 c.globalAlpha*=cinematicOpacity(progress,busy);
 const render=(target,w,h)=>cutIn(target,event.key,progress*sceneMs,w,h,v.economy,event.heads??event.stolen,false,event.weak);
 let gpu=false;
 if(v.renderer==='25d'){
  if(sceneNativeAnime(c,panel,render,v.economy,scenery[sceneryKey(event)]?.[2]||'#ffe0ad',progress)){c.restore();return true;}
  const limit=v.economy?512:1024,ratio=Math.min(d,limit/Math.max(panel.w,panel.h));
  const pw=Math.max(1,Math.round(panel.w*ratio)),ph=Math.max(1,Math.round(panel.h*ratio));
  if(!source)source=c.canvas.ownerDocument.createElement('canvas');
  if(source.width!==pw)source.width=pw;if(source.height!==ph)source.height=ph;
  const ctx=source.getContext('2d');
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,pw,ph);
  ctx.setTransform(pw/panel.w,0,0,ph/panel.h,0,0);
  render(ctx,panel.w,panel.h);
  const accent=scenery[sceneryKey(event)]?.[2]||'#ffe0ad';
  gpu=sceneAnime(c,source,panel,accent,progress)||drawGpuAnime(c,source,panel,accent,progress);
  if(!gpu)c.drawImage(source,panel.x,panel.y,panel.w,panel.h);
 }else render(c,panel.w,panel.h);
 c.restore();return true;
}
