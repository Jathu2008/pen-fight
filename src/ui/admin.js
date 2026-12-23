import {PEN_TYPES} from '../data/pens.js';
import {POWER_KEYS,POWER_META} from '../data/powers.js';
import {POWER_CHALLENGES} from '../game/mastery-rules.js';
import {ADMIN_ACHIEVEMENTS} from '../data/admin-achievements.js';
import {playerLevel} from '../game/progression-rules.js';
import {importOwnerUnlocks} from './progression.js';
const $=id=>document.getElementById(id);
let session=null,selected=null,epoch=0,busy=false;
function el(tag,label,cls){const n=document.createElement(tag);if(label!==undefined)n.textContent=label;if(cls)n.className=cls;return n;}
function status(s){$('admin-status').textContent=s;}
async function request(body){
 const ctx=session;if(!ctx)throw Error('Sign in as the authorized owner.');
 const token=await ctx.token();if(!token||ctx!==session)throw Error('Sign in again.');
 const res=await fetch('/api/admin',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','X-Pentemon-Account':token},body:JSON.stringify(body)});
 const data=await res.json();if(ctx!==session)throw Error('Account changed.');
 if(!res.ok)throw Error(data?.message||'Admin request rejected.');return data;
}
export function clearAdminAccess(){
 epoch++;session=null;selected=null;busy=false;
 $('account-admin-open').hidden=true;
 const d=$('admin-dialog');if(d.open)d.close();
 $('admin-player').replaceChildren();$('admin-audit').replaceChildren();$('admin-search').value='';$('admin-reason').value='';status('');
 $('admin-editor').hidden=true;
}
export async function refreshAdminAccess(owner,token){
 clearAdminAccess();const ticket=epoch;session={owner,token};
 try{const result=await request({action:'status'});if(ticket!==epoch)return;if(result?.allowed!==true){clearAdminAccess();return;}$('account-admin-open').hidden=false;}
 catch{if(ticket===epoch)clearAdminAccess();}
}
function metric(root,label,value){const n=el('div',undefined,'compact-metric');n.append(el('strong',String(value)),el('small',label));root.append(n);}
function renderPlayer(){
 const root=$('admin-player');root.replaceChildren();$('admin-editor').hidden=!selected;if(!selected)return;
 const p=selected.progression||{},head=el('div',undefined,'admin-profile');head.append(el('h3',selected.display_name),el('p',selected.username?'@'+selected.username:'No username'),el('small','Player ID: '+selected.player_id));root.append(head);
 const m=el('div',undefined,'admin-metrics');metric(m,'Level',playerLevel(Number(p.xp)||0));metric(m,'XP',Number(p.xp)||0);metric(m,'Tokens',p.tokens??2);metric(m,'Pens mastered',Object.values(p.pens||{}).filter(x=>x>=10000).length+'/16');metric(m,'Powers mastered',Object.values(p.powers||{}).filter(x=>x>=5000).length+'/30');metric(m,'Achievements',Object.keys(p.achievements||{}).length+'/62');root.append(m);
 $('admin-local').hidden=selected.user_id!==session?.owner;
 configure();
}
function configure(){
 const action=$('admin-action').value,key=$('admin-key'),value=$('admin-value'),flag=$('admin-flag'),p=selected?.progression||{};
 key.replaceChildren();key.hidden=!['pen_xp','power_xp','achievement','signature'].includes(action);
 let keys=action==='pen_xp'?Object.entries(PEN_TYPES).map(([k,v])=>[k,v.name]):action==='achievement'?[...ADMIN_ACHIEVEMENTS,...POWER_KEYS.map(k=>['power-'+k,POWER_CHALLENGES[k].title])]:POWER_KEYS.map(k=>[k,POWER_META[k].name]);
 if(!key.hidden)for(const [k,label] of keys)key.add(new Option(label,k));
 if(action==='signature'&&p.signature)key.value=p.signature;
 value.hidden=!['xp','tokens','pen_xp','power_xp'].includes(action);flag.hidden=action!=='achievement';
 const update=()=>{const k=key.value;value.min=0;value.max=action==='tokens'?100:action==='pen_xp'?10000:action==='power_xp'?5000:1000000000;value.value=String(action==='xp'?p.xp||0:action==='tokens'?p.tokens??2:action==='pen_xp'?p.pens?.[k]||0:action==='power_xp'?p.powers?.[k]||0:0);flag.value=p.achievements?.[k]?'true':'false';};key.onchange=update;update();
 $('admin-action-hint').textContent=action==='grant_all'?'Maximize all current unlocks. Actual match statistics will not change.':action==='achievement'?'Changes this achievement flag only. Adjust tokens separately if necessary.':'Set the selected value. This does not fabricate match results.';
}
async function run(fn){if(busy||!session)return;const ctx=session;busy=true;const form=$('admin-editor');$('admin-find').disabled=$('admin-apply').disabled=$('admin-local').disabled=$('admin-audit-load').disabled=true;try{await fn();}catch(e){if(ctx===session)status(e.message||'Request failed.');}finally{if(ctx===session){busy=false;$('admin-find').disabled=$('admin-apply').disabled=$('admin-local').disabled=$('admin-audit-load').disabled=false;}}}
export function initAdmin(){
 $('account-admin-open').onclick=()=>{if(!session)return;$('account-dialog').close();$('admin-dialog').showModal();status('Search for a player by username or Player ID.');$('admin-search').focus();};
 $('admin-close').onclick=()=>$('admin-dialog').close();
 $('admin-dialog').addEventListener('close',()=>{selected=null;$('admin-player').replaceChildren();$('admin-editor').hidden=true;$('admin-audit').replaceChildren();$('admin-reason').value='';});
 $('admin-dialog').addEventListener('keydown',e=>e.stopPropagation());
 $('admin-search-form').onsubmit=e=>{e.preventDefault();run(async()=>{selected=null;renderPlayer();status('Searching…');selected=await request({action:'lookup',key:$('admin-search').value.trim()});renderPlayer();status(selected?'Player found. Changes are recorded in the private audit log.':'No matching player.');});};
 $('admin-action').onchange=configure;
 $('admin-editor').onsubmit=e=>{e.preventDefault();if(!selected)return;const action=$('admin-action').value,reason=$('admin-reason').value.trim(),target=selected.user_id;if(!reason){status('Enter a reason for the change.');return;}
 const body={action,target,reason};if(['pen_xp','power_xp','achievement'].includes(action))body.key=$('admin-key').value;if(action==='signature')body.value=$('admin-key').value;else if(action==='achievement')body.value=$('admin-flag').value==='true';else if(action!=='grant_all'){body.value=Number($('admin-value').value);if(!Number.isSafeInteger(body.value)||body.value<0||body.value>Number($('admin-value').max)){status('Enter a valid number.');return;}}
 if(!confirm('Apply '+action.replaceAll('_',' ')+' to '+(selected.username?'@'+selected.username:selected.display_name)+'?'))return;
 run(async()=>{selected=await request(body);renderPlayer();$('admin-reason').value='';status('Saved. The modification is audited.');});
 };
 $('admin-local').onclick=()=>{if(!selected||selected.user_id!==session?.owner)return;run(async()=>{const row=await request({action:'lookup',key:session.owner});if(!row?.progression||row.user_id!==session.owner)throw Error('No owner progression.');if(!importOwnerUnlocks(row.user_id,row.progression))throw Error('Local account changed.');status('Online unlocks copied to this browser’s local profile. Match statistics were preserved.');});};
 $('admin-audit-load').onclick=()=>run(async()=>{const rows=await request({action:'audit'}),root=$('admin-audit');root.replaceChildren();for(const r of rows||[]){const card=el('article',undefined,'progress-card');card.append(el('h3',r.action.replaceAll('_',' ')),el('p',r.reason),el('small',new Date(r.created_at).toLocaleString()+' · target '+r.target));root.append(card);}status('Showing the latest '+(rows?.length||0)+' administrative modifications.');});
}
