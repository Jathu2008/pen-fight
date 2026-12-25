// Room controls are intentionally separate; the actual game is the shared original arena.
import { surfaces } from '../data/desks.js';
import {modeLabel,validCount} from '../game/modes.js';
import { POWER_KEYS,POWER_META } from '../data/powers.js';
import { PEN_TYPES } from '../data/pens.js';
import { createRoomPenSelection } from './setup.js';
import { createNetworkController } from '../network/controller.js';
import { sfx } from '../audio.js';
export function initOnlineMatch(send, callbacks){
 const $=id=>document.getElementById('rooms-'+id),selection=createRoomPenSelection(()=>selectionChanged());
 const lab=document.getElementById('network-lab-dialog'),labButton=document.getElementById('network-lab'),byId=id=>document.getElementById('lab-'+id);
 const controller=createNetworkController(send,{...callbacks,onDiagnostics:d=>{
  byId('diagnostics').textContent='Revision '+d.seq+' · digest '+(d.digest||'—')+' '+(d.digestOK?'OK':'MISMATCH')+' · RTT '+(d.rtt??'—')+' ms · flick response '+(d.flickRTT??'—')+' ms · server command '+(d.commandElapsedMs??'—')+' ms · prediction offset '+(d.predictionError??'—')+' mm · payload '+(d.payloadBytes??'—')+' B · CPU recoveries '+(d.recoveries||0)+' / '+(d.actions||0)+' · action elapsed '+(d.elapsedMs??'—')+' ms'+(d.lastReason?' · '+d.lastReason:'');
 }});
 let room=null,self=null,connected=false,unreadySent=false;
 function selectionChanged(){if(!room||room.match)return;const me=room.members.find(m=>m.id===self);if(me?.ready&&connected&&!unreadySent){unreadySent=send({type:'ready',ready:false});}updateLobbyControls();}
 function settingsDirty(){return !!room&&($('mode').value!==(room.settings.mode||'classic')||$('difficulty').value!==room.settings.difficulty||$('desk').value!==room.settings.desk||$('powered').checked!==(room.settings.powered!==false)||$('traits').checked!==(room.settings.traits!==false)||Number($('seats').value)!==(room.settings.seats||8)||$('fill-cpu').checked!==(room.settings.fillCPU!==false));}
 function updateLobbyControls(){if(!room||room.match)return;const member=room.members.find(m=>m.id===self),host=room.hostId===self,participants=room.members.filter(q=>!q.spectator),dirty=host&&settingsDirty(),pickDirty=!!member&&!member.spectator&&['model','tier','power'].some(k=>selection.value()[k]!==member[k]);
  const rules=room.settings,valid=validCount(rules.mode||'classic',rules.fillCPU===false?participants.length:rules.seats||8);
  $('start').disabled=!connected||dirty||pickDirty||!valid||participants.length<2||participants.some(q=>!q.online||!q.ready);
  $('ready').disabled=!connected||dirty;$('ready').textContent=member?.ready&&!pickDirty?'Unready':'Ready';
  $('start-hint').textContent=dirty?'Apply match settings before readying or starting.':pickDirty?'Ready saves your current pen and power.':participants.length<2?'Invite at least one more player.':!valid?'Adjust player count or enable CPU fillers.':participants.some(q=>!q.online)?'Waiting for disconnected players.':participants.some(q=>!q.ready)?'Waiting for all players to ready up.':'All players ready · '+(room.settings.fillCPU===false?0:Math.max(0,(room.settings.seats||8)-participants.length))+' CPUs fill the rest.';
  $('mode-note').textContent=modeLabel(room.settings.mode)+' · '+(room.settings.powered!==false?'Powers on':'Powers off')+' · '+(room.settings.traits!==false?'Traits on':'Traits off')+' · Unlock in Round 2';
 }
 function modeControls(){const mode=$('mode').value,participants=room?.members.filter(q=>!q.spectator).length||0,select=$('seats');for(const o of select.options)o.disabled=Number(o.value)<participants||!validCount(mode,Number(o.value));if(select.selectedOptions[0]?.disabled){const valid=[...select.options].find(o=>!o.disabled);if(valid)select.value=valid.value;}$('capacity-note').textContent=mode.startsWith('team-')?'Team Battle: 4, 6, 8, 10 or 12 pens.':mode==='chaos'?'Chaos: 6–8 pens.':'Battle Royale: 2–8 pens. Select Team Battle for 12 pens.';if(mode==='chaos')$('powered').checked=true;$('powered').disabled=mode==='chaos';updateLobbyControls();}
 for(const id of ['mode','difficulty','desk','powered','traits','seats','fill-cpu'])$(id).addEventListener('change',modeControls);
 for(const d of surfaces)$('desk').add(new Option(d.name+' · μ '+d.mu.toFixed(3).replace(/0$/,''),d.kind));
 for(const key of POWER_KEYS){for(const id of ['power','target-power','edit-power'])byId(id).add(new Option(POWER_META[key].name,key));}
 for(const [key,spec] of Object.entries(PEN_TYPES)){byId('model').add(new Option(spec.name,key));byId('edit-model').add(new Option(spec.name,key));}
 for(let i=1;i<=8;i++)byId('seat').add(new Option('Pen '+i,String(i)));
 $('lab-start').onclick=()=>send({type:'lab-start',...selection.value(),targetPower:'freezer',layout:'cluster',manual:true});
 labButton.onclick=()=>{if(room?.match?.lab){loadEdit();lab.showModal();}};
 byId('close').onclick=()=>lab.close();
 byId('seat').onchange=loadEdit;
 function loadEdit(){const p=room?.match?.pens.find(p=>p.player===Number(byId('seat').value));if(!p)return;
  byId('edit-model').value=p.model;byId('edit-power').value=p.assignedPower||'freezer';byId('x').value=p.x??0;byId('y').value=p.y??0;byId('angle').value=Math.round((p.angle||0)*180/Math.PI);}
 const action=(type,args={},close=true)=>{if(controller.labCommand(type,args)&&close)lab.close();};
 byId('reset').onclick=()=>action('lab-reset',{model:byId('model').value,power:byId('power').value,targetPower:byId('target-power').value,layout:byId('layout').value,manual:byId('manual').checked});
 byId('edit').onclick=()=>action('lab-edit',{seat:Number(byId('seat').value),model:byId('edit-model').value,power:byId('edit-power').value,x:Number(byId('x').value),y:Number(byId('y').value),angle:Number(byId('angle').value)*Math.PI/180});
 byId('turn').onclick=()=>action('lab-turn',{seat:Number(byId('seat').value)});
 byId('manual').onchange=()=>action('lab-manual',{manual:byId('manual').checked},false);
 byId('step').onclick=()=>action('lab-step');
 byId('cataclysm').onclick=()=>action('lab-cataclysm');
 byId('sync').onclick=()=>controller.sync();
 byId('disconnect').onclick=()=>{lab.close();callbacks.onDisconnect?.();};
 byId('end').onclick=()=>action('lab-end');
 lab.addEventListener('keydown',e=>e.stopPropagation());
 $('select').onclick=()=>send({type:'select',...selection.value()});
 $('settings-save').onclick=()=>send({type:'settings',mode:$('mode').value,difficulty:$('difficulty').value,desk:$('desk').value,powered:$('powered').checked,traits:$('traits').checked,seats:Number($('seats').value),fillCPU:$('fill-cpu').checked});
 $('ready').onclick=()=>{const member=room?.members.find(m=>m.id===self),value=selection.value(),dirty=member&&['model','tier','power'].some(k=>value[k]!==member[k]);if(member&&connected)send({type:'ready',ready:dirty||!member.ready,...value});};
 $('start').onclick=()=>send({type:'start'});
 function refresh(r,id,online){
  const prior=room;room=r;self=id;connected=online;if(!r.members.find(m=>m.id===id)?.ready)unreadySent=false;
  if(r.match){document.body.dataset.sessionKind=r.match.lab?'lab':'competitive';selection.restore();labButton.hidden=!(r.labAvailable&&r.match.lab&&r.hostId===id);if(r.match.lab){if(prior?.match?.id!==r.match.id){const p=r.match.pens.find(p=>p.player===1);byId('model').value=p.model;byId('power').value=p.assignedPower;byId('target-power').value=r.match.pens[1].assignedPower;}byId('manual').checked=!!r.match.lab.manual;byId('layout').value=r.match.lab.layout;const current=r.match.pens.find(p=>p.player===r.match.turn);byId('step').disabled=!!(current?.ownerId&&r.match.lab.controlSeat!==current.player)||!!r.match.reaction||r.match.phase==='over';}controller.apply(r,id,online);return;}
  delete document.body.dataset.sessionKind;labButton.hidden=true;if(lab.open)lab.close();
  controller.apply(r,id,online);callbacks.onLobby(true);
  const member=r.members.find(m=>m.id===id),host=r.hostId===id;
  const participants=r.members.filter(q=>!q.spectator);
  if(member?.spectator)selection.restore();else selection.mount(member,r.settings?.mode||'classic');
  $('setup').hidden=!!member?.spectator;$('host-settings').hidden=!host;$('start').hidden=!host;
  $('start').disabled=!online||participants.length<2||participants.some(q=>!q.online||!q.ready);
  $('start-hint').textContent=participants.length<2?'Invite at least one more player.':participants.some(q=>!q.online)?'Waiting for disconnected players.':participants.some(q=>!q.ready)?'Waiting for all players to ready up.':'All players ready · '+(r.settings.fillCPU===false?0:Math.max(0,(r.settings.seats||8)-participants.length))+' CPUs fill the rest.';
  $('lab-start').hidden=!(r.labAvailable&&host&&r.members.length===1);$('lab-start').disabled=!online;
  $('ready').disabled=!online;$('ready').textContent=member?.ready?'Unready':'Ready';
  $('select').disabled=$('settings-save').disabled=!online;
  if(!prior||prior.match||prior.settings?.mode!==r.settings?.mode||prior.settings?.difficulty!==r.settings?.difficulty||prior.settings?.desk!==r.settings?.desk||prior.settings?.powered!==r.settings?.powered||prior.settings?.traits!==r.settings?.traits||prior.settings?.seats!==r.settings?.seats||prior.settings?.fillCPU!==r.settings?.fillCPU){
    $('mode').value=r.settings?.mode||'classic';$('difficulty').value=r.settings?.difficulty||'medium';$('desk').value=r.settings?.desk||'rain';$('powered').checked=r.settings?.powered!==false;$('traits').checked=r.settings?.traits!==false;$('seats').value=String(r.settings?.seats||8);$('fill-cpu').checked=r.settings?.fillCPU!==false;
  }
  if(!prior||prior.match){sfx.init();sfx.warmPowers(POWER_KEYS);}
  modeControls();
 }
 return {refresh,renderError(){controller.renderError();},pong(nonce){controller.pong(nonce);},offline(){connected=false;unreadySent=false;controller.offline();$('start').disabled=$('ready').disabled=$('select').disabled=$('settings-save').disabled=true;$('role').disabled=true;},error(message){controller.error(message);},reset(){connected=false;unreadySent=false;selection.restore();controller.reset();labButton.hidden=true;if(lab.open)lab.close();room=null;self=null;}};
}
