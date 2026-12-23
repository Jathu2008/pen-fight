import {$} from '../runtime.js';
import {PEN_TYPES} from '../data/pens.js';
import {POWER_KEYS,POWER_META} from '../data/powers.js';
import {count,playerLevel,playerTitle,levelXP,penLevel,skinUnlocked,matchXP,resultRows} from '../game/progression-rules.js';
const KEY='pf.progress.v22.local.';
const finalized=new WeakSet(),scopes=new WeakMap();
let scope='guest';
export function setProgressScope(id){scope=typeof id==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(id)?id:'guest';paintSummary();}
export function startProgress(state){scopes.set(state,scope);}
function blank(){return {xp:0,matches:0,wins:0,seconds:0,thirds:0,eliminations:0,rankSum:0,ranked:0,streak:0,bestStreak:0,lastWinDay:'',pens:{},powers:{},modes:{}};}
function load(owner=scope){let raw;try{raw=JSON.parse(localStorage.getItem(KEY+owner)||'null');}catch{}const p=blank();if(!raw||typeof raw!=='object')return p;
 for(const key of ['xp','matches','wins','seconds','thirds','eliminations','rankSum','ranked','streak','bestStreak'])p[key]=count(raw[key]);
 p.lastWinDay=typeof raw.lastWinDay==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(raw.lastWinDay)?raw.lastWinDay:'';
 for(const key of Object.keys(PEN_TYPES)){const x=raw.pens?.[key];if(x)p.pens[key]={xp:count(x.xp,10000),matches:count(x.matches),wins:count(x.wins),eliminations:count(x.eliminations)};}
 for(const key of POWER_KEYS){const x=raw.powers?.[key];if(x)p.powers[key]={xp:0,activations:count(x.activations)};}
 for(const key of ['classic','chaos','team-paired','team-random']){const x=raw.modes?.[key];if(x)p.modes[key]={matches:count(x.matches),wins:count(x.wins)};}return p;
}
function save(p,owner){try{localStorage.setItem(KEY+owner,JSON.stringify(p));return true;}catch{return false;}}
export function localSkinUnlocked(model,tier){return skinUnlocked(load().pens[model]?.xp||0,tier);}
export function progressCast(state,actor,key){if(!state||state.practice||state.network||actor!==1||!POWER_KEYS.includes(key))return;const casts=(state.progressCasts??=Object.create(null));casts[key]=count((casts[key]||0)+1,1000);}
function dayUTC(){return new Date().toISOString().slice(0,10);}
export function finishLocalProgress(state,winner){
 if(!state||state.practice||state.network||finalized.has(state))return;
 finalized.add(state);const row=resultRows(state,winner).find(r=>r.player===1);
 if(!row||!PEN_TYPES[row.model]||state.pens.length<2)return;
 const owner=scopes.get(state)||'guest',p=load(owner),day=dayUTC();
 const bonus=row.rank===1&&day>p.lastWinDay;
 const earned=matchXP(row.rank,row.eliminations,bonus);
 p.xp=count(p.xp+earned);p.matches=count(p.matches+1);p.eliminations=count(p.eliminations+row.eliminations);
 if(row.rank!==null){p.rankSum=count(p.rankSum+row.rank);p.ranked=count(p.ranked+1);}
 if(row.rank===1){p.wins=count(p.wins+1);p.streak=count(p.streak+1);p.bestStreak=Math.max(p.bestStreak,p.streak);if(bonus)p.lastWinDay=day;}else{p.streak=0;if(row.rank===2)p.seconds=count(p.seconds+1);if(row.rank===3)p.thirds=count(p.thirds+1);}
 const pen=p.pens[row.model]??={xp:0,matches:0,wins:0,eliminations:0};
 const old=pen.xp;pen.xp=count(pen.xp+row.penXP,10000);pen.matches=count(pen.matches+1);pen.wins=count(pen.wins+(row.rank===1?1:0));pen.eliminations=count(pen.eliminations+row.eliminations);
 for(const key of POWER_KEYS){const n=count(state.progressCasts?.[key],1000);if(n){const power=p.powers[key]??={xp:0,activations:0};power.activations=count(power.activations+n);}}
 const mode=['classic','chaos','team-paired','team-random'].includes(state.mode)?state.mode:'classic',m=p.modes[mode]??={matches:0,wins:0};m.matches=count(m.matches+1);m.wins=count(m.wins+(row.rank===1?1:0));
 const stored=save(p,owner),unlock=old<10000&&pen.xp>=10000?' · Mythic unlocked':old<5000&&pen.xp>=5000?' · Epic unlocked':'';
 showMatchStats(row,stored?earned:0,stored?('Local XP only'+(bonus?' · First win +100':'')+unlock):'Local storage unavailable; progress not saved',stored?pen.xp-old:0);paintSummary();
}
export function clearMatchStats(){const el=$('result-progression');if(el){el.hidden=true;el.textContent='';}}
export function showMatchStats(row,xp,note,penXP=0){const el=$('result-progression');if(!el)return;if(!row){clearMatchStats();return;}el.hidden=false;el.textContent='Rank: '+(row.rank??'Draw')+' · Eliminations: '+row.eliminations+' · XP: +'+xp+' · Pen XP: +'+penXP+' — '+note;}
function paintSummary(){const el=$('progress-summary');if(!el)return;const p=load(),level=playerLevel(p.xp);el.textContent='Level '+level+' · '+playerTitle(level)+' · '+p.xp.toLocaleString()+' local XP';}
function line(parent,label,value){const row=document.createElement('div');row.className='progress-row';const a=document.createElement('span'),b=document.createElement('strong');a.textContent=label;b.textContent=value;row.append(a,b);parent.append(row);}
function paint(){
 const p=load(),level=playerLevel(p.xp),el=$('progress-content');el.replaceChildren();
 const title=document.createElement('h2');title.textContent='Level '+level+' · '+playerTitle(level);el.append(title);
 line(el,'Total local XP',p.xp.toLocaleString());line(el,'Next level',level===100?'Maximum level':Math.max(0,levelXP(level+1)-p.xp).toLocaleString()+' XP');
 line(el,'Matches / wins',p.matches+' / '+p.wins);line(el,'Win rate',p.matches?(100*p.wins/p.matches).toFixed(1)+'%':'—');line(el,'Eliminations',p.eliminations);line(el,'Second / third',p.seconds+' / '+p.thirds);line(el,'Average rank',p.ranked?(p.rankSum/p.ranked).toFixed(2):'—');line(el,'Best win streak',p.bestStreak);
 for(const [key,label] of [['classic','Battle Royale'],['chaos','Chaos'],['team-paired','Team paired'],['team-random','Team random']]){const m=p.modes[key];line(el,label,m?m.wins+' / '+m.matches+' wins':'0 matches');}
 const penTitle=document.createElement('h3');penTitle.textContent='Pen mastery';el.append(penTitle);
 for(const [key,spec] of Object.entries(PEN_TYPES)){const pen=p.pens[key]||{xp:0};line(el,spec.name,'Lv '+penLevel(pen.xp)+' · '+pen.xp+'/10,000 XP'+(pen.xp>=10000?' · Mythic':pen.xp>=5000?' · Epic':''));}
 const powerTitle=document.createElement('h3');powerTitle.textContent='Power mastery — XP rules pending';el.append(powerTitle);
 for(const key of POWER_KEYS)line(el,POWER_META[key].name,(p.powers[key]?.activations||0)+' activations · 0 XP');
}
export function initProgression(){const open=$('progress-open'),dialog=$('progress-dialog');if(!open||!dialog)return;open.onclick=()=>{paint();dialog.showModal();};$('progress-close').onclick=()=>dialog.close();paintSummary();}

export function deleteLocalProgress(id){if(typeof id==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(id)){try{localStorage.removeItem(KEY+id);}catch{}}}
