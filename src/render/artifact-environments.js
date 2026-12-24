// Sixteen deterministic, lightweight exhibition backdrops. A single retained
// raster per visible showcase; never consulted by physics or online state.
import {artifacts} from './pen-artifacts.js';
const entries=Object.keys(artifacts), cache=new WeakMap();
const profiles={
 speed:[0,9],normal:[1,3],heavy:[2,5],jotter:[3,5],safari:[4,7],glyde:[1,4],white:[5,7],gold:[6,3],mesh:[2,7],reynolds:[5,4],ten:[1,7],silver:[3,7],spectre:[4,5],requiem:[6,5],akuru:[7,9],nova:[0,13]
};
const hex=n=>'#'+n.toString(16).padStart(6,'0');
export function exhibition(c,id,tier='mythic'){
 const a=artifacts[id];if(!a)return;const {width:w,height:h}=c.canvas,k=[id,tier,w,h].join('/');
 let entry=cache.get(c.canvas);if(entry?.k===k){c.drawImage(entry.canvas,0,0);return;}
 const canvas=entry?.canvas||c.canvas.ownerDocument.createElement('canvas');if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;const b=canvas.getContext('2d');b.setTransform(1,0,0,1,0,0);b.globalAlpha=1;
 const accent=hex(a.core),[family,count]=profiles[id],seed=entries.indexOf(id),s=Math.min(w,h),cx=w/2,cy=h*.47;
 const bg=b.createRadialGradient(cx,cy,0,cx,cy,Math.max(w,h)*.65);bg.addColorStop(0,hex(a.body));bg.addColorStop(1,'#101016');b.fillStyle=bg;b.fillRect(0,0,w,h);
 b.save();b.translate(cx,cy);b.strokeStyle=accent;b.fillStyle=accent;b.lineWidth=Math.max(.6,s*.006);b.globalAlpha=tier==='mythic'?.28:.13;
 for(let i=0;i<count;i++){const q=(i+1)/(count+1),r=s*(.18+.48*q),theta=i*2*Math.PI/count+seed*.21;
  b.beginPath();
  if(family===0){b.moveTo(-w*.58,Math.sin(theta)*s*.62);b.lineTo(w*.58,Math.sin(theta)*s*.62-s*.38);}
  else if(family===1){b.ellipse(0,0,r*1.65,r*.7,theta,0,Math.PI*2);}
  else if(family===2){const x=(i-(count-1)/2)*w/(count+1);b.rect(x-s*.07,-s*.48,s*.14,s*.96);}
  else if(family===3){b.moveTo(-r,-s*.4);b.lineTo(-r,s*.34);b.lineTo(r,s*.34);b.lineTo(r,-s*.4);}
  else if(family===4){b.moveTo(-w*.5,-s*.45+q*s);b.bezierCurveTo(-s*.6,s*.8*Math.sin(theta),s*.6,-s*.8*Math.cos(theta),w*.5,s*.45-q*s);}
  else if(family===5){for(let j=0;j<6;j++){const t=j*Math.PI/3+theta,x=r*Math.cos(t)*1.45,y=r*Math.sin(t);j?b.lineTo(x,y):b.moveTo(x,y);}b.closePath();}
  else if(family===6){b.arc(0,-s*.1,r,Math.PI*.12,Math.PI*.88);}
  else{const x=(q-.5)*w*.85;b.moveTo(x,s*.5);b.quadraticCurveTo(x+s*.2*Math.sin(theta),0,x-s*.17,-s*.5);b.moveTo(x,s*.15);b.lineTo(x+s*.17,-s*.1);}
  b.stroke();
 }
 b.globalAlpha=.22;for(let i=0;i<35;i++){const x=Math.sin((i+1)*(seed+3)*19.19)*w*.46,y=Math.cos((i+3)*17.7)*s*.48;b.beginPath();b.arc(x,y,1+(i%3)*.45,0,Math.PI*2);b.fill();}
 b.restore();b.strokeStyle=accent;b.globalAlpha=.24;b.beginPath();b.ellipse(cx,h*.78,w*.37,h*.12,0,0,Math.PI*2);b.stroke();
 cache.set(c.canvas,{k,canvas});c.drawImage(canvas,0,0);
}
