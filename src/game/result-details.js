import {resultRows,matchXP,count} from './progression-rules.js';
export function winningPens(state){
 const winner=state?.winner;if(!winner)return [];
 return winner.team!=null?state.pens.filter(p=>p.team===winner.team):[winner];
}
export function resultDetails(state){
 const rows=state.network?(state.resultRows||[]):resultRows(state,state.winner);
 const names=new Map(state.pens.map(p=>[p.player,p.guestName||'P'+p.player]));
 const ranking=rows.slice().sort((a,b)=>(a.rank??99)-(b.rank??99)||a.player-b.player).map(r=>({...r,name:names.get(r.player)||'P'+r.player}));
 const timeline=(state.eliminationOrder||state.pens.filter(p=>p.progressOut).sort((a,b)=>a.progressOut-b.progressOut).map(p=>p.player)).map(id=>names.get(id)||'P'+id);
 return {ranking,timeline,winners:winningPens(state),completeTimeline:!state.network||Array.isArray(state.eliminationOrder)};
}
// Display-only. Do not credit rewards from client-side result calculations.
export function xpBreakdown(row,xp,firstWin=false,verified=false){
 if(!row)return [];
 const actual=count(xp),placement=matchXP(row.rank,0),eliminations=10*count(row.eliminations,11),bonus=firstWin&&row.rank===1?100:0;
 if(verified||actual!==placement+eliminations+bonus)return [['Credited XP',actual]];
 return [['Placement',placement],['Eliminations',eliminations],...(bonus?[['First win of day',bonus]]:[]),['Credited XP',actual]];
}
