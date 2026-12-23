// One reusable worker. No queued predictions survive the owning command.
import {predictedPose} from './prediction.js';
export function createPredictor(){
 let worker=null,request=null,serial=0;
 function warm(){
  if(worker||typeof Worker==='undefined'||!globalThis.document||!/^https?:$/.test(location.protocol))return;
  try{worker=new Worker(new URL('./src/network/prediction-worker.js',document.baseURI),{type:'module'});worker.onmessage=({data})=>{if(request?.id===data.id&&Array.isArray(data.frames))request.frames=data.frames;};worker.onerror=()=>{worker?.terminate();worker=null;request=null;};}catch{}
 }
 return {warm,start(match,seat,command,clock){warm();if(!worker)return;request={id:++serial,seat,clock,frames:null};try{const {pens,bounds,turn,active,limit,reaction,settings}=match;worker.postMessage({type:'predict',id:request.id,match:{pens,bounds,turn,active,limit,reaction,settings},seat,command});}catch{request=null;}},pose(seat,clock){return request?.seat===seat?predictedPose(request.frames,Math.min(100,clock-request.clock)):null;},active:clock=>!!request&&clock-request.clock<150,clear(){request=null;}};
}
