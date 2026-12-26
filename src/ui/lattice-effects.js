// Shared pure force field. Serialized into the OffscreenCanvas worker as well.
export function latticeEffectTarget(effect,x,y,now,w,h){
 const dx=x-effect.x,dy=y-effect.y,d=Math.hypot(dx,dy),t=Math.max(0,(now-effect.start)/1000);
 if(d<.01)return {x:0,y:0};
 if(effect.kind==='orbit'){
  const radius=Math.min(230,Math.max(140,Math.min(w,h)*.36));
  if(d>=radius)return {x:0,y:0};
  const edge=(1-d/radius)**1.4,entrance=Math.min(1,t/.55);
  const a=t*(1.7+2.4*edge),r=d*(1-.66*edge*entrance);
  return {x:(Math.cos(a)*dx-Math.sin(a)*dy)*r/d*edge*entrance-dx*edge*entrance,y:(Math.sin(a)*dx+Math.cos(a)*dy)*r/d*edge*entrance-dy*edge*entrance};
 }
 if(effect.kind==='shock'||effect.kind==='repel'){
  const repel=effect.kind==='repel',radius=repel?Math.min(760,Math.max(340,Math.hypot(w,h)*.75)):Math.min(470,Math.max(220,Math.min(w,h)*.7));
  if(t>=1.25||d>=radius)return {x:0,y:0};
  const wave=radius*Math.min(1,t/.70),width=repel?radius*.42:radius*.25;
  const pulse=Math.max(0,1-Math.abs(d-wave)/width)**2;
  const force=(repel?125:64)*pulse*(1-d/radius)**.35*Math.min(1,t/.075)*Math.min(1,(1.25-t)/.45);
  return {x:dx/d*force,y:dy/d*force};
 }
 return {x:0,y:0};
}
