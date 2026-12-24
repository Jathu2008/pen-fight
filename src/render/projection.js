// Presentation-only orthographic projection. No simulation or network state.
export const PREVIEW_ELEVATION=45;
export const projectionY=mode=>mode==='25d'||mode==='25d-cpu'?Math.sin(PREVIEW_ELEVATION*Math.PI/180):1;
export function screenPoint(v,x,y){
 return {x:(v.vertical?v.DESK_H-y:x)*v.scale,y:(v.vertical?x:y)*v.scale*(v.tilt??1)};
}
export function deskPoint(v,x,y){
 const u=x/v.scale,t=y/(v.scale*(v.tilt??1));
 return v.vertical?{x:t,y:v.DESK_H-u}:{x:u,y:t};
}
export function projectedLength(v,dx,dy){
 return Math.hypot(v.vertical?-dy:dx,(v.vertical?dx:dy)*(v.tilt??1))*v.scale;
}
// Draw screen-sized overlays at their world anchors, independent of desk tilt.
export function screenAnchor(c,v,x,y){
 const p=screenPoint(v,x,y),d=v.pixelRatio;
 c.setTransform(d,0,0,d,d*(v.offsetX+p.x),d*(v.offsetY+p.y));
}
