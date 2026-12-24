// Optional lossless replay transport. Null denotes the exact preceding pose, never an invisible pen.
const lastOf=p=>p?.type==='lobby'?p.room?.match?.last:p?.type==='lobby-delta'?p.match?.set?.last:null;
function withLast(p,last){
 if(p.type==='lobby')return {...p,room:{...p.room,match:{...p.room.match,last}}};
 return {...p,match:{...p.match,set:{...p.match.set,last}}};
}
export function packReplay(packet){
 const last=lastOf(packet),frames=last?.frames;
 if(!Array.isArray(frames)||frames.length<2||frames.length>49||frames.some(f=>!Array.isArray(f)||f.length!==frames[0].length||f.some(p=>!Array.isArray(p))))return packet;
 // Serialize each pose once, not twice for every pair of adjacent frames.
 let previous=frames[0].map(p=>JSON.stringify(p));
 const encoded=[frames[0]];
 for(let i=1;i<frames.length;i++){
  const f=frames[i],next=f.map(p=>JSON.stringify(p));
  encoded.push(f.map((p,j)=>next[j]===previous[j]?null:p));
  previous=next;
 }
 const compact={...last,frames:encoded,replayEncoding:'repeat-v1'};
 return JSON.stringify(compact).length<JSON.stringify(last).length?withLast(packet,compact):packet;
}
export function unpackReplay(packet){
 const last=lastOf(packet);if(!last?.replayEncoding)return packet;
 if(last.replayEncoding!=='repeat-v1'||!Array.isArray(last.frames)||last.frames.length<2||last.frames.length>49)return null;
 const frames=[];
 for(const f of last.frames){
  if(!Array.isArray(f)||f.length<1||f.length>12||(frames.length&&f.length!==frames[0].length))return null;
  const previous=frames.at(-1),out=[];
  for(let i=0;i<f.length;i++){
   if(f[i]===null&&previous)out.push(previous[i]);
   else if(Array.isArray(f[i])&&f[i].length>=4&&f[i].length<=11)out.push(f[i]);
   else return null;
  }
  frames.push(out);
 }
 const {replayEncoding,...rest}=last;return withLast(packet,{...rest,frames});
}
