// Shared, lazily created WebGL2 mesh compositor. No DOM overlay or physics state.
// Keeping the existing Canvas composition preserves exact FX / input / UI layering.
import { materialProfile,opticalProfile } from './pen-materials.js';
import {canvas as arenaCanvas,view} from '../runtime.js';
const MAX_BUFFERS=48, MAX_BYTES=16*1024*1024, STRIDE=22;
export const VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec3 aColor;
layout(location=3) in vec3 aLight;
layout(location=4) in vec4 aFlags; // seat, emission, face axial coordinate, decal
layout(location=5) in vec4 aFinish; // roughness, metallic, pattern, strength
layout(location=6) in vec2 aOptics;
uniform vec3 uX,uY,uZ,uOrigin,uSeat;
uniform vec4 uBounds;
uniform float uCharge;
flat out vec3 vBase;
flat out vec3 vNormal;
flat out vec3 vLight;
flat out vec4 vFinish;
flat out float vEmission;
flat out vec2 vOptics;
out vec3 vLocal;
void main(){
 vec3 p=vec3(dot(uX,aPosition),dot(uY,aPosition),dot(uZ,aPosition))+uOrigin;
 vec3 n=vec3(dot(uX,aNormal),dot(uY,aNormal),dot(uZ,aNormal));
 vNormal=normalize(n);
 vBase=mix(aColor,uSeat,aFlags.x);
 vLight=aLight;
 vFinish=aFinish;
 vOptics=aOptics;
 vEmission=aFlags.y*(.08+uCharge*(.14+.42*(.5+.5*cos(aFlags.z*.1-uCharge*9.))));
 vLocal=aPosition;
 gl_Position=vec4((p.x-uBounds.x)*2./uBounds.z-1.,1.-(p.y-uBounds.y)*2./uBounds.w,-p.z/2048.-aFlags.w*.00004,1.);
}`;
export const FS=`#version 300 es
precision highp float;
flat in vec3 vBase;
flat in vec3 vNormal;
flat in vec3 vLight;
flat in vec4 vFinish;
flat in float vEmission;
flat in vec2 vOptics;
in vec3 vLocal;
uniform float uLow;
uniform int uPass;
uniform sampler2D uScene,uOpaque;
uniform vec3 uOpticalSize;
out vec4 color;
float noise(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,39.425)))*43758.5453);}
void main(){
 vec3 n=normalize(vNormal);
 if(n.z<=.0001)discard;
 bool transparent=vOptics.x>0.;
 if((uPass==0&&transparent)||(uPass==1&&!transparent))discard;
 float rough=vFinish.x,metal=vFinish.y,kind=vFinish.z,strength=vFinish.w;
 vec3 p=vLocal;
 float pattern=0.;
 vec3 tint=vec3(1.);
 // All coordinates are model-local: finishes roll with the barrel.
 // High-frequency detail is suppressed on economy devices and tiny meshes.
 if(uLow<.5){
  if(kind==1.)pattern=(noise(floor(p*2.))-.5)*.65;
  else if(kind==2.)pattern=sin(p.x*.32+p.y*6.+p.z*6.)*.38;
  else if(kind==3.){vec2 uv=vec2(p.x*.45,(p.y+p.z)*.65);vec2 cell=floor(uv);pattern=(mod(cell.x+cell.y,2.)-.5)*(.65+.25*sin(uv.x*8.));}
  else if(kind==4.)pattern=sin(p.x*.19+sin(p.y*.7)*2.+cos(p.z*.6))*.65;
  else if(kind==5.)pattern=sin((p.y+p.z)*2.1+sin(p.x*.07)*1.7+sin(p.x*.17+p.z)*.7)*.65;
  else if(kind==8.)pattern=sin(p.x*.33+p.y*1.8+sin(p.z*2.))* .26;
  else if(kind==10.)pattern=step(.965,noise(floor(p*.9)))*1.2-.08;
 }
 if(kind==6.||kind==9.||kind==10.){
  float shift=(1.-n.z)*4.+n.x*2.+p.x*.025;
  tint=.86+.27*cos(shift+vec3(0.,2.1,4.2));
 }
 if(kind==7.){pattern+=pow(1.-n.z,2.)*.8;tint=vec3(.83,1.08,1.16);}
 vec3 base=clamp(vBase*mix(vec3(1.),tint,strength*2.)*(1.+pattern*strength),0.,1.);
 float diffuse=max(0.,dot(n,normalize(vec3(-.45,-.61,.65))));
 float exponent=mix(70.,3.,rough);
 float glint=pow(max(0.,dot(n,normalize(vec3(-.25,-.38,.89)))),exponent);
 float rim=pow(1.-n.z,2.);
 // Analytic studio-light bands, not sampled environment reflections.
 float reflection=pow(max(0.,1.-abs(n.y+.22)*3.),mix(5.,1.,rough));
 vec3 spec=mix(vec3(.78),base,metal);
 vec3 lit=base*(vLight.x+diffuse*vLight.y)*(1.-metal*.26);
 lit+=spec*(glint*(.15+vLight.z)*(1.-rough*.65)+reflection*metal*.35);
 lit+=mix(base,vec3(.72,.85,1.),.45)*rim*(kind==7.? .24:.05+.06*rough);
 lit+=base*vEmission+vec3(vEmission*.13);
 if(transparent){
  float ior=vOptics.y;
  float f0=pow((ior-1.)/(ior+1.),2.);
  float fresnel=f0+(1.-f0)*pow(1.-n.z,5.);
  vec3 ray=refract(vec3(0.,0.,-1.),n,1./ior);
  vec2 uv=gl_FragCoord.xy/uOpticalSize.xy;
  vec2 shift=vec2(ray.x,-ray.y)*uOpticalSize.z/uOpticalSize.xy;
  vec2 sampleUV=clamp(uv+shift,vec2(.001),vec2(.999));
  vec4 scene=texture(uScene,sampleUV),core=texture(uOpaque,sampleUV);
  // Opaque internal geometry overlays the actual captured backdrop.
  float behindAlpha=core.a+scene.a*(1.-core.a);
  vec3 behind=core.rgb+scene.rgb*scene.a*(1.-core.a);
  float trans=vOptics.x*(1.-fresnel),surfaceAlpha=1.-trans;
  vec3 absorption=mix(vec3(1.),max(base,vec3(.15)),.24);
  vec3 premul=clamp(lit,0.,1.)*surfaceAlpha+behind*absorption*trans;
  color=vec4(premul,surfaceAlpha+behindAlpha*trans);
 }else color=vec4(clamp(lit,0.,1.),1.);
}`;
let canvas,gl,program,uniforms,vao,sceneTexture,opaqueTexture,backdrop,attempted=false,lost=false,draws=0,bytes=0,refractions=0;
const buffers=new Map();
const rgb=n=>[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];
export function triangulateMesh(mesh,materials){
 let transparent=false;
 const vertices=[],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<mesh.vertices.length;i++){const axis=i%3;lo[axis]=Math.min(lo[axis],mesh.vertices[i]);hi[axis]=Math.max(hi[axis],mesh.vertices[i]);}
 function face(f,decal=false,parent=f){
  const color=rgb(mesh.palette[f.material]),light=materials[f.material],finish=materialProfile(mesh.designId,mesh.tier,f.material),optics=opticalProfile(mesh.designId,mesh.tier,f.material);
  transparent||=optics[0]>0;
  for(let j=1;j<f.ids.length-1;j++)for(const id of [f.ids[0],f.ids[j],f.ids[j+1]]){
   const i=id*3;
   vertices.push(mesh.vertices[i],mesh.vertices[i+1],mesh.vertices[i+2],parent.nx,parent.ny,parent.nz,...color,...light,f.material==='seat'?1:0,f.material==='emit'?1:0,f.x,decal?1:0,...finish,...optics);
  }
 }
 for(const f of mesh.faces){face(f);for(const decal of f.decals||[])face(decal,true,f);}
 return {data:new Float32Array(vertices),lo,hi,transparent,count:vertices.length/STRIDE};
}
function shader(type,source){
 const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const log=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(log);}
 return s;
}
function initProgram(){
 const previewFS=FS.replace('uniform float uLow;','uniform float uLow; uniform vec3 uStudioKey; uniform vec2 uFinishFrom,uFinishTarget; uniform float uFinishMix;')
 .replace('vec3 p=vLocal;','if(distance(vFinish.xy,uFinishTarget)<.001){rough=mix(uFinishFrom.x,rough,uFinishMix);metal=mix(uFinishFrom.y,metal,uFinishMix);} vec3 p=vLocal;')
 .replace('normalize(vec3(-.45,-.61,.65))','normalize(uStudioKey)')
 .replace('normalize(vec3(-.25,-.38,.89))','normalize(uStudioKey+vec3(.20,.23,.24))');
 const a=shader(gl.VERTEX_SHADER,VS),b=shader(gl.FRAGMENT_SHADER,previewFS);
 program=gl.createProgram();gl.attachShader(program,a);gl.attachShader(program,b);gl.linkProgram(program);
 gl.deleteShader(a);gl.deleteShader(b);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 uniforms=Object.fromEntries(['uX','uY','uZ','uOrigin','uSeat','uBounds','uCharge','uLow','uPass','uScene','uOpaque','uOpticalSize','uStudioKey','uFinishFrom','uFinishTarget','uFinishMix'].map(n=>[n,gl.getUniformLocation(program,n)]));
 vao=gl.createVertexArray();
 sceneTexture=makeTexture();opaqueTexture=makeTexture();
}
function makeTexture(){
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;
}
function ready(){
 if(!attempted){
  attempted=true;
  if(typeof document==='undefined')return false;
  try{
   canvas=document.createElement('canvas');canvas.width=canvas.height=128;
   gl=canvas.getContext('webgl2',{alpha:true,antialias:true,depth:true,premultipliedAlpha:true,preserveDrawingBuffer:true,powerPreference:'default'});
   if(!gl)return false;
   canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;buffers.clear();bytes=0;program=null;});
   canvas.addEventListener('webglcontextrestored',()=>{lost=false;try{initProgram();}catch{lost=true;}});
   initProgram();
  }catch{lost=true;return false;}
 }
 return !!gl&&!lost&&!gl.isContextLost()&&!!program;
}
export function gpuPenStats(){return {available:!!gl&&!lost&&!gl.isContextLost()&&!!program,draws,refractions,buffers:buffers.size,bytes,budget:MAX_BYTES};}
function gpuBuffer(mesh,materials){
 let entry=buffers.get(mesh);
 if(!entry){
  const {data,lo,hi,count,transparent}=triangulateMesh(mesh,materials);
  const buffer=gl.createBuffer();if(!buffer)throw Error('Unable to allocate mesh buffer');
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  entry={buffer,lo,hi,count,transparent,bytes:data.byteLength};
  while(buffers.size&&(buffers.size>=MAX_BUFFERS||bytes+entry.bytes>MAX_BYTES)){
   const key=buffers.keys().next().value,old=buffers.get(key);gl.deleteBuffer(old.buffer);bytes-=old.bytes;buffers.delete(key);
  }
  bytes+=entry.bytes;
 }
 buffers.delete(mesh);buffers.set(mesh,entry);return entry;
}
function bounds(entry,projection){
 const {rows,origin}=projection;
 const out=[];
 for(let axis=0;axis<2;axis++){
  let min=origin[axis],max=min;
  for(let j=0;j<3;j++){const a=rows[axis][j]*entry.lo[j],b=rows[axis][j]*entry.hi[j];min+=Math.min(a,b);max+=Math.max(a,b);}
  out.push([Math.floor(min)-2,Math.ceil(max)+2]);
 }
 return [out[0][0],out[1][0],out[0][1]-out[0][0],out[1][1]-out[1][0]];
}
// Capture only the local pen rectangle. The desk is a separate DOM canvas in
// gameplay, so reconstruct its existing screen transform before compositing.
function capture(c,t,x,y,pw,ph,ratio){
 if(!backdrop)backdrop=c.canvas.ownerDocument.createElement('canvas');
 if(backdrop.width!==pw)backdrop.width=pw;
 if(backdrop.height!==ph)backdrop.height=ph;
 const b=backdrop.getContext('2d'),inv=t.inverse();
 b.setTransform(1,0,0,1,0,0);b.clearRect(0,0,pw,ph);
 b.setTransform(ratio,0,0,ratio,-x*ratio,-y*ratio);
 b.transform(inv.a,inv.b,inv.c,inv.d,inv.e,inv.f);
 if(c.canvas===arenaCanvas&&view.cache){
  b.save();
  const d=view.pixelRatio;
  b.transform(d,0,0,d,d*view.offsetX,d*view.offsetY);
  b.scale(view.scale,view.scale*view.tilt);
  if(view.vertical){b.translate(view.DESK_H,0);b.rotate(Math.PI/2);}
  b.drawImage(view.cache,0,0,view.DESK_W,view.DESK_H);b.restore();
 }
 b.drawImage(c.canvas,0,0);
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,sceneTexture);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,backdrop);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
}
export function drawGpuPen(c,mesh,pose,projection,materials){
 if(!ready())return false;
 try{
  const entry=gpuBuffer(mesh,materials),[x,y,w,h]=bounds(entry,projection);
  const t=c.getTransform(),ratio=Math.min(pose.low?2:4,Math.max(1,Math.ceil(Math.max(Math.hypot(t.a,t.b),Math.hypot(t.c,t.d)))));
  const pw=Math.ceil(w*ratio),ph=Math.ceil(h*ratio);
  if(!Number.isFinite(pw+ph)||pw<1||ph<1||pw>2048||ph>2048)return false;
  const grow=n=>2**Math.ceil(Math.log2(Math.max(128,n)));
  if(canvas.width<pw)canvas.width=grow(pw);
  if(canvas.height<ph)canvas.height=grow(ph);
  gl.viewport(0,0,pw,ph);
  gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,pw,ph);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);
  gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
  gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.useProgram(program);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,entry.buffer);
  for(const [index,n,offset] of [[0,3,0],[1,3,3],[2,3,6],[3,3,9],[4,4,12],[5,4,16],[6,2,20]]){
   gl.enableVertexAttribArray(index);gl.vertexAttribPointer(index,n,gl.FLOAT,false,STRIDE*4,offset*4);
  }
  for(const [i,name] of ['uX','uY','uZ'].entries())gl.uniform3fv(uniforms[name],projection.rows[i]);
  gl.uniform3fv(uniforms.uOrigin,projection.origin);
  gl.uniform3fv(uniforms.uSeat,rgb(pose.seat));
  gl.uniform4f(uniforms.uBounds,x,y,w,h);
  gl.uniform1f(uniforms.uCharge,pose.charge||0);
  const a=Number(pose.lightAngle)*Math.PI/180,key=Number.isFinite(a)?[Math.cos(a)*.65,Math.sin(a)*.65,.76]:[-.45,-.61,.65];
  gl.uniform3fv(uniforms.uStudioKey,key);
  const body=materialProfile(mesh.designId,mesh.tier,'body');gl.uniform2fv(uniforms.uFinishTarget,body.slice(0,2));gl.uniform2fv(uniforms.uFinishFrom,pose.finishFrom||body.slice(0,2));gl.uniform1f(uniforms.uFinishMix,pose.finishMix??1);
  gl.uniform1f(uniforms.uLow,pose.low||ratio<1.5?1:0);
  gl.uniform1i(uniforms.uPass,0);
  gl.uniform1i(uniforms.uScene,0);gl.uniform1i(uniforms.uOpaque,1);
  gl.uniform3f(uniforms.uOpticalSize,pw,ph,ratio*mesh.W*.8);
  // Bind complete textures before drawing even for the opaque branch.
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,sceneTexture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,opaqueTexture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.drawArrays(gl.TRIANGLES,0,entry.count);
  if(entry.transparent){
   capture(c,t,x,y,pw,ph,ratio);
   gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,opaqueTexture);
   gl.copyTexImage2D(gl.TEXTURE_2D,0,gl.RGBA,0,0,pw,ph,0);
   gl.uniform1i(uniforms.uPass,1);
   gl.drawArrays(gl.TRIANGLES,0,entry.count);refractions++;
  }
  if(gl.isContextLost())return false;
  // Canvas applies the existing global alpha, clipping and transforms in order.
  c.drawImage(canvas,0,canvas.height-ph,pw,ph,x,y,w,h);draws++;
  return true;
 }catch{return false;}
}
