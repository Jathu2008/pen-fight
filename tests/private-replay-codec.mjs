import assert from 'node:assert/strict';
import {packReplay,unpackReplay} from '../src/network/replay-codec.js';
import {roomPacket,applyRoomDelta} from '../src/network/delta.js';
const pose=[100,200,0,0,0,0,0,0,0,null,0],hidden=[null,null,null,1];
const frames=Array.from({length:48},(_,i)=>[[...pose.slice(0,1),200+i,...pose.slice(2)],pose,hidden,pose,pose,pose,pose,pose]);
const last={type:'flick',frames,frameTicks:frames.map((_,i)=>i*8),contacts:[{tick:8,x:100,y:200}],ticks:376};
const a={code:'ABCDE2',revision:1,members:[{id:'a'}],match:{id:'deadbeef',seq:1,pens:[],last:null}};
const b={...a,revision:2,match:{...a.match,seq:2,last}};
for(const packet of [{type:'lobby',room:b},roomPacket(a,b)]){
 const packed=packReplay(packet);
 assert.ok(JSON.stringify(packed).length<JSON.stringify(packet).length);
 assert.deepEqual(unpackReplay(JSON.parse(JSON.stringify(packed))),packet);
 if(packet.type==='lobby-delta')assert.deepEqual(applyRoomDelta(a,unpackReplay(packed)),b);
 console.log(packet.type,JSON.stringify(packet).length,'->',JSON.stringify(packed).length,'characters');
}
assert.equal(unpackReplay({type:'lobby',room:{match:{last:{replayEncoding:'repeat-v1',frames:[[null],[pose]]}}}}),null);
assert.equal(unpackReplay({type:'lobby',room:{match:{last:{replayEncoding:'unknown',frames}}}}),null);
assert.deepEqual(packReplay({type:'pong',nonce:1}),{type:'pong',nonce:1});
console.log('Lossless replay compression, invisible poses, delta and malformed-frame recovery passed.');

const twelve={type:'lobby',room:{match:{last:{frames:Array.from({length:4},()=>Array.from({length:12},()=>pose))}}}};assert.deepEqual(unpackReplay(packReplay(twelve)),twelve);console.log('Twelve-pen replay round trip passed.');
