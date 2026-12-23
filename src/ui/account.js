import {$,config,game,view} from '../runtime.js';
import {sfx} from '../audio.js';
import {applyTheme} from './preferences.js';
import {applyPlayPreferences} from './setup.js';
import {resizeCanvas} from '../render/viewport.js';
import {cleanSettings,cleanName,safeAvatar} from './account-data.js';
const ACCOUNT_HOSTS=new Set(['pen-fight.myuranjathu.workers.dev','pentemon.myuranjathu.workers.dev']), URL_BASE='https://gxjphvojhngytjkcqnvt.supabase.co', KEY='sb_publishable_noZcwFJ6v4CgLgMwzbroYw_kRBoimVl';
const SESSION='pf.beta.auth.v2', GUEST='pf.beta.guest.v2', LOCAL='pf.beta.solo.v2';
const SDK='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm';
const read=(key)=>{try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}};
const put=(key,v)=>{try{if(v===null)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify(v));}catch{}};
const ids={mode:'solo-mode',seats:'solo-seats',pen:'select-p1-pen',power:'power-1',difficulty:'difficulty',desk:'venue'};
let client,loading,profile,cloud,uid,avatar,timer,serial=Promise.resolve(),generation=0,busy=false,restoring=false,dirty=false;
const status=(s,tone='info')=>{const el=$('account-status');el.textContent=s;el.dataset.tone=tone;el.hidden=!s;};
const tabs=['profile','cloud','manage'];
function selectTab(key,focus=false){
 if(!tabs.includes(key))return;
 for(const name of tabs){const tab=$('account-tab-'+name),selected=name===key;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;$('account-panel-'+name).hidden=!selected;}
 if(focus)$('account-tab-'+key).focus();
}
function entryState(){
 $('account-entry-name').textContent=profile?profile.display_name:'Your player account';
 $('account-entry-detail').textContent=profile?(profile.username?'@'+profile.username:'Signed in'):'Playing as a guest';
 $('account-entry-cta').firstChild.textContent=profile?'Manage ':'Sign in ';
 const img=$('account-entry-photo'),url=safeAvatar(profile?.avatar);
 img.hidden=!url;if(url){img.referrerPolicy='no-referrer';img.src=url;}else img.removeAttribute('src');
}
function setBusy(value){
 $('account-dialog').setAttribute('aria-busy',String(value));
 for(const el of $('account-dialog').querySelectorAll('button,input'))if(el.id!=='account-close'&&el.id!=='account-continue-guest'&&el.getAttribute('role')!=='tab')el.disabled=value;
}

const inRoom=()=>$('rooms-dialog').open||!!game.network;
function capture(){
 const solo=inRoom()?(cloud?.solo||read(LOCAL)||{}):Object.fromEntries(Object.entries(ids).map(([k,id])=>[k,$(id).value]));
 if(!inRoom())solo.tier=config.looks[1]?.tier||'standard';
 return cleanSettings({theme:$('theme').value,play:{quality:view.quality,reduced:view.reduced,muted:sfx.muted,volume:sfx.volume,volumes:sfx.volumes},solo});
}
function applySettings(data){
 const settings=cleanSettings(data);
 restoring=true;
 try{applyTheme(settings.theme);applyPlayPreferences(settings.play);put('pf.play',settings.play);resizeCanvas();}finally{restoring=false;}
}
function applySolo(data){
 if(inRoom()||game.state.phase!=='dice_roll')throw Error('Return home before loading a solo setup.');
 const preset=cleanSettings(data).solo;
 restoring=true;
 try{
 for(const [key,id] of Object.entries(ids)){const el=$(id);if(preset[key]&&[...el.options].some(o=>o.value===preset[key]&&!o.disabled)){el.value=preset[key];el.dispatchEvent(new Event('change',{bubbles:true}));}}
 const tier=[...$('editions').children].find(b=>b.dataset.tier===preset.tier);tier?.click();
 }finally{restoring=false;}
}
function render(){
 $('account-guest').hidden=!!profile;$('account-profile').hidden=!profile;
 entryState();
 if(!profile){selectTab('profile');return;}
 $('account-profile-name').textContent=profile.display_name;
 $('account-profile-handle').textContent=profile.username?'@'+profile.username:'Choose your username';
 $('account-avatar-fallback').textContent=[...profile.display_name][0]?.toUpperCase()||'P';
 $('account-player-id').textContent=profile.player_id;
 $('account-display').value=profile.display_name;
 $('account-username').value=profile.username||'';
 $('account-avatar').value='';avatar=safeAvatar(profile.avatar);
 paintAvatar();
 if(!$('rooms-name').value)$('rooms-name').value=profile.display_name;
}
function paintAvatar(){const img=$('account-avatar-preview');img.hidden=!avatar;if(avatar){img.referrerPolicy='no-referrer';img.src=avatar;}else img.removeAttribute('src');}
function fail(error){status(error?.code==='23505'?'That username is already taken.':error?.message||'Account service unavailable. Guest play is still available.','error');}
function checked(result){if(result.error)throw result.error;return result.data;}
async function getClient(){
 if(!loading)loading=import(SDK).then(({createClient})=>{
  client=createClient(URL_BASE,KEY,{auth:{flowType:'pkce',storageKey:SESSION,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  client.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'&&uid&&!busy)setTimeout(()=>clearAccount(),0);});
  return client;
 }).catch(e=>{loading=null;throw e;});
 return loading;
}
async function readRow(table,user){return checked(await client.from(table).select('*').eq('user_id',user).maybeSingle());}
async function insertOrRead(table,user,values){
 const result=await client.from(table).insert({user_id:user,...values}).select('*').single();
 if(result.error?.code==='23505'){const existing=await readRow(table,user);if(existing)return existing;}
 return checked(result);
}
async function openSession(){
 const c=await getClient(), session=checked(await c.auth.getSession()).session;
 if(!session){status('');return;}
 const user=checked(await c.auth.getUser()).user;
 if(!user)throw Error('Sign in again.');
 const ticket=++generation;
 let guest=read(GUEST);
 if(!guest){guest=capture();put(GUEST,guest);}
 let p=await readRow('player_profiles',user.id);
 if(!p)p=await insertOrRead('player_profiles',user.id,{display_name:cleanName(user.user_metadata?.full_name||user.user_metadata?.name||$('rooms-name').value),avatar:safeAvatar(user.user_metadata?.avatar_url)});
 let row=await readRow('player_saves',user.id);
 if(!row)row=await insertOrRead('player_saves',user.id,{settings:cleanSettings(guest)});
 if(ticket!==generation)return;
 uid=user.id;profile=p;cloud=cleanSettings(row.settings);dirty=false;
 applySettings(cloud);
 if(!inRoom()&&game.state.phase==='dice_roll'&&!$('home').hidden)applySolo(cloud);
 render();status('Signed in. Your settings are synced.','success');
}
function clearAccount(){
 generation++;clearTimeout(timer);dirty=false;const oldName=profile?.display_name;uid=null;profile=null;cloud=null;avatar=null;
 const guest=read(GUEST);if(guest){applySettings(guest);if(!inRoom()&&game.state.phase==='dice_roll')applySolo(guest);}put(GUEST,null);
 if(oldName&&$('rooms-name').value===oldName)$('rooms-name').value='';
 render();status('');
}
function saveCloud(includeSolo=false){
 if(!uid||!profile)return Promise.resolve(false);
 clearTimeout(timer);const owner=uid,ticket=generation,captured=capture();
 if(!includeSolo)captured.solo=cloud?.solo||captured.solo;
 cloud=captured;dirty=true;
 const run=async()=>{if(uid!==owner||ticket!==generation)return false;
  try{const result=checked(await client.from('player_saves').update({settings:captured}).eq('user_id',owner).select('user_id').single());
   if(!result)throw Error('Save unavailable.');if(uid===owner&&ticket===generation&&cloud===captured){dirty=false;status('Cloud save updated.','success');}return true;
  }catch(e){if(uid===owner&&ticket===generation)fail(e);return false;}
 };
 serial=serial.then(run,run);return serial;
}
function onSettings(event){
 if(restoring||!['theme','quality','reduce','effects-on','volume','volume-gameplay','volume-cinematics','volume-ui','btn-sound'].includes(event.target.id))return;
 if(!uid)return;
 dirty=true;clearTimeout(timer);timer=setTimeout(()=>saveCloud(),750);
}
async function picture(file){
 if(!file||file.size>8*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPEG, PNG or WebP under 8 MB.');
 const image=await createImageBitmap(file);try{const c=document.createElement('canvas');c.width=c.height=96;const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,96,96);const side=Math.min(image.width,image.height);ctx.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,96,96);const value=safeAvatar(c.toDataURL('image/jpeg',.72));if(!value)throw Error('Picture too large.');return value;}finally{image.close();}
}
async function task(fn){if(busy)return;busy=true;setBusy(true);try{await fn();}catch(e){fail(e);}finally{busy=false;setBusy(false);}}
export function initAccount(){
 if(location.protocol!=='https:'||!ACCOUNT_HOSTS.has(location.hostname))return;
 $('account-entry').hidden=false;
 $('account-open').onclick=()=>{selectTab('profile');$('account-dialog').showModal();if(!uid&&read(SESSION))task(openSession);};
 const close=()=>$('account-dialog').close();
 $('account-close').onclick=$('account-continue-guest').onclick=close;
 for(const key of tabs){const tab=$('account-tab-'+key);tab.onclick=()=>selectTab(key);tab.onkeydown=e=>{const i=tabs.indexOf(key),next=e.key==='ArrowRight'?tabs[(i+1)%tabs.length]:e.key==='ArrowLeft'?tabs[(i+tabs.length-1)%tabs.length]:e.key==='Home'?tabs[0]:e.key==='End'?tabs.at(-1):null;if(next){e.preventDefault();selectTab(next,true);}};}
 $('account-copy-id').onclick=()=>task(async()=>{if(!profile)return;await navigator.clipboard.writeText(profile.player_id);status('Player ID copied.','success');});
 $('account-entry-photo').onerror=()=>{$('account-entry-photo').hidden=true;};
 $('account-avatar-preview').onerror=()=>{$('account-avatar-preview').hidden=true;};
 $('account-google').onclick=()=>task(async()=>{
  status('Opening Google sign-in…');put(GUEST,capture());
  const c=await getClient();
  checked(await c.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+'/'}}));
 });
 $('account-form').onsubmit=(e)=>{e.preventDefault();task(async()=>{
  if(!uid)return;const username=$('account-username').value.trim().toLowerCase();
  if(username&&!/^[a-z0-9_]{3,20}$/.test(username))throw Error('Choose 3–20 lowercase letters, numbers or underscores.');
  const oldName=profile.display_name;
  profile=checked(await client.from('player_profiles').update({username:username||null,display_name:cleanName($('account-display').value),avatar}).eq('user_id',uid).select('*').single());
  if($('rooms-name').value===oldName)$('rooms-name').value=profile.display_name;
  render();status('Profile saved.','success');
 });};
 $('account-avatar').onchange=(e)=>task(async()=>{const file=e.target.files?.[0];if(file){avatar=await picture(file);paintAvatar();status('Picture ready. Save your profile to keep it.');}});
 $('account-avatar-remove').onclick=()=>{avatar=null;$('account-avatar').value='';paintAvatar();status('Picture removed. Save your profile to keep this change.');};
 $('account-sync').onclick=()=>task(async()=>{await saveCloud(true);});
 $('account-load').onclick=()=>task(async()=>{if(!uid)return;const saved=await readRow('player_saves',uid);if(!saved)throw Error('No cloud save yet.');cloud=cleanSettings(saved.settings);applySolo(cloud);status('Saved solo setup loaded.','success');});
 $('account-signout').onclick=()=>task(async()=>{if(dirty&&!await saveCloud())throw Error('Cloud save failed. Retry before signing out.');await serial;checked(await client.auth.signOut({scope:'local'}));clearAccount();});
 $('account-delete').onclick=()=>task(async()=>{
  if(!uid||!confirm('Permanently delete your Pentémon account, profile and cloud saves? This cannot be undone.'))return;
  clearTimeout(timer);await serial;
  const session=checked(await client.auth.getSession()).session;if(!session)throw Error('Sign in again.');
  const res=await fetch(URL_BASE+'/functions/v1/pentemon-delete-account',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:'{}'});
  if(!res.ok||!(await res.json()).deleted)throw Error('Deletion failed. Sign in again and retry.');
  await client.auth.signOut({scope:'local'}).catch(()=>{});put(SESSION,null);clearAccount();status('Account deleted. Guest play remains available.','success');
 });
 for(const event of ['input','change','click'])document.addEventListener(event,onSettings);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&dirty&&!busy)saveCloud();});
 const callback=new URLSearchParams(location.search);
 if(read(SESSION)||callback.has('code')||callback.has('error'))task(async()=>{if(callback.has('code')||callback.has('error'))$('account-dialog').showModal();status('Checking your session…');if(callback.has('error'))throw Error('Google sign-in was not completed.');await openSession();});
}
