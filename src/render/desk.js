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
 const broad=noiseGrid(r,7,9),grain=noiseGrid(r,9,122),fine=noiseGrid(r,25,190),pore=noiseGrid(r,54,37);
 const phase=r()*6.28, knots=Array.from({length:3},()=>[.14+r()*.72,.12+r()*.76,.015+r()*.025]);
 const layer=document.createElement('canvas');layer.width=width;layer.height=height;
 const c=layer.getContext('2d'),image=c.createImageData(width,height),d=image.data;
 for(let y=0;y<height;y++){const v=y/(height-1);for(let x=0;x<width;x++){
  const u=x/(width-1),i=(y*width+x)*4;
  let tone=0,grainShift=0,noise=r()*2-1,local=broad(u,v);
  if(m.type==='wood'){
   // Curving longitudinal fibres, growth bands, pores and elliptical knots.
   let wave=v+.011*Math.sin(u*8+phase)+.007*Math.sin(u*19+v*7)+.022*broad(u,v);
   for(const [kx,ky,kr] of knots){const dx=(u-kx)*.38,dy=v-ky,dist=Math.hypot(dx,dy);if(dist<kr*3){wave+=dy*.43*Math.exp(-dist*dist/(kr*kr*2));tone-=28*Math.exp(-dist*dist/(kr*kr*.25));tone+=7*Math.sin(dist*390)*Math.exp(-dist/(kr*1.5));}}
   wave=clamp(wave,0,1);
   const rings=Math.sin(wave*310+local*6),fibres=grain(u,wave),micro=fine(u,wave);
   tone+=(m.grain||.9)*(local*18+fibres*24+micro*13+rings*9+(rings<-.84?-10:0))+noise*3;
   if(m.planks){const j=Math.min(5,Math.floor(v*6)),f=v*6-j;tone+=(j%3-1)*12;if(f<.012||f>.991)tone-=46;else if(f<.027)tone+=13;}
   grainShift=4*local;
  }else if(m.type==='laminate'){
   tone=local*4+noise*5+(noise<-.91?-35:noise>.92?27:0)+pore(u,v)*5;
  }else if(m.type==='resin'){
   tone=local*6+noise*4+pore(u,v)*3;
  }else if(m.type==='mat'){
   tone=local*4+noise*3+pore(u,v)*4;
  }else {
   tone=local*2+noise*2;
  }
  const light= m.light==='lamp'?65*Math.exp(-((u-.24)**2+(v-.23)**2)*9)-13:14*(1-u)-10*v;
  tone+=light;
  const vignette=9*((u-.5)**2+(v-.5)**2);tone-=vignette;
  d[i]=clamp(m.base[0]+tone+grainShift,0,255);d[i+1]=clamp(m.base[1]+tone,0,255);d[i+2]=clamp(m.base[2]+tone-grainShift,0,255);d[i+3]=255;
 }}
 c.putImageData(image,0,0);
 // Surface-specific physical details in texture coordinates.
 const line=(x,y,X,Y,color,w=1)=>{c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();};
 if(m.type==='mat'){
  const step=width/38;
  for(let x=step;x<width;x+=step)line(x,0,x,height,Math.round(x/step)%5?'#d9efbb48':'#d9efbb90',Math.round(x/step)%5?.65:1.3);
  for(let y=step;y<height;y+=step)line(0,y,width,y,Math.round(y/step)%5?'#d9efbb48':'#d9efbb90',Math.round(y/step)%5?.65:1.3);
  c.strokeStyle='#e0edc0a0';c.lineWidth=1.3;c.strokeRect(step/2,step/2,width-step,height-step);
 }
 if(m.type==='glass'||m.type==='resin'){
  const g=c.createLinearGradient(0,0,width*.75,height);
  g.addColorStop(0,'#fff8');g.addColorStop(.17,'#fff1');g.addColorStop(.3,'#fff0');g.addColorStop(1,'#18233420');c.fillStyle=g;c.fillRect(0,0,width,height);
  if(m.type==='glass'){c.save();c.transform(1,-.10,-.34,1,0,0);c.fillStyle='#f4ffff26';for(let i=0;i<3;i++)c.fillRect(width*(.13+i*.17),-height*.2,width*.10,height*1.5);c.restore();}
  if(surface.kind==='rain'){for(let i=0;i<42;i++){const x=r()*width,y=r()*height;line(x,y,x-2,y+3+r()*10,'#f0ffff45',.7);}}
 }
 if(m.wear){
  for(let i=0;i<46;i++){const x=r()*width,y=r()*height;line(x,y,x+(r()-.4)*width*.09,y+(r()-.5)*height*.035,i%3?'#3b271d32':'#fff4d64c',.7+r()*.7);}
  // Faint school-desk scuffs, rather than obstacles or fake gameplay markings.
  if(surface.kind==='worn'||surface.kind==='exam'){
   c.save();c.translate(width*.12,height*.13);c.rotate(-.15);c.strokeStyle='#544f615e';c.lineWidth=1.3;const k=width*.026;for(const p of [-k,k]){line(p,-k*3,p,k*3,'#544f615e');line(-k*3,p,k*3,p,'#544f615e');}line(-k*2.5,-k*2.5,-k*1.4,-k*1.4,'#544f615e');line(-k*1.4,-k*2.5,-k*2.5,-k*1.4,'#544f615e');c.restore();
  }
 }
 return layer;
}
function drawDesk(){
 const s=game.state.surface,w=view.DESK_W,h=view.DESK_H,c=view.ctx;
 const tex=texture(s,view.economy?720:1200,Math.max(1,Math.round((view.economy?720:1200)*h/w)));
 c.save();c.imageSmoothingEnabled=true;c.drawImage(tex,0,0,w,h);
 // A subtle bevel along the exact physics boundary.
 c.strokeStyle='#fff7';c.lineWidth=4;c.strokeRect(3,3,w-6,h-6);
 c.strokeStyle='#2229';c.lineWidth=2;c.strokeRect(1,1,w-2,h-2);c.restore();
}
function prepareDesk(){
 const s=game.state.surface,w=view.DESK_W,h=view.DESK_H;
 const key=[s.kind,s.seed,view.economy,w,h].join(':');
 if(view.cache&&view.cacheRound===key)return;
 const layer=document.createElement('canvas'),width=view.economy?720:1200;
 layer.width=width;layer.height=Math.max(1,Math.round(width*h/w));
 const old=view.ctx;
 try{view.ctx=layer.getContext('2d');view.ctx.scale(layer.width/w,layer.height/h);drawDesk();}finally{view.ctx=old;}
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
 layer.style.cssText='width:'+dw+'px;height:'+dh+'px;transform:translate('+offsetX+'px,'+offsetY+'px);--table-edge:'+m.edge+';--table-depth:'+Math.max(4,Math.min(9,dw*.015))+'px';
 face.style.cssText='position:absolute;left:0;top:0;width:'+w*scale+'px;height:'+h*scale+'px;max-width:none;max-height:none;transform-origin:0 0;transform:'+(vertical?'translateX('+h*scale+'px) rotate(90deg)':'none');
}
export {paintDesk,prepareDesk,drawDesk,texture};
