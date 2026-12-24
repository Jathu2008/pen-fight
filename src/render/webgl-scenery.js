import {manifestationFamily} from './power-sequence.js';
// Bounded, lazy GPU layer for decorative board-local effects.
// No frame loop, no physics, no network or texture assets.
export const vertex=`#version 300 es
in vec2 a;
out vec2 uv;
void main(){uv=(a+1.)*.5;gl_Position=vec4(a,0.,1.);}`;
export const fragment=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform vec2 origin,aspect;
uniform vec3 base,light;
uniform float t,opacity,travel;
uniform int mode;
float pattern(vec2 p){
 float x=p.x,y=p.y,r=length(p),a=atan(y,x),u=t*travel;
 if(mode==0)return sin(12.*x+4.*sin(8.*y-u*7.)+u*12.);
 if(mode==1)return sin(19.*log(1.+r*4.)-u*7.);
 if(mode==2)return cos(a*12.+u*9.)*sin(r*20.+u*5.);
 if(mode==3)return sin(x*19.+sin(y*4.+u*4.)*3.);
 if(mode==4)return cos(x*11.-u*4.)*cos(y*11.+u*3.);
 if(mode==5)return sin(a*3.-r*9.+u*5.);
 if(mode==6)return cos(a*5.+r*14.-u*8.);
 if(mode==7)return cos(floor(y*18.)*2.4+floor(x*14.)+u*8.);
 if(mode==8)return cos((x+y)*17.+sin((x-y)*9.)*2.-u*6.);
 if(mode==9)return cos(x*15.-u*5.)*sin(y*15.+u*3.);
 if(mode==10)return sin((x-y)*16.+sin(y*8.)*2.-u*10.);
 if(mode==11)return cos(y*25.+u*6.)*cos(x*5.);
 if(mode==12)return cos(a*6.)*cos(r*23.-u*4.);
 if(mode==13)return sin(x*21.+sin(y*13.+u*8.)*4.);
 if(mode==14)return cos(r*31.-u*17.)*cos(a*7.);
 if(mode==15)return sin(x*13.+sin(y*15.-u*4.)*2.)*cos(y*9.);
 if(mode==16)return cos(a*12.+u*5.)*cos(r*27.-u*4.);
 if(mode==17)return cos(x*17.)*cos((x*.5+y*.866)*17.)*cos((x*.5-y*.866)*17.);
 if(mode==18)return sin(y*15.+sin(x*5.-u*5.)*2.);
 if(mode==19)return cos(x*10.+sin(y*8.+u*2.))*cos(y*10.);
 if(mode==20)return cos(a*4.-r*19.-u*8.);
 if(mode==21)return sin(r*24.+cos(a*4.)*2.+u*8.);
 if(mode==22)return cos((x+y*.6)*24.-u*10.);
 if(mode==23)return cos((x+y)*15.-u*6.)*cos((x-y)*15.+u*6.);
 if(mode==24)return sin(a*2.+r*23.-u*11.);
 if(mode==25)return cos(x*20.)*sin(y*12.+u*4.);
 if(mode==26)return cos(a*4.+r*20.-u*7.);
 if(mode==27)return sin(a*6.+log(1.+r*9.)*14.-u*10.);
 if(mode==28)return cos(a*12.-u*12.)*cos(r*16.-u*7.);
 if(mode==29)return cos(a*8.+u*9.)*cos(r*13.);
 if(mode==30)return sin(r*35.-u*20.)*cos(a*9.+u*4.);
 if(mode==31)return cos(x*19.)*cos(y*19.);
 return sin(r*23.-u*10.)*cos(a*3.);
}
void main(){
 vec2 p=(vec2(uv.x,1.-uv.y)-origin)*aspect;
 float v=pattern(p);
 float edge=smoothstep(.52,.94,v),tone=.5+.5*v;
 float alpha=opacity*(.16+.32*edge+.12*tone);
 vec3 col=mix(base,light,.22+.72*edge);
 color=vec4(col*alpha,alpha);
}`;
export const manifestVertex=`#version 300 es
precision highp float;
uniform vec2 origin,board;
uniform float t,mode,family,alpha,count,height,vertical,ratio;
out float vAlpha;
void main(){
 float i=float(gl_VertexID),u=i/count,phase=u*6.2831853;
 float speed=mod(mode,5.)*.13+1.,a=phase+t*speed*2.3;
 float wave=sin(3.14159265*t),j=mod(i*73.+19.,97.)/97.;
 float r=22.+100.*t,z=8.+52.*wave*(.4+.6*j),theta=a;
 if(family==1.){r=28.+74.*(1.-t)+18.*sin(phase*3.);theta=phase-t*5.;z=12.+38.*wave*j;}
 if(family==2.){r=36.+36.*mod(i,3.);theta=phase+t*(mod(mode,2.)>0.?-3.:3.);z=7.+23.*mod(i,3.)*wave;}
 if(family==3.){theta=phase*.35+mod(i,2.)*3.14159265;r=24.+104.*t*j;z=14.+60.*wave*abs(sin(phase*3.));}
 if(family==4.){r=32.+55.*j;theta=phase+t*.5;z=8.+82.*t*j;}
 if(family==5.){r=16.+58.*j;theta=phase+t*4.;z=12.+68.*t+14.*sin(phase*2.);}
 if(family==6.){r=25.+78.*j;theta=phase;z=10.+38.*wave*j;}
 if(family==7.){r=45.+18.*mod(i,3.);theta=phase+t*1.1;z=8.+55.*wave*sin(3.14159265*u);}
 vec2 p=origin+vec2(r*cos(theta),r*sin(theta))-vec2(vertical,1.-vertical)*z*height;
 vec2 uv=p/board;
 gl_Position=vec4(uv.x*2.-1.,1.-uv.y*2.,0.,1.);
 gl_PointSize=clamp((6.+mod(i,3.)*3.)*ratio,2.,12.);
 vAlpha=alpha*(.55+.45*j);
}`;
export const manifestFragment=`#version 300 es
precision highp float;
uniform vec3 light;
uniform float family;
in float vAlpha;
out vec4 color;
void main(){
 vec2 p=gl_PointCoord*2.-1.;
 float r=family==7.||family==6.?abs(p.x)+abs(p.y):length(p);
 if(r>1.)discard;
 float a=(1.-smoothstep(.25,1.,r))*vAlpha;
 vec3 col=mix(light,vec3(1.),(1.-r)*.65);
 color=vec4(col*a,a);
}`;
// Anime is authored with the existing vector artwork, then uploaded as a
// premultiplied RGBA texture. All grading, edge lighting and exit dissolve are GPU.
export const animeFragment=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D artTex;
uniform vec3 accent;
uniform vec2 texel;
uniform float progress;
void main(){
 vec4 s=texture(artTex,uv);
 float alpha=s.a;
 if(alpha<.001){color=vec4(0.);return;}
 vec3 src=s.rgb/max(alpha,.001);
 float l=dot(src,vec3(.2126,.7152,.0722));
 vec3 graded=mix(vec3(l),src,1.08);
 graded=clamp(graded*1.04+accent*(.035+.065*sin(progress*3.14159))*l,0.,1.);
 float nearby=max(max(texture(artTex,uv+vec2(texel.x,0.)).a,texture(artTex,uv-vec2(texel.x,0.)).a),
 max(texture(artTex,uv+vec2(0.,texel.y)).a,texture(artTex,uv-vec2(0.,texel.y)).a));
 graded=mix(graded,accent,clamp(nearby-alpha,0.,1.)*.55);
 float sweep=exp(-pow((uv.x+uv.y*.35-progress*1.5)/.12,2.))*.13;
 graded=clamp(graded+accent*sweep*l,0.,1.);
 // Stable spatial dissolve at the tail (no strobe or global flash).
 float noise=fract(sin(dot(floor(uv/texel/4.),vec2(12.9898,78.233)))*43758.5453);
 float exit=smoothstep(.72,1.,progress);
 float keep=1.-smoothstep(noise-.14,noise+.14,exit);
 alpha*=mix(1.,keep,exit);
 color=vec4(graded*alpha,alpha);
}`;
let gl,canvas,program,uniforms,vao,manifestProgram,manifestUniforms,animeProgram,animeUniforms,animeTexture,attempted=false,lost=false,draws=0,manifests=0,animeDraws=0;
function compile(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
function setup(){
 const v=compile(gl.VERTEX_SHADER,vertex),f=compile(gl.FRAGMENT_SHADER,fragment);
 program=gl.createProgram();gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);gl.deleteShader(v);gl.deleteShader(f);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 uniforms=Object.fromEntries(['origin','aspect','base','light','t','opacity','travel','mode'].map(n=>[n,gl.getUniformLocation(program,n)]));
 vao=gl.createVertexArray();gl.bindVertexArray(vao);
 const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 const loc=gl.getAttribLocation(program,'a');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
 const mv=compile(gl.VERTEX_SHADER,manifestVertex),mf=compile(gl.FRAGMENT_SHADER,manifestFragment);
 manifestProgram=gl.createProgram();gl.attachShader(manifestProgram,mv);gl.attachShader(manifestProgram,mf);gl.linkProgram(manifestProgram);gl.deleteShader(mv);gl.deleteShader(mf);
 if(!gl.getProgramParameter(manifestProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(manifestProgram));
 manifestUniforms=Object.fromEntries(['origin','board','t','mode','family','alpha','count','height','vertical','ratio','light'].map(n=>[n,gl.getUniformLocation(manifestProgram,n)]));
 const av=compile(gl.VERTEX_SHADER,vertex),af=compile(gl.FRAGMENT_SHADER,animeFragment);
 animeProgram=gl.createProgram();gl.attachShader(animeProgram,av);gl.attachShader(animeProgram,af);gl.bindAttribLocation(animeProgram,loc,'a');gl.linkProgram(animeProgram);gl.deleteShader(av);gl.deleteShader(af);
 if(!gl.getProgramParameter(animeProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(animeProgram));
 animeUniforms=Object.fromEntries(['artTex','accent','texel','progress'].map(n=>[n,gl.getUniformLocation(animeProgram,n)]));
 animeTexture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,animeTexture);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
}
function ready(){
 if(!attempted){attempted=true;try{
  canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  gl=canvas.getContext('webgl2',{alpha:true,depth:false,antialias:false,premultipliedAlpha:true,preserveDrawingBuffer:true});
  if(!gl)return false;
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;});
  canvas.addEventListener('webglcontextrestored',()=>{try{setup();lost=false;}catch{lost=true;}});
  setup();
 }catch{lost=true;}}
 return !!gl&&!lost&&!gl.isContextLost()&&!!program;
}
const rgb=h=>{const n=parseInt(h.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];};
export function gpuSceneryStats(){return {draws,manifests,animeDraws,available:!!gl&&!lost&&!gl.isContextLost(),pixels:canvas?canvas.width*canvas.height:0};}
export function drawGpuScenery(c,w,h,event,t,profile,opacity,low){
 if(!ready())return false;
 try{
  const limit=low?256:512,ratio=limit/Math.max(w,h);
  const pw=Math.max(1,Math.round(w*ratio)),ph=Math.max(1,Math.round(h*ratio));
  if(canvas.width!==pw)canvas.width=pw;if(canvas.height!==ph)canvas.height=ph;
  gl.viewport(0,0,pw,ph);gl.disable(gl.BLEND);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(program);gl.bindVertexArray(vao);
  gl.uniform2f(uniforms.origin,event.x/w,event.y/h);
  const m=Math.min(w,h);gl.uniform2f(uniforms.aspect,w/m,h/m);
  gl.uniform3fv(uniforms.base,rgb(profile[1]));gl.uniform3fv(uniforms.light,rgb(profile[2]));
  gl.uniform1f(uniforms.t,t);gl.uniform1f(uniforms.opacity,opacity);gl.uniform1f(uniforms.travel,profile[4]);gl.uniform1i(uniforms.mode,profile[0]);
  gl.drawArrays(gl.TRIANGLES,0,3);if(gl.isContextLost())return false;
  c.drawImage(canvas,0,0,w,h);draws++;return true;
 }catch{return false;}
}

export function drawGpuManifest(c,w,h,event,t,profile,alpha,view,count){
 if(!ready()||w<=0||h<=0)return false;
 try{
  const limit=view.economy?384:768,ratio=limit/Math.max(w,h),pw=Math.max(1,Math.round(w*ratio)),ph=Math.max(1,Math.round(h*ratio));
  if(canvas.width!==pw)canvas.width=pw;if(canvas.height!==ph)canvas.height=ph;
  gl.viewport(0,0,pw,ph);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(manifestProgram);gl.bindVertexArray(vao);
  const u=manifestUniforms;
  gl.uniform2f(u.origin,event.x,event.y);gl.uniform2f(u.board,w,h);
  gl.uniform1f(u.t,t);gl.uniform1f(u.mode,profile[0]);gl.uniform1f(u.family,manifestationFamily(profile[0]));
  gl.uniform1f(u.alpha,alpha);gl.uniform1f(u.count,count);
  gl.uniform1f(u.height,Math.sqrt(Math.max(0,1-view.tilt*view.tilt))/view.tilt);
  gl.uniform1f(u.vertical,view.vertical?1:0);gl.uniform1f(u.ratio,ratio);
  gl.uniform3fv(u.light,rgb(profile[2]));gl.drawArrays(gl.POINTS,0,count);gl.disable(gl.BLEND);
  if(gl.isContextLost())return false;
  c.drawImage(canvas,0,0,w,h);manifests++;return true;
 }catch{return false;}
}

export function drawGpuAnime(c,source,panel,accent,progress){
 if(!ready()||!animeProgram)return false;
 try{
  const w=source.width,h=source.height;
  if(!w||!h||Math.max(w,h)>1024)return false;
  if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
  gl.viewport(0,0,w,h);gl.disable(gl.BLEND);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(animeProgram);gl.bindVertexArray(vao);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,animeTexture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  gl.uniform1i(animeUniforms.artTex,0);gl.uniform3fv(animeUniforms.accent,rgb(accent));
  gl.uniform2f(animeUniforms.texel,1/w,1/h);gl.uniform1f(animeUniforms.progress,progress);
  gl.drawArrays(gl.TRIANGLES,0,3);
  if(gl.isContextLost())return false;
  c.drawImage(canvas,panel.x,panel.y,panel.w,panel.h);animeDraws++;return true;
 }catch{return false;}
}
