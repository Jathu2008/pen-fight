import {serverMasterySummary} from '../src/game/mastery-events.js';
import {POWER_KEYS} from '../src/data/powers.js';
import {resultRows,skinUnlocked} from '../src/game/progression-rules.js';
const BASE='https://gxjphvojhngytjkcqnvt.supabase.co',PUBLIC='sb_publishable_noZcwFJ6v4CgLgMwzbroYw_kRBoimVl';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Prefer modern independently revocable keys. Legacy fallback is transitional.
function adminKey(env){
 const modern=env?.SUPABASE_SECRET_KEY;
 if(typeof modern==='string'&&/^sb_secret_[A-Za-z0-9_-]+$/.test(modern))return modern;
 const legacy=env?.SUPABASE_SERVICE_ROLE_KEY;
 return typeof legacy==='string'&&/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(legacy)?legacy:null;
}
export function accountRewardsEnabled(env){return !!adminKey(env);}
export function supabaseHeaders(key,token,body){return {apikey:key,...(token&&!token.startsWith('sb_secret_')&&!token.startsWith('sb_publishable_')?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})};}
async function call(path,key,token,body){const res=await fetch(BASE+path,{method:body?'POST':'GET',headers:supabaseHeaders(key,token,body),...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(7000)});if(!res.ok)throw Error('Account progression service rejected request');return res.json();}
export async function identity(token){if(typeof token!=='string'||token.length>8192||!token.split('.').every(s=>/^[a-zA-Z0-9_-]+$/.test(s))||token.split('.').length!==3)throw Error('Invalid account session');const u=await call('/auth/v1/user',PUBLIC,token);if(!uuid.test(u.id)||!u.email_confirmed_at)throw Error('Verified account required');return u.id;}
export async function verifiedAccount(token){const id=await identity(token),rows=await call('/rest/v1/player_progression?select=signature,pens,powers&user_id=eq.'+id,PUBLIC,token);if(!Array.isArray(rows)||!POWER_KEYS.includes(rows[0]?.signature))throw Error('Choose a verified signature power before joining');return entitlement(id,rows[0]);}
function entitlement(id,row){return {id,signature:row.signature,free:POWER_KEYS.filter(k=>Number(row.powers?.[k])>=5000).length>=5,pens:row.pens||{},mastered:POWER_KEYS.filter(k=>Number(row.powers?.[k])>=5000)};}
export async function chooseSignature(env,token,key){if(!accountRewardsEnabled(env)||!POWER_KEYS.includes(key))throw Error('Verified progression unavailable');const id=await identity(token),secret=adminKey(env);return call('/rest/v1/rpc/pentemon_choose_signature',secret,secret,{p_user:id,p_power:key});}
export function validEntitlement(member,model,tier,power,mode){const a=member?.account;if(!a)return true;return skinUnlocked(Number(a.pens?.[model])||0,tier)&&(mode==='chaos'||a.free||power===a.signature);}
export function initialAccountSelection(member){if(!member.account)return;member.power=member.account.signature;member.tier='standard';}
export function prepareRewardMatch(m,room,now){const humans=room.members.filter(q=>!q.spectator);if(humans.length<2||humans.some(q=>!q.account)||new Set(humans.map(q=>q.account.id)).size!==humans.length)return; m.rewardId=crypto.randomUUID();m.rewardStarted=now;m.rewardAccounts=Object.fromEntries(humans.map(q=>[q.id,q.account.id]));m.rewardMastered=Object.fromEntries(m.pens.filter(p=>p.ownerId&&m.rewardAccounts[p.ownerId]).map(p=>[p.player,humans.find(q=>q.id===p.ownerId)?.account.mastered||[]]));}
export function recordServerCast(m,p,key){if(!m.rewardAccounts||!p?.ownerId||!m.rewardAccounts[p.ownerId]||!POWER_KEYS.includes(key))return;const counts=p.rewardCasts??={};counts[key]=Math.min(100,(counts[key]||0)+1);}
async function sha(text){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');}
export async function settleRewards(env,room,now){const m=room.match;if(!accountRewardsEnabled(env)||!m?.rewardId||m.phase!=='over'||m.fault||m.lab||m.rewardClosed)return;
 m.rewardCompleted??=now;if(m.rewardCompleted-m.rewardStarted<180000||m.round<2||m.winner==null||Object.keys(m.rewardAccounts).some(id=>!room.members.some(q=>q.id===id&&q.connection))){m.rewardClosed=true;return;}
 if(m.rewardDisqualified||Object.keys(m.rewardAccounts).some(id=>{const p=m.rewardParticipation?.[id];return !p||p.flicks<1||p.actions<2;})){m.rewardClosed=true;return;}
 if(now-m.rewardCompleted>1800000){m.rewardClosed=true;return;}
 const secret=adminKey(env),rows=resultRows(m,m.winner);m.rewardResults??={};
 await Promise.all(m.pens.map(async p=>{const user=m.rewardAccounts[p.ownerId];if(!user||m.rewardResults[p.player])return;
 const opponents=m.pens.filter(q=>q!==p&&(p.team==null||q.team!==p.team)&&m.rewardAccounts[q.ownerId]).map(q=>m.rewardAccounts[q.ownerId]).sort();if(!opponents.length){m.rewardResults[p.player]={status:'ineligible'};return;}
 const row=rows.find(r=>r.player===p.player),summary=serverMasterySummary(m,p,row.rank===1)||{events:{},maxKOs:0},challenges=Object.fromEntries(Object.entries(summary.events).filter(([k,v])=>POWER_KEYS.includes(k)&&(v.bonus||v.achievement)).map(([k,v])=>[k,{bonus:!!v.bonus,achievement:!!v.achievement}]));const mate=m.pens.find(q=>q!==p&&p.team!=null&&q.team===p.team);const details={mode:m.mode,seats:m.pens.length,maxKOs:summary.maxKOs,capless:!!p.capless,mutual:m.pens.every(q=>q.eliminated),revived:['phoenix','timeturner','dimension'].some(k=>summary.events[k]?.passive),survived:!p.eliminated,mateSurvived:mate?!mate.eliminated:null,telesoul:summary.events.telesoul?.controlKOs>=2};try{m.rewardResults[p.player]=await call('/rest/v1/rpc/pentemon_reward_v2',secret,secret,{p_user:user,p_receipt:m.rewardId,p_completed:new Date(m.rewardCompleted).toISOString(),p_opponents:await sha(opponents.join(',')),p_rank:row.rank,p_elims:row.eliminations,p_pen:row.model,p_casts:p.rewardCasts||{},p_challenges:challenges,p_details:details});}catch{/* retry only on later room saves, never trust a browser receipt */}
 }));
 m.rewardClosed=m.pens.filter(p=>m.rewardAccounts[p.ownerId]).every(p=>!!m.rewardResults[p.player]);
}
export function rewardSummary(m,viewer){const p=m.pens.find(p=>p.ownerId===viewer);return p&&m.rewardResults?.[p.player]||null;}

export async function refreshEntitlements(env,room){if(!accountRewardsEnabled(env))return;const secret=adminKey(env);const members=room.members.filter(q=>!q.spectator&&q.account);const rows=await Promise.all(members.map(async q=>{const id=q.account.id;if(!uuid.test(id))throw Error('Invalid bound account');const row=await call('/rest/v1/player_progression?select=signature,pens,powers&user_id=eq.'+id,secret,secret);if(!POWER_KEYS.includes(row[0]?.signature))throw Error('Account progression unavailable');return entitlement(id,row[0]);}));members.forEach((q,i)=>{q.account=rows[i];});}

export async function setVerifiedTitle(env,token,key){if(!accountRewardsEnabled(env)||!(key===null||POWER_KEYS.includes(key)))throw Error('Invalid title');const id=await identity(token),secret=adminKey(env);return call('/rest/v1/rpc/pentemon_set_mastery_title',secret,secret,{p_user:id,p_power:key});}

const ADMIN_ACTIONS=new Set(['status','lookup','audit','grant_all','xp','tokens','signature','pen_xp','power_xp','achievement']);
export async function adminRequest(env,token,body){
 if(!accountRewardsEnabled(env)||!body||!ADMIN_ACTIONS.has(body.action))throw Error('Invalid admin request');
 const actor=await identity(token),secret=adminKey(env),action=body.action;
 const params={p_actor:actor,p_action:action,p_target:null,p_key:null,p_value:null,p_reason:null};
 if(action==='lookup'){if(typeof body.key!=='string'||!body.key.trim()||body.key.length>80)throw Error('Invalid account identifier');params.p_key=body.key.trim();}
 else if(action!=='status'&&action!=='audit'){
  if(typeof body.target!=='string'||!uuid.test(body.target)||typeof body.reason!=='string'||!body.reason.trim()||body.reason.length>160)throw Error('Invalid admin modification');
  params.p_target=body.target;params.p_reason=body.reason.trim();
  if(body.key!==undefined){if(typeof body.key!=='string'||body.key.length>64)throw Error('Invalid reward key');params.p_key=body.key;}
  if(body.value!==undefined){if(!['string','number','boolean'].includes(typeof body.value))throw Error('Invalid value');params.p_value=body.value;}
 }
 // Never accept a client-supplied actor UUID. The database allowlist is checked for every operation.
 return call('/rest/v1/rpc/pentemon_admin',secret,secret,params);
}
