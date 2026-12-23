// Match-scoped local telemetry, never a trusted account reward receipt.
import {POWER_KEYS} from '../data/powers.js';
const own=(s,id)=>s?.progressTracking===true&&!s.practice&&!s.network&&id===(s.masterySeat??1);
const enemy=(a,b)=>!!a&&!!b&&a!==b&&(a.team==null||a.team!==b.team);
function data(s,key){const root=s.masteryEvents??=Object.create(null);return root[key]??={current:0,total:0,targets:[],bonus:false,achievement:false};}
function test(s,key,b,a){const d=data(s,key);d.bonus||=b;d.achievement||=a;}
export function captureMastery(s,p,spell){if(!own(s,p?.player))return null;return {spell,bank:[...(p.bank||[])],stolen:Object.fromEntries(Object.entries(p.stolenTraits||{}).map(([k,v])=>[k,v.boost])),pens:Object.fromEntries(s.pens.map(q=>[q.player,{x:q.x,y:q.y,angle:q.angle,capless:q.capless,passive:q.spec?.passive}]))};}
export function masteryAction(s){if(!s?.progressTracking)return;finishDefense(s);s.masteryActionSerial=(s.masteryActionSerial||0)+1;s.masteryForce=null;s.masteryShot=null;}
export function masteryCast(s,p,key,hits=[],events=[],before=null){
 masteryAction(s);if(!own(s,p?.player)||!POWER_KEYS.includes(key))return;
 const d=data(s,key);let affected=hits.filter(q=>enemy(p,q));
 if(key==='sleeper')affected=affected.filter(q=>q.sleepRounds>0);
 if(key==='silencer')affected=affected.filter(q=>q.silence>0);
 if(key==='headstealer')affected=affected.filter(q=>q.capless&&!before?.pens[q.player]?.capless);
 if(key==='rewind')affected=affected.filter(q=>{const b=before?.pens[q.player];return b&&(q.x!==b.x||q.y!==b.y||q.angle!==b.angle);});
 if(key==='erasure')affected=s.pens.filter(q=>enemy(p,q)&&!q.eliminated&&before?.pens[q.player]?.passive&&q.traitSuppression);
 if(key==='exchange'){const seen=new Set();affected=affected.filter(q=>{const k=before?.pens[q.player]?.passive;if(!k||seen.has(k)||!(p.stolenTraits?.[k]?.boost>(before?.stolen[k]||0)))return false;seen.add(k);return true;});}
 const n=affected.length;d.current=0;d.turn=s.turnSerial;d.targets=[...new Set([...d.targets,...affected.map(q=>q.player)])];d.total+=n;
 if(['anchor','infinity'].includes(key)){d.defenses=0;d.pendingAction=null;}
 if(key==='zero')d.affected=[];
 if(['thunderburst','blackhole','polarity'].includes(key))s.masteryForce={key,player:p.player,targets:affected.map(q=>q.player)};
 if(key==='hypnosis')for(const q of affected)if(q.hypnosis)q.masteryHypnotist=p.player;
 if(key==='sleeper')test(s,key,n>=2,n>=3);
 if(key==='silencer')test(s,key,d.targets.length>=3,d.targets.length>=4);
 if(key==='headstealer')test(s,key,n>=2,d.total>=3);
 if(key==='rewind')test(s,key,n>=3,n>=4);
 if(key==='exchange')test(s,key,n>=2,n>=3);
 if(key==='erasure')test(s,key,n>=6,n===s.pens.filter(q=>enemy(p,q)).length&&n>0);
 if(key==='ringstealer'){const c=events.find(e=>e.type==='theft')?.count||0;d.stolen=(d.stolen||0)+c;test(s,key,c>=2,d.stolen>=3);}
 if(key==='roulette'){const flip=events.find(e=>e.type==='flip');if(flip){d.lucky||=!!flip.win;d.short||=!flip.win;test(s,key,!!flip.win,false);}}
 if(key==='pandora'&&events.some(e=>e.type==='cataclysm'))d.achievement=true;
 if(key==='pandora'&&before&&events.some(e=>e.type==='draw'&&e.count===2)){const id=(s.masteryDrawSeq||0)+1;s.masteryDrawSeq=id;const cards=p.bank.filter(b=>!before.bank.includes(b));if(cards.length===2)for(const card of cards)card.masteryDraw=id;}
 const drawn=before?.spell?.masteryDraw;if(drawn&&key!=='pandora'&&(n>0||['freezer','borrowed','berserker','anchor'].includes(key))){const pd=data(s,'pandora');pd.usedDraws??={};pd.usedDraws[drawn]=(pd.usedDraws[drawn]||0)+1;if(pd.usedDraws[drawn]>=2)pd.bonus=true;}
}
export function masteryPassive(s,p,key){if(!own(s,p?.player))return;const d=data(s,key);d.passive=true;d.current=0;}
export function masteryKO(s,source,cause,victim){
 const root=s?.masteryEvents||{},shot=s?.masteryShot,attributed=[];
 if(s?.progressTracking&&shot&&source?.player===shot.shooter&&victim){const actor=s.pens.find(q=>q.player===(s.masterySeat??1));if(enemy(actor,victim)&&shot.controller===(s.masterySeat??1)&&root.telesoul){root.telesoul.controlKOs=(root.telesoul.controlKOs||0)+1;attributed.push('telesoul');}if(enemy(actor,victim)&&shot.puppet===(s.masterySeat??1)&&root.puppet){root.puppet.redirectKOs=(root.puppet.redirectKOs||0)+1;test(s,'puppet',true,root.puppet.redirectKOs>=2);attributed.push('puppet');}}
 if(!own(s,source?.player)||!enemy(source,victim))return attributed;
 const bump=(key,b,a)=>{const d=root[key];if(!d)return;d.current=(d.current||0)+1;test(s,key,d.current>=b,d.current>=a);attributed.push(key);};
 if(cause==='lava')bump('melter',1,2);
 if(cause==='thunder'){if(s.masteryForce?.key==='thunderburst'&&s.masteryForce.player===source.player)bump('thunderburst',2,3);else if(source.thunderRounds)bump('thunder',2,3);}
 if(cause==='telesoul'){test(s,'telesoul',true,false);attributed.push('telesoul');}
 if(cause==='pandora-cataclysm'&&root.pandora)attributed.push('pandora');
 if(source.enraged&&root.berserker)bump('berserker',2,3);
 if(source.weightless&&root.zero?.affected?.includes(victim.player))bump('zero',1,2);
 if(root.hypnosis?.disruptedFlicks?.includes(victim.player)){test(s,'hypnosis',false,true);attributed.push('hypnosis');}
 for(const key of ['timeturner','phoenix','dimension'])if(root[key]?.passive)bump(key,2,3);
 if(root.invisible?.returned){bump('invisible',999,3);if(shot&&root.invisible.firstShot===shot.serial)test(s,'invisible',true,false);}
 for(const key of ['freezer','collaboration'])if(root[key]?.turn===s.turnSerial)bump(key,key==='freezer'?3:1,3);
 if(['polarity','blackhole'].includes(s.masteryForce?.key)&&s.masteryForce.player===source.player&&s.masteryForce.targets.includes(victim.player))bump(s.masteryForce.key,1,2);
 const turn=s.turnSerial||0;if(s.masteryKOTurn!==turn){s.masteryKOTurn=turn;s.masteryKOs=0;}s.masteryKOs=(s.masteryKOs||0)+1;s.masteryMaxKOs=Math.max(s.masteryMaxKOs||0,s.masteryKOs);return [...new Set(attributed)];
}
export function masteryBlock(s,p){if(!own(s,p?.player))return;const d=data(s,'shield');d.blocks=(d.blocks||0)+1;test(s,'shield',d.blocks>=2,false);}
export function masteryReturn(s,p){if(!own(s,p?.player))return;const d=data(s,'invisible');d.returned=true;d.current=0;d.firstShot=null;}
export function masteryContract(s,p){if(s?.rewardAccounts){trackSeat(s,p.player,v=>masteryContract(v,p));return;}if(own(s,p?.player))test(s,'reaper',true,false);}
export function masteryImmunity(s,p){if(!own(s,p?.player))return;const d=data(s,'borrowed'),serial=s.masteryActionSerial||0;if(d.lastPrevention===serial)return;d.lastPrevention=serial;d.prevented=(d.prevented||0)+1;test(s,'borrowed',true,d.prevented>=2);}
export function masteryShotStart(s,p,puppet=null){masteryAction(s);if(!s?.progressTracking)return;const serial=s.masteryActionSerial;s.masteryShot={serial,shooter:p.player,controller:s.controlledPlayer===p.player?s.turn:null,puppet};const d=s.masteryEvents?.invisible;if(p.player===(s.masterySeat??1)&&d?.returned&&d.firstShot==null)d.firstShot=serial;if(puppet===(s.masterySeat??1)&&s.masteryEvents?.puppet)s.masteryEvents.puppet.redirectKOs=0;}
export function masteryDisruption(s,p,kind){if(!s?.progressTracking||p.masteryHypnotist!==(s.masterySeat??1)||!p.hypnosis)return;const d=data(s,'hypnosis');if(kind==='relocate')d.bonus=true;else if(kind==='flick')d.disruptedFlicks=[...new Set([...(d.disruptedFlicks||[]),p.player])];}
export function masteryDefense(s,guard,striker,key){if(s?.rewardAccounts){if(s.rewardTelemetry?.[guard.player]?.masteryEvents?.[key])trackSeat(s,guard.player,v=>masteryDefense(v,guard,striker,key));return;}if(!own(s,guard?.player)||!enemy(guard,striker)||!s.masteryEvents?.[key])return;const d=s.masteryEvents[key],serial=s.masteryActionSerial||0;if(d.lastDefense!==serial)d.pendingAction=serial;}
function finishDefense(s){const p=s?.pens?.find(q=>q.player===(s.masterySeat??1));for(const key of ['anchor','infinity']){const d=s?.masteryEvents?.[key];if(d?.pendingAction!=null){if(p&&!p.eliminated&&d.lastDefense!==d.pendingAction){d.defenses=(d.defenses||0)+1;d.lastDefense=d.pendingAction;test(s,key,d.defenses>=(key==='anchor'?2:3),d.defenses>=(key==='anchor'?3:4));}d.pendingAction=null;}}}
export function masteryZeroAffected(s,guard,p){if(s?.rewardAccounts){if(s.rewardTelemetry?.[guard.player]?.masteryEvents?.zero)trackSeat(s,guard.player,v=>masteryZeroAffected(v,guard,p));return;}if(own(s,guard?.player)&&enemy(guard,p)&&s.masteryEvents?.zero){const d=s.masteryEvents.zero;d.affected??=[];if(!d.affected.includes(p.player))d.affected.push(p.player);}}
export function finishMastery(s,won){finishDefense(s);const root=s.masteryEvents||{};if(won){if(root.pandora?.bonus)root.pandora.achievement=true;if(root.shield?.blocks>=3)root.shield.achievement=true;if(root.reaper?.bonus)root.reaper.achievement=true;if(root.roulette?.lucky&&root.roulette?.short)root.roulette.achievement=true;}return root;}

// Shared authoritative per-seat telemetry adapter. Never copy pens, accounts or
// simulation state into the persisted tracking object.
const telemetryFields=['masteryEvents','masteryActionSerial','masteryForce','masteryShot','masteryDrawSeq','masteryKOTurn','masteryKOs','masteryMaxKOs'];
export function trackSeat(m,id,fn){
 if(!m?.rewardAccounts||m.lab||!m.pens.some(q=>q.player===id&&m.rewardAccounts[q.ownerId]))return;
 const store=(m.rewardTelemetry??={})[id]??={};
 const s={...store,progressTracking:true,masterySeat:id,pens:m.pens,turn:m.turn,turnSerial:m.rewardTurn||0,controlledPlayer:m.controlledPlayer};
 const result=fn(s);
 for(const k of telemetryFields)if(s[k]!==undefined)store[k]=s[k];
 return result;
}
export function trackSeats(m,fn){if(!m?.rewardAccounts||m.lab)return;for(const p of m.pens)if(m.rewardAccounts[p.ownerId])trackSeat(m,p.player,s=>fn(s,p));}
export function serverMasterySummary(m,p,won){return trackSeat(m,p.player,s=>({events:finishMastery(s,won),maxKOs:s.masteryMaxKOs||0}));}
