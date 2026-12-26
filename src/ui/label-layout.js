// Presentation-only layout. Score order and strict tie-breaking match the original.
// Nonnegative collision penalties let us abandon any candidate that cannot win.
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const directions=[[0,-1],[0,1],[1,0],[-1,0],[1,-1],[-1,-1],[1,1],[-1,1]];
const gaps=[17,39,61,83];
export function chooseLabelPosition(x,y,dx,dy,width,w,h,offsetX,sceneWidth,shown,points,offsetY=0,sceneHeight=h,controls=[]){
 const bias=Math.abs(dy)>Math.abs(dx)?-1:1;
 const minL=4-offsetX,maxL=Math.max(minL,(sceneWidth||w)-offsetX-width-4),minY=Math.max(10,10-offsetY),maxY=Math.max(minY,Math.min(h-10,sceneHeight-offsetY-10));
 let best;
 for(const gap of gaps){
  candidate: for(const [i,j] of directions){
   const l=clamp(x+i*(width/2+gap-5)-width/2,minL,maxL);
   const cy=clamp(y+j*gap,minY,maxY);
   // Control bounds are relative to the canvas, while labels use table space.
   for(const box of controls){
    if(l+offsetX<box.right+3 && l+offsetX+width>box.left-3 &&
       cy+offsetY<box.bottom+12 && cy+offsetY>box.top-12)continue candidate;
   }
   let score=gap+(i?bias*2:0)+(j>0?1:0);
   if(best&&score>=best.score)continue;
   for(const b of shown){
    if(l<b.end+2&&l+width>b.l-2&&Math.abs(cy-b.cy)<20){
     score+=1000;if(best&&score>=best.score)continue candidate;
    }
   }
   for(const b of points){
    if(b.right<=l-4||b.left>=l+width+4||b.bottom<=cy-13||b.top>=cy+13)continue;
    for(let k=-4;k<=4;k++){
     const sx=b.x+(b.dx*k)/4;
     if(sx>l-4&&sx<l+width+4&&Math.abs(cy-b.y-(b.dy*k)/4)<13){
      score+=120;if(best&&score>=best.score)continue candidate;
      break;
     }
    }
   }
   if(!best||score<best.score)best={l,cy,score,end:l+width};
  }
  if(best?.score<100)break;
 }
 return best || {score:Infinity};
}
