// Shared direct arena surface. Canvas remains a separate input/HUD layer.
import {VS,FS,triangulateMesh} from './webgl-pen.js';
import {vertex,fragment,manifestVertex,manifestFragment,animeFragment} from './webgl-scenery.js';
import {manifestationFamily} from './power-sequence.js';
import {createVectorRenderer} from './gpu-vector.js';
import {lightingFrame,penLighting} from './scene-lighting.js';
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
let illumination,sceneView,boardRect;
const deskFS=`#version 300 es
precision highp float;
in vec2 uv;out vec4 color;
uniform sampler2D tex;uniform vec3 tint;
uniform float ambient,reflectivity;
uniform vec4 lights[2];uniform vec3 hues[2];
void main(){
 vec4 s=texture(tex,uv);vec2 p=vec2(uv.x,1.-uv.y);
 vec3 power=vec3(0.);
 for(int i=0;i<2;i++){vec2 d=p-lights[i].xy;power+=hues[i]*lights[i].z/(1.+14.*dot(d,d));}
 float key=.86+.14*(1.-p.y);
 vec3 lit=s.rgb*(ambient*key+.17)*mix(vec3(1.),tint,.20);
 lit+=power*(.19+.28*s.rgb);
 float streak=exp(-pow((p.x+p.y*.32-.3)*7.,2.));
 lit+=tint*streak*reflectivity*.06;
 color=vec4(clamp(lit,0.,1.),s.a);
}`;
// Mesh vertices are projected onto the actual desk plane along the light
// direction. Rendering their union into a mask avoids face overdraw darkening.
const shadowVS=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPosition;
uniform vec3 uX,uY,uZ,uOrigin;
uniform vec2 screen,offset,scale,lightSlope,elevation;
out vec2 pixel;
void main(){
 vec3 p=vec3(dot(uX,aPosition),dot(uY,aPosition),dot(uZ,aPosition))+uOrigin;
 float up=max(0.,-elevation.y*p.y+elevation.x*p.z);
 vec2 groundPoint=vec2(p.x,p.y+elevation.y*up)-up*lightSlope;
 pixel=offset+scale*groundPoint;
 gl_Position=vec4(pixel.x/screen.x*2.-1.,1.-pixel.y/screen.y*2.,0.,1.);
}`;
const shadowFS=`#version 300 es
precision highp float;
in vec2 pixel;out vec4 color;
uniform vec4 board;uniform float strength;
void main(){if(pixel.x<board.x||pixel.y<board.y||pixel.x>board.z||pixel.y>board.w)discard;color=vec4(0.,0.,0.,strength);}`;
const softShadowFS=`#version 300 es
precision highp float;
in vec2 uv;out vec4 color;
uniform sampler2D tex;uniform vec2 stepUV,uvScale;
void main(){
 float a=0.;
 for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 p=clamp(uv+vec2(float(x),float(y))*stepUV,vec2(0.),uvScale);a+=texture(tex,p).a;}
 color=vec4(0.,0.,0.,a/9.);
}`;
const impactVS=`#version 300 es
precision highp float;
layout(location=0) in vec2 aPosition;
layout(location=1) in vec2 aShape;
layout(location=2) in vec4 aColor;
uniform vec2 screen;
out float angle;out vec4 tint;
void main(){gl_Position=vec4(aPosition.x/screen.x*2.-1.,1.-aPosition.y/screen.y*2.,0.,1.);gl_PointSize=clamp(aShape.x,2.,48.);angle=aShape.y;tint=aColor;}`;
const impactFS=`#version 300 es
precision highp float;
in float angle;in vec4 tint;out vec4 color;
void main(){vec2 p=gl_PointCoord*2.-1.;float a=cos(angle),b=sin(angle);p=vec2(a*p.x-b*p.y,b*p.x+a*p.y);float r=abs(p.x)+2.2*abs(p.y);float alpha=(1.-smoothstep(.55,1.,r))*tint.a;vec3 c=mix(tint.rgb,vec3(1.),.55*(1.-clamp(r,0.,1.)));color=vec4(c*alpha,alpha);}`;
const nativeExitFS=`#version 300 es
precision highp float;
in vec2 uv;out vec4 color;
uniform sampler2D tex;uniform vec2 uvScale;uniform vec3 accent;uniform float progress,opacity;
void main(){vec4 s=texture(tex,uv);vec2 p=uv/uvScale;float tail=smoothstep(.73,1.,progress);float sweep=exp(-pow((p.x+p.y*.35-progress*1.5)/.12,2.));float grain=fract(sin(dot(floor(p*170.),vec2(12.9898,78.233)))*43758.5453);float keep=1.-smoothstep(grain-.14,grain+.14,tail);s.rgb=min(vec3(s.a),s.rgb+accent*sweep*.13*s.a);color=s*(opacity*mix(1.,keep,tail));}`;
let impactVAO,impactBuffer,impactDraws=0;
let gl,canvas,programs,quadVAO,triVAO,penVAO,framebuffer,depth,scratch,deskTex,overlayTex,artTex,backTex,coreTex;
let scratchW=0,scratchH=0,deskSource=null,active=false,failed=false,lost=false,queue=null,owner=null,w=0,h=0;
let shadowDraws=0,litFrames=0;
let frames=0,penDraws=0,sceneryDraws=0,animeDraws=0,uploads=0,refractions=0,bytes=0,nativeAnimeDraws=0,vectorFallbacks=0,vectorRenderer;
const meshes=new Map(),rgb=s=>{const n=typeof s==='number'?s:parseInt(s.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};
function compile(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const info=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(info);}return s;}
function makeProgram(v,f,names,attribute=false){
 const a=compile(gl.VERTEX_SHADER,v),b=compile(gl.FRAGMENT_SHADER,f),p=gl.createProgram();
 gl.attachShader(p,a);gl.attachShader(p,b);if(attribute)gl.bindAttribLocation(p,0,'a');gl.linkProgram(p);gl.deleteShader(a);gl.deleteShader(b);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS)){const info=gl.getProgramInfoLog(p);gl.deleteProgram(p);throw Error(info);}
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
  impact:makeProgram(impactVS,impactFS,['screen']),
  nativeExit:makeProgram(quadVS,nativeExitFS,['screen','origin','axisX','axisY','uvScale','tex','accent','progress','opacity']),
  desk:makeProgram(quadVS,deskFS,['screen','origin','axisX','axisY','uvScale','tex','tint','ambient','reflectivity','lights[0]','hues[0]']),
  shadow:makeProgram(shadowVS,shadowFS,['uX','uY','uZ','uOrigin','screen','offset','scale','lightSlope','elevation','board','strength']),
  softShadow:makeProgram(quadVS,softShadowFS,['screen','origin','axisX','axisY','uvScale','tex','stepUV']),
  pen:makeProgram(VS,FS.replace('scene.rgb*scene.a','scene.rgb')
    .replace('uniform float uLow;','uniform float uLow; uniform vec3 uKey,uTint,uPower; uniform float uAmbient,uReflect; uniform vec2 uDeskUV; uniform sampler2D uEnvironment;')
    .replace('normalize(vec3(-.45,-.61,.65))','normalize(uKey)')
    .replace('normalize(vec3(-.25,-.38,.89))','normalize(uKey+vec3(0.,0.,1.))')
    .replace('lit+=base*vEmission','vec3 env=texture(uEnvironment,clamp(vec2(uDeskUV.x,1.-uDeskUV.y)+n.xy*.26,vec2(.01),vec2(.99))).rgb; lit=lit*(.55+.45*uAmbient)*mix(vec3(1.),uTint,.24)+uPower*(.12+.28*base)*(.5+.5*n.z); lit+=env*spec*metal*uReflect*(1.-rough)*.32; lit+=base*vEmission')
    .replace('vec4 scene=texture(uScene,sampleUV),core=texture(uOpaque,sampleUV);','vec4 scene=texture(uScene,sampleUV),core=texture(uOpaque,sampleUV); if(uLow<.5){vec2 spread=shift*.12; scene.rgb=mix(scene.rgb,vec3(texture(uScene,clamp(sampleUV+spread,vec2(.001),vec2(.999))).r,scene.g,texture(uScene,clamp(sampleUV-spread,vec2(.001),vec2(.999))).b),.35); }'),
    ['uX','uY','uZ','uOrigin','uSeat','uBounds','uCharge','uLow','uPass','uScene','uOpaque','uOpticalSize','uKey','uTint','uPower','uAmbient','uReflect','uDeskUV','uEnvironment']),
  ground:makeProgram(vertex,fragment,['origin','aspect','base','light','t','opacity','travel','mode'],true),
  manifest:makeProgram(manifestVertex,manifestFragment,['origin','board','t','mode','family','alpha','count','height','vertical','ratio','light']),
  anime:makeProgram(vertex,animeFragment,['artTex','accent','texel','progress'],true)
 };
 quadVAO=gl.createVertexArray();penVAO=gl.createVertexArray();triVAO=gl.createVertexArray();
 gl.bindVertexArray(triVAO);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
 impactVAO=gl.createVertexArray();impactBuffer=gl.createBuffer();gl.bindVertexArray(impactVAO);gl.bindBuffer(gl.ARRAY_BUFFER,impactBuffer);
 for(const [i,n,o] of [[0,2,0],[1,2,2],[2,4,4]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,o*4);}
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
function drawLitDesk(c,v){
 const t=c.getTransform(),ww=v.DESK_W,hh=v.DESK_H;
 const u=use('desk',quadVAO);bindTex(0,deskTex);gl.uniform1i(u.tex,0);
 gl.uniform2f(u.screen,w,h);gl.uniform2f(u.origin,t.e,t.f);
 gl.uniform2f(u.axisX,t.a*ww,t.b*ww);gl.uniform2f(u.axisY,t.c*hh,t.d*hh);gl.uniform2f(u.uvScale,1,1);
 gl.uniform3fv(u.tint,illumination.tint);gl.uniform1f(u.ambient,illumination.ambient);gl.uniform1f(u.reflectivity,illumination.reflect);
 const lights=[],hues=[];for(let i=0;i<2;i++){const l=illumination.lights[i];lights.push(l?.x||0,l?.y||0,l?.strength||0,0);hues.push(...(l?.color||[0,0,0]));}
 gl.uniform4fv(u['lights[0]'],lights);gl.uniform3fv(u['hues[0]'],hues);
 gl.drawArrays(gl.TRIANGLES,0,6);litFrames++;
}
export function beginGpuScene(c,v,state=null,clock=0){
 if(v.renderer!=='25d'||!ready(c)||!v.cache){hideGpuScene();return false;}
 w=c.canvas.width;h=c.canvas.height;
 if(!w||!h||Math.max(w,h)>gl.getParameter(gl.MAX_TEXTURE_SIZE)){hideGpuScene();return false;}
 try{
  if(canvas.nextSibling!==c.canvas)c.canvas.before(canvas);
  if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
  canvas.style.width=c.canvas.style.width;canvas.style.height=c.canvas.style.height;canvas.style.display='block';
  owner=c;active=true;queue=null;sceneView=v;illumination=lightingFrame(state,clock,v);
  const d=v.pixelRatio||1,ww=(v.vertical?v.DESK_H:v.DESK_W)*v.scale,hh=(v.vertical?v.DESK_W:v.DESK_H)*v.scale*v.tilt;
  boardRect=[v.offsetX*d,v.offsetY*d,(v.offsetX+ww)*d,(v.offsetY+hh)*d];
  mainTarget();gl.disable(gl.BLEND);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  if(deskSource!==v.cache){upload(deskTex,v.cache);deskSource=v.cache;}
  if(illumination.disabled)quad(deskTex,c.getTransform(),0,0,v.DESK_W,v.DESK_H);else drawLitDesk(c,v);
  frames++;
  return true;
 }catch{hideGpuScene();return false;}
}
export function isGpuScene(c){return active&&owner===c;}
export function hideGpuScene(){active=false;owner=null;queue=null;if(canvas)canvas.style.display='none';}
export function finishGpuScene(){if(active&&(lost||gl.isContextLost()))throw Error('Arena WebGL context lost');active=false;owner=null;queue=null;}
// Release large transient render targets when leaving an active tab. Keep bounded mesh/program caches for fast resume.
export function trimGpuScene(){if(!gl||lost||failed||active||gl.isContextLost())return;hideGpuScene();for(const tex of [scratch,deskTex,overlayTex,artTex,backTex,coreTex]){if(!tex)continue;gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);}if(depth){gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH24_STENCIL8,1,1);}scratchW=scratchH=0;deskSource=null;}
export function gpuSceneStats(){return {frames,penDraws,sceneryDraws,animeDraws,shadowDraws,litFrames,impactDraws,activeLights:illumination?.lights.length||0,nativeAnimeDraws,vectorFallbacks,vectorTriangles:vectorRenderer?.stats()||0,uploads,refractions,bytes,meshCount:meshes.size,available:!!gl&&!lost&&!failed&&!gl.isContextLost(),visible:canvas?.style.display==='block',scratchPixels:scratchW*scratchH};}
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
export function sceneNativeAnime(c,panel,render,low,accent='#ffffff',progress=0){
 if(!isGpuScene(c)||!vectorRenderer)return false;
 const [pw,ph]=dimensions(panel.w,panel.h,low?512:1024);
 let ctx;
 try{
  target(pw,ph);ctx=vectorRenderer.context(panel.w,panel.h);
  render(ctx,panel.w,panel.h);ctx.finish();ctx=null;
  if(gl.isContextLost())throw Error('Context lost');
  const t=c.getTransform();mainTarget();gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const u=use('nativeExit',quadVAO);bindTex(0,scratch);gl.uniform1i(u.tex,0);gl.uniform2f(u.screen,w,h);
  gl.uniform2f(u.origin,t.a*panel.x+t.c*panel.y+t.e,t.b*panel.x+t.d*panel.y+t.f);
  gl.uniform2f(u.axisX,t.a*panel.w,t.b*panel.w);gl.uniform2f(u.axisY,t.c*panel.h,t.d*panel.h);gl.uniform2f(u.uvScale,pw/scratchW,ph/scratchH);
  gl.uniform3fv(u.accent,rgb(accent));gl.uniform1f(u.progress,progress);gl.uniform1f(u.opacity,c.globalAlpha);gl.drawArrays(gl.TRIANGLES,0,6);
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
 const lighting=penLighting(illumination,sceneView,t);
 gl.uniform3f(u.uKey,illumination.key[0],illumination.key[1],.82);gl.uniform3fv(u.uTint,illumination.tint);gl.uniform3fv(u.uPower,lighting.power);
 gl.uniform1f(u.uAmbient,illumination.ambient);gl.uniform1f(u.uReflect,illumination.reflect);gl.uniform2fv(u.uDeskUV,lighting.uv);gl.uniform1i(u.uEnvironment,2);bindTex(2,deskTex);
 bindTex(0,backTex);bindTex(1,coreTex);gl.uniform1i(u.uPass,0);gl.drawArrays(gl.TRIANGLES,0,e.count);
 if(e.transparent){bindTex(1,coreTex);gl.copyTexImage2D(gl.TEXTURE_2D,0,gl.RGBA,0,0,pw,ph,0);gl.uniform1i(u.uPass,1);gl.drawArrays(gl.TRIANGLES,0,e.count);refractions++;}
 quad(scratch,identity,x,y,pw,ph,alpha,pw/scratchW,ph/scratchH);penDraws++;
}
export function nativeShadows(c){return isGpuScene(c)&&queue!==null&&!illumination.disabled;}
function shadowBatch(batch){
 if(illumination.disabled||!batch.length)return;
 const [pw,ph]=dimensions(w,h,illumination.low?384:768);target(pw,ph);
 const u=use('shadow',penVAO);gl.uniform2f(u.screen,w,h);gl.uniform4fv(u.board,boardRect);
 gl.uniform2f(u.lightSlope,illumination.key[0]*.85,illumination.key[1]*.65*sceneView.tilt);
 for(const cmd of batch){
  const {mesh,pose,projection,materials,t,alpha}=cmd;
  const strength=(pose.shadowStrength??1)*alpha*.34;if(strength<=.01)continue;
  const e=meshBuffer(mesh,materials);gl.bindBuffer(gl.ARRAY_BUFFER,e.buffer);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,STRIDE*4,0);
  for(const [i,name] of ['uX','uY','uZ'].entries())gl.uniform3fv(u[name],projection.rows[i]);
  gl.uniform3fv(u.uOrigin,projection.origin);
  const a=(pose.elevation??45)*Math.PI/180;gl.uniform2f(u.elevation,Math.sin(a),Math.cos(a));
  gl.uniform2f(u.offset,t.e,t.f-(pose.shadowDrop||0)*t.d);gl.uniform2f(u.scale,t.a,t.d);gl.uniform1f(u.strength,strength);
  gl.drawArrays(gl.TRIANGLES,0,e.count);shadowDraws++;
 }
 mainTarget();gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 const q=use('softShadow',quadVAO);bindTex(0,scratch);gl.uniform1i(q.tex,0);gl.uniform2f(q.screen,w,h);gl.uniform2f(q.origin,0,0);gl.uniform2f(q.axisX,w,0);gl.uniform2f(q.axisY,0,h);gl.uniform2f(q.uvScale,pw/scratchW,ph/scratchH);gl.uniform2f(q.stepUV,1/scratchW,1/scratchH);gl.drawArrays(gl.TRIANGLES,0,6);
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
 flushGpuOverlay(c);shadowBatch(batch);for(const cmd of batch)pen(cmd);
 if(gl.isContextLost())throw Error('Arena WebGL context lost');
}

export function sceneImpactParticles(c,particles,reduced=false){
 if(!isGpuScene(c)||reduced||!particles.length)return false;
 const t=c.getTransform(),scale=Math.max(.1,Math.hypot(t.a,t.b),Math.hypot(t.c,t.d)),data=[];
 for(const p of particles.slice(0,45)){
  if(!(p.life>0))continue;
  const a=Math.max(0,p.life),angle=p.angle+1-a+Math.atan2(t.b,t.a);
  const col=/^#[0-9a-f]{6}$/i.test(p.color)?rgb(p.color):[1,.88,.65];
  data.push(t.a*p.x+t.c*p.y+t.e,t.b*p.x+t.d*p.y+t.f,2.8*p.size*Math.sqrt(a)*scale,angle,...col,a**.65);
 }
 if(!data.length)return true;
 mainTarget();gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 const u=use('impact',impactVAO);gl.uniform2f(u.screen,w,h);gl.bindBuffer(gl.ARRAY_BUFFER,impactBuffer);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STREAM_DRAW);gl.drawArrays(gl.POINTS,0,data.length/8);impactDraws++;return true;
}
