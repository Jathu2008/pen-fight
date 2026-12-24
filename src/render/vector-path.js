// Pure vector geometry. Original illustration paths are immutable and cached.
const cache=new Map(),TAU=2*Math.PI;
export const identity=()=>[1,0,0,1,0,0];
export function multiply(a,b){return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];}
export const transformPoint=(m,p)=>[m[0]*p[0]+m[2]*p[1]+m[4],m[1]*p[0]+m[3]*p[1]+m[5]];
export function inverse(m){const d=m[0]*m[3]-m[1]*m[2];if(Math.abs(d)<1e-9)return identity();return [m[3]/d,-m[1]/d,-m[2]/d,m[0]/d,(m[2]*m[5]-m[3]*m[4])/d,(m[1]*m[4]-m[0]*m[5])/d];}
export function quadratic(a,b,c,n=8){return Array.from({length:n},(_,i)=>{const t=(i+1)/n,u=1-t;return [u*u*a[0]+2*u*t*b[0]+t*t*c[0],u*u*a[1]+2*u*t*b[1]+t*t*c[1]];});}
export function cubic(a,b,c,d,n=12){return Array.from({length:n},(_,i)=>{const t=(i+1)/n,u=1-t;return [u*u*u*a[0]+3*u*u*t*b[0]+3*u*t*t*c[0]+t*t*t*d[0],u*u*u*a[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t*t*t*d[1]];});}
export function parsePath(s){
 if(cache.has(s))return cache.get(s);
 const tokens=s.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?/g)||[];
 const out=[];let i=0,cmd='',p=[0,0],start=p,contour,previous='',control=null;
 const point=(x,y,relative)=>relative?[p[0]+x,p[1]+y]:[x,y];
 function begin(q){contour={points:[q],closed:false};out.push(contour);p=q;start=q;}
 function add(q){if(!contour)begin(p);contour.points.push(q);p=q;}
 while(i<tokens.length){
  if(/^[a-z]$/i.test(tokens[i]))cmd=tokens[i++];
  if(!cmd)throw Error('Missing SVG command');
  const k=cmd.toUpperCase(),rel=k!==cmd;
  if(k==='Z'){if(contour){contour.closed=true;p=start;}previous=k;control=null;cmd='';continue;}
  const counts={M:2,L:2,H:1,V:1,Q:4,T:2,C:6,S:4};const n=counts[k];
  if(!n||i+n>tokens.length)throw Error('Unsupported SVG command '+cmd);
  const v=tokens.slice(i,i+n).map(Number);if(v.some(x=>!Number.isFinite(x)))throw Error('Invalid SVG coordinates');i+=n;
  if(k==='M'){begin(point(v[0],v[1],rel));cmd=rel?'l':'L';}
  if(k==='L')add(point(v[0],v[1],rel));
  if(k==='H')add([rel?p[0]+v[0]:v[0],p[1]]);
  if(k==='V')add([p[0],rel?p[1]+v[0]:v[0]]);
  if(k==='Q'||k==='T'){
   const q=k==='Q'?point(v[0],v[1],rel):(['Q','T'].includes(previous)&&control?[2*p[0]-control[0],2*p[1]-control[1]]:p);
   const end=point(v[n-2],v[n-1],rel);for(const a of quadratic(p,q,end))add(a);control=q;
  }else if(k==='C'||k==='S'){
   const q=k==='C'?point(v[0],v[1],rel):(['C','S'].includes(previous)&&control?[2*p[0]-control[0],2*p[1]-control[1]]:p);
   const r=point(v[n-4],v[n-3],rel),end=point(v[n-2],v[n-1],rel);for(const a of cubic(p,q,r,end))add(a);control=r;
  }else control=null;
  previous=k;
 }
 if(cache.size>=512)cache.delete(cache.keys().next().value);cache.set(s,out);return out;
}
export function fans(contours,m){
 const data=[];for(const {points} of contours){const a=points.map(p=>transformPoint(m,p));for(let i=1;i+1<a.length;i++)data.push(...a[0],...a[i],...a[i+1]);}return data;
}
export function strokeMesh(contours,m,width){
 const out=[],r=width*.5;if(!(r>0))return out;
 const tri=(a,b,c)=>out.push(...transformPoint(m,a),...transformPoint(m,b),...transformPoint(m,c));
 for(const {points,closed} of contours){
  const n=points.length;
  for(let i=0;i<n-(closed?0:1);i++){const a=points[i],b=points[(i+1)%n],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);if(l<1e-8)continue;
   const x=-dy/l*r,y=dx/l*r,A=[a[0]+x,a[1]+y],B=[b[0]+x,b[1]+y],C=[b[0]-x,b[1]-y],D=[a[0]-x,a[1]-y];tri(A,B,C);tri(A,C,D);
  }
  for(const p of points)for(let j=0;j<8;j++){const a=j*TAU/8,b=(j+1)*TAU/8;tri(p,[p[0]+r*Math.cos(a),p[1]+r*Math.sin(a)],[p[0]+r*Math.cos(b),p[1]+r*Math.sin(b)]);}
 }return out;
}
