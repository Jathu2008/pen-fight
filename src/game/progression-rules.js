// Progression is separate from gameplay. No client-supplied totals are trusted by the server.
export const PEN_THRESHOLDS=Object.freeze([0,250,500,1000,1750,2500,3500,5000,7500,10000]);
export const XP_CAP=1000000000;
export const count=(v,max=XP_CAP)=>Number.isSafeInteger(v)?Math.min(max,Math.max(0,v)):0;
export function levelXP(level){const n=Math.max(0,Math.min(99,Math.floor(level)-1));return 100*n+5*n*(n-1);}
export function playerLevel(xp){let level=1;while(level<100&&count(xp)>=levelXP(level+1))level++;return level;}
export function playerTitle(level){return level>=100?'Pentemon Sovereign':level>=90?'Legendary':level>=75?'Grandmaster':level>=50?'Elite':level>=20?'Veteran':level>=5?'Challenger':'Rookie';}
export function penLevel(xp){let level=1;while(level<10&&count(xp)>=PEN_THRESHOLDS[level])level++;return level;}
export function skinUnlocked(xp,tier){return tier==='standard'||tier==='epic'&&count(xp)>=5000||tier==='mythic'&&count(xp)>=10000;}
export function matchXP(rank,eliminations,firstWin=false){return (rank===1?50:rank===2?30:rank===3?15:0)+10*count(eliminations,11)+(rank===1&&firstWin?100:0);}
export function recordOut(state,p){if(p&&!p.eliminated&&!p.progressOut){state.progressOutCount=(state.progressOutCount||0)+1;p.progressOut=state.progressOutCount;}}
// Keep only transient order numbers, not a history. Rank teams by final surviving member.
export function resultRows(state,winner){
 const pens=state?.pens||[],team=pens.some(p=>p.team!=null),winnerPen=typeof winner==='object'?winner:pens.find(p=>p.player===winner);
 const side=p=>team?p.team:p.player;
 const groups=[...new Set(pens.map(side))].map(id=>({id,members:pens.filter(p=>side(p)===id)}));
 const winning=winnerPen?side(winnerPen):null;
 const order=groups.map(g=>({...g,score:g.members.some(p=>!p.eliminated)?Number.MAX_SAFE_INTEGER:Math.max(0,...g.members.map(p=>p.progressOut||0))})).sort((a,b)=>a.id===winning?-1:b.id===winning?1:b.score-a.score||a.id-b.id);
 return pens.map(p=>{const group=order.find(g=>g.id===side(p));const rank=winning==null?null:group.id===winning?1:2+order.filter(g=>g.id!==winning&&g.score>group.score).length;
 const opponents=pens.filter(q=>side(q)!==side(p)).length;
 const eliminations=count(p.knockouts,opponents);return {player:p.player,rank,eliminations,model:p.model||p.spec?.id,baseXP:matchXP(rank,eliminations),penXP:10*eliminations};});
}
