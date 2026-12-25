// Presentation-only orthographic projection. No simulation or network state.
export const PREVIEW_ELEVATION=45;
export const CAMERA_ELEVATIONS=Object.freeze([35,45,60,75,90]);
export const cameraElevation=n=>CAMERA_ELEVATIONS.includes(Number(n))?Number(n):PREVIEW_ELEVATION;
export const projectionY=(mode,elevation=PREVIEW_ELEVATION)=>{const n=Number(elevation);return mode==='25d'||mode==='25d-cpu'?Math.sin((Number.isFinite(n)&&n>=35&&n<=90?n:PREVIEW_ELEVATION)*Math.PI/180):1;};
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

// Fit the complete playable rectangle in CSS pixels. Presentation only; no world
// dimensions, physics constants, or saved gameplay state are altered.
export function fitProjectedDesk({width,height,deskW,deskH,tilt=1,top=0,bottom=0,right=0,inset=12,portrait=false,zoom=1,compact=false,orientation}){
 const availableW=Math.max(1,width-right),availableH=Math.max(1,height-top-bottom);
 const usableW=Math.max(1,availableW-inset*2),usableH=Math.max(1,availableH-inset*2);
 const wide=Math.min(usableW/deskW,usableH/(deskH*tilt));
 const tall=Math.min(usableW/deskH,usableH/(deskW*tilt));
 const vertical=orientation??(portrait?tall>=wide*.98:tall>wide*1.05);
 const safeZoom=Number.isFinite(zoom)?Math.min(1,Math.max(.75,zoom)):1;
 const scale=Math.max(.000001,(vertical?tall:wide)*safeZoom*(compact?.91:1));
 const projectedW=(vertical?deskH:deskW)*scale,projectedH=(vertical?deskW:deskH)*scale*tilt;
 return {vertical,scale,offsetX:(availableW-projectedW)/2,offsetY:top+(availableH-projectedH)/2,projectedW,projectedH};
}
