// Match-scoped, identity-neutral AI targeting. No human/account flags.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const margin=(s,q)=>Math.min(q.x,q.y,(s.bounds?.w??1000)-q.x,(s.bounds?.h??700)-q.y);
export const hostile=(a,b)=>!!a&&!!b&&a.player!==b.player&&!b.eliminated&&!b.invisibleTurns&&!(a.team!=null&&a.team===b.team);
const serial=s=>s.turnSerial??s.rewardTurn??s.aiTurn??0;
function hash(n){n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return (n^(n>>>16))>>>0;}
export function tie(s,p,q){return hash((Math.imul(s.round||1,73856093)^Math.imul((s.revision??s.seq??0)+1,19349663)^Math.imul(p.player,83492791)^Math.imul(q.player,2654435761))>>>0)/4294967296;}
export function recordAttack(s,actor,targets){
 if(!Number.isInteger(actor))return;const a=s.pens?.find(p=>p.player===actor);if(!a)return;const turn=serial(s),log=s.aiAttacks??=[];
 for(const id of new Set(targets)){const b=s.pens.find(p=>p.player===id);if(!b||id===actor||(a.team!=null&&a.team===b.team))continue;
 if(log.some(e=>e.actor===actor&&e.target===id&&e.turn===turn))continue;
 log.push({actor,target:id,turn,round:s.round||1});
 }while(log.length>96)log.shift();
}
export function targetingContext(s,me,id){
 const turn=serial(s),window=Math.max(4,Math.min(12,s.pens?.filter(p=>!p.eliminated).length||8));
 const recent=(s.aiAttacks||[]).filter(e=>turn-e.turn>=0&&turn-e.turn<=window&&(s.round||1)-e.round<=1);
 const attackers=new Map();for(const e of recent.filter(e=>e.target===id&&e.actor!==me))attackers.set(e.actor,Math.max(attackers.get(e.actor)||0,1-(turn-e.turn)/(window+1)));
 const last=recent.filter(e=>e.actor===id&&e.target===me).reduce((n,e)=>Math.max(n,1-(turn-e.turn)/(window+1)),0);
 return {saturation:[...attackers.values()].reduce((a,b)=>a+b,0),recentAttack:last,previous:id===s.aiPreviousSeat};
}
export function saturationPenalty(s,p,q){
 if((s.pens?.filter(t=>hostile(p,t)).length||0)<=1)return 0;
 const pressure=q.saturation??targetingContext(s,p.player,q.player).saturation,style=s.style||p.aiStyle||'Calculist',retaliation=q.recentAttack??targetingContext(s,p.player,q.player).recentAttack;
 const factor=style==='Avenger'&&retaliation>0?.35:style==='Aggressor'?.8:style==='Assassin'?.65:1;
 return Math.min(95,Math.max(0,pressure-.45)*34)*factor;
}
export function recentThreat(s,p,q){const c=targetingContext(s,p.player,q.player),recent=q.recentAttack??c.recentAttack,previous=q.previous??c.previous;return 34*recent+(previous&&recent>0?16:0);}
export function opportunity(s,p,q,key='shot'){
 const dist=distance(p,q),edge=margin(s,q),order=s.order||[],i=order.indexOf(s.turn??p.player);
 const next=q.next??(i>=0&&order.slice(i+1).concat(order.slice(0,i)).find(id=>s.pens?.some(t=>t.player===id&&!t.eliminated&&!t.invisibleTurns&&!t.sleepRounds))===q.player);
 const rescue=!q.silence&&(q.portals||q.phoenix||q.timeTurner),ready=q.ready??(!q.used&&!!q.assignedPower&&!q.silence&&!q.powersLocked),shield=q.shieldRounds||q.echoShield;
 let score=100-dist*.18+Math.max(0,180-edge)*.34+(q.rebirthDebuff||q.deathPenalty?55:0)+(q.paralyzed?35:0)+(q.sleepRounds?22:0)+(q.capless?12:0)+recentThreat(s,p,q)+(next?22:0)+(q.knockouts||0)*13+(ready?10:0)-(q.borrowedImmune===s.round?220:0)-saturationPenalty(s,p,q);
 if(key==='shot')score-=(q.thunderRounds?140:0)+(q.infinity?100:0)+(q.anchored||q.anchorTail?110:0)+(q.spirit?45:0)+(shield?35:0)+(rescue?30:0);
 else if(key==='reaper')score+=Math.max(0,200-edge)*.55-(rescue?110:0)-(q.anchored||q.infinity?75:0);
 else if(['silencer','hypnosis','puppet','ringstealer'].includes(key))score+=(ready?50:0)+(rescue?35:0)+(q.bank?.length||q.stored||0)*12-(q.silence&&key==='silencer'?110:0)-(q.sleepRounds?25:0);
 else if(key==='headstealer')score-=q.capless?150:0;
 else if(key==='telesoul')score-=q.anchored||q.infinity?150:0;
 if(key!=='shot'&&key!=='reaper')score-=shield?115:0;
 const style=s.style||p.aiStyle||'Calculist';if(style==='Avenger')score+=100*(q.recentAttack??targetingContext(s,p.player,q.player).recentAttack);if(style==='Kingmaker')score+=75*(q.knockouts||0);if(style==='Opportunist')score+=Math.max(0,180-edge)*.25;if(style==='Manipulator'&&next)score+=40;
 return score;
}
export function rankTargets(s,p,candidates,key='shot',scorer=null){return candidates.filter(q=>hostile(p,q)).map(q=>({q,score:scorer?scorer(q):opportunity(s,p,q,key),tie:tie(s,p,q)})).sort((a,b)=>b.score-a.score||b.tie-a.tie).map(x=>x.q);}
