// Real cinematic drawing code with a validating Canvas port, no browser dependency.
// This is not a pixel or GPU performance test.
import assert from 'node:assert/strict';
import {scenes,cutIn,sceneMs} from '../src/render/cinematic.js';
import {POWER_KEYS} from '../src/data/powers.js';
if(!globalThis.Path2D)globalThis.Path2D=class{constructor(d){assert.equal(typeof d,'string');}};
export function auditCinematics(scenes,cutIn,sceneMs,keys){
 let total=0;
 function canvas(){
  let depth=0,draws=0;
  const finite=a=>{for(const x of a)if(typeof x==='number'&&!Number.isFinite(x))throw Error('Nonfinite drawing parameter');};
  const grad=()=>({addColorStop(x){if(x<0||x>1||!Number.isFinite(x))throw Error('Invalid gradient stop');}});
  const base={globalAlpha:1,save(){depth++;},restore(){if(--depth<0)throw Error('Canvas restore underflow');},createLinearGradient(...a){finite(a);return grad();},createRadialGradient(...a){finite(a);if(a[2]<0||a[5]<0)throw Error('Invalid radial radius');return grad();},ellipse(...a){finite(a);if(a[2]<0||a[3]<0)throw Error('Invalid ellipse radius');draws++;},arc(...a){finite(a);if(a[2]<0)throw Error('Invalid arc radius');draws++;},measureText(s){return {width:s.length*10};},done(){if(depth!==0||draws===0)throw Error('Incomplete drawing state');}};
  return new Proxy(base,{get(t,k){if(k in t)return t[k];return(...a)=>{finite(a);draws++;};}});
 }
 for(const key of keys){
  if(typeof scenes[key]!=='function')throw Error('Missing scene '+key);
  for(const lean of [false,true])for(const dims of [[360,540],[800,400]])for(const time of [.01,.1,.25,.39,.5,.61,.75,.9,.99]){
   const results=key==='roulette'?[true,false]:key==='pandora'?[undefined,'cataclysm']:key==='ringstealer'?[0,1,2]:[undefined];
   for(const result of results)for(const backdrop of [false,true])for(const weak of [false,true]){
    const ctx=canvas();
    try{cutIn(ctx,key,sceneMs*time,...dims,lean,result,backdrop,weak);ctx.done();total++;}
    catch(e){throw Error(key+' @ '+time+': '+e.message);}
   }
  }
 }
 return total;
}
console.log('Cinematic samples:',auditCinematics(scenes,cutIn,sceneMs,POWER_KEYS));
