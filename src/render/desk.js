import { canvas, game, view } from '../runtime.js';
import { randomStream } from '../physics/terrain.js';

// Original, deterministic material textures inspired by real tabletop finishes.
// No external assets, no network downloads, no gameplay RNG, no per-frame texture work.
const materials = {
 rain:{base:[120,153,171],edge:'#435c6a',type:'glass',light:'window'},
 night:{base:[76,60,52],edge:'#3c2926',type:'wood',light:'lamp'},
 walnut:{base:[126,81,53],edge:'#523421',type:'wood',grain:1.05},
 classroom:{base:[194,145,89],edge:'#76512d',type:'wood',grain:.65},
 worn:{base:[164,116,80],edge:'#65412d',type:'wood',grain:1.25,wear:true},
 oak:{base:[197,158,107],edge:'#805b37',type:'wood',grain:.95},
 formica:{base:[146,178,157],edge:'#3d534b',type:'laminate'},
 glass:{base:[145,186,191],edge:'#527f84',type:'glass'},
 exam:{base:[209,179,132],edge:'#8e6a44',type:'wood',grain:.45,wear:true},
 mat:{base:[64,114,95],edge:'#294e40',type:'mat'},
 lab:{base:[76,81,88],edge:'#272b32',type:'resin'},
 planks:{base:[158,111,79],edge:'#60402d',type:'wood',grain:1.1,planks:true,wear:true},
};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=t=>t*t*(3-2*t);
function noiseGrid(r,nx,ny){
 const a=Float32Array.from({length:(nx+1)*(ny+1)},()=>r()*2-1);
 return (u,v)=>{let x=clamp(u,0,1)*nx,y=clamp(v,0,1)*ny,i=Math.min(nx-1,Math.floor(x)),j=Math.min(ny-1,Math.floor(y));const tx=smooth(x-i),ty=smooth(y-j),k=j*(nx+1)+i;return (a[k]*(1-tx)+a[k+1]*tx)*(1-ty)+(a[k+nx+1]*(1-tx)+a[k+nx+2]*tx)*ty;};
}
function texture(surface,width,height){
 const m=materials[surface.kind]||materials.formica,r=randomStream((surface.seed||0)^0x6d65e7);
 const broad=noiseGrid(r,6,8),grain=noiseGrid(r,6,85),fine=noiseGrid(r,19,235),pore=noiseGrid(r,72,53),mottle=noiseGrid(r,22,29),finish=noiseGrid(r,4,10);
 const phase=r()*6.28, knots=Array.from({length:surface.kind==='exam'?1:3},()=>[.14+r()*.72,.12+r()*.76,.023+r()*.038]);
 const boards=surface.kind==='planks'?6:surface.kind==='oak'?3:surface.kind==='walnut'?4:1;
 const boardTones=Array.from({length:boards},()=>r()*20-10);
 const layer=document.createElement('canvas');layer.width=width;layer.height=height;
 const c=layer.getContext('2d'),image=c.createImageData(width,height),d=image.data;
 for(let y=0;y<height;y++){const v=y/(height-1);for(let x=0;x<width;x++){
  const u=x/(width-1),i=(y*width+x)*4;
  let tone=0,grainShift=0,noise=r()*2-1,local=broad(u,v);
  if(m.type==='wood'){
   // Curving longitudinal fibres, growth bands, pores and elliptical knots.
   const board=Math.min(boards-1,Math.floor(v*boards)),bv=v*boards-board;
   let wave=v+.027*Math.sin(u*5+phase+board*.7)+.009*Math.sin(u*17+v*7)+.021*local;
   tone+=boardTones[board];
   for(const [kx,ky,kr] of knots){const dx=(u-kx)*.39,dy=v-ky,dist2=dx*dx+dy*dy;if(dist2<kr*kr*12){const dist=Math.sqrt(dist2),falloff=Math.exp(-dist2/(kr*kr*2));wave+=dy*1.05*falloff;tone-=53*Math.exp(-dist2/(kr*kr*.29));tone+=15*Math.sin(dist*310+phase)*Math.exp(-dist/(kr*1.65));}}
   wave=clamp(wave,0,1);
   const bands=wave*230+local*4, rings=Math.sin(bands),fibres=grain(u,wave),micro=fine(u,wave),late=Math.pow(Math.max(0,-rings),5);
   // Strong mid-scale figure, crisp latewood seams and fine directional vessels.
   tone+=(m.grain||.9)*(local*24+fibres*32+micro*17+rings*13-late*19+Math.cos(bands)*5+finish(u,v)*8)+noise*4;
   if(boards>1){if(bv<.007||bv>.993)tone-=m.planks?65:24;else if(bv<.021)tone+=m.planks?20:7;}
   grainShift=7*local+4*fibres;
   if(m.wear)tone+=mottle(u,v)*13;
  }else if(m.type==='laminate'){
   // Mottled decorative paper under the hard finish; grains remain visible at phone scale.
   tone=local*10+noise*7+mottle(u,v)*14+pore(u,v)*10+(noise<-.94?-40:noise>.94?33:0);
  }else if(m.type==='resin'){
   tone=local*9+noise*6+pore(u,v)*7+mottle(u,v)*5;
  }else if(m.type==='mat'){
   tone=local*5+noise*4+pore(u,v)*7+mottle(u,v)*4;
  }else {
   tone=local*5+noise*2+mottle(u,v)*3;
  }
  const light= m.light==='lamp'?105*Math.exp(-((u-.24)**2+(v-.23)**2)*8)-20:25*(1-u)-15*v;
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
  for(let i=0;i< (m.wear?290:190);i++){
   const x=r()*width,y=r()*height,len=(4+r()*r()*38)*px,dy=(r()-.5)*3*px;
   line(x,y,x+len,y+dy,m.wear?'#422b204c':'#4a302b38',(.65+r()*1.05)*px);
   if(i%3===0)line(x,y+1.4*px,x+len*.75,y+dy+1.4*px,'#ffeac13d',.9*px);
  }
  c.lineCap='butt';
 }
 if(m.type==='laminate'){
  // Irregular mid-scale aggregate flecks, not single-pixel noise that disappears on resize.
  const colors=['#547c6890','#d4e2c6a0','#f5e6c5a5','#345d514e','#a1c1a8'];
  for(let i=0;i<2700;i++){const x=r()*width,y=r()*height,size=(.55+2.6*r()**2)*px;c.fillStyle=colors[i%colors.length];c.beginPath();c.ellipse(x,y,size*(1+r()*.7),size*.64,r()*Math.PI,0,Math.PI*2);c.fill();}
 }
 if(m.type==='resin'){
  // Satin resin has soft polish marks and subtle fine scratches, not wood-like grain.
  for(let i=0;i<105;i++){const x=r()*width,y=r()*height,len=(8+r()*35)*px;line(x,y,x+len,y-len*.14,i%3?'#c3cad135':'#101b3035',.8*px);}
  const sheen=c.createLinearGradient(0,height*.05,width,height*.85);sheen.addColorStop(0,'#c3d3ed35');sheen.addColorStop(.34,'#fff0');sheen.addColorStop(.7,'#0000');sheen.addColorStop(1,'#0b132b40');c.fillStyle=sheen;c.fillRect(0,0,width,height);
 }
 if(m.type==='mat'){
  const step=width/38;
  for(let x=step;x<width;x+=step)line(x,0,x,height,Math.round(x/step)%5?'#d9efbb48':'#d9efbb90',Math.round(x/step)%5?.65:1.3);
  for(let y=step;y<height;y+=step)line(0,y,width,y,Math.round(y/step)%5?'#d9efbb48':'#d9efbb90',Math.round(y/step)%5?.65:1.3);
  c.strokeStyle='#e0edc0a0';c.lineWidth=1.3;c.strokeRect(step/2,step/2,width-step,height-step);
  for(let i=0;i<80;i++){const x=r()*width,y=r()*height,len=(7+r()*25)*px;line(x,y,x+len,y-len*.4,'#1a443a35',.7*px);}
  // Printed scale ticks, inset from the physics boundary.
  for(let x=step;x<width-step;x+=step/2){line(x,step*.53,x,step*.53+(Math.round(x/step*2)%2?3:7)*px,'#d9efbbc0',px);}
 }
 if(m.type==='glass'||m.type==='resin'){
  const g=c.createLinearGradient(0,0,width*.75,height);
  g.addColorStop(0,'#fff8');g.addColorStop(.17,'#fff1');g.addColorStop(.3,'#fff0');g.addColorStop(1,'#18233420');c.fillStyle=g;c.fillRect(0,0,width,height);
  if(m.type==='glass'){
   c.save();c.transform(1,-.10,-.34,1,0,0);
   const reflect=c.createLinearGradient(width*.1,0,width*.77,0);reflect.addColorStop(0,'#f4ffff00');reflect.addColorStop(.18,'#f4ffff76');reflect.addColorStop(.2,'#f4ffff20');reflect.addColorStop(.43,'#eaffff46');reflect.addColorStop(.45,'#eaffff08');reflect.addColorStop(.7,'#fff0');reflect.addColorStop(1,'#fff0');c.fillStyle=reflect;c.fillRect(0,-height*.2,width,height*1.5);
   c.strokeStyle='#edffff60';c.lineWidth=1.8*px;for(let i=0;i<2;i++)c.strokeRect(width*(.18+i*.22),height*.04,width*.18,height*.69);c.restore();
   c.strokeStyle='#bcefeeb0';c.lineWidth=3*px;c.strokeRect(3*px,3*px,width-6*px,height-6*px);
  }
  if(surface.kind==='rain'){for(let i=0;i<42;i++){const x=r()*width,y=r()*height;line(x,y,x-2,y+3+r()*10,'#f0ffff45',.7);}}
 }
 if(m.wear){
  for(let i=0;i<75;i++){const x=r()*width,y=r()*height,X=x+(r()-.4)*width*.09,Y=y+(r()-.5)*height*.035;line(x,y,X,Y,'#3b271d65',(.6+r()*1.15)*px);if(i%3===0)line(x,y+px,X,Y+px,'#fff4d660',.65*px);}
  // Localized burnished spots from years of contact, softly feathered.
  for(let i=0;i<7;i++){const x=r()*width,y=r()*height,rad=(.035+r()*.085)*width;const g=c.createRadialGradient(x,y,0,x,y,rad);g.addColorStop(0,i%2?'#f9dfae20':'#51332427');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(x-rad,y-rad,rad*2,rad*2);}
  // Faint school-desk scuffs, rather than obstacles or fake gameplay markings.
  if(surface.kind==='worn'||surface.kind==='exam'){
   c.save();c.translate(width*.12,height*.13);c.rotate(-.15);c.strokeStyle='#544f615e';c.lineWidth=1.3;const k=width*.026;for(const p of [-k,k]){line(p,-k*3,p,k*3,'#544f615e');line(-k*3,p,k*3,p,'#544f615e');}line(-k*2.5,-k*2.5,-k*1.4,-k*1.4,'#544f615e');line(-k*1.4,-k*2.5,-k*2.5,-k*1.4,'#544f615e');c.restore();
  }
 }
 return layer;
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
function prepareDesk(){
 const s=game.state.surface,w=view.DESK_W,h=view.DESK_H;
 const key=[s.kind,s.seed,view.economy,w,h].join(':');
 if(view.cache&&view.cacheRound===key)return;
 const width=view.economy?800:1440;
 // Generate directly into the retained layer; avoid a second full-size canvas.
 const layer=texture(s,width,Math.max(1,Math.round(width*h/w)));
 const c=layer.getContext('2d'),sx=layer.width/w,sy=layer.height/h;
 c.save();c.scale(sx,sy);c.strokeStyle='#fff8';c.lineWidth=5;c.strokeRect(3,3,w-6,h-6);c.strokeStyle='#2229';c.lineWidth=2;c.strokeRect(1,1,w-2,h-2);c.restore();
 view.cache=layer;view.cacheRound=key;
}
function paintDesk(){
 prepareDesk();
 const face=view.cache;
 let layer=document.getElementById('material');
 if(!layer||layer.firstChild!==face){
  layer?.remove();layer=document.createElement('div');layer.id='material';layer.setAttribute('aria-hidden','true');
  layer.append(face);canvas.before(layer);
 }
 const {vertical,offsetX,offsetY,scale,DESK_W:w,DESK_H:h}=view;
 const key=[vertical,offsetX,offsetY,scale,w,h,view.cacheRound].join('/');
 if(layer.positionKey===key)return;layer.positionKey=key;
 // Screen-space extrusion stays downward in portrait AND landscape. The top
 // face is exactly aligned with world coordinates; the thickness is decorative.
 const dw=(vertical?h:w)*scale,dh=(vertical?w:h)*scale,m=materials[game.state.surface.kind]||materials.formica;
 layer.style.cssText='width:'+dw+'px;height:'+dh+'px;transform:translate('+offsetX+'px,'+offsetY+'px);--table-edge:'+m.edge+';--table-depth:'+Math.max(5,Math.min(13,dw*.022))+'px';
 face.style.cssText='position:absolute;left:0;top:0;width:'+w*scale+'px;height:'+h*scale+'px;max-width:none;max-height:none;transform-origin:0 0;transform:'+(vertical?'translateX('+h*scale+'px) rotate(90deg)':'none');
}
export {paintDesk,prepareDesk,drawDesk,texture};
