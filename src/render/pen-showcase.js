import { view } from '../runtime.js';
import { model } from './models.js';
import { drawPenMesh,penPreviewBounds } from './pen-mesh-renderer.js';

function showcasePose(p,{yaw=-.12,elevation=43,progress=1,small=false,roll=0,lightAngle,finishFrom,finishMix=1}={}){
 const reveal=progress<1&&!view.reduced,t=Math.max(0,Math.min(1,progress)),ease=t*t*t*(10+t*(-15+6*t)),arc=reveal?Math.sin(Math.PI*t):0;
 return {yaw:yaw+(p.spec.rear?Math.PI:0),elevation,roll:roll-.22+(reveal?2*Math.PI*(ease-1):-(p.rollAngle||0)),height:4.5*arc,pitch:-.23*arc,charge:arc,lightAngle,finishFrom,finishMix,low:small||(view.economy&&reveal)};
}
export function displayPen(c,p,options={}){
 const pose=showcasePose(p,options);
 if(view.renderer==='2d'){c.save();c.rotate(pose.yaw);model(p,p.spec.length-(p.capless?p.spec.loss:0),p.spec.width,c);c.restore();return;}
 drawPenMesh(c,p,pose);
}
export function fitPreview(bounds,width,height){
 const w=Math.max(1,bounds.maxX-bounds.minX),h=Math.max(1,bounds.maxY-bounds.minY),margin=Math.max(3,Math.min(width,height)*.10);
 return {scale:Math.max(.001,Math.min(Math.max(1,width-2*margin)/w,Math.max(1,height-2*margin)/h)),cx:(bounds.minX+bounds.maxX)/2,cy:(bounds.minY+bounds.maxY)/2};
}
export function paintPenShowcase(c,p,progress=1,small=false,options={}){
 const {width,height}=c.canvas,opts={progress,small,...options},pose=showcasePose(p,opts);
 let bounds;
 if(view.renderer==='2d'){
 const a=Math.abs(Math.cos(pose.yaw)),b=Math.abs(Math.sin(pose.yaw)),l=p.spec.length/2+9,r=Math.max(p.spec.width*1.5,18);
 const x=l*a+r*b,y=l*b+r*a;bounds={minX:-x,maxX:x,minY:-y,maxY:y};
 }else bounds=penPreviewBounds(p,pose);
 const fit=fitPreview(bounds,width,height);
 c.save();c.translate(width/2,height/2);c.scale(fit.scale,fit.scale);c.translate(-fit.cx,-fit.cy);displayPen(c,p,opts);c.restore();
}
