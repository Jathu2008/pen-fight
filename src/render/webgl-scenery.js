// Bounded, lazy GPU layer for decorative board-local effects.
// No frame loop, no physics, no network or texture assets.
const vertex=`#version 300 es
in vec2 a;
out vec2 uv;
void main(){uv=(a+1.)*.5;gl_Position=vec4(a,0.,1.);}`;
const fragment=`#version 300 es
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
 float alpha=opacity*(.11+.23*edge+.08*tone);
 vec3 col=mix(base,light,.22+.72*edge);
 color=vec4(col*alpha,alpha);
}`;
let gl,canvas,program,uniforms,vao,attempted=false,lost=false,draws=0;
function compile(type,source){const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
function setup(){
 const v=compile(gl.VERTEX_SHADER,vertex),f=compile(gl.FRAGMENT_SHADER,fragment);
 program=gl.createProgram();gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);gl.deleteShader(v);gl.deleteShader(f);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 uniforms=Object.fromEntries(['origin','aspect','base','light','t','opacity','travel','mode'].map(n=>[n,gl.getUniformLocation(program,n)]));
 vao=gl.createVertexArray();gl.bindVertexArray(vao);
 const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 const loc=gl.getAttribLocation(program,'a');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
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
export function gpuSceneryStats(){return {draws,available:!!gl&&!lost&&!gl.isContextLost(),pixels:canvas?canvas.width*canvas.height:0};}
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
