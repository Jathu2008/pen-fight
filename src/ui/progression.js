import {$} from '../runtime.js';
import {PEN_TYPES} from '../data/pens.js';
import {POWER_KEYS,POWER_META} from '../data/powers.js';
import {POWER_CAP,POWER_CHALLENGES,powerLevel,powerEmblem,masteredCount,freeChoice,switchSignature,allowedStartingPower,unlockAchievement,awardPower} from '../game/mastery-rules.js';
import {finishMastery} from '../game/mastery-events.js';
import {count,playerLevel,playerTitle,levelXP,penLevel,skinUnlocked,matchXP,resultRows} from '../game/progression-rules.js';
const KEY='pf.progress.v22.local.';
const finalized=new WeakSet(),scopes=new WeakMap();
let scope='guest',accountClient=null;
export function setProgressScope(id,client=null){accountClient=client;scope=typeof id==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(id)?id:'guest';paintSummary();}
export function startProgress(state){scopes.set(state,scope);state.progressTracking=!state.practice&&!state.network;const p=load(scope);state.localMastered=POWER_KEYS.filter(k=>p.powers[k]?.xp>=POWER_CAP);}
function blank(){return {xp:0,matches:0,wins:0,seconds:0,thirds:0,eliminations:0,rankSum:0,ranked:0,streak:0,bestStreak:0,lastWinDay:'',pens:{},powers:{},modes:{},signature:null,tokens:2,achievements:{},telesoulStreak:0,masteryTitle:null};}
function load(owner=scope){let raw;try{raw=JSON.parse(localStorage.getItem(KEY+owner)||'null');}catch{}const p=blank();if(!raw||typeof raw!=='object')return p;
 for(const key of ['xp','matches','wins','seconds','thirds','eliminations','rankSum','ranked','streak','bestStreak'])p[key]=count(raw[key]);
 p.lastWinDay=typeof raw.lastWinDay==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(raw.lastWinDay)?raw.lastWinDay:'';
 for(const key of Object.keys(PEN_TYPES)){const x=raw.pens?.[key];if(x)p.pens[key]={xp:count(x.xp,10000),matches:count(x.matches),wins:count(x.wins),eliminations:count(x.eliminations)};}
 for(const key of POWER_KEYS){const x=raw.powers?.[key];if(x)p.powers[key]={xp:count(x.xp,POWER_CAP),activations:count(x.activations)};}
 for(const key of ['classic','chaos','team-paired','team-random']){const x=raw.modes?.[key];if(x)p.modes[key]={matches:count(x.matches),wins:count(x.wins)};}p.signature=POWER_KEYS.includes(raw.signature)?raw.signature:null;p.telesoulStreak=count(raw.telesoulStreak,2);p.masteryTitle=POWER_KEYS.includes(raw.masteryTitle)&&p.powers[raw.masteryTitle]?.xp>=2500?raw.masteryTitle:null;p.tokens=raw.tokens===undefined?2:count(raw.tokens,100);for(const [k,v] of Object.entries(raw.achievements||{}).slice(0,100))if(v===true&&/^[a-zA-Z0-9_-]{1,64}$/.test(k))p.achievements[k]=true;return p;
}
function save(p,owner){try{localStorage.setItem(KEY+owner,JSON.stringify(p));return true;}catch{return false;}}
export function signaturePower(){return load().signature;}
export function selectLocalSignature(key){const p=load();if(!switchSignature(p,key))return false;return save(p,scope);}
export function unrestrictedPowers(){return freeChoice(load());}
export function localSkinUnlocked(model,tier){return skinUnlocked(load().pens[model]?.xp||0,tier);}
export function progressCast(state,actor,key){if(!state||state.practice||state.network||actor!==1||!POWER_KEYS.includes(key))return;const casts=(state.progressCasts??=Object.create(null));casts[key]=count((casts[key]||0)+1,1000);}
function dayUTC(){return new Date().toISOString().slice(0,10);}
export function finishLocalProgress(state,winner){
 if(!state||state.practice||state.network||finalized.has(state))return;
 finalized.add(state);const row=resultRows(state,winner).find(r=>r.player===1);
 if(!row||!PEN_TYPES[row.model]||state.pens.length<2)return;
 const owner=scopes.get(state)||'guest',p=load(owner),day=dayUTC();
 const priorTokens=p.tokens;
 const bonus=row.rank===1&&day>p.lastWinDay;
 const earned=matchXP(row.rank,row.eliminations,bonus);
 p.xp=count(p.xp+earned);p.matches=count(p.matches+1);p.eliminations=count(p.eliminations+row.eliminations);
 if(row.rank!==null){p.rankSum=count(p.rankSum+row.rank);p.ranked=count(p.ranked+1);}
 if(row.rank===1){p.wins=count(p.wins+1);p.streak=count(p.streak+1);p.bestStreak=Math.max(p.bestStreak,p.streak);if(bonus)p.lastWinDay=day;}else{p.streak=0;if(row.rank===2)p.seconds=count(p.seconds+1);if(row.rank===3)p.thirds=count(p.thirds+1);}
 const pen=p.pens[row.model]??={xp:0,matches:0,wins:0,eliminations:0};
 const old=pen.xp;pen.xp=count(pen.xp+row.penXP,10000);pen.matches=count(pen.matches+1);pen.wins=count(pen.wins+(row.rank===1?1:0));pen.eliminations=count(pen.eliminations+row.eliminations);
 const performance=finishMastery(state,row.rank===1);p.telesoulStreak=performance.telesoul?.controlKOs>=2?Math.min(2,p.telesoulStreak+1):0;if(p.telesoulStreak>=2&&performance.telesoul)performance.telesoul.achievement=true;let powerXP=0;for(const key of POWER_KEYS){const n=count(state.progressCasts?.[key],100);if(n||performance[key]){powerXP+=awardPower(p,key,n,performance[key]?.bonus);if(performance[key]?.achievement)unlockAchievement(p,'power-'+key,true);}}
 const mode=['classic','chaos','team-paired','team-random'].includes(state.mode)?state.mode:'classic',m=p.modes[mode]??={matches:0,wins:0};m.matches=count(m.matches+1);m.wins=count(m.wins+(row.rank===1?1:0));
 awardMilestones(p,state,row,winner);const stored=save(p,owner),unlock=old<10000&&pen.xp>=10000?' · Mythic unlocked':old<5000&&pen.xp>=5000?' · Epic unlocked':'';
 showMatchStats(row,stored?earned:0,stored?('Local XP only'+(bonus?' · First win +100':'')+unlock+' · Power XP +'+powerXP+(p.tokens>priorTokens?' · Reset tokens +'+(p.tokens-priorTokens):'')):'Local storage unavailable; progress not saved',stored?pen.xp-old:0);paintSummary();
}
export function clearMatchStats(){const el=$('result-progression');if(el){el.hidden=true;el.textContent='';}}
export function showMatchStats(row,xp,note,penXP=0){const el=$('result-progression');if(!el)return;if(!row){clearMatchStats();return;}el.hidden=false;el.textContent='Rank: '+(row.rank??'Draw')+' · Eliminations: '+row.eliminations+' · XP: +'+xp+' · Pen XP: +'+penXP+' — '+note;}
function paintSummary(){const el=$('progress-summary');if(!el)return;const p=load(),level=playerLevel(p.xp);el.textContent='Level '+level+' · '+playerTitle(level)+' · '+p.xp.toLocaleString()+' local XP';}
function line(parent,label,value){const row=document.createElement('div');row.className='progress-row';const a=document.createElement('span'),b=document.createElement('strong');a.textContent=label;b.textContent=value;row.append(a,b);parent.append(row);}
function awardMilestones(p,state,row,winner){
 const win=row.rank===1,level=playerLevel(p.xp),pens=Object.keys(PEN_TYPES),all=fn=>pens.every(k=>fn(p.pens[k]||{}));
 const u=(key,condition,token=false)=>{if(condition)unlockAchievement(p,key,token);};
 u('first-blood',p.eliminations>=1);u('executioner',p.eliminations>=100);u('arena-reaper',p.eliminations>=1000,true);
 u('double-trouble',state.masteryMaxKOs>=2);u('triple-threat',state.masteryMaxKOs>=3);u('mass-extinction',state.masteryMaxKOs>=5,true);
 u('last-laugh',win&&state.pens.every(q=>q.eliminated));u('untouchable',win&&!state.pens.find(q=>q.player===1)?.capless);
 u('first-crown',p.wins>=1);u('born-to-win',p.wins>=10);u('champion',p.wins>=100,true);u('unstoppable',p.wins>=500,true);u('king-desk',win&&state.mode==='classic'&&state.pens.length===10);u('winning-mentality',p.bestStreak>=5);u('pure-skill',win&&!Object.values(state.progressCasts||{}).some(Boolean));u('against-all-odds',win&&['phoenix','timeturner','dimension'].some(k=>state.masteryEvents?.[k]?.passive));
 u('personal-favourite',Object.values(p.pens).some(q=>penLevel(q.xp)>=5));u('epic-awakening',Object.values(p.pens).some(q=>q.xp>=5000));u('mythic-awakening',Object.values(p.pens).some(q=>q.xp>=10000),true);u('collector',all(q=>q.xp>=5000),true);u('master-collector',all(q=>q.xp>=10000),true);u('versatile',all(q=>q.wins>0),true);
 const me=state.pens.find(q=>q.player===1),mate=state.pens.find(q=>q!==me&&me?.team!=null&&q.team===me.team);
 u('perfect-partnership',win&&mate&&!mate.eliminated&&!me.eliminated);u('one-pen-army',win&&mate&&mate.eliminated&&!me.eliminated);u('team-dominance',win&&mate&&state.pens.length===12);u('agent-chaos',(p.modes.chaos?.wins||0)>=25);u('chaos-sovereign',(p.modes.chaos?.wins||0)>=100,true);
 u('rising-star',level>=20);u('elite-ascension',level>=50);u('grandmaster',level>=75,true);u('living-legend',level>=90,true);u('sovereign',level>=100,true);
}
async function paintVerified(el){const c=accountClient,owner=scope;if(!c)return;const section=document.createElement('section');section.className='account-preset-box';const heading=document.createElement('h3');heading.textContent='Verified online progression';section.append(heading);const note=document.createElement('p');note.textContent='Loading account progression…';section.append(note);el.prepend(section);try{const {data,error}=await c.from('player_progression').select('*').eq('user_id',owner).maybeSingle();if(error)throw error;if(c!==accountClient||scope!==owner)return;note.textContent='Server-controlled only. Local XP and tokens never transfer.';line(section,'Signature',data?.signature?POWER_META[data.signature]?.name:'Not selected');line(section,'Verified reset tokens',String(data?.tokens??2));line(section,'Verified player XP',String(data?.xp??0));line(section,'Verified mastered powers',String(Object.values(data?.powers||{}).filter(x=>x>=5000).length));const select=document.createElement('select');select.setAttribute('aria-label','Verified signature power');for(const k of POWER_KEYS)select.add(new Option(POWER_META[k].name,k));select.value=data?.signature||'freezer';section.append(select);const btn=document.createElement('button');btn.textContent='Set verified signature';btn.type='button';btn.onclick=async()=>{if(c!==accountClient||scope!==owner||!confirm('Set or change the verified signature? An unfinished signature may cost one verified token.'))return;btn.disabled=true;try{const session=(await c.auth.getSession()).data?.session;if(!session)throw Error('Sign in again.');const res=await fetch('/api/progression/signature',{method:'POST',headers:{'Content-Type':'application/json','X-Pentemon-Account':session.access_token},body:JSON.stringify({power:select.value})});const result=await res.json();if(!res.ok)throw Error(result.message||'Could not change signature.');paint();}catch(e){note.textContent=e.message;}finally{btn.disabled=false;}};section.append(btn);}catch{note.textContent='Verified progression unavailable. Local progression is separate.';}}
function paint(){
 const p=load(),level=playerLevel(p.xp),el=$('progress-content');el.replaceChildren();
 const title=document.createElement('h2');title.textContent='Level '+level+' · '+playerTitle(level);el.append(title);
 line(el,'Signature power',p.signature?POWER_META[p.signature].name:'Choose before your first regular match');line(el,'Power Reset Tokens',String(p.tokens));line(el,'Mastered powers',masteredCount(p)+'/5'+(freeChoice(p)?' · Free choice unlocked':''));const select=document.createElement('select');select.setAttribute('aria-label','Choose signature power');for(const k of POWER_KEYS)select.add(new Option(POWER_META[k].name,k));select.value=p.signature||'freezer';el.append(select);const change=document.createElement('button');change.type='button';change.textContent='Set / change signature power';change.onclick=()=>{if(select.value===p.signature)return;if(p.signature&&!freeChoice(p)&&(p.powers[p.signature]?.xp||0)<POWER_CAP&&!confirm('Spend one local reset token? Mastery XP is retained.'))return;if(!selectLocalSignature(select.value)){alert('A reset token or maximum mastery is required.');return;}paint();};el.append(change);
 line(el,'Total local XP',p.xp.toLocaleString());line(el,'Next level',level===100?'Maximum level':Math.max(0,levelXP(level+1)-p.xp).toLocaleString()+' XP');
 line(el,'Matches / wins',p.matches+' / '+p.wins);line(el,'Win rate',p.matches?(100*p.wins/p.matches).toFixed(1)+'%':'—');line(el,'Eliminations',p.eliminations);line(el,'Second / third',p.seconds+' / '+p.thirds);line(el,'Average rank',p.ranked?(p.rankSum/p.ranked).toFixed(2):'—');line(el,'Best win streak',p.bestStreak);
 for(const [key,label] of [['classic','Battle Royale'],['chaos','Chaos'],['team-paired','Team paired'],['team-random','Team random']]){const m=p.modes[key];line(el,label,m?m.wins+' / '+m.matches+' wins':'0 matches');}
 const penTitle=document.createElement('h3');penTitle.textContent='Pen mastery';el.append(penTitle);
 for(const [key,spec] of Object.entries(PEN_TYPES)){const pen=p.pens[key]||{xp:0};line(el,spec.name,'Lv '+penLevel(pen.xp)+' · '+pen.xp+'/10,000 XP'+(pen.xp>=10000?' · Mythic':pen.xp>=5000?' · Epic':''));}
 const powerTitle=document.createElement('h3');powerTitle.textContent='Power mastery';el.append(powerTitle);
 for(const key of POWER_KEYS){const xp=p.powers[key]?.xp||0,c=POWER_CHALLENGES[key];line(el,POWER_META[key].name,'Lv '+powerLevel(xp)+' · '+xp+'/5,000 XP · '+powerEmblem(xp));line(el,c.title,(p.achievements['power-'+key]?'Unlocked':'Locked')+' · '+c.achievement);line(el,'Special +'+c.bonus+' XP',c.condition);}line(el,'Achievements unlocked',String(Object.keys(p.achievements).length));if(accountClient)paintVerified(el);
}
export function initProgression(){const open=$('progress-open'),dialog=$('progress-dialog');if(!open||!dialog)return;open.onclick=()=>{paint();dialog.showModal();};$('progress-close').onclick=()=>dialog.close();paintSummary();}

export function deleteLocalProgress(id){if(typeof id==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(id)){try{localStorage.removeItem(KEY+id);}catch{}}}
