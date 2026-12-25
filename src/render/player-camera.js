// Presentation-only player camera. Coordinates and world dimensions are never mutated.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const available=p=>p&&!p.eliminated&&!p.invisibleTurns&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const widePhases=new Set(['dice_roll','placement','returning','relocate','collab_move','select_target','gravity_pick','melter_escape','redirect','match_over','replay']);
export function cameraSubject(s,lastSeat){
 if(!s||s.practice||s.edit||widePhases.has(s.phase))return null;
 const humans=s.pens.filter(p=>available(p)&&!p.isCPU);
 if(!humans.length)return null;
 const turn=humans.find(p=>p.player===s.turn);
 const subject=turn||humans.find(p=>p.player===lastSeat)||humans[0];
 const active=turn&&s.controlledPlayer?s.pens.find(p=>p.player===s.controlledPlayer&&available(p)):null;
 // Keep the actually controlled pen visible during a borrowed turn.
 return {subject:active||subject,seat:subject.player,other:s.phase==='moving'?s.pens.find(p=>p.player===s.turn&&p.player!==(active||subject).player&&available(p)):null};
}
export function overviewPose(fit){return {zoom:1,x:fit.deskW/2,y:fit.deskH/2};}
export function targetPlayerPose(fit,base,subject,other=null){
 const maxZoom=fit.portrait?1.65:1.85;
 const w=Math.max(1,fit.width-fit.right-2*fit.inset),h=Math.max(1,fit.height-fit.top-fit.bottom-2*fit.inset);
 let x=subject.x,y=subject.y,zoom=maxZoom;
 if(other){
  const dx=other.x-x,dy=other.y-y;
  const px=Math.abs(base.vertical?dy:dx)*base.scale,py=Math.abs(base.vertical?dx:dy)*base.scale*fit.tilt;
  // Leave room around both barrels for contact, travel and nearby edges.
  const margin=Math.max(72,Math.min(w,h)*.24);
  zoom=clamp(Math.min(maxZoom,w/Math.max(1,px+margin),h/Math.max(1,py+margin)),1,maxZoom);
  x+=dx*.34;y+=dy*.34;
  // Preserve a user-biased center only as far as both subjects fit. The
  // available world span differs by axis under a rotated, tilted projection.
  const scale=base.scale*zoom;
  const halfX=(base.vertical?h/fit.tilt:w)/(2*scale);
  const halfY=(base.vertical?w:h/fit.tilt)/(2*scale);
  const safeCenter=(wanted,a,b,half)=>{
   const lo=Math.max(a,b)-half,hi=Math.min(a,b)+half;
   return lo<=hi?clamp(wanted,lo,hi):(a+b)/2;
  };
  x=safeCenter(x,subject.x,other.x,halfX);
  y=safeCenter(y,subject.y,other.y,halfY);
 }
 return {zoom,x:clamp(x,0,fit.deskW),y:clamp(y,0,fit.deskH)};
}
export function projectPlayerFrame(fit,base,pose){
 const zoom=clamp(pose.zoom,1,1.85);
 if(zoom<1.00001)return {...base};
 const scale=base.scale*zoom,vertical=base.vertical;
 const dw=(vertical?fit.deskH:fit.deskW)*scale,dh=(vertical?fit.deskW:fit.deskH)*scale*fit.tilt;
 const left=fit.inset,right=fit.width-fit.right-fit.inset,top=fit.top+fit.inset,bottom=fit.height-fit.bottom-fit.inset;
 const px=(vertical?fit.deskH-pose.y:pose.x)*scale,py=(vertical?pose.x:pose.y)*scale*fit.tilt;
 // At a boundary, show a small strip of surroundings so the player can
 // still see the edge and drag outward. Never drift into empty scenery.
 const axis=(start,end,size,anchor)=>{
  const space=Math.max(1,end-start),middle=(start+end)/2;
  const margin=Math.min(48,space*.10)*(zoom-1)/.85;
  if(size<=space)return middle-size/2;
  return clamp(middle-anchor,end-size-margin,start+margin);
 };
 return {...base,scale,offsetX:axis(left,right,dw,px),offsetY:axis(top,bottom,dh,py),projectedW:dw,projectedH:dh};
}
export function smoothPlayerPose(p,target,dt,instant=false){
 if(instant)return {...target};
 const a=1-Math.exp(-Math.max(0,Math.min(dt,100))/115);
 const next={zoom:p.zoom+(target.zoom-p.zoom)*a,x:p.x+(target.x-p.x)*a,y:p.y+(target.y-p.y)*a};
 if(Math.abs(next.zoom-target.zoom)<.003&&Math.hypot(next.x-target.x,next.y-target.y)<1.2)return {...target};
 return next;
}
