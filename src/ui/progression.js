import {symbol} from './symbols.js';
import {xpBreakdown} from '../game/result-details.js';
import {setResultUnlocks,clearResultUnlocks} from './decorative-fx.js';
import {syncSlidingTab,observeSlidingTab,directionalEnter,staggerCards,animateMetrics,markBar} from './expressive-motion.js';
import {$} from '../runtime.js';
import {attachPicker} from './choice-picker.js';
import {PEN_TYPES} from '../data/pens.js';
import {paintPenShowcase} from '../render/pen-showcase.js';
import {openArtifact,powerKind} from './kinetic-ui.js';
import {artifacts} from '../render/pen-artifacts.js';
import {POWER_KEYS,POWER_META} from '../data/powers.js';
import {POWER_THRESHOLDS,POWER_CAP,POWER_CHALLENGES,powerLevel,powerEmblem,masteredCount,freeChoice,switchSignature,allowedStartingPower,unlockAchievement,awardPower} from '../game/mastery-rules.js';
import {finishMastery} from '../game/mastery-events.js';
import {count,playerLevel,playerTitle,levelXP,penLevel,skinUnlocked,matchXP,resultRows} from '../game/progression-rules.js';
const KEY='pf.progress.v22.local.';
const finalized=new WeakSet(),scopes=new WeakMap(),volatile=new Map();
let scope='guest',accountClient=null;
export function setProgressScope(id,client=null){const next=typeof id==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(id)?id:'guest';if(next!==scope||client!==accountClient){renderEpoch++;progressMode='local';}accountClient=client;scope=next;paintSummary();if($('progress-dialog')?.open)paint();}
export function startProgress(state){scopes.set(state,scope);state.progressTracking=!state.practice&&!state.network&&!state.experiment;const p=load(scope);state.localMastered=POWER_KEYS.filter(k=>p.powers[k]?.xp>=POWER_CAP);}
function blank(){return {xp:0,matches:0,wins:0,seconds:0,thirds:0,eliminations:0,rankSum:0,ranked:0,streak:0,bestStreak:0,lastWinDay:'',pens:{},powers:{},modes:{},signature:null,tokens:2,achievements:{},telesoulStreak:0,masteryTitle:null,history:[]};}
function load(owner=scope){let raw;try{raw=JSON.parse(localStorage.getItem(KEY+owner)||'null');}catch{}raw??=volatile.get(owner);const p=blank();if(!raw||typeof raw!=='object')return p;
 for(const key of ['xp','matches','wins','seconds','thirds','eliminations','rankSum','ranked','streak','bestStreak'])p[key]=count(raw[key]);
 p.lastWinDay=typeof raw.lastWinDay==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(raw.lastWinDay)?raw.lastWinDay:'';
 for(const key of Object.keys(PEN_TYPES)){const x=raw.pens?.[key];if(x)p.pens[key]={xp:count(x.xp,10000),matches:count(x.matches),wins:count(x.wins),eliminations:count(x.eliminations)};}
 for(const key of POWER_KEYS){const x=raw.powers?.[key];if(x)p.powers[key]={xp:count(x.xp,POWER_CAP),activations:count(x.activations)};}
 for(const key of ['classic','chaos','team-paired','team-random']){const x=raw.modes?.[key];if(x)p.modes[key]={matches:count(x.matches),wins:count(x.wins)};}p.signature=POWER_KEYS.includes(raw.signature)?raw.signature:null;p.telesoulStreak=count(raw.telesoulStreak,2);p.masteryTitle=POWER_KEYS.includes(raw.masteryTitle)&&p.powers[raw.masteryTitle]?.xp>=2500?raw.masteryTitle:null;p.tokens=raw.tokens===undefined?2:count(raw.tokens,100);for(const [k,v] of Object.entries(raw.achievements||{}).slice(0,100))if(v===true&&/^[a-zA-Z0-9_-]{1,64}$/.test(k))p.achievements[k]=true;p.history=(Array.isArray(raw.history)?raw.history:[]).filter(r=>r&&PEN_TYPES[r.model]&&['classic','chaos','team-paired','team-random'].includes(r.mode)&&typeof r.day==='string').slice(0,30).map(r=>({model:r.model,mode:r.mode,day:r.day.slice(0,10),rank:r.rank===null?null:count(r.rank,12),eliminations:count(r.eliminations,12),xp:count(r.xp)}));return p;
}
function save(p,owner){try{localStorage.setItem(KEY+owner,JSON.stringify(p));volatile.delete(owner);return true;}catch{volatile.set(owner,JSON.parse(JSON.stringify(p)));return false;}}
export function signaturePower(){return load().signature;}
export function selectLocalSignature(key){const p=load();if(!switchSignature(p,key))return false;save(p,scope);return true;}
export function unrestrictedPowers(){return freeChoice(load());}
export function localSkinUnlocked(model,tier){return skinUnlocked(load().pens[model]?.xp||0,tier);}
export function progressCast(state,actor,key){if(!state||state.practice||state.network||state.experiment||actor!==1||!POWER_KEYS.includes(key))return;const casts=(state.progressCasts??=Object.create(null));casts[key]=count((casts[key]||0)+1,1000);}
function dayUTC(){return new Date().toISOString().slice(0,10);}
export function finishLocalProgress(state,winner){
 if(!state||state.practice||state.network||state.experiment||finalized.has(state))return;
 finalized.add(state);const row=resultRows(state,winner).find(r=>r.player===1);
 if(!row||!PEN_TYPES[row.model]||state.pens.length<2)return;
 const owner=scopes.get(state)||'guest',p=load(owner),day=dayUTC();
 const priorTokens=p.tokens,priorLevel=playerLevel(p.xp),priorAchievements=new Set(Object.keys(p.achievements).filter(k=>p.achievements[k])),priorPowers=Object.fromEntries(POWER_KEYS.map(k=>[k,powerLevel(p.powers[k]?.xp||0)]));
 const bonus=row.rank===1&&day>p.lastWinDay;
 const earned=matchXP(row.rank,row.eliminations,bonus),beforeXP=p.xp;
 p.xp=count(p.xp+earned);const creditedXP=p.xp-beforeXP;p.matches=count(p.matches+1);p.eliminations=count(p.eliminations+row.eliminations);
 if(row.rank!==null){p.rankSum=count(p.rankSum+row.rank);p.ranked=count(p.ranked+1);}
 if(row.rank===1){p.wins=count(p.wins+1);p.streak=count(p.streak+1);p.bestStreak=Math.max(p.bestStreak,p.streak);if(bonus)p.lastWinDay=day;}else{p.streak=0;if(row.rank===2)p.seconds=count(p.seconds+1);if(row.rank===3)p.thirds=count(p.thirds+1);}
 const pen=p.pens[row.model]??={xp:0,matches:0,wins:0,eliminations:0};
 const old=pen.xp;pen.xp=count(pen.xp+row.penXP,10000);pen.matches=count(pen.matches+1);pen.wins=count(pen.wins+(row.rank===1?1:0));pen.eliminations=count(pen.eliminations+row.eliminations);
 const performance=finishMastery(state,row.rank===1);p.telesoulStreak=performance.telesoul?.controlKOs>=2?Math.min(2,p.telesoulStreak+1):0;if(p.telesoulStreak>=2&&performance.telesoul)performance.telesoul.achievement=true;let powerXP=0;for(const key of POWER_KEYS){const n=count(state.progressCasts?.[key],100);if(n||performance[key]){powerXP+=awardPower(p,key,n,performance[key]?.bonus);if(performance[key]?.achievement)unlockAchievement(p,'power-'+key,true);}}
 const mode=['classic','chaos','team-paired','team-random'].includes(state.mode)?state.mode:'classic',m=p.modes[mode]??={matches:0,wins:0};m.matches=count(m.matches+1);m.wins=count(m.wins+(row.rank===1?1:0));
 p.history.unshift({model:row.model,mode,day,rank:row.rank,eliminations:row.eliminations,xp:creditedXP});p.history=p.history.slice(0,30);
 awardMilestones(p,state,row,winner);const stored=save(p,owner),unlock=old<10000&&pen.xp>=10000?'Mythic unlocked':old<5000&&pen.xp>=5000?'Epic unlocked':'';
 const note=stored?[
  'Local XP only',creditedXP<earned&&'XP cap reached',bonus&&'First win +100',
  unlock,powerXP&&'Power XP +'+powerXP,
  p.tokens>priorTokens&&'Reset tokens +'+(p.tokens-priorTokens)
 ].filter(Boolean).join(' · '):'Local storage unavailable. Progress was not saved.';
 showMatchStats(row,stored?creditedXP:0,note,stored?pen.xp-old:0,{firstWin:bonus});
 if(stored){
  const labels=[],level=playerLevel(p.xp);
  if(level>priorLevel)labels.push('Level '+level);
  if(unlock)labels.push(PEN_TYPES[row.model].name+' '+(pen.xp>=10000?'Mythic':'Epic'));
  const earnedBadges=achievementList.filter(a=>p.achievements[a.id]&&!priorAchievements.has(a.id));
  if(earnedBadges.length){
   const first=earnedBadges[0];
   labels.push(first.name+(earnedBadges.length>1?' +'+(earnedBadges.length-1)+' more':''));
   $('result-progression').dataset.achievements=JSON.stringify(earnedBadges.map(a=>[a.name,a.description]));
  }
  const upgraded=POWER_KEYS.filter(k=>powerLevel(p.powers[k]?.xp||0)>priorPowers[k]);
  if(upgraded.length)labels.push(upgraded.length===1?POWER_META[upgraded[0]].name+' mastery Lv '+powerLevel(p.powers[upgraded[0]].xp):upgraded.length+' power masteries upgraded');
  setResultUnlocks(labels,level>priorLevel);
 }
 paintSummary();
}
export function clearMatchStats(){
 clearResultUnlocks();
 const el=$('result-progression');if(!el)return;
 el.hidden=true;el.textContent='';
 if(el.dataset)for(const key of ['achievements','xpBreakdown','rewardDetail','rank','eliminations','rewardText'])delete el.dataset[key];
}
export function showMatchStats(row,xp,note,penXP=0,detail={}){
 const el=$('result-progression');if(!el)return;
 if(!row){clearMatchStats();return;}
 const rank=row.rank??'Draw';
 const summary='XP: +'+xp+' · Pen XP: +'+penXP;
 el.hidden=false;
 el.textContent=summary+(note?' — '+note:'');
 if(el.dataset){
  el.dataset.xpBreakdown=JSON.stringify(xpBreakdown(row,xp,detail.firstWin,detail.verified||!String(note||'').startsWith('Local XP only')));
  el.dataset.rank=String(rank);el.dataset.eliminations=String(row.eliminations);
  el.dataset.rewardText=el.textContent;
  el.dataset.rewardDetail='Rank: '+rank+' · Eliminations: '+row.eliminations+' · '+el.textContent;
 }
}
function paintSummary(){
 const el=$('progress-summary');if(!el)return;
 const level=playerLevel(load().xp);
 el.textContent='Level '+level+' · '+(level===100?'Sovereign':playerTitle(level));
}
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

const make=(tag,cls,txt)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el;};
const ACHIEVEMENTS=[{"id":"first-blood","name":"First Blood","group":"Combat","description":"Eliminate your first opponent","token":false},{"id":"executioner","name":"Executioner","group":"Combat","description":"Eliminate 100 opponents","token":false},{"id":"arena-reaper","name":"Arena Reaper","group":"Combat","description":"Eliminate 1,000 opponents","token":true},{"id":"double-trouble","name":"Double Trouble","group":"Combat","description":"Eliminate two opponents in one turn","token":false},{"id":"triple-threat","name":"Triple Threat","group":"Combat","description":"Eliminate three opponents in one turn","token":false},{"id":"mass-extinction","name":"Mass Extinction","group":"Combat","description":"Eliminate five opponents in one turn","token":true},{"id":"last-laugh","name":"Last Laugh","group":"Combat","description":"Win through mutual knockout","token":false},{"id":"untouchable","name":"Untouchable","group":"Combat","description":"Win without losing your cap","token":false},{"id":"first-crown","name":"First Crown","group":"Victories","description":"Win your first match","token":false},{"id":"born-to-win","name":"Born to Win","group":"Victories","description":"Win 10 matches","token":false},{"id":"champion","name":"Champion","group":"Victories","description":"Win 100 matches","token":true},{"id":"unstoppable","name":"Unstoppable","group":"Victories","description":"Win 500 matches","token":true},{"id":"king-desk","name":"King of the Desk","group":"Victories","description":"Win a 10-player Battle Royale","token":false},{"id":"winning-mentality","name":"Winning Mentality","group":"Victories","description":"Win five consecutive matches","token":false},{"id":"pure-skill","name":"Pure Skill","group":"Victories","description":"Win without activating a power","token":false},{"id":"against-all-odds","name":"Against All Odds","group":"Victories","description":"Win after a revival","token":false},{"id":"personal-favourite","name":"Personal Favourite","group":"Pen mastery","description":"Reach pen mastery level 5","token":false},{"id":"epic-awakening","name":"Epic Awakening","group":"Pen mastery","description":"Unlock your first Epic edition","token":false},{"id":"mythic-awakening","name":"Mythic Awakening","group":"Pen mastery","description":"Unlock your first Mythic edition","token":true},{"id":"collector","name":"Collector","group":"Pen mastery","description":"Unlock all Epic editions","token":true},{"id":"master-collector","name":"Master Collector","group":"Pen mastery","description":"Unlock all Mythic editions","token":true},{"id":"versatile","name":"Versatile","group":"Pen mastery","description":"Win with every pen","token":true},{"id":"perfect-partnership","name":"Perfect Partnership","group":"Game modes","description":"Win with both teammates surviving","token":false},{"id":"one-pen-army","name":"One-Pen Army","group":"Game modes","description":"Win after losing your teammate","token":false},{"id":"team-dominance","name":"Team Dominance","group":"Game modes","description":"Win a 12-player Team Battle","token":false},{"id":"agent-chaos","name":"Agent of Chaos","group":"Game modes","description":"Win 25 Chaos matches","token":false},{"id":"chaos-sovereign","name":"Chaos Sovereign","group":"Game modes","description":"Win 100 Chaos matches","token":true},{"id":"rising-star","name":"Rising Star","group":"Career","description":"Reach player level 20","token":false},{"id":"elite-ascension","name":"Elite Ascension","group":"Career","description":"Reach player level 50","token":false},{"id":"grandmaster","name":"The Grandmaster","group":"Career","description":"Reach player level 75","token":true},{"id":"living-legend","name":"Living Legend","group":"Career","description":"Reach player level 90","token":true},{"id":"sovereign","name":"The Sovereign","group":"Career","description":"Reach player level 100","token":true}];
const powerAchievements=POWER_KEYS.map(k=>({id:'power-'+k,name:POWER_CHALLENGES[k].title,group:'Power mastery',description:POWER_CHALLENGES[k].achievement,token:true}));
const achievementList=[...ACHIEVEMENTS,...powerAchievements];
let progressTab='overview',progressMode='local',renderEpoch=0,disposeTabs=()=>{};
const displayNumber=n=>Number(n||0).toLocaleString();
function verifiedProfile(row){
 const p=blank(),stats=row?.stats||{};if(!row)return p;
 for(const k of ['xp','matches','wins','eliminations','tokens'])p[k]=Number(row[k]??p[k])||0;
 for(const k of ['seconds','thirds','rankSum','ranked','bestStreak','streak'])p[k]=Number(stats[k])||0;
 p.signature=POWER_KEYS.includes(row.signature)?row.signature:null;p.masteryTitle=row.mastery_title||null;p.achievements=row.achievements||{};p.modes=stats.modes||{};
 for(const k of POWER_KEYS)p.powers[k]={xp:Number(row.powers?.[k])||0};
 for(const k of Object.keys(PEN_TYPES))p.pens[k]={xp:Number(row.pens?.[k])||0,wins:Number(stats.penWins?.[k])||0};
 return p;
}
async function accountAction(path,power){const client=accountClient,owner=scope;if(!client)throw Error('Sign in first.');const session=(await client.auth.getSession()).data?.session;if(!session||client!==accountClient||owner!==scope)throw Error('Sign in again.');const response=await fetch('/api/progression/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Pentemon-Account':session.access_token},body:JSON.stringify({power})});const data=await response.json();if(!response.ok)throw Error(data.message||'Could not update progression.');return data;}
function action(label,fn,cls=''){const b=make('button',cls,label);b.type='button';b.onclick=fn;return b;}
function metricGrid(items){const grid=make('div','compact-metrics');for(const [label,value] of items){const m=make('div','compact-metric');const strong=make('strong','',typeof value==='number'?displayNumber(value):String(value));if(Number.isSafeInteger(value)&&value>=0)strong.dataset.pfCount=String(value);m.append(strong,make('small','',label));grid.append(m);}return grid;}
function masteryCard(parent,name,xp,cap,detail,challenge){const card=make('article','progress-card compact-mastery');card.dataset.masteryXp=String(xp);const heading=make('h3','',name),bar=make('progress');bar.max=cap;bar.value=xp;bar.setAttribute('aria-label',name+' mastery');markBar(bar);card.append(heading,make('p','',detail),bar);const details=make('details','mastery-details');details.append(make('summary','','Details'),make('p','',challenge));card.append(details);parent.append(card);return card;}
function overview(panel,p,verified,canEdit,comparison=false){
 const level=playerLevel(p.xp),next=level===100?0:levelXP(level+1)-p.xp;
 const signature=make('article','signature-summary');const title=make('div','signature-copy');title.append(make('small','',comparison?(verified?'Online signature power':'Local signature power'):'Signature power'),make('h3','',p.signature?POWER_META[p.signature].name:'Not selected'),make('p','',freeChoice(p)?'All powers unlocked':p.signature?'Lv '+powerLevel(p.powers[p.signature]?.xp||0)+' · '+displayNumber(p.powers[p.signature]?.xp||0)+'/5,000 XP':'Choose your starting power'));
 signature.append(title,action(p.signature?'Change':'Choose',()=>{editor.hidden=!editor.hidden;if(!editor.hidden)picker.button.focus();},'signature-action'));panel.append(signature);
 const editor=make('div','signature-editor');editor.hidden=true;const sel=make('select');for(const k of POWER_KEYS)sel.add(new Option(POWER_META[k].name,k));sel.value=p.signature||'freezer';editor.append(sel);const picker=attachPicker(sel,verified?'Choose verified signature':'Choose local signature',k=>POWER_META[k]?.desc||'');const cost=p.signature&&!freeChoice(p)&&(p.powers[p.signature]?.xp||0)<POWER_CAP?1:0;const note=make('p','signature-note',cost?'Changing an unfinished signature costs one reset token. XP is retained.':'No token required.');editor.append(note);const saveButton=action('Confirm signature',async()=>{if(sel.value===p.signature){editor.hidden=true;return;}if(cost&&!p.tokens){note.textContent='No reset tokens available.';return;}if(cost&&!confirm('Spend one reset token? Your mastery XP is retained.'))return;saveButton.disabled=true;try{if(verified)await accountAction('signature',sel.value);else if(!selectLocalSignature(sel.value))throw Error('A reset token or maximum mastery is required.');paint();}catch(e){note.textContent=e.message;}finally{saveButton.disabled=false;}},'signature-action');saveButton.disabled=!canEdit;editor.append(saveButton);panel.append(editor);
 if(!comparison){panel.append(metricGrid([['Matches',p.matches],['Wins',p.wins],['Eliminations',p.eliminations],['Win rate',p.matches?(100*p.wins/p.matches).toFixed(1)+'%':'—']]));
 const stats=make('details','progress-card compact-detail');stats.append(make('summary','','More statistics'));for(const [label,value] of [['Second / third',p.seconds+' / '+p.thirds],['Average rank',p.ranked?(p.rankSum/p.ranked).toFixed(2):'—'],['Best win streak',p.bestStreak]])line(stats,label,String(value));for(const [k,label] of [['classic','Battle Royale'],['chaos','Chaos'],['team-paired','Team paired'],['team-random','Team random']]){const m=p.modes[k];line(stats,label,m?m.wins+' / '+m.matches+' wins':'0 matches');}panel.append(stats);}
 if(!comparison||!verified){const history=make('details','progress-card compact-detail kinetic-history');history.append(make('summary','','Recent match history'));if(verified)history.append(make('p','','Verified online history is not stored in this local list.'));else if(!p.history.length)history.append(make('p','','No recorded matches yet. New solo results appear here.'));else for(const r of p.history){const row=make('article','progress-history-entry');const rank=make('strong','progress-history-rank',r.rank==null?'Draw':'#'+r.rank);rank.dataset.win=String(r.rank===1);const detail=make('div','progress-history-copy');detail.append(make('strong','',PEN_TYPES[r.model].name),make('small','',r.day+' · '+({'classic':'Battle Royale','team-paired':'Team Battle','team-random':'Team Battle','chaos':'Chaos'}[r.mode]||r.mode)));const value=make('div','progress-history-value');value.append(make('strong','','+'+displayNumber(r.xp)+' XP'),make('small','',r.eliminations+' KOs'));row.append(rank,detail,value);history.append(row);}panel.append(history);}
 const available=POWER_KEYS.filter(k=>p.powers[k]?.xp>=2500);if(available.length||p.masteryTitle){const details=make('details','progress-card compact-detail');details.append(make('summary','','Mastery title'));const sel=make('select');sel.setAttribute('aria-label','Mastery profile title');sel.add(new Option('No mastery title',''));for(const k of available)sel.add(new Option(POWER_CHALLENGES[k].title,k));sel.value=p.masteryTitle||'';details.append(sel);attachPicker(sel,'Mastery title');const status=make('p','signature-note','');const btn=action('Equip title',async()=>{btn.disabled=true;try{if(verified)await accountAction('title',sel.value||null);else{const current=load();if(sel.value&&!(current.powers[sel.value]?.xp>=2500))throw Error('Title locked.');current.masteryTitle=sel.value||null;save(current,scope);paintSummary();}status.textContent='Title updated.';}catch(e){status.textContent=e.message;}finally{btn.disabled=false;}});btn.disabled=!canEdit;details.append(btn,status);panel.append(details);}
}
function collection(panel,p,key){
 const toolbar=make('div','progress-tools'),search=make('input');search.type='search';search.placeholder='Search '+key;search.setAttribute('aria-label','Search '+key);const filter=make('select');filter.setAttribute('aria-label','Filter '+key);
 for(const [v,l] of (key==='achievements'?[['all','All'],['unlocked','Unlocked'],['locked','Locked']]:[['all','All'],['started','In progress'],['mastered','Mastered']]))filter.add(new Option(l,v));const sort=make('select');sort.setAttribute('aria-label','Sort collection');for(const [v,l] of [['default','Default'],['name','Name A–Z'],['progress','Progress high to low']])sort.add(new Option(l,v));toolbar.append(search,filter,sort);panel.append(toolbar);
 const list=make('div','collection-grid'), penArt=new Map();
 panel.append(list);
 if(key==='pens') for(const [id,spec] of Object.entries(PEN_TYPES)){
  const xp=p.pens[id]?.xp||0;
  const tier=skinUnlocked(xp,'mythic')?'mythic':skinUnlocked(xp,'epic')?'epic':'standard';
  const detail='Lv '+penLevel(xp)+' · '+displayNumber(xp)+'/10,000 XP'+(tier==='standard'?'':' · '+(tier==='mythic'?'Mythic':'Epic'));
  const card=masteryCard(list,spec.name,xp,10000,detail,'Epic at 5,000 XP · Mythic at 10,000 XP');
  card.append(make('p','kinetic-kind',artifacts[id].name),action('Inspect all editions',()=>openArtifact(id,tier),'kinetic-artifact-link'));penArt.set(card,{spec,tier,player:1,colorPrimary:'#b9a5f5',colorAccent:'#9bd8cc',colorDark:'#302b46'});
 }
 if(key==='powers')for(const k of POWER_KEYS){const xp=p.powers[k]?.xp||0,c=POWER_CHALLENGES[k];const card=masteryCard(list,POWER_META[k].name,xp,5000,'Lv '+powerLevel(xp)+' · '+displayNumber(xp)+'/5,000 XP · '+powerEmblem(xp),'+'+c.bonus+' XP: '+c.condition);card.append(make('small','kinetic-kind',powerKind(k)));const tree=make('div','kinetic-mastery-tree');tree.setAttribute('aria-label','Mastery levels');for(const [i,threshold] of POWER_THRESHOLDS.entries()){const node=make('span','mastery-node',String(i+1));node.dataset.earned=String(xp>=threshold);node.title='Level '+(i+1)+' · '+threshold.toLocaleString()+' XP';tree.append(node);}card.append(tree);}
 if(key==='achievements')for(const a of achievementList){const card=make('article','progress-card compact-achievement');const unlocked=!!p.achievements[a.id];card.dataset.unlocked=String(unlocked);card.dataset.rarity=a.token?'rare':'standard';const emblem=make('span','achievement-emblem');emblem.setAttribute('aria-hidden','true');emblem.append(symbol(a.group));if(unlocked)emblem.append(symbol('check'));const title=make('div','achievement-title');title.append(make('h3','',a.name),make('p','',a.group+' · '+(unlocked?'Unlocked':'Locked')+(a.token?' · 1 token':'')));card.append(emblem,title);const details=make('details','mastery-details');details.append(make('summary','','Requirement'),make('p','',a.description));card.append(details);list.append(card);}
 const cards=[...list.children];const completed=cards.filter(c=>key==='achievements'?c.dataset.unlocked==='true':Number(c.dataset.masteryXp)>=(key==='pens'?10000:5000)).length;toolbar.after(make('p','kinetic-gallery-summary',completed+' / '+cards.length+' completed'));const footer=make('div','collection-footer'),label=make('span',''),prev=action('‹ Previous',()=>{page--;update();}),next=action('Next ›',()=>{page++;update();});footer.append(prev,label,next);panel.append(footer);let page=0;
 function update(){const q=search.value.trim().toLowerCase(),size=6,cap=key==='pens'?10000:5000;const found=cards.filter(card=>{const xp=Number(card.dataset.masteryXp||0);return (card._searchText??=card.textContent.toLowerCase()).includes(q)&&(filter.value==='all'||filter.value==='unlocked'&&card.dataset.unlocked==='true'||filter.value==='locked'&&card.dataset.unlocked==='false'||filter.value==='started'&&xp>0&&xp<cap||filter.value==='mastered'&&xp>=cap);});if(sort.value==='name')found.sort((a,b)=>a.querySelector('h3').textContent.localeCompare(b.querySelector('h3').textContent));if(sort.value==='progress')found.sort((a,b)=>Number(b.dataset.masteryXp||Number(b.dataset.unlocked==='true'))-Number(a.dataset.masteryXp||Number(a.dataset.unlocked==='true')));if(sort.value!==list.dataset.sort){const fragment=document.createDocumentFragment();const all=cards.slice();if(sort.value==='name')all.sort((a,b)=>a.querySelector('h3').textContent.localeCompare(b.querySelector('h3').textContent));if(sort.value==='progress')all.sort((a,b)=>Number(b.dataset.masteryXp||Number(b.dataset.unlocked==='true'))-Number(a.dataset.masteryXp||Number(a.dataset.unlocked==='true')));for(const card of all)fragment.append(card);list.append(fragment);list.dataset.sort=sort.value;}const pages=Math.max(1,Math.ceil(found.length/size));page=Math.max(0,Math.min(page,pages-1));const shown=new Set(found.slice(page*size,(page+1)*size));for(const card of cards)card.hidden=!shown.has(card);
  for(const card of shown){
   const pen=penArt.get(card);
   if(!pen)continue;
   const canvas=make('canvas','collection-pen-model');
   canvas.width=288;
   canvas.height=52;
   canvas.setAttribute('aria-hidden','true');
   paintPenShowcase(canvas.getContext('2d'),pen,1,true);
   card.firstElementChild.after(canvas);
   penArt.delete(card);
  }
  label.textContent=found.length?((page*size+1)+'–'+Math.min(found.length,(page+1)*size)+' / '+found.length):'No matches';prev.disabled=page===0;next.disabled=page>=pages-1;panel.scrollTop=0;staggerCards(shown);}
 search.oninput=filter.onchange=sort.onchange=()=>{page=0;update();};update();
}
// One set of tabs. Local and verified rows never share a mutation path.
function comparisonTable(local,online,expanded=false){
 const table=make('table','progress-compare'),head=make('thead'),tr=make('tr');
 for(const label of ['','Single Player','Online']){const th=make('th','',label);th.scope='col';tr.append(th);}head.append(tr);table.append(head);const body=make('tbody');
 const number=v=>displayNumber(v),rate=p=>p.matches?(100*p.wins/p.matches).toFixed(1)+'%':'—',mastered=p=>masteredCount(p)+'/'+POWER_KEYS.length;
 const rows=[['Level',p=>String(playerLevel(p.xp))],['Rank',p=>playerTitle(playerLevel(p.xp))],['XP',p=>number(p.xp)],['Reset tokens',p=>number(p.tokens)],['Powers mastered',mastered],['Matches',p=>number(p.matches)],['Wins',p=>number(p.wins)],['Eliminations',p=>number(p.eliminations)],['Win rate',rate]];
 const extra=[['Second / third',p=>p.seconds+' / '+p.thirds],['Average rank',p=>p.ranked?(p.rankSum/p.ranked).toFixed(2):'—'],['Best win streak',p=>number(p.bestStreak)],...[['classic','Battle Royale'],['chaos','Chaos'],['team-paired','Team paired'],['team-random','Team random']].map(([key,label])=>[label,p=>{const m=p.modes[key];return m?m.wins+' / '+m.matches+' wins':'0 matches';}])];
 for(const [label,value] of expanded?extra:rows){const row=make('tr'),th=make('th','',label);th.scope='row';const a=make('td','',value(local)),b=make('td','',online?value(online):'—');if(label==='XP'){a.dataset.pfCount=String(local.xp);if(online)b.dataset.pfCount=String(online.xp);}row.append(th,a,b);body.append(row);}table.append(body);return table;
}
function localHero(p){
 const level=playerLevel(p.xp),hero=make('div','progress-hero compact-hero'),head=make('div','compact-hero-head'),rank=make('div','progress-rank');rank.append(make('small','','Level'),make('strong','',String(level)));const caption=make('div','progress-rank-copy');caption.append(make('h2','',playerTitle(level)),make('small','','Single Player · Local progress'));head.append(rank,caption);hero.append(head);
 hero.append(metricGrid([['XP',p.xp],['Reset tokens',p.tokens],['Mastered',masteredCount(p)+'/'+POWER_KEYS.length]]));const bar=make('progress','player-level-bar');bar.max=level===100?1:levelXP(level+1)-levelXP(level);bar.value=level===100?1:p.xp-levelXP(level);bar.setAttribute('aria-label','Progress to next player level');markBar(bar);hero.append(bar,make('small','',level===100?'Maximum level':displayNumber(levelXP(level+1)-p.xp)+' XP to next level'));return hero;
}
async function paint(){
 disposeTabs();disposeTabs=()=>{};const epoch=++renderEpoch,el=$('progress-content'),client=accountClient,owner=scope,local=load();if(!client)progressMode='local';el.replaceChildren();
 let online=null,onlineError=false;
 if(client){const loading=make('p','progress-loading','Loading online progression…');el.append(loading);try{const {data,error}=await client.from('player_progression').select('*').eq('user_id',owner).maybeSingle();if(error)throw error;online=verifiedProfile(data);}catch{onlineError=true;}if(epoch!==renderEpoch||client!==accountClient||scope!==owner)return;loading.remove();}
 else{const hero=localHero(local);el.append(hero);animateMetrics(hero);}
 if(onlineError){const notice=make('div','progress-online-error');notice.append(make('span','','Online progression unavailable.'),action('Retry',paint));el.append(notice);}
 const tabs=make('div','progress-tabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Progression sections');el.append(tabs);const panel=make('section','progress-panel');panel.id='progress-tab-panel';panel.setAttribute('role','tabpanel');el.append(panel);
 const options=[['overview','Overview'],['pens','Pens'],['powers','Powers'],['achievements','Achievements']];
 function render(key){
  const direction=options.findIndex(([k])=>k===key)-options.findIndex(([k])=>k===progressTab);progressTab=key;panel.dataset.section=key;panel.replaceChildren();
  for(const b of tabs.querySelectorAll(':scope > button')){b.setAttribute('aria-selected',String(b.dataset.key===key));b.tabIndex=b.dataset.key===key?0:-1;}panel.setAttribute('aria-labelledby','progress-tab-'+key);panel.scrollTop=0;
  if(key==='overview'){
   if(client){panel.append(comparisonTable(local,online));const more=make('details','progress-scope-details');more.append(make('summary','','More statistics'),comparisonTable(local,online,true));panel.append(more);for(const [data,verified,label] of [[local,false,'Single Player settings and history'],[online,true,'Online progression settings']]){if(!data)continue;const details=make('details','progress-scope-details');details.append(make('summary','',label));const content=make('section','progress-scope-content');overview(content,data,verified,true,true);details.append(content);panel.append(details);}}
   else overview(panel,local,false,true);
  }else{
   if(online){const source=make('label','progress-data-source','Progress source'),sel=make('select');sel.setAttribute('aria-label','Progress source');sel.add(new Option('Single Player','local'));sel.add(new Option('Online','verified'));sel.value=progressMode;source.append(sel);panel.append(source);sel.onchange=()=>{progressMode=sel.value;render(key);panel.querySelector('.progress-data-source select')?.focus();};}
   collection(panel,progressMode==='verified'&&online?online:local,key);
  }
  syncSlidingTab(tabs);directionalEnter(panel,direction);if(key==='overview')animateMetrics(panel);
 }
 for(const [k,label] of options){const b=action(label,()=>render(k));b.id='progress-tab-'+k;b.dataset.key=k;b.setAttribute('role','tab');b.setAttribute('aria-controls',panel.id);tabs.append(b);}
 tabs.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();let i=options.findIndex(([k])=>k===progressTab);i=e.key==='Home'?0:e.key==='End'?options.length-1:(i+(e.key==='ArrowRight'?1:-1)+options.length)%options.length;render(options[i][0]);tabs.querySelectorAll(':scope > button')[i].focus();};render(options.some(([k])=>k===progressTab)?progressTab:'overview');disposeTabs=observeSlidingTab(tabs);
}
export function initProgression(){const open=$('progress-open'),dialog=$('progress-dialog');if(!open||!dialog)return;open.onclick=()=>{progressTab='overview';paint();dialog.showModal();};$('progress-close').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{disposeTabs();disposeTabs=()=>{};renderEpoch++;});paintSummary();}

export function deleteLocalProgress(id){if(typeof id==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(id)){volatile.delete(id);try{localStorage.removeItem(KEY+id);}catch{}}}

// Owner dashboard can copy already granted online unlocks into its local profile.
// Local browser data is never sent to the online reward path.
export function importOwnerUnlocks(owner,row){
 if(scope!==owner||!accountClient||row?.user_id!==owner)return false;
 const p=load();p.xp=Math.max(p.xp,count(Number(row.xp)));p.tokens=Math.max(p.tokens,count(Number(row.tokens),100));
 if(POWER_KEYS.includes(row.signature))p.signature=row.signature;
 for(const key of Object.keys(PEN_TYPES)){const entry=p.pens[key]??={xp:0,matches:0,wins:0,eliminations:0};entry.xp=Math.max(entry.xp,count(Number(row.pens?.[key]),10000));}
 for(const key of POWER_KEYS){const entry=p.powers[key]??={xp:0,activations:0};entry.xp=Math.max(entry.xp,count(Number(row.powers?.[key]),POWER_CAP));}
 for(const [key,value] of Object.entries(row.achievements||{}))if(value===true)p.achievements[key]=true;
 save(p,scope);paintSummary();return true;
}
