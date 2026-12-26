import {initAdmin,refreshAdminAccess,clearAdminAccess} from './admin.js';
import {$,config,game,view} from '../runtime.js';
import {sfx} from '../audio.js';
import {applyTheme,applyPalette} from './preferences.js';
import {applyPlayPreferences} from './setup.js';
import {resizeCanvas} from '../render/viewport.js';
import {cleanSettings,cleanName,safeAvatar,passwordRating,cleanPresetName,cleanPresetRow} from './account-data.js';
import {startCaptcha,stopCaptcha,captchaToken,resetCaptcha} from './captcha.js';
import {setProgressScope,deleteLocalProgress} from './progression.js';
const BETA='pen-fight.myuranjathu.workers.dev', URL_BASE='https://gxjphvojhngytjkcqnvt.supabase.co', KEY='sb_publishable_noZcwFJ6v4CgLgMwzbroYw_kRBoimVl';
const SESSION='pf.beta.auth.v2', GUEST='pf.beta.guest.v2', LOCAL='pf.beta.solo.v2', DISPLAY='pf.beta.account-display.v1';
const SDK='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/+esm';
const read=(key)=>{try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}};
const put=(key,v)=>{try{if(v===null)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify(v));}catch{}};
const ids={mode:'solo-mode',seats:'solo-seats',pen:'select-p1-pen',power:'power-1',difficulty:'difficulty',desk:'venue'};
let client,loading,profile,cloud,uid,avatar,timer,serial=Promise.resolve(),generation=0,busy=false,restoring=false,dirty=false;
let cloudReady=false,restoreState='guest',displayCache=null,avatarJob=null;
let authMode='options',recovery=false,accountEmail='',captchaReady=false,accountUser=null,presets=[],syncStamp=null,conflict=null;
const pendingKey=owner=>'pf.pending.v21.'+owner;
const syncState=(value)=>{$('account-sync-state').textContent=value;};
function stampText(value){const d=new Date(value);return value&&Number.isFinite(d.getTime())?d.toLocaleString():'Not available';}
const status=(s,tone='info')=>{const el=$('account-status');el.dataset.tone=tone;el.setAttribute('role',tone==='error'?'alert':'status');el.textContent=s;el.hidden=!s;};
const tabs=['profile','cloud','manage'];
function selectTab(key,focus=false){
 if(!tabs.includes(key))return;
 const previous=tabs.findIndex(name=>$('account-tab-'+name).getAttribute('aria-selected')==='true');
 for(const name of tabs){const tab=$('account-tab-'+name),selected=name===key;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;$('account-panel-'+name).hidden=!selected;}
 const panel=$('account-panel-'+key);if(previous!==tabs.indexOf(key)&&panel.getClientRects().length&&!document.hidden&&!document.body.classList.contains('reduced')&&document.documentElement.dataset.motionSpeed!=='instant'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){for(const a of panel.getAnimations())a.cancel();panel.animate?.([{opacity:.65,translate:(tabs.indexOf(key)>previous?5:-5)+'px 0'},{opacity:1,translate:'0 0'}],{duration:220,easing:'ease-out'});}
 if(focus)$('account-tab-'+key).focus();
 if(key==='cloud'&&uid)task(refreshPresets);
}
function cachedDisplay(){const session=read(SESSION),data=read(DISPLAY);return data&&session?.user?.id===data.owner&&Date.now()-data.savedAt>=0&&Date.now()-data.savedAt<7*86400000?data:null;}
function setRestoreState(state){restoreState=state;document.documentElement.dataset.accountRestore=state;entryState();}
function cacheDisplay(){if(!uid||!profile)return;const previous=read(DISPLAY),url=safeAvatar(profile.avatar);displayCache={owner:uid,name:cleanName(profile.display_name),username:typeof profile.username==='string'?profile.username.slice(0,20):'',url,thumbnail:previous?.owner===uid&&previous.url===url?safeAvatar(previous.thumbnail):null,savedAt:Date.now()};put(DISPLAY,displayCache);if(url?.startsWith('https:')&&!displayCache.thumbnail&&avatarJob!==uid+'|'+url){const owner=uid;avatarJob=owner+'|'+url;void (async()=>{try{const res=await fetch(url,{credentials:'omit',cache:'force-cache',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(5000)});if(!res.ok)return;const blob=await res.blob();if(blob.size>256*1024)return;const thumbnail=await picture(blob);if(uid===owner&&safeAvatar(profile?.avatar)===url&&displayCache?.owner===owner){displayCache={...displayCache,thumbnail};put(DISPLAY,displayCache);entryState();}}catch{/* Browser HTTP cache / original image remains the fallback. */}})();}}
function entryState(){
 const cached=!profile&&(restoreState==='pending'||restoreState==='failed')?displayCache:null;
 $('account-entry-name').textContent=profile?.display_name||cached?.name||'Your player account';
 $('account-entry-detail').textContent=profile?(profile.username?'@'+profile.username+' · Signed in':'Signed in')+(cloudReady?'':' · Sync pending'):restoreState==='pending'?'Restoring session…':restoreState==='failed'?'Session unavailable · Retry or play as guest':'Playing as a guest · Local progress';
 $('account-open').setAttribute('aria-label',profile?'Manage account for '+profile.display_name:restoreState==='failed'?'Retry account sign-in':'Open player account');
 const img=$('account-entry-photo'),raw=safeAvatar(profile?.avatar),url=profile?(displayCache?.owner===uid&&displayCache.url===raw?safeAvatar(displayCache.thumbnail)||raw:raw):safeAvatar(cached?.thumbnail)||safeAvatar(cached?.url);
 img.hidden=!url;if(url){img.referrerPolicy='no-referrer';if(img.getAttribute('src')!==url)img.src=url;}else img.removeAttribute('src');
}
function updateAuthSubmit(){
 $('account-auth-submit').disabled=busy||(!['options','recovery'].includes(authMode)&&!captchaReady);
}
function setBusy(value){
 $('account-dialog').setAttribute('aria-busy',String(value));
 for(const el of $('account-dialog').querySelectorAll('button,input'))if(el.id!=='account-close'&&el.id!=='account-continue-guest'&&el.getAttribute('role')!=='tab')el.disabled=value;
 updateAuthSubmit();
}

function updateMeter(){const score=passwordRating($('account-auth-password').value);$('account-password-strength').value=score;$('account-password-rating').textContent=['Enter a password','Too short','Minimum length','Longer','Long passphrase'][score];}
function clearPasswords(){
 for(const id of ['account-auth-password','account-auth-confirm'])$(id).value='';
 $('account-auth-password').type='password';$('account-password-show').textContent='Show';$('account-password-show').setAttribute('aria-pressed','false');updateMeter();
}
function loadChallenge(){
 captchaReady=false;updateAuthSubmit();$('account-captcha-retry').hidden=true;
 startCaptcha($('account-captcha'),ok=>{captchaReady=ok;$('account-captcha-retry').hidden=ok;updateAuthSubmit();});
}
function authScreen(mode){
 authMode=mode;clearPasswords();stopCaptcha();captchaReady=false;
 const options=mode==='options',reset=mode==='recovery',signup=mode==='signup',signin=mode==='signin',password=signin||signup||reset;
 $('account-guest').hidden=!!profile&&options;$('account-profile').hidden=!profile||!options;
 $('account-benefits').hidden=!options;$('account-email-entry').hidden=!options;$('account-email-form').hidden=options;
 $('account-google').hidden=!options;$('account-continue-guest').hidden=reset;
 $('account-auth-tabs').hidden=!(signup||signin);
 $('account-email-signin').setAttribute('aria-pressed',String(signin));$('account-email-signup').setAttribute('aria-pressed',String(signup));
 $('account-auth-name-row').hidden=!signup;$('account-auth-name').required=signup;
 $('account-auth-email-row').hidden=reset;$('account-auth-email').required=!options&&!reset;
 $('account-auth-password-row').hidden=!password;$('account-auth-password').required=password;$('account-auth-password').minLength=signin?1:8;$('account-auth-password').autocomplete=signin?'current-password':'new-password';
 $('account-auth-confirm-row').hidden=!(signup||reset);$('account-auth-confirm').required=signup||reset;
 $('account-password-help').hidden=signin||!password;$('account-password-meter').hidden=!(signup||reset);
 $('account-auth-links').hidden=!signin;
 $('account-captcha').hidden=options||reset;$('account-captcha-retry').hidden=true;
 $('account-auth-back').hidden=reset;$('account-auth-back').textContent=profile?'Back to account':'Back to sign-in options';
 $('account-title').textContent=({options:'Make it yours.',signin:'Welcome back.',signup:'Create your account.',forgot:'Reset your password.',resend:'Verify your email.',recovery:'Choose a new password.'})[mode];
 $('account-auth-submit').textContent=({signin:'Sign in',signup:'Create account',forgot:'Send reset email',resend:'Resend verification',recovery:'Update password'})[mode]||'Sign in';
 if(!options&&!reset)loadChallenge();updateAuthSubmit();
}
function emailError(error){
 const code=error?.code;
 if(code==='email_not_confirmed')return 'Confirm your email before signing in. You can resend the verification email.';
 if(code==='invalid_credentials')return 'Email or password is incorrect.';
 if(code==='over_email_send_rate_limit'||code==='over_request_rate_limit')return 'Too many attempts. Try again later.';
 if(code==='captcha_failed')return 'Security check failed. Complete a new check and try again.';
 if(code==='unexpected_failure'||error?.status>=500)return 'The account or email service is temporarily unavailable. Please retry later.';
 if(code==='weak_password')return 'Choose a stronger password.';
 return 'Authentication could not be completed. Check your details and try again.';
}
async function emailAction(){
 const mode=authMode,email=$('account-auth-email').value.trim(),password=$('account-auth-password').value;
 if(['signup','recovery'].includes(mode)&&(password.length<8||password!==$('account-auth-confirm').value))throw Error('Use at least 8 characters and make sure both passwords match.');
 try{
  const c=await getClient();
  if(mode==='recovery'){
   if(!recovery||!checked(await c.auth.getSession()).session)throw Error('Request a new password reset link.');
   checked(await c.auth.updateUser({password}));recovery=false;clearPasswords();
   await openSession();authScreen('options');status('Password updated.','success');return;
  }
  const token=captchaToken(),options={captchaToken:token};
  if(mode==='signin'){
   checked(await c.auth.signInWithPassword({email,password,options}));await openSession();authScreen('options');
  }else if(mode==='signup'){
   const result=checked(await c.auth.signUp({email,password,options:{...options,emailRedirectTo:location.origin+'/',data:{full_name:cleanName($('account-auth-name').value)}}}));
   if(result.session){await openSession();authScreen('options');status('Account created.','success');}
   else{authScreen('signin');status('If registration is available for this address, check your email for a verification link. Open it in this browser.','success');}
  }else if(mode==='forgot'){
   checked(await c.auth.resetPasswordForEmail(email,{...options,redirectTo:location.origin+'/'}));authScreen(profile?'options':'signin');status('If an account exists for this email, a reset link will arrive. Open it in this browser.','success');
  }else if(mode==='resend'){
   checked(await c.auth.resend({type:'signup',email,options:{...options,emailRedirectTo:location.origin+'/'}}));authScreen('signin');status('If verification is pending, check your email for a new link.','success');
  }
 }catch(e){if(e?.code==='email_not_confirmed')status(emailError(e),'error');else status(emailError(e),'error');}
 finally{clearPasswords();if(authMode===mode&&mode!=='recovery'){captchaReady=false;resetCaptcha();updateAuthSubmit();}}
}
const inRoom=()=>$('rooms-dialog').open||!!game.network;
function capture(){
 const solo=inRoom()?(cloud?.solo||read(LOCAL)||{}):Object.fromEntries(Object.entries(ids).map(([k,id])=>[k,$(id).value]));
 if(!inRoom())solo.tier=config.looks[1]?.tier||'standard';
 return cleanSettings({palette:document.documentElement.dataset.palette,theme:$('theme').value,play:{quality:view.quality,reduced:view.reduced,muted:sfx.muted,volume:sfx.volume,volumes:sfx.volumes},solo});
}
function applySettings(data){
 const settings=cleanSettings(data);
 restoring=true;
 try{applyTheme(settings.theme);if(settings.palette)applyPalette(settings.palette);applyPlayPreferences(settings.play);put('pf.play',settings.play);resizeCanvas();}finally{restoring=false;}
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
 $('account-current-email').textContent=accountEmail||'';
 $('account-providers').textContent=accountUser?.identities?.length?'Connected providers: '+[...new Set(accountUser.identities.map(i=>i.provider==='google'?'Google':i.provider==='email'?'Email':i.provider))].join(', '):'Sign-in methods are managed by Supabase.';
 $('account-verified').textContent=accountUser?.email_confirmed_at?'Email verified':'Signed in';
 $('account-member-since').textContent=profile?.created_at?'Member since '+stampText(profile.created_at):'';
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
async function sdkFactory(){
 // Pinned, self-hosted browser bundle generated by the beta build; CDN fallback only for source-only deployments.
 if(globalThis.supabase?.createClient)return globalThis.supabase.createClient;
 try{await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='/src/vendor/supabase-2.121.0.js';script.async=true;script.onload=resolve;script.onerror=()=>{script.remove();reject(Error('Local SDK unavailable'));};document.head.append(script);});if(typeof globalThis.supabase?.createClient==='function')return globalThis.supabase.createClient;}catch{}
 return (await import(SDK)).createClient;
}
async function getClient(){
 if(!loading)loading=sdkFactory().then(createClient=>{
  client=createClient(URL_BASE,KEY,{auth:{flowType:'pkce',storageKey:SESSION,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  client.auth.onAuthStateChange((event,session)=>{
   if(event==='PASSWORD_RECOVERY'&&session){recovery=true;setTimeout(()=>{if(recovery){authScreen('recovery');if(!$('account-dialog').open)$('account-dialog').showModal();status('Enter a new password to finish recovery.');}},0);}
   if(event==='SIGNED_OUT'&&restoreState==='pending'){generation++;setTimeout(()=>clearAccount(),0);}else if(event==='SIGNED_OUT'&&uid&&!busy)setTimeout(()=>clearAccount(),0);
  });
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
 const ticket=++generation;cloudReady=false;displayCache=cachedDisplay();setRestoreState('pending');status('Checking your session…');
 const mark=name=>{try{performance.mark('pf-account-'+name);}catch{}};
 mark('restore-start');
 try{
  const c=await getClient();if(ticket!==generation)return;mark('sdk-ready');
  const session=checked(await c.auth.getSession()).session;if(ticket!==generation)return;
  if(!session){clearAccount();return;}
  if(recovery){setRestoreState('guest');authScreen('recovery');return;}
  const user=checked(await c.auth.getUser()).user;if(ticket!==generation)return;
  if(!user)throw Error('Sign in again.');
  mark('verified');accountEmail=user.email||'';accountUser=user;
  let guest=read(GUEST);if(!guest){guest=capture();put(GUEST,guest);}
  // The authenticated server response, never the local cache, establishes scope.
  if(uid!==user.id){profile=null;cloud=null;dirty=false;syncStamp=null;conflict=null;clearAdminAccess();}
  uid=user.id;setProgressScope(user.id,c);
  const profileRequest=(async()=>{let row=await readRow('player_profiles',user.id);if(!row&&ticket===generation)row=await insertOrRead('player_profiles',user.id,{display_name:cleanName(user.user_metadata?.full_name||user.user_metadata?.name||$('rooms-name').value),avatar:safeAvatar(user.user_metadata?.avatar_url)});return row;})();
  // Attach a rejection handler immediately, even if the profile query is slow.
  const saveRequest=(async()=>{let row=await readRow('player_saves',user.id);if(!row&&ticket===generation)row=await insertOrRead('player_saves',user.id,{settings:cleanSettings(guest)});return row;})().then(row=>({row}),error=>({error}));
  const p=await profileRequest;if(ticket!==generation)return;if(!p)throw Error('Profile unavailable.');
  profile=p;cacheDisplay();setRestoreState('ready');render();syncState('Synchronizing cloud settings…');status('Signed in. Synchronizing cloud settings…','success');mark('profile-ready');void refreshAdminAccess(user.id,roomAccountToken);
  const result=await saveRequest;if(ticket!==generation)return;
  if(result.error||!result.row){syncState('Cloud settings unavailable — reopen account to retry');status('Signed in. Cloud settings could not be restored. Reopen your account to retry.','error');return;}
  const row=result.row;cloud=cleanSettings(row.settings);dirty=false;syncStamp=row.updated_at||null;conflict=null;$('account-conflict').hidden=true;
  const pending=read(pendingKey(uid));
  if(pending?.settings){if(pending.base===syncStamp){cloud=cleanSettings(pending.settings);dirty=true;}else{conflict={local:cleanSettings(pending.settings),remote:cloud,stamp:syncStamp};$('account-conflict').hidden=false;}}
  const idle=!inRoom()&&game.state.phase==='dice_roll'&&!game.state.dice&&!game.state.practice;cloudReady=idle;
  if(idle){applySettings(conflict?.local||cloud);if(!$('home').hidden)applySolo(conflict?.local||cloud);}
  syncState(conflict?'Cloud changes detected':dirty?'Waiting to sync':idle?'Last synced: '+stampText(syncStamp):'Cloud save ready · Load from Cloud saves');
  entryState();if(dirty&&!conflict&&idle)timer=setTimeout(()=>saveCloud(true),500);
  status(conflict?'Review cloud changes in Cloud saves.':dirty?'Signed in. Pending changes will sync.':idle?'Signed in. Your settings are synced.':'Signed in. Reopen account after the match to restore cloud settings.','success');mark('cloud-ready');
 }catch(e){if(ticket!==generation)return;if(restoreState==='pending'){clearAdminAccess();uid=null;profile=null;cloud=null;accountUser=null;accountEmail='';setProgressScope(null);setRestoreState('failed');render();}throw e;}
}
function clearAccount(){
 clearAdminAccess();generation++;clearTimeout(timer);dirty=false;cloudReady=false;displayCache=null;avatarJob=null;put(DISPLAY,null);restoreState='guest';document.documentElement.dataset.accountRestore='guest';const oldName=profile?.display_name;uid=null;profile=null;setProgressScope(null);cloud=null;avatar=null;accountEmail='';accountUser=null;recovery=false;presets=[];syncStamp=null;conflict=null;$('account-conflict').hidden=true;$('account-preset-list').replaceChildren();
 const guest=read(GUEST);if(guest){applySettings(guest);if(!inRoom()&&game.state.phase==='dice_roll')applySolo(guest);}put(GUEST,null);
 if(oldName&&$('rooms-name').value===oldName)$('rooms-name').value='';
 render();authScreen('options');status('');
}
function saveCloud(includeSolo=false,force=false){
 if(!uid||!profile||!cloudReady)return Promise.resolve(false);
 clearTimeout(timer);const owner=uid,ticket=generation,captured=capture();
 if(!includeSolo)captured.solo=cloud?.solo||captured.solo;
 cloud=captured;dirty=true;put(pendingKey(owner),{base:syncStamp,settings:captured});
 if(conflict&&!force){conflict.local=captured;syncState('Cloud changes detected');return Promise.resolve(false);}
 syncState('Waiting to sync');
 const run=async()=>{if(uid!==owner||ticket!==generation||conflict)return false;
  try{
   let query=client.from('player_saves').update({settings:captured}).eq('user_id',owner);
   if(syncStamp&&!force)query=query.eq('updated_at',syncStamp);
   const result=checked(await query.select('user_id,updated_at').maybeSingle());
   if(!result){const remote=await readRow('player_saves',owner);if(!remote)throw Error('Cloud save unavailable.');
    if(uid!==owner||ticket!==generation)return false;
    conflict={local:cloud,remote:cleanSettings(remote.settings),stamp:remote.updated_at};$('account-conflict').hidden=false;syncState('Cloud changes detected');status('Another device updated your settings. Choose a version in Cloud saves.','error');return false;}
   if(uid!==owner||ticket!==generation)return false;
   syncStamp=result.updated_at||syncStamp;
   if(cloud===captured){dirty=false;conflict=null;$('account-conflict').hidden=true;put(pendingKey(owner),null);syncState('Last synced: '+stampText(syncStamp));status('Cloud save updated.','success');}
   else put(pendingKey(owner),{base:syncStamp,settings:cloud});
   return true;
  }catch(e){if(uid===owner&&ticket===generation){syncState('Pending — retry when connected');fail(e);}return false;}
 };
 serial=serial.then(run,run);return serial;
}
async function refreshPresets(){
 if(!uid)return;const owner=uid;const rows=checked(await client.from('player_presets').select('slot,name,preset').eq('user_id',owner).order('slot'));
 if(owner!==uid)return;presets=(rows||[]).map(cleanPresetRow).filter(Boolean);paintPresets();
}
function paintPresets(){
 const list=$('account-preset-list');list.replaceChildren();
 if(!presets.length){const p=document.createElement('p');p.className='account-footnote';p.textContent='No named presets saved.';list.append(p);}
 for(const preset of presets){const row=document.createElement('div');row.className='account-preset-row';const name=document.createElement('span');name.textContent=preset.slot+' · '+preset.name;row.append(name);
  for(const [title,action] of [['Load',()=>{applySolo({solo:preset.preset});status('Named preset loaded.','success');}],['Delete',async()=>{if(!confirm('Delete this saved preset?'))return;checked(await client.from('player_presets').delete().eq('user_id',uid).eq('slot',preset.slot));await refreshPresets();status('Preset deleted.','success');}]]){
   const b=document.createElement('button');b.type='button';b.className='account-secondary';b.textContent=title;b.onclick=()=>task(action);row.append(b);}
  list.append(row);
 }
}
async function savePreset(){
 if(!uid||inRoom()||game.state.phase!=='dice_roll')throw Error('Return home to save a solo preset.');
 const slot=Number($('account-preset-slot').value),name=cleanPresetName($('account-preset-name').value);
 if(!name||!Number.isInteger(slot)||slot<1||slot>5)throw Error('Choose a valid name and slot.');
 await refreshPresets();const old=presets.find(p=>p.slot===slot);if(old&&!confirm('Replace preset '+old.name+'?'))return;
 const values={name,preset:capture().solo};
 if(old)checked(await client.from('player_presets').update({...values,updated_at:new Date().toISOString()}).eq('user_id',uid).eq('slot',slot));
 else checked(await client.from('player_presets').insert({user_id:uid,slot,...values}));
 await refreshPresets();status('Named preset saved.','success');
}
async function exportAccount(){
 if(!uid||!profile)return;
 const user=checked(await client.auth.getUser()).user;
 const p=await readRow('player_profiles',uid),row=await readRow('player_saves',uid);await refreshPresets();
 let progression=null;try{progression=await readRow('player_progression',uid);}catch{}const data={exported_at:new Date().toISOString(),verified_progression:progression,account:{email:user.email,created_at:user.created_at,email_confirmed_at:user.email_confirmed_at,providers:(user.identities||[]).map(i=>i.provider)},profile:p,settings:cleanSettings(row?.settings),named_presets:presets,pending_settings:read(pendingKey(uid))?.settings||null};
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='pentemon-account.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Account export prepared.','success');
}
function onSettings(event){
 const paletteChange=event.target.name==='palette'&&event.type==='change';
 const preference=['theme','quality','reduce','effects-on','volume','volume-gameplay','volume-cinematics','volume-ui'].includes(event.target.id);
 if(restoring||(!paletteChange&&!preference))return;
 if(!uid||!cloudReady)return;
 dirty=true;clearTimeout(timer);const pending=capture();pending.solo=cloud?.solo||pending.solo;put(pendingKey(uid),{base:syncStamp,settings:pending});syncState('Waiting to sync');timer=setTimeout(()=>saveCloud(),750);
}
async function picture(file){
 if(!file||file.size>8*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPEG, PNG or WebP under 8 MB.');
 const image=await createImageBitmap(file);try{const c=document.createElement('canvas');c.width=c.height=96;const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,96,96);const side=Math.min(image.width,image.height);ctx.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,96,96);const value=safeAvatar(c.toDataURL('image/jpeg',.72));if(!value)throw Error('Picture too large.');return value;}finally{image.close();}
}
async function task(fn){if(busy)return;busy=true;setBusy(true);try{await fn();}catch(e){fail(e);}finally{busy=false;setBusy(false);}}
export function initAccount(){
 if(location.protocol!=='https:'||location.hostname!==BETA)return;
 $('account-entry').hidden=false;authScreen('options');initAdmin();
 $('account-open').onclick=()=>{selectTab('profile');authScreen(recovery?'recovery':'options');if(!$('account-dialog').open)$('account-dialog').showModal();if((!uid||!cloudReady)&&!recovery&&read(SESSION))task(openSession);};
 const close=()=>$('account-dialog').close();
 $('account-close').onclick=close;
 $('account-continue-guest').onclick=()=>{if(!profile&&(restoreState==='pending'||restoreState==='failed')){generation++;uid=null;accountUser=null;accountEmail='';displayCache=null;setProgressScope(null);setRestoreState('guest');status('');}close();};
 $('account-dialog').addEventListener('close',()=>{clearPasswords();stopCaptcha();captchaReady=false;});
 $('account-email-open').onclick=()=>{authScreen('signin');status('');};
 for(const [id,mode] of [['account-email-signin','signin'],['account-email-signup','signup'],['account-forgot','forgot'],['account-resend','resend']])$(id).onclick=()=>{authScreen(mode);status('');};
 $('account-auth-back').onclick=()=>{authScreen('options');status('');};
 $('account-captcha-retry').onclick=loadChallenge;
 $('account-auth-password').addEventListener('input',updateMeter);
 $('account-password-show').onclick=()=>{const field=$('account-auth-password'),show=field.type==='password';field.type=show?'text':'password';$('account-password-show').textContent=show?'Hide':'Show';$('account-password-show').setAttribute('aria-pressed',String(show));};
 $('account-email-form').onsubmit=e=>{e.preventDefault();task(emailAction);};
 $('account-change-password').onclick=()=>{if(!accountEmail){status('No email address is linked to this account.','error');return;}$('account-auth-email').value=accountEmail;authScreen('forgot');status('Request a secure reset link to change or add a password.');};
 $('account-change-email-form').onsubmit=e=>{e.preventDefault();task(async()=>{if(!uid)return;const email=$('account-new-email').value.trim();checked(await client.auth.updateUser({email},{emailRedirectTo:location.origin+'/'}));$('account-new-email').value='';status('Check your email addresses for confirmation links.','success');});};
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
  cacheDisplay();render();status('Profile saved.','success');
 });};
 $('account-avatar').onchange=(e)=>task(async()=>{const file=e.target.files?.[0];if(file){avatar=await picture(file);paintAvatar();status('Picture ready. Save your profile to keep it.');}});
 $('account-avatar-remove').onclick=()=>{avatar=null;$('account-avatar').value='';paintAvatar();status('Picture removed. Save your profile to keep this change.');};
 $('account-sync').onclick=()=>task(async()=>{await saveCloud(true);});
 $('account-presets-refresh').onclick=()=>task(refreshPresets);
 $('account-preset-form').onsubmit=e=>{e.preventDefault();task(savePreset);};
 $('account-export').onclick=()=>task(exportAccount);
 $('account-keep-local').onclick=()=>task(async()=>{if(!conflict)return;syncStamp=conflict.stamp;conflict=null;$('account-conflict').hidden=true;await saveCloud(true);});
 $('account-use-cloud').onclick=()=>task(async()=>{if(!conflict)return;cloud=conflict.remote;syncStamp=conflict.stamp;conflict=null;dirty=false;put(pendingKey(uid),null);$('account-conflict').hidden=true;applySettings(cloud);if(!inRoom()&&game.state.phase==='dice_roll')applySolo(cloud);syncState('Last synced: '+stampText(syncStamp));status('Cloud version restored.','success');});
 $('account-signout-others').onclick=()=>task(async()=>{if(!uid||!confirm('Sign out all other devices?'))return;checked(await client.auth.signOut({scope:'others'}));status('Other refresh sessions revoked.','success');});
 $('account-signout-all').onclick=()=>task(async()=>{if(!uid||!confirm('Sign out on all devices?'))return;if(dirty&&!await saveCloud())throw Error('Resolve pending cloud changes first.');await serial;checked(await client.auth.signOut({scope:'global'}));clearAccount();status('Refresh sessions revoked on all devices.','success');});
 $('account-load').onclick=()=>task(async()=>{if(!uid)return;const saved=await readRow('player_saves',uid);if(!saved)throw Error('No cloud save yet.');cloud=cleanSettings(saved.settings);applySolo(cloud);status('Saved solo setup loaded.','success');});
 $('account-signout').onclick=()=>task(async()=>{if(dirty&&!await saveCloud())throw Error('Cloud save failed. Retry before signing out.');await serial;checked(await client.auth.signOut({scope:'local'}));clearAccount();});
 $('account-delete').onclick=()=>task(async()=>{
  if(!uid||!confirm('Permanently delete your Pentémon account, profile and cloud saves? This cannot be undone.'))return;
  clearTimeout(timer);await serial;
  const session=checked(await client.auth.getSession()).session;if(!session)throw Error('Sign in again.');
  const res=await fetch(URL_BASE+'/functions/v1/pentemon-delete-account',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:'{}'});
  if(!res.ok||!(await res.json()).deleted)throw Error('Deletion failed. Sign in again and retry.');
  await client.auth.signOut({scope:'local'}).catch(()=>{});put(SESSION,null);put(pendingKey(uid),null);deleteLocalProgress(uid);clearAccount();status('Account deleted. Guest play remains available.','success');
 });
 for(const event of ['input','change','click'])document.addEventListener(event,onSettings);
 window.addEventListener('online',()=>{if(uid&&dirty&&!conflict)saveCloud(true);});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&dirty&&!busy)saveCloud();});
 const callback=new URLSearchParams(location.search);
 const hash=new URLSearchParams(location.hash.slice(1)),hasError=callback.has('error')||hash.has('error'),hasCallback=callback.has('code')||hasError;
 if(read(SESSION)||hasCallback){displayCache=cachedDisplay();setRestoreState('pending');task(async()=>{if(hasCallback)$('account-dialog').showModal();status('Checking your session…');if(hasError){history.replaceState(null,'',location.pathname);setRestoreState('failed');throw Error('The sign-in or email link could not be completed. Request a fresh link if needed.');}await openSession();});}
}

export async function roomAccountToken(){if(!uid||!client)return null;const session=checked(await client.auth.getSession()).session;return session?.access_token||null;}
