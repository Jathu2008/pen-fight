import assert from 'node:assert/strict';
import {chooseLabelPosition} from '../src/ui/label-layout.js';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const labelDirections=[[0,-1],[0,1],[1,0],[-1,0],[1,-1],[-1,-1],[1,1],[-1,1]];
function original(x,y,dx,dy,width,w,h,offsetX,sceneWidth,shown,points){
 const view={offsetX,sceneWidth};
    const bias = Math.abs(dy) > Math.abs(dx) ? -1 : 1;
    let best;
    for (const gap of [17, 39, 61, 83]) {
      for (const [i, j] of labelDirections) {
        const l = clamp(
          x + i * (width / 2 + gap - 5) - width / 2,
          4 - view.offsetX,
          Math.max(4-view.offsetX,(view.sceneWidth||w)-view.offsetX-width-4),
        );
        const cy = clamp(y + j * gap, 10, Math.max(10,h - 10));
        let score = gap + (i ? bias * 2 : 0) + (j > 0 ? 1 : 0);
        for (const b of shown)
          if (l < b.end + 2 && l + width > b.l - 2 && Math.abs(cy - b.cy) < 20) score += 1000;
        for (const b of points) {
          // Exact conservative rejection of impossible contacts before sampling.
          if(b.right<=l-4||b.left>=l+width+4||b.bottom<=cy-13||b.top>=cy+13)continue;
          for (let k = -4; k <= 4; k++) {
            const sx = b.x + (b.dx * k) / 4;
            if (sx > l - 4 && sx < l + width + 4 && Math.abs(cy - b.y - (b.dy * k) / 4) < 13) {
              score += 120;
              break;
            }
          }
        }
        if (!best || score < best.score) best = { l, cy, score, end: l + width };
      }
      if (best.score < 100) break;
    }

 return best;
}
let seed=713;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
let n=0;
for(const [w,h,offsetX] of [[260,170,12],[600,370,0],[1200,720,-12],[8,5,3]]){
 for(const count of [2,4,8,10,12]){
  for(let round=0;round<80;round++){
   const shown=[],points=Array.from({length:count},()=>{
    const x=rand()*w,y=rand()*h,dx=(rand()-.5)*100,dy=(rand()-.5)*100;
    return {x,y,dx,dy,left:x-Math.abs(dx),right:x+Math.abs(dx),top:y-Math.abs(dy),bottom:y+Math.abs(dy)};
   });
   for(const {x,y,dx,dy} of points){
    const width=25+rand()*140,sceneWidth=round%2?w+20:undefined;
    const args=[x,y,dx,dy,width,w,h,offsetX,sceneWidth,shown,points];
    const actual=chooseLabelPosition(...args);assert.deepEqual(actual,original(...args));
    shown.push(actual);n++;
   }
  }
 }
}
console.log('Exact label placement parity across '+n+' crowded-board candidates');
