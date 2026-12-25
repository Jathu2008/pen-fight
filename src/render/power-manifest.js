import {outcomeCaption} from './cast-outcome.js';
import {scenery,sceneryKey} from './power-scenery.js';
import {manifestationFamily,spatialPoint} from './power-sequence.js';
import {drawGpuManifest} from './webgl-scenery.js';
import {sceneManifest} from './gpu-scene.js';
import {POWER_META} from '../data/powers.js';
import {screenAnchor} from './projection.js';
// Spatial particles project from world x/y/z. Their decorative extent is not a hit radius.
export function paintManifest(c,event,t,view){
 const profile=scenery[sceneryKey(event)];if(!profile||t<=0||t>=1)return;
 const alpha=Math.sin(Math.PI*t)*(event.weak?.58:1),count=view.economy?36:72;
 if(view.renderer==='25d'&&(sceneManifest(c,view.DESK_W,view.DESK_H,event,t,profile,alpha,view,count)||drawGpuManifest(c,view.DESK_W,view.DESK_H,event,t,profile,alpha,view,count)))return;
 const height=view.renderer==='2d'?0:Math.sqrt(Math.max(0,1-view.tilt*view.tilt))/view.tilt;
 c.save();c.globalAlpha*=alpha;c.fillStyle=profile[2];
 for(let i=0;i<count;i++){
  const [dx,dy,z]=spatialPoint(i,count,t,profile[0]),x=event.x+dx-(view.vertical?z*height:0),y=event.y+dy-(view.vertical?0:z*height);
  const r=2.5+(i%3)*1.5;
  c.beginPath();c.moveTo(x-r,y);c.lineTo(x,y-r*1.6);c.lineTo(x+r,y);c.lineTo(x,y+r*1.6);c.closePath();c.fill();
 }
 c.restore();
}
// Compact caption instead of the old opaque full-arena panel. Always above
// the desk and never over a selected target, controls or an ongoing flick.
export function paintPowerTitle(c,event,age,view){
 const profile=scenery[sceneryKey(event)];if(!profile)return;
 const name=sceneryKey(event)==='cataclysm'?'CATACLYSM':POWER_META[event.key]?.name||event.key;
 const caption=event.drawKeys?.length?event.drawKeys.map(k=>POWER_META[k]?.name||'Weak power').join(' + '):outcomeCaption(event);
 const text=(event.weak?'Echo · '+name:name)+(caption?' · '+caption:'');
 const enter=Math.min(1,Math.max(0,age/150)),leave=Math.min(1,Math.max(0,(920-age)/180));const a=enter*enter*(3-2*enter)*leave;if(a<=0)return;
 c.save();const d=view.pixelRatio;c.setTransform(d,0,0,d,0,0);
 const w=view.sceneWidth||c.canvas.width/d;
 const x=w*.5,y=Math.max(15,Math.min((view.sceneHeight||c.canvas.height/d)-18,view.offsetY-17));
 c.globalAlpha*=a;c.font='750 12px "Mona Sans",system-ui';c.textAlign='center';c.textBaseline='middle';
 const width=Math.min(w-14,c.measureText(text).width+30);
 if(width>0){c.beginPath();c.roundRect(x-width/2,y-12,width,24,5);c.fillStyle='#101110';c.fill();c.strokeStyle=profile[2];c.lineWidth=1;c.stroke();c.fillStyle='#fff';c.fillText(text,x,y,width-12);}
 c.restore();
}
