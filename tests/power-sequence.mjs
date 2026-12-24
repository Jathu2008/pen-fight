import assert from 'node:assert/strict';
import {powerSequence,actionBusy,spatialPoint,manifestationFamily} from '../src/render/power-sequence.js';
const e={start:100,duration:2100};
assert.equal(powerSequence(e,99),null);
assert.equal(powerSequence(e,2200),null);
assert.equal(powerSequence(e,280).manifest,true);
assert.equal(powerSequence(e,280).arena,0);
assert.equal(powerSequence(e,280,true).manifest,false);
assert.ok(powerSequence(e,280,true).scenery>0);
assert.equal(powerSequence(e,460).manifest,false);
assert.ok(powerSequence(e,1100).arena>.3);
assert.equal(powerSequence(e,1200).title,false);
for(const phase of ['moving','melter_escape','redirect','placement'])assert.ok(actionBusy({phase}));
assert.ok(actionBusy({phase:'aim',drag:{active:true}}));
assert.equal(actionBusy({phase:'aim'}),false);
const families=new Set();
for(let m=0;m<33;m++){families.add(manifestationFamily(m));for(let i=0;i<36;i++)assert.ok(spatialPoint(i,36,.4,m).every(Number.isFinite));}
assert.equal(families.size,8);
console.log('Presentation phases, interaction priority, spatial coordinates and expiry passed.');

const intro=powerSequence(e,600,false,true);
assert.ok(intro.anime>0&&intro.anime<1);assert.equal(intro.manifest,false);
assert.equal(powerSequence(e,850,false,true).manifest,true);
assert.ok(powerSequence(e,1150,false,true).arena>0);
assert.equal(powerSequence(e,1200,false,true).anime,null);
assert.ok(powerSequence(e,300,true,true).scenery>0);
assert.equal(powerSequence(e,300,true,true).manifest,false);
