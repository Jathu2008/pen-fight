// Transient local telemetry; never submit it as trusted account rewards.
import {POWER_KEYS} from '../data/powers.js';
const own=(s,id)=>s&&!s.practice&&!s.network&&id===1;
function data(s,key){const root=s.masteryEvents??=Object.create(null);return root[key]??={max:0,total:0,targets:[],bonus:false,achievement:false};}
function test(s,key,bonus,achievement){const d=data(s,key);d.bonus||=bonus;d.achievement||=achievement;}
export function masteryCast(s,p,key,hits=[],events=[]){
 if(!own(s,p?.player)||!POWER_KEYS.includes(key))return;
 const d=data(s,key),n=hits.filter(q=>q.player!==p.player&&(p.team==null||q.team!==p.team)).length;
 d.max=Math.max(d.max,n);d.current=0;d.turn=s.turnSerial;d.targets=[...new Set([...d.targets,...hits.filter(q=>q.player!==p.player&&(p.team==null||q.team!==p.team)).map(q=>q.player)])];d.total+=n;
 if(key==='sleeper')test(s,key,n>=2,n>=3);
 if(key==='silencer')test(s,key,d.targets.length>=3,d.targets.length>=4);
 if(key==='headstealer')test(s,key,n>=2,d.total>=3);
 if(key==='rewind')test(s,key,n>=3,n>=4);
 if(key==='exchange')test(s,key,n>=2,n>=3);
 if(key==='erasure')test(s,key,n>=6,n===s.pens.filter(q=>q!==p&&(p.team==null||q.team!==p.team)).length&&n>0);
 if(key==='ringstealer'){const count=events.find(e=>e.type==='theft')?.count||0;d.stolen=(d.stolen||0)+count;test(s,key,count>=2,d.stolen>=3);}
 if(key==='roulette'){const flip=events.find(e=>e.type==='flip');if(flip){d.lucky||=!!flip.win;d.short||=!flip.win;test(s,key,!!flip.win,false);}}
 if(key==='pandora'&&events.some(e=>e.type==='cataclysm'))d.achievement=true;
}
export function masteryPassive(s,p,key){if(!own(s,p?.player))return;const d=data(s,key);d.passive=true;d.current=0;}
export function masteryKO(s,source,cause,victim){
 if(!own(s,source?.player)||!victim||victim===source||(source.team!=null&&victim.team===source.team))return;
 const root=s.masteryEvents||{};
 const bump=(key,b,a)=>{const d=root[key];if(!d)return;d.current=(d.current||0)+1;test(s,key,d.current>=b,d.current>=a);};
 if(cause==='lava')bump('melter',1,2);
 if(cause==='thunder'){if(s.masteryResolving==='thunderburst')bump('thunderburst',2,3);else if(source.thunderRounds)bump('thunder',2,3);}
 if(cause==='telesoul'){test(s,'telesoul',true,false);}
 for(const key of ['timeturner','phoenix','dimension'])if(root[key]?.passive)bump(key,2,3);
 if(root.invisible?.returned){bump('invisible',999,3);if(s.turnSerial===root.invisible.returnTurn+1)test(s,'invisible',true,false);}
 for(const key of ['freezer','collaboration'])if(root[key]?.turn===s.turnSerial)bump(key,key==='freezer'?3:1,3);
 // Only direct credited eliminations in the immediate transition qualify.
 if(s.masteryResolving==='polarity'||s.masteryResolving==='blackhole')bump(s.masteryResolving,1,2);
 const turn=s.turnSerial||0;if(s.masteryKOTurn!==turn){s.masteryKOTurn=turn;s.masteryKOs=0;}s.masteryKOs=(s.masteryKOs||0)+1;s.masteryMaxKOs=Math.max(s.masteryMaxKOs||0,s.masteryKOs);
}
export function masteryBlock(s,p){if(!own(s,p?.player))return;const d=data(s,'shield');d.blocks=(d.blocks||0)+1;test(s,'shield',d.blocks>=2,false);}
export function masteryReturn(s,p){if(!own(s,p?.player))return;const d=data(s,'invisible');d.returned=true;d.returnTurn=s.turnSerial;}
export function masteryContract(s,p){if(own(s,p?.player))test(s,'reaper',true,false);}
export function masteryImmunity(s,p){if(!own(s,p?.player))return;const d=data(s,'borrowed');d.prevented=(d.prevented||0)+1;test(s,'borrowed',true,d.prevented>=2);}
export function finishMastery(s,won){const root=s.masteryEvents||{};if(won){if(root.shield?.blocks>=3)root.shield.achievement=true;if(root.reaper?.bonus)root.reaper.achievement=true;if(root.roulette?.lucky&&root.roulette?.short)root.roulette.achievement=true;}return root;}
