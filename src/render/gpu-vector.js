// GPU implementation of the deliberately small drawing API used by all 30
// original anime illustrations. CPU flattens curves; GPU rasterizes triangles,
// nonzero winding, nested clips, strokes, gradients and geometric title glyphs.
import {identity,multiply,inverse,parsePath,fans,strokeMesh,quadratic} from './vector-path.js';
const V=`#version 300 es
layout(location=0) in vec2 a;
uniform vec2 size;
out vec2 point;
void main(){point=a;gl_Position=vec4(a.x/size.x*2.-1.,1.-a.y/size.y*2.,0.,1.);}`;
const F=`#version 300 es
precision highp float;
in vec2 point;out vec4 color;
uniform vec3 invX,invY;
uniform vec4 coords,colors[8];
uniform float stops[8],opacity,radius;
uniform int kind,count;
void main(){
 vec3 p=vec3(point,1.);
 vec2 q=vec2(dot(invX,p),dot(invY,p)),a=coords.xy,b=coords.zw;
 float t=0.;
 if(kind==1)t=dot(q-a,b-a)/max(dot(b-a,b-a),.000001);
 if(kind==2)t=length(q-b)/max(radius,.000001);
 t=clamp(t,0.,1.);
 vec4 c=colors[0];
 for(int i=1;i<8;i++){if(i>=count)break;if(t>=stops[i])c=colors[i];else if(t>=stops[i-1]){c=mix(colors[i-1],colors[i],clamp((t-stops[i-1])/max(.000001,stops[i]-stops[i-1]),0.,1.));break;}}
 c.a*=opacity;color=vec4(c.rgb*c.a,c.a);
}`;
const TAU=2*Math.PI,LOW=15,MAX_CLIP=4;
const unit=x=>Math.max(0,Math.min(1,x));
const color=s=>{
 if(typeof s!=='string'||!/^#[0-9a-f]{3,8}$/i.test(s))throw Error('Unsupported vector color '+s);
 let h=s.slice(1);if(h.length===3||h.length===4)h=[...h].map(x=>x+x).join('');if(h.length===6)h+='ff';
 if(h.length!==8)throw Error('Invalid vector color');return [0,2,4,6].map(i=>parseInt(h.slice(i,i+2),16)/255);
};
function shader(gl,type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
// Compact uppercase geometric font. Each five-bit row forms a vector glyph.
const glyphs={
 A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[14,17,16,16,16,17,14],D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],G:[14,17,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[31,4,4,4,4,4,31],J:[7,2,2,2,18,18,12],K:[17,18,20,24,20,18,17],L:[16,16,16,16,16,16,31],M:[17,27,21,21,17,17,17],N:[17,25,21,19,17,17,17],O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],Q:[14,17,17,17,21,18,13],R:[30,17,17,30,20,18,17],S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],V:[17,17,17,17,17,10,4],W:[17,17,17,21,21,21,10],X:[17,17,10,4,10,17,17],Y:[17,17,10,4,4,4,4],Z:[31,1,2,4,8,16,31],'-':[0,0,0,31,0,0,0],"'":[4,4,8,0,0,0,0],' ':[0,0,0,0,0,0,0]
};
const rectPath=(x,y,w,h)=>[{closed:true,points:[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]}];
export function createVectorRenderer(gl){
 const a=shader(gl,gl.VERTEX_SHADER,V),b=shader(gl,gl.FRAGMENT_SHADER,F),program=gl.createProgram();
 gl.attachShader(program,a);gl.attachShader(program,b);gl.linkProgram(program);gl.deleteShader(a);gl.deleteShader(b);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 const u=Object.fromEntries(['size','invX','invY','coords','colors[0]','stops[0]','opacity','radius','kind','count'].map(k=>[k,gl.getUniformLocation(program,k)]));
 const vao=gl.createVertexArray(),buffer=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
 let draws=0;
 function context(w,h){
  gl.useProgram(program);gl.bindVertexArray(vao);gl.uniform2f(u.size,w,h);
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.enable(gl.STENCIL_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.stencilMask(255);gl.clearStencil(0);gl.clear(gl.STENCIL_BUFFER_BIT);
  let m=identity(),depth=0,contours=[],stack=[],s={globalAlpha:1,fillStyle:'#000',strokeStyle:'#000',lineWidth:1,font:'16px system-ui',textAlign:'start',textBaseline:'alphabetic'};
  function raw(vertices){
   if(vertices.length<6)return;
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STREAM_DRAW);gl.drawArrays(gl.TRIANGLES,0,vertices.length/2);draws++;
  }
  function setPaint(style,alpha){
   const g=typeof style==='string'?{kind:0,m:identity(),coords:[0,0,1,1],radius:1,stops:[[0,color(style)]]}:style;
   const entries=g.stops.length?g.stops:[[0,[0,0,0,0]]],inv=inverse(g.m),cols=[],stops=[];
   for(let i=0;i<8;i++){const item=entries[Math.min(i,entries.length-1)];stops.push(item[0]);cols.push(...item[1]);}
   gl.uniform3f(u.invX,inv[0],inv[2],inv[4]);gl.uniform3f(u.invY,inv[1],inv[3],inv[5]);
   gl.uniform4fv(u.coords,g.coords);gl.uniform4fv(u['colors[0]'],cols);gl.uniform1fv(u['stops[0]'],stops);
   gl.uniform1f(u.radius,g.radius);gl.uniform1f(u.opacity,unit(alpha));gl.uniform1i(u.kind,g.kind);gl.uniform1i(u.count,Math.min(8,entries.length));
  }
  const clipMask=()=>((1<<depth)-1)<<4;
  function clear(mask){gl.stencilMask(mask);gl.clearStencil(0);gl.clear(gl.STENCIL_BUFFER_BIT);}
  function cover(vertices){
   let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
   for(let i=0;i<vertices.length;i+=2){l=Math.min(l,vertices[i]);r=Math.max(r,vertices[i]);t=Math.min(t,vertices[i+1]);b=Math.max(b,vertices[i+1]);}
   l=Math.max(0,l-1);t=Math.max(0,t-1);r=Math.min(w,r+1);b=Math.min(h,b+1);
   return r>l&&b>t?[l,t,r,t,r,b,l,t,r,b,l,b]:[];
  }
  function paint(vertices,style,stroke=false,clip=false){
   if(vertices.length<6||(!clip&&s.globalAlpha<=0))return;
   const bounds=cover(vertices);if(!bounds.length)return;
   const mask=clipMask();clear(LOW);gl.colorMask(false,false,false,false);gl.stencilMask(LOW);
   gl.stencilFunc(gl.EQUAL,mask|(stroke?1:0),mask);
   if(stroke)gl.stencilOp(gl.KEEP,gl.KEEP,gl.REPLACE);
   else{gl.stencilOpSeparate(gl.FRONT,gl.KEEP,gl.KEEP,gl.INCR_WRAP);gl.stencilOpSeparate(gl.BACK,gl.KEEP,gl.KEEP,gl.DECR_WRAP);}
   setPaint('#fff',1);raw(vertices);
   if(clip){
    if(depth>=MAX_CLIP)throw Error('Illustration clip depth exceeded');
    const bit=1<<(4+depth);clear(bit);gl.stencilMask(bit);gl.stencilFunc(gl.NOTEQUAL,bit,LOW);gl.stencilOp(gl.KEEP,gl.KEEP,gl.REPLACE);raw(bounds);depth++;
   }else{
    gl.colorMask(true,true,true,true);gl.stencilMask(0);gl.stencilFunc(gl.NOTEQUAL,0,LOW);gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP);setPaint(style,s.globalAlpha);raw(bounds);
   }
   gl.colorMask(true,true,true,true);clear(LOW);
  }
  function gradient(kind,coords,radius=1){const g={kind,coords,radius,m:[...m],stops:[]};g.addColorStop=(n,c)=>{g.stops.push([unit(n),color(c)]);g.stops.sort((a,b)=>a[0]-b[0]);};return g;}
  const c={
   vectorPath:parsePath,
   save(){stack.push({m:[...m],s:{...s},depth});},
   restore(){const old=stack.pop();if(!old)return;while(depth>old.depth){depth--;clear(1<<(4+depth));}m=old.m;s=old.s;},
   translate(x,y){m=multiply(m,[1,0,0,1,x,y]);},rotate(a){const x=Math.cos(a),y=Math.sin(a);m=multiply(m,[x,y,-y,x,0,0]);},scale(x,y=x){m=multiply(m,[x,0,0,y,0,0]);},
   beginPath(){contours=[];},
   moveTo(x,y){contours.push({points:[[x,y]],closed:false});},
   lineTo(x,y){if(!contours.length)c.moveTo(x,y);else contours.at(-1).points.push([x,y]);},
   closePath(){if(contours.length)contours.at(-1).closed=true;},
   quadraticCurveTo(x,y,X,Y){if(!contours.length)c.moveTo(x,y);const a=contours.at(-1).points;for(const p of quadratic(a.at(-1),[x,y],[X,Y]))a.push(p);},
   rect(x,y,w,h){contours.push(...rectPath(x,y,w,h));},
   roundRect(x,y,w,h,r){r=Math.max(0,Math.min(r||0,Math.abs(w)/2,Math.abs(h)/2));const points=[];for(const [cx,cy,start] of [[x+w-r,y+r,-Math.PI/2],[x+w-r,y+h-r,0],[x+r,y+h-r,Math.PI/2],[x+r,y+r,Math.PI]])for(let i=0;i<=5;i++){const a=start+i*Math.PI/10;points.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);}contours.push({points,closed:true});},
   ellipse(x,y,rx,ry,a,start,end){const points=[],n=32;for(let i=0;i<=n;i++){const t=start+(end-start)*i/n,dx=rx*Math.cos(t),dy=ry*Math.sin(t);points.push([x+dx*Math.cos(a)-dy*Math.sin(a),y+dx*Math.sin(a)+dy*Math.cos(a)]);}contours.push({points,closed:Math.abs(end-start)>=TAU-.001});},
   fill(path=contours){paint(fans(path,m),s.fillStyle);},stroke(path=contours){paint(strokeMesh(path,m,s.lineWidth),s.strokeStyle,true);},
   clip(path=contours){paint(fans(path,m),'#fff',false,true);},
   fillRect(x,y,w,h){paint(fans(rectPath(x,y,w,h),m),s.fillStyle);},
   createLinearGradient(x,y,X,Y){return gradient(1,[x,y,X,Y]);},
   createRadialGradient(x,y,r,X,Y,R){return gradient(2,[x,y,X,Y],R);},
   measureText(text){const size=parseFloat(s.font.match(/([\d.]+)px/)?.[1]||16);return {width:String(text).length*size*6/8};},
   fillText(text,x,y,maxWidth){const size=parseFloat(s.font.match(/([\d.]+)px/)?.[1]||16),step=size/8,chars=String(text).toUpperCase(),width=chars.length*step*6,scale=Math.min(1,(maxWidth||width)/Math.max(1,width));
    const start=x-(s.textAlign==='center'?width*scale/2:s.textAlign==='right'?width*scale:0),top=y-(s.textBaseline==='middle'?size/2:size*.85),paths=[];
    for(let i=0;i<chars.length;i++){const g=glyphs[chars[i]]||glyphs[' '];for(let row=0;row<7;row++)for(let col=0;col<5;col++)if(g[row]&(16>>col))paths.push(...rectPath(start+(i*6+col)*step*scale,top+row*step,step*scale*.88,step*.88));}
    paint(fans(paths,m),s.fillStyle);
   },
   finish(){gl.colorMask(true,true,true,true);gl.stencilMask(255);gl.disable(gl.STENCIL_TEST);}
  };
  for(const k of Object.keys(s))Object.defineProperty(c,k,{get:()=>s[k],set:v=>{s[k]=v;}});
  return c;
 }
 return {context,stats:()=>draws};
}
