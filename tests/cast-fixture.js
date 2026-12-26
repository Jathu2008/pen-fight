// Test-only driver for the real fixed-step cast deadline. No production shortcut.
import assert from 'node:assert/strict';
import {game,DT} from '../src/runtime.js';
import {step} from '../src/game/loop.js';
export function afterCinematic(fn){
 return (...args)=>{
  const result=fn(...args),s=game.state;
  if(s.phase==='power_cinematic'){
   const due=s.due,intro=s.cinematic;
   assert.ok(intro&&Number.isFinite(due),'confirmed cast has a cinematic deadline');
   // Advance the same clock and loop used in production, never call the effect directly.
   game.clock=due-DT;
   step();
   if(s.phase==='power_cinematic')step();
   assert.notEqual(s.phase,'power_cinematic','cast resolves after deadline');
   assert.equal(s.cinematic,null,'pending cast cleared');
  }
  return result;
 };
}
