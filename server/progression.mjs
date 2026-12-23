import {POWER_KEYS} from '../src/data/powers.js';
import {resultRows,skinUnlocked} from '../src/game/progression-rules.js';
const BASE='https://gxjphvojhngytjkcqnvt.supabase.co',PUBLIC='sb_publishable_noZcwFJ6v4CgLgMwzbroYw_kRBoimVl';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function accountRewardsEnabled(env){return typeof env.SUPABASE_SERVICE_ROLE_KEY==='string'&&env.SUPABASE_SERVICE_ROLE_KEY.length>40;}
async function call(path,key,token,body){const res=await fetch(BASE+path,{method:body?'POST':'GET',headers:{apikey:key,Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(7000)});if(!res.ok)throw Error('Account progression service rejected request');return res.json();}
export async function identity(token){if(typeof token!=='string'||token.length>8192||!token.split('.').every(s=>/^[a-zA-Z0-9_-]+$/.test(s))||token.split('.').length!==3)throw Error('Invalid account session');const u=await call('/auth/v1/user',PUBLIC,token);if(!uuid.test(u.id)||!u.email_confirmed_at)throw Error('Verified account required');return u.id;}
export async function verifiedAccount(token){const id=await identity(token),rows=await call('/rest/v1/player_progression?select=signature,pens,powers&user_id=eq.'+id,PUBLIC,token);if(!Array.isArray(rows)||!POWER_KEYS.includes(rows[0]?.signature))throw Error('Choose a verified signature power before joining');return entitlement(id,rows[0]);}
function entitlement(id,row){return {id,signature:row.signature,free:POWER_KEYS.filter(k=>Number(row.powers?.[k])>=5000).length>=5,pens:row.pens||{}};}
export async function chooseSignature(env,token,key){if(!accountRewardsEnabled(env)||!POWER_KEYS.includes(key))throw Error('Verified progression unavailable');const id=await identity(token),secret=env.SUPABASE_SERVICE_ROLE_KEY;return call('/rest/v1/rpc/pentemon_choose_signature',secret,secret,{p_user:id,p_power:key});}
export function validEntitlement(member,model,tier,power,mode){const a=member?.account;if(!a)return true;return skinUnlocked(Number(a.pens?.[model])||0,tier)&&(mode==='chaos'||a.free||power===a.signature);}
export function initialAccountSelection(member){if(!member.account)return;member.power=member.account.signature;member.tier='standard';}
export function prepareRewardMatch(m,room,now){const humans=room.members.filter(q=>!q.spectator);if(humans.length<2||humans.some(q=>!q.account)||new Set(humans.map(q=>q.account.id)).size!==humans.length)return; m.rewardId=crypto.randomUUID();m.rewardStarted=now;m.rewardAccounts=Object.fromEntries(humans.map(q=>[q.id,q.account.id]));}
export function recordServerCast(m,p,key){if(!m.rewardAccounts||!p?.ownerId||!m.rewardAccounts[p.ownerId]||!POWER_KEYS.includes(key))return;const counts=p.rewardCasts??={};counts[key]=Math.min(100,(counts[key]||0)+1);}
async function sha(text){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');}
export async function settleRewards(env,room,now){const m=room.match;if(!accountRewardsEnabled(env)||!m?.rewardId||m.phase!=='over'||m.fault||m.lab||m.rewardClosed)return;
 m.rewardCompleted??=now;if(m.rewardCompleted-m.rewardStarted<180000||m.round<2||m.winner==null||Object.keys(m.rewardAccounts).some(id=>!room.members.some(q=>q.id===id&&q.connection))){m.rewardClosed=true;return;}
 if(now-m.rewardCompleted>1800000){m.rewardClosed=true;return;}
 const secret=env.SUPABASE_SERVICE_ROLE_KEY,rows=resultRows(m,m.winner);m.rewardResults??={};
 await Promise.all(m.pens.map(async p=>{const user=m.rewardAccounts[p.ownerId];if(!user||m.rewardResults[p.player])return;
 const opponents=m.pens.filter(q=>q!==p&&(p.team==null||q.team!==p.team)&&m.rewardAccounts[q.ownerId]).map(q=>m.rewardAccounts[q.ownerId]).sort();if(!opponents.length){m.rewardResults[p.player]={status:'ineligible'};return;}
 const row=rows.find(r=>r.player===p.player);try{m.rewardResults[p.player]=await call('/rest/v1/rpc/pentemon_reward',secret,secret,{p_user:user,p_receipt:m.rewardId,p_completed:new Date(m.rewardCompleted).toISOString(),p_opponents:await sha(opponents.join(',')),p_rank:row.rank,p_elims:row.eliminations,p_pen:row.model,p_casts:p.rewardCasts||{}});}catch{/* retry only on later room saves, never trust a browser receipt */}
 }));
 m.rewardClosed=m.pens.filter(p=>m.rewardAccounts[p.ownerId]).every(p=>!!m.rewardResults[p.player]);
}
export function rewardSummary(m,viewer){const p=m.pens.find(p=>p.ownerId===viewer);return p&&m.rewardResults?.[p.player]||null;}

export async function refreshEntitlements(env,room){if(!accountRewardsEnabled(env))return;const secret=env.SUPABASE_SERVICE_ROLE_KEY;const members=room.members.filter(q=>!q.spectator&&q.account);const rows=await Promise.all(members.map(async q=>{const id=q.account.id;if(!uuid.test(id))throw Error('Invalid bound account');const row=await call('/rest/v1/player_progression?select=signature,pens,powers&user_id=eq.'+id,secret,secret);if(!POWER_KEYS.includes(row[0]?.signature))throw Error('Account progression unavailable');return entitlement(id,row[0]);}));members.forEach((q,i)=>{q.account=rows[i];});}
