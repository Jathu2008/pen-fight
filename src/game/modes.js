// Shared mode rules. No DOM, transport or global match state.
import {POWER_KEYS} from '../data/powers.js';
import {nextRandom} from './random.js';
export const MODES=['classic','team-paired','team-random','chaos'];
export const modeOf=v=>MODES.includes(v)?v:'classic';
export const teamMode=v=>v==='team-paired'||v==='team-random';
export const allies=(a,b)=>!!a&&!!b&&a.player!==b.player&&a.team!=null&&a.team===b.team;
export const teamFor=(mode,id)=>teamMode(mode)?Math.ceil(id/2):null;
export const validCount=(mode,n)=>Number.isInteger(n)&&(teamMode(mode)?[4,6,8].includes(n):mode==='chaos'?[6,7,8].includes(n):n>=2&&n<=8);
export const modeLabel=mode=>({'classic':'Battle Royale','team-paired':'Team Battle · Paired turns','team-random':'Team Battle · Random turns','chaos':'Chaos'})[modeOf(mode)];
export function shuffleMode(ids,mode,random=Math.random){
 const shuffle=list=>{list=[...list];for(let i=list.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}return list;};
 if(mode!=='team-paired')return shuffle(ids);
 const groups=new Map();for(const id of ids){const team=teamFor(mode,id);if(!groups.has(team))groups.set(team,[]);groups.get(team).push(id);}
 return shuffle([...groups.values()]).flatMap(shuffle);
}
export function lastSide(pens){const live=pens.filter(p=>!p.eliminated);return live.length<=1||live[0].team!=null&&live.every(p=>p.team===live[0].team);}
export function friendlyElimination(world,p,source,cause){
 if(!p||cause==='penalty')return false;
 if(allies(p,source))return true;
 // A friendly-initiated chain shot cannot knock out its own teammate either.
 const turn=world.pens.find(q=>q.player===(world.controlledPlayer||world.turn));
 return cause==='ringout'&&allies(p,turn);
}
export const passiveFields={phoenix:'phoenix',dimension:'portals',shield:'shieldRounds',timeturner:'timeTurner'};
function share(s,p,field,value){
 const key=Object.keys(passiveFields).find(k=>passiveFields[k]===field);
 for(const q of s.pens.filter(q=>q.team===p.team)){
  q[field]=value;
  if(q.assignedPower===key)q.used=value===0;
 }
}
export function initializeTeamPassives(s){
 if(s.teamPassivesReady||s.round<2||!s.pens.some(p=>p.team!=null))return;
 s.teamPassivesReady=true;
 const teams=new Set(s.pens.map(p=>p.team));
 for(const team of teams){const pair=s.pens.filter(p=>p.team===team);
  for(const field of Object.values(passiveFields))share(s,pair[0],field,pair.reduce((n,p)=>n+(p[field]||0),0));
 }
}
export function changePassive(s,p,field,delta){
 const value=Math.max(0,(p[field]||0)+delta);
 if(p.team!=null&&s?.pens&&s.teamPassivesReady)share(s,p,field,value);
 else {p[field]=value;const key=Object.keys(passiveFields).find(k=>passiveFields[k]===field);if(!value&&p.assignedPower===key)p.used=true;}
 return value;
}
// Independent draws with replacement. Preserve already-applied status effects.
export function chaosRound(s,random=()=>nextRandom(s)){
 if(s.mode!=='chaos'||s.round<2||s.chaosDealt===s.round)return false;
 s.chaosDealt=s.round;
 for(const p of s.pens){
  if(p.eliminated)continue;
  const key=POWER_KEYS[Math.floor(random()*POWER_KEYS.length)];
  p.assignedPower=key;p.used=false;p.flips=0;p.flipped=false;p.bank=[];
  p.phoenix=+(key==='phoenix');p.portals=+(key==='dimension');p.timeTurner=+(key==='timeturner');p.shieldRounds=key==='shield'?3:0;
  // Equip-only mass/resistance expires; already activated permanent effects remain.
  p.dense=!!p.chaosDenseActive||key==='blackhole';p.magnetic=!!p.chaosMagneticActive||key==='polarity';
  if(s.hand)s.hand[p.player]=key;
 }
 return true;
}
