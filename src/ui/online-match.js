// Room controls are intentionally separate; the actual game is the shared original arena.
import { surfaces } from '../data/desks.js';
import { POWER_KEYS,POWER_META } from '../data/powers.js';
import { PEN_TYPES } from '../data/pens.js';
import { createRoomPenSelection } from './setup.js';
import { createNetworkController } from '../network/controller.js';
export function initOnlineMatch(send, callbacks){
 const $=id=>document.getElementById('rooms-'+id),selection=createRoomPenSelection();
 const lab=document.getElementById('network-lab-dialog'),labButton=document.getElementById('network-lab'),byId=id=>document.getElementById('lab-'+id);
 const controller=createNetworkController(send,{...callbacks,onDiagnostics:d=>{
  byId('diagnostics').textContent='Revision '+d.seq+' · digest '+(d.digest||'—')+' '+(d.digestOK?'OK':'MISMATCH')+' · RTT '+(d.rtt??'—')+' ms · payload '+(d.payloadBytes??'—')+' B · CPU recoveries '+(d.recoveries||0)+' / '+(d.actions||0)+' · action elapsed '+(d.elapsedMs??'—')+' ms'+(d.lastReason?' · '+d.lastReason:'');
 }});
 let room=null,self=null;
 for(const d of surfaces)$('desk').add(new Option(d.name,d.kind));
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
 $('settings-save').onclick=()=>send({type:'settings',difficulty:$('difficulty').value,desk:$('desk').value,powered:$('powered').checked});
 $('ready').onclick=()=>send({type:'ready',ready:!room?.members.find(m=>m.id===self)?.ready,...selection.value()});
 $('start').onclick=()=>send({type:'start'});
 function refresh(r,id,online){
  const prior=room;room=r;self=id;
  if(r.match){selection.restore();labButton.hidden=!(r.labAvailable&&r.match.lab&&r.hostId===id);if(r.match.lab){if(prior?.match?.id!==r.match.id){const p=r.match.pens.find(p=>p.player===1);byId('model').value=p.model;byId('power').value=p.assignedPower;byId('target-power').value=r.match.pens[1].assignedPower;}byId('manual').checked=!!r.match.lab.manual;byId('layout').value=r.match.lab.layout;const current=r.match.pens.find(p=>p.player===r.match.turn);byId('step').disabled=!!(current?.ownerId&&r.match.lab.controlSeat!==current.player)||!!r.match.reaction||r.match.phase==='over';}controller.apply(r,id,online);return;}
  labButton.hidden=true;if(lab.open)lab.close();
  controller.apply(r,id,online);callbacks.onLobby(true);
  const member=r.members.find(m=>m.id===id),host=r.hostId===id;
  const participants=r.members.filter(q=>!q.spectator);
  if(member?.spectator)selection.restore();else selection.mount(member);
  $('setup').hidden=!!member?.spectator;$('host-settings').hidden=!host;$('start').hidden=!host;
  $('start').disabled=!online||participants.length<2||participants.some(q=>!q.online||!q.ready);
  $('start-hint').textContent=participants.length<2?'Invite at least one more player.':participants.some(q=>!q.online)?'Waiting for disconnected players.':participants.some(q=>!q.ready)?'Waiting for all players to ready up.':'All players ready · '+(8-participants.length)+' CPUs fill the rest.';
  $('lab-start').hidden=!(r.labAvailable&&host&&r.members.length===1);$('lab-start').disabled=!online;
  $('ready').disabled=!online;$('ready').textContent=member?.ready?'Unready':'Ready';
  $('select').disabled=$('settings-save').disabled=!online;
  if(!prior||prior.match||prior.settings?.difficulty!==r.settings?.difficulty||prior.settings?.desk!==r.settings?.desk||prior.settings?.powered!==r.settings?.powered){
    $('difficulty').value=r.settings?.difficulty||'medium';$('desk').value=r.settings?.desk||'rain';$('powered').checked=!!r.settings?.powered;
  }
 }
 return {refresh,renderError(){controller.renderError();},pong(nonce){controller.pong(nonce);},offline(){controller.offline();$('start').disabled=$('ready').disabled=$('select').disabled=$('settings-save').disabled=true;$('role').disabled=true;},error(message){controller.error(message);},reset(){selection.restore();controller.reset();labButton.hidden=true;if(lab.open)lab.close();room=null;self=null;}};
}
