import assert from 'node:assert/strict';
import {POWER_KEYS} from '../src/data/powers.js';
import {scenery,sceneryKey,motif,publicScenery,envelope} from '../src/render/power-scenery.js';
assert.equal(POWER_KEYS.length,30);
const signatures=new Set();
for(const key of [...POWER_KEYS,'cataclysm','block','return']){
 const p=scenery[key];assert.ok(p,key);
 const signature=[];
 for(const t of [.15,.5,.8])for(const x of [-.21,.17,.58])for(const y of [-.31,.12,.74]){
  const v=motif(p[0],x,y,t,p[3],p[4]);assert.ok(Number.isFinite(v)&&Math.abs(v)<=1.00001);signature.push(v.toFixed(5));
 }
 assert.ok(!signatures.has(signature.join()),key+' distinct motif');signatures.add(signature.join());
}
const event={key:'hypnosis',x:40,y:50,start:100,duration:1000};
assert.deepEqual(publicScenery([event,{...event,to:{x:200,y:300}},{...event,mastery:true},{...event,start:900}],500),[event]);
assert.equal(publicScenery([event],1200).length,0);
assert.equal(sceneryKey({key:'pandora',stolen:'cataclysm'}),'cataclysm');
assert.equal(envelope(0),0);assert.ok(envelope(.5)>.99);
console.log('All 30 powers, public-only casts and distinct scenery motifs verified.');
