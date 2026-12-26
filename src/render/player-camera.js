// Presentation-only player camera. Coordinates and world dimensions are never mutated.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const available=p=>p&&!p.eliminated&&!p.invisibleTurns&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const widePhases=new Set(['dice_roll','placement','returning','relocate','collab_move','select_target','gravity_pick','melter_escape','redirect','match_over','replay']);
export function canFollow(s){
 return !!s && (!s.practice||s.experiment) && !s.tutorial && !s.edit && !s.shifts &&
  !s.melter && !s.redirect && !widePhases.has(s.phase);
}
export function cameraSubject(s){
 if(!canFollow(s))return null;
 // Multiplayer clips may already contain the next turn's authoritative state.
 const seat=s.cameraSeat??s.shift?.p.player??s.controlledPlayer??s.turn;
 const subject=s.pens.find(p=>p.player===seat);
 return available(subject)?{subject,seat}:null;
}
const zoomLimit=3.25;
export function overviewPose(fit){return {zoom:1,x:fit.deskW/2,y:fit.deskH/2};}
export function targetPlayerPose(fit,base,subject,other=null){
 // A regulation pen is 145 world units. Aim for a similar apparent barrel
 // length on different phone shapes without crowding a compact endgame.
 const mobile=fit.portrait||fit.width<=960||fit.height<430;
 const desired=fit.height<340?91:112;
 const apparent=145*base.scale*Math.sqrt(fit.tilt);
 const maxZoom=mobile?clamp(desired/apparent,1.55,zoomLimit):1.85;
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
 const zoom=clamp(pose.zoom,1,zoomLimit);
 if(zoom<1.00001)return {...base};
 const scale=base.scale*zoom,vertical=base.vertical;
 const dw=(vertical?fit.deskH:fit.deskW)*scale,dh=(vertical?fit.deskW:fit.deskH)*scale*fit.tilt;
 const left=fit.inset,right=fit.width-fit.right-fit.inset,top=fit.top+fit.inset,bottom=fit.height-fit.bottom-fit.inset;
 const px=(vertical?fit.deskH-pose.y:pose.x)*scale,py=(vertical?pose.x:pose.y)*scale*fit.tilt;
 // At a boundary, show a small strip of surroundings so the player can
 // still see the edge and drag outward. Never drift into empty scenery.
 const axis=(start,end,size,anchor)=>{
  const space=Math.max(1,end-start),middle=(start+end)/2;
  const margin=Math.min(84,space*.22,Math.max(0,size-space)*.45);
  if(size<=space)return middle-size/2;
  return clamp(middle-anchor,end-size-margin,start+margin);
 };
 return {...base,scale,offsetX:axis(left,right,dw,px),offsetY:axis(top,bottom,dh,py),projectedW:dw,projectedH:dh};
}
// Interpolate the final projected framing, including edge clamping. Offsets are
// relative to the overview so a zoom-out returns exactly to the fitted table.
export function framePose(base,frame){
 return {zoom:frame.scale/base.scale,x:(frame.offsetX-base.offsetX)/base.scale,
  y:(frame.offsetY-base.offsetY)/base.scale};
}
export function poseFrame(base,pose){
 return {...base,scale:base.scale*pose.zoom,offsetX:base.offsetX+pose.x*base.scale,
  offsetY:base.offsetY+pose.y*base.scale,projectedW:base.projectedW*pose.zoom,
  projectedH:base.projectedH*pose.zoom};
}

// Exact critically damped spring. Retain velocity through retargeting and
// bound each component to avoid overshoot when the user reverses mid-zoom.
export function smoothPlayerPose(p,target,dt,instant=false,velocity={},tau=58){
 const next={};
 const time=clamp(dt,0,64),decay=Math.exp(-time/tau);
 for(const key of ['zoom','x','y']){
  const gap=p[key]-target[key],speed=velocity[key]||0;
  const slope=speed+gap/tau;
  const remaining=(gap+slope*time)*decay;
  if(instant||gap*remaining<=0||Math.abs(remaining)<(key==='zoom'?.0001:.1)){
   next[key]=target[key];velocity[key]=0;
  }else{
   next[key]=target[key]+remaining;
   velocity[key]=(speed-slope*time/tau)*decay;
  }
 }
 return next;
}

// Estimate motion from the displayed positions, including network interpolation.
// Short look-ahead compensates for tracking lag without chasing a teleport.
export function trackingPoint(p,previous,dt,scale){
 if(!previous||previous.player!==p.player||dt<=0||dt>90)return p;
 const dx=p.x-previous.x,dy=p.y-previous.y,d=Math.hypot(dx,dy);
 if(!d||d>dt*5+15)return p;
 const lead=Math.min(50/dt,88/(scale*d));
 return {x:p.x+dx*lead,y:p.y+dy*lead};
}
