// Shared, lazily created WebGL2 mesh compositor. No DOM overlay or physics state.
// Keeping the existing Canvas composition preserves exact FX / input / UI layering.
const MAX_BUFFERS=48, MAX_BYTES=16*1024*1024, STRIDE=16;
const VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec3 aColor;
layout(location=3) in vec3 aLight;
layout(location=4) in vec4 aFlags; // seat, emission, face axial coordinate, decal
uniform vec3 uX,uY,uZ,uOrigin,uSeat;
uniform vec4 uBounds;
uniform float uCharge;
flat out vec3 vColor;
flat out float vFacing;
void main(){
 vec3 p=vec3(dot(uX,aPosition),dot(uY,aPosition),dot(uZ,aPosition))+uOrigin;
 vec3 n=vec3(dot(uX,aNormal),dot(uY,aNormal),dot(uZ,aNormal));
 vFacing=n.z;
 float diffuse=max(0.,dot(n,vec3(-.45,-.61,.65)));
 float glint=pow(max(0.,dot(n,vec3(-.25,-.38,.89))),9.);
 float glow=aFlags.y*uCharge*(.14+.42*(.5+.5*cos(aFlags.z*.1-uCharge*9.)));
 vec3 base=mix(aColor,uSeat,aFlags.x);
 vColor=clamp(base*(aLight.x+diffuse*aLight.y)+(1.-base)*(glint*aLight.z+glow),0.,1.);
 gl_Position=vec4((p.x-uBounds.x)*2./uBounds.z-1.,1.-(p.y-uBounds.y)*2./uBounds.w,-p.z/2048.-aFlags.w*.00004,1.);
}`;
const FS=`#version 300 es
precision highp float;
flat in vec3 vColor;
flat in float vFacing;
out vec4 color;
void main(){if(vFacing<=.0001)discard;color=vec4(vColor,1.);}`;
let canvas,gl,program,uniforms,vao,attempted=false,lost=false,draws=0,bytes=0;
const buffers=new Map();
const rgb=n=>[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];
export function triangulateMesh(mesh,materials){
 const vertices=[],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<mesh.vertices.length;i++){const axis=i%3;lo[axis]=Math.min(lo[axis],mesh.vertices[i]);hi[axis]=Math.max(hi[axis],mesh.vertices[i]);}
 function face(f,decal=false,parent=f){
  const color=rgb(mesh.palette[f.material]),light=materials[f.material];
  for(let j=1;j<f.ids.length-1;j++)for(const id of [f.ids[0],f.ids[j],f.ids[j+1]]){
   const i=id*3;
   vertices.push(mesh.vertices[i],mesh.vertices[i+1],mesh.vertices[i+2],parent.nx,parent.ny,parent.nz,...color,...light,f.material==='seat'?1:0,f.material==='emit'?1:0,f.x,decal?1:0);
  }
 }
 for(const f of mesh.faces){face(f);for(const decal of f.decals||[])face(decal,true,f);}
 return {data:new Float32Array(vertices),lo,hi,count:vertices.length/STRIDE};
}
function shader(type,source){
 const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const log=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(log);}
 return s;
}
function initProgram(){
 const a=shader(gl.VERTEX_SHADER,VS),b=shader(gl.FRAGMENT_SHADER,FS);
 program=gl.createProgram();gl.attachShader(program,a);gl.attachShader(program,b);gl.linkProgram(program);
 gl.deleteShader(a);gl.deleteShader(b);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 uniforms=Object.fromEntries(['uX','uY','uZ','uOrigin','uSeat','uBounds','uCharge'].map(n=>[n,gl.getUniformLocation(program,n)]));
 vao=gl.createVertexArray();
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
export function gpuPenStats(){return {available:!!gl&&!lost&&!gl.isContextLost()&&!!program,draws,buffers:buffers.size,bytes,budget:MAX_BYTES};}
function gpuBuffer(mesh,materials){
 let entry=buffers.get(mesh);
 if(!entry){
  const {data,lo,hi,count}=triangulateMesh(mesh,materials);
  const buffer=gl.createBuffer();if(!buffer)throw Error('Unable to allocate mesh buffer');
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  entry={buffer,lo,hi,count,bytes:data.byteLength};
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
  for(const [index,n,offset] of [[0,3,0],[1,3,3],[2,3,6],[3,3,9],[4,4,12]]){
   gl.enableVertexAttribArray(index);gl.vertexAttribPointer(index,n,gl.FLOAT,false,STRIDE*4,offset*4);
  }
  for(const [i,name] of ['uX','uY','uZ'].entries())gl.uniform3fv(uniforms[name],projection.rows[i]);
  gl.uniform3fv(uniforms.uOrigin,projection.origin);
  gl.uniform3fv(uniforms.uSeat,rgb(pose.seat));
  gl.uniform4f(uniforms.uBounds,x,y,w,h);
  gl.uniform1f(uniforms.uCharge,pose.charge||0);
  gl.drawArrays(gl.TRIANGLES,0,entry.count);
  if(gl.isContextLost())return false;
  // Canvas applies the existing global alpha, clipping and transforms in order.
  c.drawImage(canvas,0,canvas.height-ph,pw,ph,x,y,w,h);draws++;
  return true;
 }catch{return false;}
}
