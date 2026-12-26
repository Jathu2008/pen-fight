import {lightProfiles} from './scene-lighting.js';
import { canvas, game, view } from '../runtime.js';
import { randomStream } from '../physics/terrain.js';

// Original, deterministic material textures inspired by real tabletop finishes.
// No external assets, no network downloads, no gameplay RNG, no per-frame texture work.
const materials = {
 rain:{base:[120,153,171],edge:'#435c6a',type:'glass',light:'window'},
 night:{base:[110,91,79],edge:'#44342d',type:'wood',light:'lamp',grain:.38},
 walnut:{base:[151,113,88],edge:'#65442f',type:'wood',grain:.48},
 classroom:{base:[203,170,125],edge:'#89663d',type:'wood',grain:.50},
 worn:{base:[178,142,109],edge:'#75523a',type:'wood',grain:.58,wear:true},
 oak:{base:[194,163,125],edge:'#806343',type:'wood',grain:.52},
 formica:{base:[146,178,157],edge:'#3d534b',type:'laminate'},
 glass:{base:[145,186,191],edge:'#527f84',type:'glass'},
 exam:{base:[209,179,132],edge:'#8e6a44',type:'wood',grain:.45,wear:true},
 mat:{base:[64,114,95],edge:'#294e40',type:'mat'},
 lab:{base:[76,81,88],edge:'#272b32',type:'resin'},
 planks:{base:[177,145,114],edge:'#6e5039',type:'wood',grain:.42,planks:true,wear:true},
};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=t=>t*t*(3-2*t);
function noiseGrid(r,nx,ny){
 const a=Float32Array.from({length:(nx+1)*(ny+1)},()=>r()*2-1);
 return (u,v)=>{let x=clamp(u,0,1)*nx,y=clamp(v,0,1)*ny,i=Math.min(nx-1,Math.floor(x)),j=Math.min(ny-1,Math.floor(y));const tx=smooth(x-i),ty=smooth(y-j),k=j*(nx+1)+i;return (a[k]*(1-tx)+a[k+1]*tx)*(1-ty)+(a[k+nx+1]*(1-tx)+a[k+nx+2]*tx)*ty;};
}
// Bake the soft light pool and the reflected sky into the existing texture.
// Normalized coordinates keep the light attached to the desk during a pan.
function finishSurface(c,kind,w,h){
 const profile=lightProfiles[kind]||lightProfiles.formica;
 const lamp=kind==='night',window=kind==='rain'||kind==='glass'||kind==='classroom';
 const rgb=profile.tint.map(n=>Math.round(255*n)).join(',');
 const glow=a=>'rgba('+rgb+','+a+')';
 c.save();c.scale(w,h);
 const pool=c.createRadialGradient(.29,.22,0,.29,.22,lamp?.85:1.12);
 pool.addColorStop(0,glow(lamp?.26:.085));
 pool.addColorStop(.44,glow(0));
 pool.addColorStop(1,lamp?'#120e25aa':'#0a142335');
 c.fillStyle=pool;c.fillRect(0,0,1,1);
 if(window){
  // Broad, feathered reflections with a break for the window mullion.
  const sky=c.createLinearGradient(0,0,.68,.22);
  for(const [t,a] of [[0,0],[.18,.1],[.32,.11],[.36,.018],[.4,.1],[.55,.08],[.72,0]])
   sky.addColorStop(t,glow(a*(.45+profile.reflect)));
  c.fillStyle=sky;c.fillRect(0,0,1,1);
 }
 const lip=c.createLinearGradient(0,0,0,1);
 for(const [t,color] of [[0,'#fff6'],[.004,'#fff0'],[.975,'#10131b00'],[1,'#10131b45']])lip.addColorStop(t,color);
 c.fillStyle=lip;c.fillRect(0,0,1,1);c.restore();
}
function texture(surface,width,height){
 const m=materials[surface.kind]||materials.formica,r=randomStream((surface.seed||0)^0x6d65e7);
 const broad=noiseGrid(r,6,8),grain=noiseGrid(r,6,85),fine=noiseGrid(r,19,235),pore=noiseGrid(r,72,53),mottle=noiseGrid(r,22,29),finish=noiseGrid(r,4,10);
 const phase=r()*6.28, knots=Array.from({length:surface.kind==='exam'?1:2},(_,i)=>[i?.83:.13,.12+r()*.76,.012+r()*.018]);
 const boards=surface.kind==='planks'?6:surface.kind==='oak'?3:surface.kind==='walnut'?4:1;
 const boardTones=Array.from({length:boards},()=>r()*8-4);
 const layer=document.createElement('canvas');layer.width=width;layer.height=height;
 const c=layer.getContext('2d'),image=c.createImageData(width,height),d=image.data;
 for(let y=0;y<height;y++){const v=y/Math.max(1,height-1);for(let x=0;x<width;x++){
  const u=x/Math.max(1,width-1),i=(y*width+x)*4;
  let tone=0,grainShift=0,noise=r()*2-1,local=broad(u,v);
  if(m.type==='wood'){
   // Curving longitudinal fibres, growth bands, pores and elliptical knots.
   const board=Math.min(boards-1,Math.floor(v*boards)),bv=v*boards-board;
   let wave=v+.005*Math.sin(u*5+phase+board*.7)+.002*Math.sin(u*17+v*7)+.004*local;
   tone+=boardTones[board];
   for(const [kx,ky,kr] of knots){const dx=(u-kx)*.39,dy=v-ky,dist2=dx*dx+dy*dy;if(dist2<kr*kr*12){const dist=Math.sqrt(dist2),falloff=Math.exp(-dist2/(kr*kr*2));wave+=dy*.24*falloff;tone-=17*Math.exp(-dist2/(kr*kr*.29));tone+=4*Math.sin(dist*310+phase)*Math.exp(-dist/(kr*1.65));}}
   wave=clamp(wave,0,1);
   const bands=wave*230+local*4, rings=Math.sin(bands),fibres=grain(u,wave),micro=fine(u,wave),late=Math.pow(Math.max(0,-rings),5);
   // Strong mid-scale figure, crisp latewood seams and fine directional vessels.
   tone+=(m.grain||.5)*(local*12+fibres*16+micro*9+rings*6-late*7+finish(u,v)*5)+noise*2;
   if(boards>1){if(bv<.004||bv>.996)tone-=m.planks?33:11;else if(bv<.010)tone+=m.planks?8:3;}
   grainShift=2*local+2*fibres;
   if(m.wear)tone+=mottle(u,v)*5;
  }else if(m.type==='laminate'){
   // Mottled decorative paper under the hard finish; grains remain visible at phone scale.
   tone=local*5+noise*4+mottle(u,v)*6+pore(u,v)*5+(noise<-.94?-14:noise>.94?12:0);
  }else if(m.type==='resin'){
   tone=local*5+noise*3+pore(u,v)*4+mottle(u,v)*3;
  }else if(m.type==='mat'){
   tone=local*5+noise*4+pore(u,v)*7+mottle(u,v)*4;
  }else {
   tone=local*5+noise*2+mottle(u,v)*3;
  }
  // Quiet center; no deep waves or dramatic black shadows. Plank seams remain faint.
  const edge=Math.max(Math.abs(u-.5),Math.abs(v-.5))*2, calm=.55+.45*smooth(edge);
  tone*=calm;grainShift*=calm;
  const light= m.light==='lamp'?32*Math.exp(-((u-.18)**2+(v-.12)**2)*5)-5:13*(1-u)-7*v;
  tone+=light;
  const vignette=9*((u-.5)**2+(v-.5)**2);tone-=vignette;
  d[i]=clamp(m.base[0]+tone+grainShift,0,255);d[i+1]=clamp(m.base[1]+tone,0,255);d[i+2]=clamp(m.base[2]+tone-grainShift,0,255);d[i+3]=255;
 }}
 c.putImageData(image,0,0);
 // Surface-specific physical details in texture coordinates.
 const line=(x,y,X,Y,color,w=1)=>{c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();};
 const px=width/960;
 if(m.type==='wood'){
  // Hand-painted elongated open pores and grain ridges: shaded and lit pairs.
  c.lineCap='round';
  for(let i=0;i< (m.wear?90:64);i++){
   const x=r()*width,y=r()*height,len=(4+r()*r()*38)*px,dy=(r()-.5)*3*px;
   line(x,y,x+len,y+dy,m.wear?'#422b2025':'#4a302b1b',(.65+r()*1.05)*px);
   if(i%3===0)line(x,y+1.4*px,x+len*.75,y+dy+1.4*px,'#ffeac120',.9*px);
  }
  c.lineCap='butt';
 }
 if(m.type==='laminate'){
  // Irregular mid-scale aggregate flecks, not single-pixel noise that disappears on resize.
  const colors=['#547c6838','#d4e2c640','#f5e6c540','#345d5126','#a1c1a855'];
  for(let i=0;i<1100;i++){const x=r()*width,y=r()*height,size=(.55+2.6*r()**2)*px;c.fillStyle=colors[i%colors.length];c.beginPath();c.ellipse(x,y,size*(1+r()*.7),size*.64,r()*Math.PI,0,Math.PI*2);c.fill();}
 }
 if(m.type==='resin'){
  // Satin resin has soft polish marks and subtle fine scratches, not wood-like grain.
  for(let i=0;i<36;i++){const x=r()*width,y=r()*height,len=(8+r()*35)*px;line(x,y,x+len,y-len*.14,i%3?'#c3cad135':'#101b3035',.8*px);}
  const sheen=c.createLinearGradient(0,height*.05,width,height*.85);sheen.addColorStop(0,'#c3d3ed18');sheen.addColorStop(.34,'#fff0');sheen.addColorStop(.7,'#0000');sheen.addColorStop(1,'#0b132b18');c.fillStyle=sheen;c.fillRect(0,0,width,height);
 }
 if(m.type==='mat'){
  const step=width/38;
  for(let x=step;x<width;x+=step)line(x,0,x,height,Math.round(x/step)%5?'#d9efbb20':'#d9efbb44',Math.round(x/step)%5?.65:1.3);
  for(let y=step;y<height;y+=step)line(0,y,width,y,Math.round(y/step)%5?'#d9efbb20':'#d9efbb44',Math.round(y/step)%5?.65:1.3);
  c.strokeStyle='#e0edc060';c.lineWidth=1.3;c.strokeRect(step/2,step/2,width-step,height-step);
  for(let i=0;i<80;i++){const x=r()*width,y=r()*height,len=(7+r()*25)*px;line(x,y,x+len,y-len*.4,'#1a443a35',.7*px);}
  // Printed scale ticks, inset from the physics boundary.
  for(let x=step;x<width-step;x+=step/2){line(x,step*.53,x,step*.53+(Math.round(x/step*2)%2?3:7)*px,'#d9efbb75',px);}
 }
 if(m.type==='glass'||m.type==='resin'){
  const g=c.createLinearGradient(0,0,width*.75,height);
  g.addColorStop(0,'#fff4');g.addColorStop(.17,'#fff1');g.addColorStop(.3,'#fff0');g.addColorStop(1,'#18233420');c.fillStyle=g;c.fillRect(0,0,width,height);
  if(m.type==='glass'){
   c.save();c.transform(1,-.10,-.34,1,0,0);
   const reflect=c.createLinearGradient(width*.1,0,width*.77,0);reflect.addColorStop(0,'#f4ffff00');reflect.addColorStop(.18,'#f4ffff28');reflect.addColorStop(.2,'#f4ffff20');reflect.addColorStop(.43,'#eaffff18');reflect.addColorStop(.45,'#eaffff08');reflect.addColorStop(.7,'#fff0');reflect.addColorStop(1,'#fff0');c.fillStyle=reflect;c.fillRect(0,-height*.2,width,height*1.5);
   c.strokeStyle='#edffff25';c.lineWidth=1.8*px;for(let i=0;i<2;i++)c.strokeRect(width*(.18+i*.22),height*.04,width*.18,height*.69);c.restore();
   c.strokeStyle='#bcefee70';c.lineWidth=3*px;c.strokeRect(3*px,3*px,width-6*px,height-6*px);
  }
  // Window-side glass is dry; no implied rain or wet-floor mechanic.
 }
 // Surface-specific visual wear stays in the peripheral zone.
 if(m.wear){for(let i=0;i<25;i++){const x=(r()<.5?r()*.13:.87+r()*.13)*width,y=r()*height;line(x,y,x+(r()-.5)*width*.045,y+(r()-.5)*height*.018,'#3b271d35',.8*px);}}
 decorate(c,surface.kind,width,height);
 if(view.lighting!=='classic')finishSurface(c,surface.kind,width,height);
 return layer;
}

/* Small illustrated tabletop context. Drawn into the static background only.
   All props are clipped to the outer margins, deliberately low contrast and
   flat: pens pass over them; there are no obstacle objects or physics calls. */
function decorate(c,kind,w,h){
 const scale=w/960;
 const designs={
  rain:[['window',.08,.04,1,0],['coaster',.93,.91,.92,0]],
  glass:[['coaster',.08,.10,.94,0],['paper',.97,.85,.9,-.15]],
  night:[['notebook',.08,.05,1.1,-.1],['sticky',.91,.91,.85,.12]],
  walnut:[['ring',.89,.12,1.05,0],['clip',.12,.90,1,.35],['paper',.98,.08,1,-.12]],
  classroom:[['doodle',.08,.10,.9,-.08],['paper',.95,.94,1.05,.14],['eraser',.07,.90,.7,.22]],
  worn:[['doodle',.08,.13,1,-.12],['screw',.03,.04,.9,0],['screw',.97,.96,.9,0],['eraser',.91,.89,.85,.18]],
  oak:[['notebook',.07,.06,1,-.13],['bookmark',.93,.91,1,.2]],
  formica:[['ring',.10,.11,1,0],['napkin',.96,.92,1,.12]],
  exam:[['paper',.07,.04,1,-.1],['doodle',.92,.91,.75,.08],['eraser',.08,.89,.72,-.1]],
  mat:[['tape',.09,.08,1,.2],['ruler',.96,.93,.95,0]],
  lab:[['lablabel',.09,.08,.9,-.03],['ring',.91,.91,.95,0]],
  planks:[['screw',.028,.04,1,0],['screw',.972,.04,1,0],['screw',.028,.96,1,0],['screw',.972,.96,1,0],['leaf',.93,.12,.8,.5]]
 };
 c.save();
 // A non-decorated central rectangle (72% of each axis) is guaranteed.
 c.beginPath();c.rect(0,0,w,h);c.rect(w*.14,h*.14,w*.72,h*.72);c.clip('evenodd');
 for(const [type,x,y,s,angle] of designs[kind]||[]){
  c.save();c.translate(x*w,y*h);c.scale(scale*s,scale*s);c.rotate(angle);
  c.globalAlpha=.66;c.lineWidth=1.3;c.lineJoin=c.lineCap='round';
  const line=(x,y,X,Y)=>{c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();};
  const fill=(x,y,W,H,r,color)=>{c.fillStyle=color;c.beginPath();c.roundRect(x,y,W,H,r);c.fill();};
  const ring=(r,color)=>{c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.strokeStyle=color;c.stroke();};
  if(type==='ring'||type==='coaster'){
   c.lineWidth=2;ring(type==='ring'?22:25,type==='ring'?'#76513e80':'#e9f5ec90');c.lineWidth=.8;ring(19,'#8a796245');
  }else if(type==='screw'){
   fill(-5,-5,10,10,5,'#968e80');c.strokeStyle='#554f49';line(-3,-1,3,1);c.strokeStyle='#d6cbb6';line(-2,-4,2,-4);
  }else if(type==='paper'||type==='notebook'||type==='napkin'){
   fill(-40,-27,80,54,3,'#5a4c4238');fill(-40,-30,78,53,2,type==='notebook'?'#8796a6':'#d8d4c6');
   if(type==='notebook')fill(-35,-27,70,47,1,'#d6d4c9');
   c.strokeStyle='#8b989b66';for(let j=-18;j<18;j+=7)line(-31,j,30,j);
   if(type==='notebook'){c.strokeStyle='#6f675d99';line(-30,-27,-30,20);}
  }else if(type==='sticky'||type==='lablabel'||type==='bookmark'){
   fill(-24,-14,48,28,2,type==='sticky'?'#d0be8d':type==='lablabel'?'#b8c7cb':'#c7b4a4');
   c.strokeStyle='#65747888';line(-16,-6,12,-6);line(-16,1,8,1);line(-16,8,15,8);
  }else if(type==='clip'){
   c.strokeStyle='#b6b4aa';c.lineWidth=2;c.beginPath();c.roundRect(-5,-13,10,26,5);c.stroke();c.beginPath();c.roundRect(-2.5,-9,5,18,2.5);c.stroke();
  }else if(type==='doodle'){
   c.strokeStyle='#716b6399';for(const a of [-8,8]){line(a,-21,a,21);line(-21,a,21,a);}line(-19,-19,-12,-12);line(-12,-19,-19,-12);c.beginPath();c.arc(15,0,4,0,Math.PI*2);c.stroke();
  }else if(type==='eraser'){
   fill(-15,-8,30,16,3,'#c4afa2');fill(-15,-8,12,16,3,'#b79b93');
  }else if(type==='leaf'){
   c.fillStyle='#a4a17a80';c.beginPath();c.ellipse(0,0,9,19,.2,0,Math.PI*2);c.fill();c.strokeStyle='#767f5b88';line(0,-16,0,17);
  }else if(type==='ruler'){
   fill(-40,-7,80,14,2,'#c6bd9a');c.strokeStyle='#756e54';for(let i=-35;i<36;i+=5)line(i,-5,i,i%10===0?2:0);
  }else if(type==='tape'){
   c.lineWidth=6;ring(13,'#bfb290');c.lineWidth=1.2;ring(10,'#6d7564');
  }else if(type==='window'){
   c.strokeStyle='#e9f5f43a';c.lineWidth=2;line(-25,-22,25,30);line(-12,-22,38,30);
  }
  c.restore();
 }
 c.restore();
}

function drawDesk(){
 const s=game.state.surface,w=view.DESK_W,h=view.DESK_H,c=view.ctx;
 const tw=view.economy?800:1440;
 const tex=texture(s,tw,Math.max(1,Math.round(tw*h/w)));
 c.save();c.imageSmoothingEnabled=true;c.drawImage(tex,0,0,w,h);
 // A subtle bevel along the exact physics boundary.
 c.strokeStyle='#fff7';c.lineWidth=4;c.strokeRect(3,3,w-6,h-6);
 c.strokeStyle='#2229';c.lineWidth=2;c.strokeRect(1,1,w-2,h-2);c.restore();
}
// Retain only a small working set of baked surfaces (at most 8 MiB of RGBA pixels).
const deskLayers=new Map();let deskBytes=0;
const deskBudget=8*1024*1024;
function deskCacheStats(){return {entries:deskLayers.size,bytes:deskBytes,budget:deskBudget};}
function prepareDesk(){
 const s=game.state.surface,w=view.DESK_W,h=view.DESK_H;
 const key=[s.kind,s.seed,view.economy,view.lighting,w,h].join(':');
 if(view.cache&&view.cacheRound===key)return;
 const hit=deskLayers.get(key);
 if(hit){deskLayers.delete(key);deskLayers.set(key,hit);view.cache=hit;view.cacheRound=key;return;}
 const width=view.economy?800:1440;
 // Generate directly into the retained layer; avoid a second full-size canvas.
 const layer=texture(s,width,Math.max(1,Math.round(width*h/w)));
 const c=layer.getContext('2d'),sx=layer.width/w,sy=layer.height/h;
 c.save();c.scale(sx,sy);c.strokeStyle='#fff4';c.lineWidth=5;c.strokeRect(3,3,w-6,h-6);c.strokeStyle='#2229';c.lineWidth=2;c.strokeRect(1,1,w-2,h-2);c.restore();
 const bytes=layer.width*layer.height*4;
 while(deskLayers.size&&(deskBytes+bytes>deskBudget||deskLayers.size>=4)){
  const oldest=deskLayers.keys().next().value,evicted=deskLayers.get(oldest);
  deskLayers.delete(oldest);deskBytes-=evicted.width*evicted.height*4;
 }
 if(bytes<=deskBudget){deskLayers.set(key,layer);deskBytes+=bytes;}
 view.cache=layer;view.cacheRound=key;
}
let materialLayer,lastFrame;
function paintDesk(){
 prepareDesk();
 const face=view.cache;
 let layer=materialLayer;
 if(!layer?.isConnected){layer=materialLayer=document.getElementById('material')||document.createElement('div');layer.id='material';layer.setAttribute('aria-hidden','true');if(!layer.isConnected)canvas.before(layer);}
 if(layer.firstChild!==face){layer.replaceChildren(face);layer.positionKey=null;
  const kind=game.state.surface.kind;
  const tint=(lightProfiles[kind]||lightProfiles.formica).tint.map(n=>Math.round(255*n)).join(',');
  layer.parentElement.style.setProperty('--desk-atmosphere',view.lighting==='classic'?'transparent':'rgba('+tint+','+(kind==='night'?.13:.075)+')');}
 const {vertical,offsetX,offsetY,scale,DESK_W:w,DESK_H:h}=view;
 const key=[vertical,offsetX,offsetY,scale,w,h,view.cacheRound,view.tilt].join('/');
 if(layer.positionKey===key)return;layer.positionKey=key;
 // Screen-space extrusion stays downward in portrait AND landscape. The top
 // face is exactly aligned with world coordinates; the thickness is decorative.
 const dw=(vertical?h:w)*scale,dh=(vertical?w:h)*scale*view.tilt,m=materials[game.state.surface.kind]||materials.formica;
 const depth=Math.max(5,Math.min(view.renderer==='2d'?10:18,dw*.024));
 const prev=lastFrame;lastFrame={w,h,dw,dh,offsetX,offsetY};
 layer.style.cssText='width:'+dw+'px;height:'+dh+'px;transform:translate('+offsetX+'px,'+offsetY+'px);--table-edge:'+m.edge+';--table-depth:'+depth+'px';
 if(prev&&w<prev.w&&h<prev.h&&game.state.compact&&!view.reduced&&document.documentElement.dataset.motionSpeed!=='instant'&&layer.animate){
  // The solid surface always represents the new authoritative playable edge.
  // A temporary, non-interactive old boundary contracts onto it and dissolves.
  const outline=document.createElement('div');outline.className='desk-contraction-outline';outline.setAttribute('aria-hidden','true');layer.querySelector('.desk-contraction-outline')?.remove();layer.append(outline);
  const animation=outline.animate([{transform:'translate('+(prev.offsetX-offsetX)+'px,'+(prev.offsetY-offsetY)+'px) scale('+prev.dw/dw+','+prev.dh/dh+')',opacity:.8},{transform:'none',opacity:0}],{duration:520,easing:'cubic-bezier(.18,.8,.25,1)'});
  animation.onfinish=animation.oncancel=()=>outline.remove();
 }
 face.style.cssText='position:absolute;left:0;top:0;width:'+w*scale+'px;height:'+h*scale+'px;max-width:none;max-height:none;transform-origin:0 0;transform:'+('scaleY('+view.tilt+') '+(vertical?'translateX('+h*scale+'px) rotate(90deg)':''));
}
export {paintDesk,prepareDesk,drawDesk,texture,deskCacheStats};
