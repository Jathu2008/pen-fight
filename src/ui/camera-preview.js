import {$,view,game} from '../runtime.js';
import {fitProjectedDesk,projectionY,screenPoint} from '../render/projection.js';
import {texture} from '../render/desk.js';
import {resizeCanvas} from '../render/viewport.js';
import {displayPen} from '../render/pen-showcase.js';
import {motionDuration} from './kinetic-tokens.js';
import {PEN_TYPES} from '../data/pens.js';

// Small, cached material preview. Animation is restricted to the settings
// canvas, so aiming and authoritative reaction windows remain uninterrupted.
export function initCameraPreview(){
 const cv=$('camera-preview'),zoom=$('camera-zoom'),reset=$('camera-reset');
 if(!cv||!zoom||!reset)return;
 const c=cv.getContext('2d');
 if(!c)return;
 let image=null,key='',frame=0,shownTilt=projectionY(view.renderer,view.elevation);
 const draw=(tilt)=>{
  const surface=game.state?.surface||{kind:'formica',seed:1};
  const w=cv.width,h=cv.height,dw=view.DESK_W,dh=view.DESK_H;
  const nextKey=[surface.kind,surface.seed,dw,dh].join(':');
  if(key!==nextKey){image=texture(surface,240,Math.max(1,Math.round(240*dh/dw)));key=nextKey;}
  const v={...fitProjectedDesk({width:w,height:h,deskW:dw,deskH:dh,tilt,inset:10,bottom:8,zoom:view.cameraZoom}),DESK_H:dh,tilt};
  c.clearRect(0,0,w,h);
  const {offsetX:x,offsetY:y,projectedW:pw,projectedH:ph}=v;
  c.fillStyle='#0004';c.fillRect(x+2,y+5,pw,ph+3);
  c.fillStyle='#64513f';c.fillRect(x,y+5,pw,ph);
  c.save();c.translate(x,y);
  if(v.vertical){c.translate(pw,0);c.scale(pw/dh,ph/dw);c.rotate(Math.PI/2);c.drawImage(image,0,0,dw,dh);}
  else c.drawImage(image,0,0,pw,ph);
  c.restore();c.strokeStyle='#ffffff80';c.strokeRect(x+.5,y+.5,pw-1,ph-1);
  const spec=PEN_TYPES.normal||Object.values(PEN_TYPES)[0];
  if(!spec)return;
  for(const [u,z,yaw] of [[.30,.36,-.25],[.64,.57,.72],[.52,.76,-.8]]){
   const p=screenPoint(v,u*dw,z*dh);
   c.save();c.translate(x+p.x,y+p.y);c.scale(v.scale,v.scale);
   displayPen(c,{spec,tier:'standard',capless:false,colorAccent:'#87c4cb',colorPrimary:'#7299ac'},{yaw:yaw+(v.vertical?Math.PI/2:0),elevation:Math.asin(tilt)*180/Math.PI,small:view.economy});
   c.restore();
  }
 };
 const refresh=()=>{
  cancelAnimationFrame(frame);frame=0;
  const target=projectionY(view.renderer,view.elevation),from=shownTilt;
  if(!cv.getClientRects().length){shownTilt=target;return;}
  const duration=motionDuration(200);
  if(view.reduced||!duration||Math.abs(from-target)<.0001){shownTilt=target;draw(target);return;}
  const start=performance.now();
  const tick=now=>{const u=Math.min(1,(now-start)/duration),e=u*u*(3-2*u);shownTilt=from+(target-from)*e;draw(shownTilt);if(u<1&&cv.getClientRects().length)frame=requestAnimationFrame(tick);else frame=0;};
  frame=requestAnimationFrame(tick);
 };
 try{const z=Number(localStorage.getItem('pf.cameraZoom'));if([.75,.85,.95,1].includes(z))view.cameraZoom=z;}catch{}
 zoom.value=String(view.cameraZoom);
 const applyZoom=z=>{view.cameraZoom=z;zoom.value=String(z);try{localStorage.setItem('pf.cameraZoom',String(z));}catch{}resizeCanvas();refresh();};
 zoom.addEventListener('change',()=>{const z=Number(zoom.value);if([.75,.85,.95,1].includes(z))applyZoom(z);});
 reset.addEventListener('click',()=>{const elevation=$('camera-elevation');elevation.value='60';elevation.dispatchEvent(new Event('change'));applyZoom(1);});
 $('camera-elevation').addEventListener('change',refresh);
 $('renderer').addEventListener('change',refresh);
 for(const id of ['open-config','btn-setup','quality','reduce'])$(id)?.addEventListener(id==='quality'||id==='reduce'?'change':'click',()=>requestAnimationFrame(refresh));
 document.querySelector('[data-section="settings-graphics"]')?.addEventListener('click',()=>requestAnimationFrame(refresh));
 refresh();
}
