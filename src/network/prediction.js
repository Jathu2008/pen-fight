// Bounded prediction of only the locally launched pen. No collisions, powers or outcomes are predicted.
import { PEN_TYPES } from '../data/pens.js';
import { launch } from '../physics/kernel.js';
import { surfaceDrag } from '../physics/friction.js';
import { inside,contact } from '../physics/geometry.js';
import { view,MAX_PULL } from '../runtime.js';
export const PREDICTION_MS=100;
export function predictFlick(m,seat,cmd){
 const original=m.pens.find(p=>p.player===seat);
 if(!original||!original.placed||original.eliminated||original.invisibleTurns||original.infinity||original.enraged||original.timeScar||original.hypnosis||m.reaction||m.pens.some(p=>!p.eliminated&&(p.infinity||p.weightless)))return [];
 const bodies=m.pens.filter(p=>p.placed&&!p.eliminated&&!p.invisibleTurns&&PEN_TYPES[p.model]).map(p=>({...structuredClone(p),spec:PEN_TYPES[p.model],vx:0,vy:0,omega:0,tip:null}));
 const p=bodies.find(p=>p.player===seat);if(!p)return [];
 view.DESK_W=m.bounds.w;view.DESK_H=m.bounds.h;
 const frames=[[p.x,p.y,p.angle]],c=Math.cos(p.angle),s=Math.sin(p.angle),l=cmd.lateral||0;
 const pull=MAX_PULL*Math.min(cmd.strength/100,m.limit??1);
 if(!Number.isFinite(pull)||pull<=0)return [];
 launch(p,{x:p.x+c*cmd.offset-s*l,y:p.y+s*cmd.offset+c*l},Math.cos(cmd.angle)*pull,Math.sin(cmd.angle)*pull,0,m.active&&m.active!==m.turn?m.limit??.5:Infinity);
 for(let tick=0;tick<12;tick++){
  // Check short substeps, stopping before any uncertain edge or contact.
  let safe=true;
  for(let sub=0;sub<4;sub++){
   p.x+=p.vx*.125;p.y+=p.vy*.125;p.angle+=p.omega*.125;
   if(!inside(p)||bodies.some(q=>q!==p&&contact(p,q,4))||Math.hypot(p.x-original.x,p.y-original.y)>48){safe=false;break;}
  }
  if(!safe||![p.x,p.y,p.angle].every(Number.isFinite))break;
  surfaceDrag(p,.5,m);frames.push([p.x,p.y,p.angle]);
 }
 return frames;
}
export function predictedPose(frames,elapsed){
 if(!frames||frames.length<2)return null;
 const t=Math.min(frames.length-1,Math.max(0,elapsed)*120/1000),i=Math.floor(t),a=frames[i],b=frames[Math.min(i+1,frames.length-1)],u=t-i;
 return {x:a[0]+(b[0]-a[0])*u,y:a[1]+(b[1]-a[1])*u,angle:a[2]+(b[2]-a[2])*u};
}
