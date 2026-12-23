// Room controls are intentionally separate; the actual game is the shared original arena.
import { surfaces } from '../data/desks.js';
import { createRoomPenSelection } from './setup.js';
import { createNetworkController } from '../network/controller.js';
export function initOnlineMatch(send, callbacks){
 const $=id=>document.getElementById('rooms-'+id),selection=createRoomPenSelection();
 const controller=createNetworkController(send,callbacks);
 let room=null,self=null;
 for(const d of surfaces)$('desk').add(new Option(d.name,d.kind));
 $('select').onclick=()=>send({type:'select',...selection.value()});
 $('settings-save').onclick=()=>send({type:'settings',difficulty:$('difficulty').value,desk:$('desk').value,powered:$('powered').checked});
 $('ready').onclick=()=>send({type:'ready',ready:!room?.members.find(m=>m.id===self)?.ready});
 $('start').onclick=()=>send({type:'start'});
 function refresh(r,id,online){
  const prior=room;room=r;self=id;
  if(r.match){selection.restore();controller.apply(r,id,online);return;}
  controller.apply(r,id,online);callbacks.onLobby(true);
  const member=r.members.find(m=>m.id===id),host=r.hostId===id;
  selection.mount(member);
  $('setup').hidden=false;$('host-settings').hidden=!host;$('start').hidden=!host;
  $('start').disabled=!online||r.members.length<2||r.members.some(q=>!q.online||!q.ready);
  $('ready').disabled=!online;$('ready').textContent=member?.ready?'Unready':'Ready';
  $('select').disabled=$('settings-save').disabled=!online;
  if(!prior||prior.match||prior.settings?.difficulty!==r.settings?.difficulty||prior.settings?.desk!==r.settings?.desk||prior.settings?.powered!==r.settings?.powered){
    $('difficulty').value=r.settings?.difficulty||'medium';$('desk').value=r.settings?.desk||'rain';$('powered').checked=!!r.settings?.powered;
  }
 }
 return {refresh,offline(){controller.offline();$('start').disabled=$('ready').disabled=$('select').disabled=$('settings-save').disabled=true;},error(message){controller.error(message);},reset(){selection.restore();controller.reset();room=null;self=null;}};
}
