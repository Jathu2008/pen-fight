import assert from 'node:assert/strict';
import {validEnvelope,syncAllowed} from '../server/protocol.mjs';
let n=0;const eq=(a,b,s)=>{assert.deepEqual(a,b,s);n++;};
const base={type:'flick',matchId:'deadbeef',seq:1,angle:0,strength:50,offset:0};
for(const command of [base,{type:'ping',nonce:10},{type:'sync'},{type:'ready',ready:true},{type:'cast',matchId:'deadbeef',seq:2,slot:0,area:true,ids:[],moves:[]},{type:'cast',slot:1,area:false,ids:[1,2],moves:[{id:1,x:200,y:300}]},{type:'lab-reset',matchId:'deadbeef',seq:3}])eq(validEnvelope(command),true,'valid '+command.type);
for(const command of [null,[],{},'flick',{type:'unknown'},{...base,matchId:'long-id'},{...base,seq:-1},{...base,seq:1.1},{...base,angle:Infinity},{...base,strength:'100'},{...base,offset:NaN},JSON.parse('{"type":"sync","__proto__":{}}'),{type:'cast',slot:0,area:true,ids:[1,1],moves:[]},{type:'cast',slot:0,area:true,ids:[0],moves:[]},{type:'cast',slot:0,area:true,ids:[],moves:[{x:1,y:2,force:100}]},{type:'cast',slot:0,area:true,ids:[],moves:[[]]},{type:'cast',slot:32,area:true,ids:[],moves:[]},{type:'cast',slot:0,area:'true',ids:[],moves:[]}])eq(validEnvelope(command),false,'invalid wire command');
const a={};eq(syncAllowed(a,1000),true,'first sync');eq(syncAllowed(a,1999),false,'duplicate blocked');eq(syncAllowed(a,2000),true,'next sync');eq(syncAllowed({},2000),true,'different session independent');
console.log('Beta protocol:',n,'assertions passed');
