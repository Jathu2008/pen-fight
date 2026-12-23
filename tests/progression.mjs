import assert from 'node:assert/strict';
import {playerLevel,playerTitle,levelXP,penLevel,skinUnlocked,matchXP,recordOut,resultRows} from '../src/game/progression-rules.js';
assert.equal(matchXP(1,3,true),180);assert.equal(matchXP(2,2,true),50);assert.equal(matchXP(3,1),25);assert.equal(matchXP(4,0),0);assert.equal(matchXP(1,100),160);
for(const l of [1,5,20,50,75,90,100])assert.equal(playerLevel(levelXP(l)),l);
assert.equal(playerTitle(5),'Challenger');assert.equal(playerTitle(100),'Pentémon Sovereign');
assert.equal(penLevel(4999),7);assert.equal(penLevel(5000),8);assert.equal(penLevel(10000),10);assert.equal(skinUnlocked(4999,'epic'),false);assert.equal(skinUnlocked(10000,'mythic'),true);
const a={player:1,model:'normal',knockouts:2},b={player:2},c={player:3},s={pens:[a,b,c]};recordOut(s,b);b.eliminated=true;recordOut(s,c);c.eliminated=true;assert.deepEqual(resultRows(s,a).map(x=>[x.rank,x.eliminations]),[[1,2],[3,0],[2,0]]);
const t={pens:[{player:1,team:1,eliminated:true,progressOut:1},{player:2,team:1},{player:3,team:2,eliminated:true,progressOut:2},{player:4,team:2,eliminated:true,progressOut:3}]};assert.deepEqual(resultRows(t,2).map(x=>x.rank),[1,1,2,2]);console.log('Progression rules passed');
