import assert from 'node:assert/strict';
import {castOutcome,outcomeCaption,cinematicOpacity,outcomeIntensity} from '../src/render/cast-outcome.js';
for(const [input,kind] of [[{},'success'],[{hits:2,expectsTargets:true},'success'],[{expectsTargets:true},'missed'],[{blocked:2,expectsTargets:true},'blocked'],[{hits:1,blocked:1},'mixed']]){
 const outcome=castOutcome(input);assert.equal(outcome.kind,kind);assert.ok(outcomeCaption({outcome}));assert.ok(outcomeIntensity({outcome})>0&&outcomeIntensity({outcome})<=1);
}
assert.equal(outcomeCaption({outcome:castOutcome({draw:2})}),'2 weak powers drawn');
assert.equal(outcomeCaption({outcome:castOutcome({theft:1})}),'1 power stolen');
assert.equal(outcomeCaption({outcome:castOutcome({cataclysm:true})}),'Cataclysm');
for(let i=0;i<=100;i++){const t=i/100;assert.ok(cinematicOpacity(t)>=0&&cinematicOpacity(t)<=.64);assert.ok(cinematicOpacity(t,true)<=cinematicOpacity(t));}
assert.equal(cinematicOpacity(0),0);assert.equal(cinematicOpacity(1),0);
console.log('Confirmed cast outcomes, privacy-safe count captions, bounded fades and outcome lighting passed.');
