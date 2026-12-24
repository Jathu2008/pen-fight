// Shared direct arena surface. Canvas remains a separate input/HUD layer.
import {VS,FS,triangulateMesh} from './webgl-pen.js';
import {vertex,fragment,manifestVertex,manifestFragment,animeFragment} from './webgl-scenery.js';
import {manifestationFamily} from './power-sequence.js';
import {createVectorRenderer} from './gpu-vector.js';
const MAX_BYTES=16*1024*1024,MAX_MESHES=48,STRIDE=22;
const quadVS=`#version 300 es
precision highp float;
uniform vec2 screen,origin,axisX,axisY,uvScale;
out vec2 uv;
void main(){
 int i=gl_VertexID;
 vec2 p=vec2((i==1||i==2||i==4)?1.:0.,(i==2||i==4||i==5)?1.:0.);
 vec2 q=origin+axisX*p.x+axisY*p.y;
 uv=vec2(p.x,1.-p.y)*uvScale;
 gl_Position=vec4(q.x/screen.x*2.-1.,1.-q.y/screen.y*2.,0.,1.);
}`;
const quadFS=`#version 300 es
precision highp float;
in vec2 uv;out vec4 color;
uniform sampler2D tex;uniform float opacity;
void main(){color=texture(tex,uv)*opacity;}`;
let gl,canvas,programs,quadVAO,triVAO,penVAO,framebuffer,depth,scratch,deskTex,overlayTex,artTex,backTex,coreTex;
let scratchW=0,scratchH=0,deskSource=null,active=false,failed=false,lost=false,queue=null,owner=null,w=0,h=0;
let frames=0,penDraws=0,sceneryDraws=0,animeDraws=0,uploads=0,refractions=0,bytes=0,nativeAnimeDraws=0,vectorFallbacks=0,vectorRenderer;
const meshes=new Map(),rgb=s=>{const n=typeof s==='number'?s:parseInt(s.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};
function compile(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
function makeProgram(v,f,names,attribute=false){
 const a=compile(gl.VERTEX_SHADER,v),b=compile(gl.FRAGMENT_SHADER,f),p=gl.createProgram();
 gl.attachShader(p,a);gl.attachShader(p,b);if(attribute)gl.bindAttribLocation(p,0,'a');gl.linkProgram(p);gl.deleteShader(a);gl.deleteShader(b);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 return {p,u:Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(p,n)]))};
}
function texture(){
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
 for(const [p,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,p,v);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);return t;
}
function init(){
 programs={
  quad:makeProgram(quadVS,quadFS,['screen','origin','axisX','axisY','uvScale','tex','opacity']),
  pen:makeProgram(VS,FS.replace('scene.rgb*scene.a','scene.rgb'),['uX','uY','uZ','uOrigin','uSeat','uBounds','uCharge','uLow','uPass','uScene','uOpaque','uOpticalSize']),
  ground:makeProgram(vertex,fragment,['origin','aspect','base','light','t','opacity','travel','mode'],true),
  manifest:makeProgram(manifestVertex,manifestFragment,['origin','board','t','mode','family','alpha','count','height','vertical','ratio','light']),
  anime:makeProgram(vertex,animeFragment,['artTex','accent','texel','progress'],true)
 };
 quadVAO=gl.createVertexArray();penVAO=gl.createVertexArray();triVAO=gl.createVertexArray();
 gl.bindVertexArray(triVAO);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
 framebuffer=gl.createFramebuffer();depth=gl.createRenderbuffer();scratch=texture();deskTex=texture();overlayTex=texture();artTex=texture();backTex=texture();coreTex=texture();
 scratchW=scratchH=0;deskSource=null;meshes.clear();bytes=0;
 vectorRenderer=null;try{vectorRenderer=createVectorRenderer(gl);}catch(error){console.warn('Native illustration renderer unavailable',error);}
}
function ready(c){
 if(failed||lost)return false;
 if(!canvas){
  try{
   canvas=c.canvas.ownerDocument.createElement('canvas');canvas.id='gpu-arena';canvas.setAttribute('aria-hidden','true');
   canvas.style.cssText='position:absolute;left:0;top:0;pointer-events:none;max-width:none;display:none';
   gl=canvas.getContext('webgl2',{alpha:true,depth:false,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:true});
   if(!gl){failed=true;return false;}
   canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;canvas.style.display='none';});
   canvas.addEventListener('webglcontextrestored',()=>{try{init();lost=false;}catch{failed=true;}});
   init();
  }catch{failed=true;return false;}
 }
 return !!gl&&!gl.isContextLost();
}
function mainTarget(){
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.DEPTH_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.CULL_FACE);
}
function bindTex(unit,t){gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);}
function upload(t,source){
 bindTex(0,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
 try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);}
 finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);}
 uploads++;
}
function use(name,vao){const p=programs[name];gl.useProgram(p.p);gl.bindVertexArray(vao);return p.u;}
const identity={a:1,b:0,c:0,d:1,e:0,f:0};
function quad(tex,t,x,y,width,height,alpha=1,uvX=1,uvY=1){
 mainTarget();gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 const u=use('quad',quadVAO);bindTex(0,tex);gl.uniform1i(u.tex,0);gl.uniform1f(u.opacity,alpha);
 gl.uniform2f(u.screen,w,h);gl.uniform2f(u.origin,t.a*x+t.c*y+t.e,t.b*x+t.d*y+t.f);
 gl.uniform2f(u.axisX,t.a*width,t.b*width);gl.uniform2f(u.axisY,t.c*height,t.d*height);gl.uniform2f(u.uvScale,uvX,uvY);
 gl.drawArrays(gl.TRIANGLES,0,6);
}
export function beginGpuScene(c,v){
 if(v.renderer!=='25d'||!ready(c)||!v.cache){hideGpuScene();return false;}
 w=c.canvas.width;h=c.canvas.height;
 if(!w||!h||Math.max(w,h)>gl.getParameter(gl.MAX_TEXTURE_SIZE)){hideGpuScene();return false;}
 try{
  if(canvas.nextSibling!==c.canvas)c.canvas.before(canvas);
  if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
  canvas.style.width=c.canvas.style.width;canvas.style.height=c.canvas.style.height;canvas.style.display='block';
  owner=c;active=true;queue=null;
  mainTarget();gl.disable(gl.BLEND);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  if(deskSource!==v.cache){upload(deskTex,v.cache);deskSource=v.cache;}
  quad(deskTex,c.getTransform(),0,0,v.DESK_W,v.DESK_H);frames++;
  return true;
 }catch{hideGpuScene();return false;}
}
export function isGpuScene(c){return active&&owner===c;}
export function hideGpuScene(){active=false;owner=null;queue=null;if(canvas)canvas.style.display='none';}
export function finishGpuScene(){if(active&&(lost||gl.isContextLost()))throw Error('Arena WebGL context lost');active=false;owner=null;queue=null;}
export function gpuSceneStats(){return {frames,penDraws,sceneryDraws,animeDraws,nativeAnimeDraws,vectorFallbacks,vectorTriangles:vectorRenderer?.stats()||0,uploads,refractions,bytes,meshCount:meshes.size,available:!!gl&&!lost&&!failed&&!gl.isContextLost(),visible:canvas?.style.display==='block',scratchPixels:scratchW*scratchH};}
export function flushGpuOverlay(c){
 if(!isGpuScene(c))return;
 if(lost||gl.isContextLost())throw Error('Arena WebGL context lost');
 upload(overlayTex,c.canvas);quad(overlayTex,identity,0,0,w,h);
 c.save();c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);c.restore();
}
function target(pw,ph,withDepth=false){
 const grow=n=>2**Math.ceil(Math.log2(Math.max(32,n)));
 if(pw>scratchW||ph>scratchH){
  scratchW=Math.max(scratchW,grow(pw));scratchH=Math.max(scratchH,grow(ph));
  bindTex(0,scratch);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,scratchW,scratchH,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH24_STENCIL8,scratchW,scratchH);
 }
 gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,scratch,0);
 gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.RENDERBUFFER,depth);
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Arena scratch framebuffer incomplete');
 gl.viewport(0,0,pw,ph);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,pw,ph);
 gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,0);
 if(withDepth){gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.clearDepth(1);}
 else gl.disable(gl.DEPTH_TEST);
 gl.clear(gl.COLOR_BUFFER_BIT|(withDepth?gl.DEPTH_BUFFER_BIT:0));
}
function composite(c,pw,ph,x,y,ww,hh){
 quad(scratch,c.getTransform(),x,y,ww,hh,c.globalAlpha,pw/scratchW,ph/scratchH);
}
function dimensions(ww,hh,limit){const r=limit/Math.max(ww,hh);return [Math.max(1,Math.round(ww*r)),Math.max(1,Math.round(hh*r)),r];}
export function sceneScenery(c,ww,hh,e,t,p,opacity,low){
 if(!isGpuScene(c))return false;
 const [pw,ph]=dimensions(ww,hh,low?256:512);target(pw,ph);
 const u=use('ground',triVAO);gl.uniform2f(u.origin,e.x/ww,e.y/hh);
 const m=Math.min(ww,hh);gl.uniform2f(u.aspect,ww/m,hh/m);
 gl.uniform3fv(u.base,rgb(p[1]));gl.uniform3fv(u.light,rgb(p[2]));gl.uniform1f(u.t,t);gl.uniform1f(u.opacity,opacity);gl.uniform1f(u.travel,p[4]);gl.uniform1i(u.mode,p[0]);
 gl.drawArrays(gl.TRIANGLES,0,3);composite(c,pw,ph,0,0,ww,hh);sceneryDraws++;return true;
}
export function sceneManifest(c,ww,hh,e,t,p,alpha,v,count){
 if(!isGpuScene(c))return false;
 const [pw,ph,ratio]=dimensions(ww,hh,v.economy?384:768);target(pw,ph);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 const u=use('manifest',quadVAO);gl.uniform2f(u.origin,e.x,e.y);gl.uniform2f(u.board,ww,hh);gl.uniform1f(u.t,t);gl.uniform1f(u.mode,p[0]);gl.uniform1f(u.family,manifestationFamily(p[0]));gl.uniform1f(u.alpha,alpha);gl.uniform1f(u.count,count);gl.uniform1f(u.height,Math.sqrt(Math.max(0,1-v.tilt*v.tilt))/v.tilt);gl.uniform1f(u.vertical,v.vertical?1:0);gl.uniform1f(u.ratio,ratio);gl.uniform3fv(u.light,rgb(p[2]));
 gl.drawArrays(gl.POINTS,0,count);composite(c,pw,ph,0,0,ww,hh);sceneryDraws++;return true;
}
// Direct vector art, with no per-frame anime texture upload. Preserve the
// existing timing, artwork, public results and fallback on unsupported devices.
export function sceneNativeAnime(c,panel,render,low){
 if(!isGpuScene(c)||!vectorRenderer)return false;
 const [pw,ph]=dimensions(panel.w,panel.h,low?512:1024);
 let ctx;
 try{
  target(pw,ph);ctx=vectorRenderer.context(panel.w,panel.h);
  render(ctx,panel.w,panel.h);ctx.finish();ctx=null;
  if(gl.isContextLost())throw Error('Context lost');
  composite(c,pw,ph,panel.x,panel.y,panel.w,panel.h);
  animeDraws++;nativeAnimeDraws++;return true;
 }catch(error){
  ctx?.finish();gl.disable(gl.STENCIL_TEST);gl.colorMask(true,true,true,true);mainTarget();
  vectorFallbacks++;return false;
 }
}
export function sceneAnime(c,source,panel,accent,progress){
 if(!isGpuScene(c))return false;
 const pw=source.width,ph=source.height;upload(artTex,source);target(pw,ph);
 const u=use('anime',triVAO);bindTex(0,artTex);gl.uniform1i(u.artTex,0);gl.uniform3fv(u.accent,rgb(accent));gl.uniform2f(u.texel,1/pw,1/ph);gl.uniform1f(u.progress,progress);gl.drawArrays(gl.TRIANGLES,0,3);
 composite(c,pw,ph,panel.x,panel.y,panel.w,panel.h);animeDraws++;return true;
}
function meshBuffer(mesh,materials){
 let e=meshes.get(mesh);
 if(!e){
  const {data,lo,hi,count,transparent}=triangulateMesh(mesh,materials);
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  e={buffer,lo,hi,count,transparent,bytes:data.byteLength};
  while(meshes.size&&(meshes.size>=MAX_MESHES||bytes+e.bytes>MAX_BYTES)){const k=meshes.keys().next().value,old=meshes.get(k);gl.deleteBuffer(old.buffer);bytes-=old.bytes;meshes.delete(k);}
  bytes+=e.bytes;
 }meshes.delete(mesh);meshes.set(mesh,e);return e;
}
export function projectedRect(lo,hi,projection,t,width,height){
 if(Math.abs(t.b)>.00001||Math.abs(t.c)>.00001||!(t.a>0&&t.d>0))return null;
 const rect=[];
 for(let axis=0;axis<2;axis++){
  let min=projection.origin[axis],max=min;
  for(let j=0;j<3;j++){const a=projection.rows[axis][j]*lo[j],b=projection.rows[axis][j]*hi[j];min+=Math.min(a,b);max+=Math.max(a,b);}
  const scale=axis?t.d:t.a,offset=axis?t.f:t.e,limit=axis?height:width;
  rect.push([Math.max(0,Math.floor(min*scale+offset)-2),Math.min(limit,Math.ceil(max*scale+offset)+2)]);
 }
 const x=rect[0][0],y=rect[1][0],pw=rect[0][1]-x,ph=rect[1][1]-y;
 return {x,y,pw,ph,bounds:[(x-t.e)/t.a,(y-t.f)/t.d,pw/t.a,ph/t.d]};
}
function pen(cmd){
 const {mesh,pose,projection,materials,t,alpha}=cmd,e=meshBuffer(mesh,materials);
 const box=projectedRect(e.lo,e.hi,projection,t,w,h);if(!box||box.pw<=0||box.ph<=0)return;
 const {x,y,pw,ph,bounds}=box;
 if(e.transparent){mainTarget();bindTex(0,backTex);gl.copyTexImage2D(gl.TEXTURE_2D,0,gl.RGBA,x,h-y-ph,pw,ph,0);}
 target(pw,ph,true);const u=use('pen',penVAO);gl.bindBuffer(gl.ARRAY_BUFFER,e.buffer);
 for(const [i,n,offset] of [[0,3,0],[1,3,3],[2,3,6],[3,3,9],[4,4,12],[5,4,16],[6,2,20]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,STRIDE*4,offset*4);}
 for(const [i,name] of ['uX','uY','uZ'].entries())gl.uniform3fv(u[name],projection.rows[i]);
 gl.uniform3fv(u.uOrigin,projection.origin);gl.uniform3fv(u.uSeat,rgb(pose.seat));gl.uniform4fv(u.uBounds,bounds);gl.uniform1f(u.uCharge,pose.charge||0);gl.uniform1f(u.uLow,pose.low?1:0);
 gl.uniform1i(u.uScene,0);gl.uniform1i(u.uOpaque,1);gl.uniform3f(u.uOpticalSize,pw,ph,mesh.W*t.a*.8);
 bindTex(0,backTex);bindTex(1,coreTex);gl.uniform1i(u.uPass,0);gl.drawArrays(gl.TRIANGLES,0,e.count);
 if(e.transparent){bindTex(1,coreTex);gl.copyTexImage2D(gl.TEXTURE_2D,0,gl.RGBA,0,0,pw,ph,0);gl.uniform1i(u.uPass,1);gl.drawArrays(gl.TRIANGLES,0,e.count);refractions++;}
 quad(scratch,identity,x,y,pw,ph,alpha,pw/scratchW,ph/scratchH);penDraws++;
}
export function beginPenBatch(c){if(isGpuScene(c))queue=[];}
export function queueScenePen(c,mesh,pose,projection,materials){
 if(!isGpuScene(c)||!queue)return false;
 const t=c.getTransform();if(Math.abs(t.b)>.00001||Math.abs(t.c)>.00001||!(t.a>0&&t.d>0))return false;
 queue.push({mesh,pose,projection,materials,t,alpha:c.globalAlpha});return true;
}
export function finishPenBatch(c){
 if(!isGpuScene(c)||!queue)return;
 const batch=queue;queue=null;
 flushGpuOverlay(c);for(const cmd of batch)pen(cmd);
 if(gl.isContextLost())throw Error('Arena WebGL context lost');
}
