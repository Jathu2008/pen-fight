// Delta transport uses only authenticated, viewer-specific public snapshots.
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const safeKey=k=>!['__proto__','constructor','prototype'].includes(k);
function diff(a,b){
 const set={},drop=[];
 for(const k of Object.keys(b))if(safeKey(k)&&!equal(a[k],b[k]))set[k]=b[k];
 for(const k of Object.keys(a))if(safeKey(k)&&!Object.hasOwn(b,k))drop.push(k);
 return {set,drop};
}
function patch(base,d){
 if(!d||!d.set||typeof d.set!=='object'||Array.isArray(d.set)||!Array.isArray(d.drop)||[...Object.keys(d.set),...d.drop].some(k=>typeof k!=='string'||!safeKey(k)))return null;
 const out={...base,...d.set};for(const k of d.drop)delete out[k];return out;
}
export function roomPacket(previous,next){
 const full={type:'lobby',room:next};
 if(!previous||!next.match||!previous.match||previous.code!==next.code||previous.match.id!==next.match.id||next.revision<=previous.revision)return full;
 const {match:a,...old}=previous,{match:b,...fresh}=next;
 const delta={type:'lobby-delta',base:previous.revision,revision:next.revision,matchId:b.id,room:diff(old,fresh),match:diff(a,b)};
 return JSON.stringify(delta).length<JSON.stringify(full).length?delta:full;
}
export function applyRoomDelta(previous,message){
 if(!previous?.match||message?.type!=='lobby-delta'||message.base!==previous.revision||message.matchId!==previous.match.id||!Number.isSafeInteger(message.revision)||message.revision<=message.base)return null;
 const {match,...rest}=previous,room=patch(rest,message.room),next=patch(match,message.match);
 if(!room||!next||room.revision!==message.revision||room.code!==previous.code||next.id!==match.id||!Array.isArray(room.members)||!Array.isArray(next.pens)||!Number.isSafeInteger(next.seq)||next.seq<match.seq)return null;
 return {...room,match:next};
}
