import {roomAccountToken} from './account.js';
import {PEN_TYPES} from '../data/pens.js';
import {artifacts} from '../render/pen-artifacts.js';
import {paintPenShowcase} from '../render/pen-showcase.js';
import {teamMode} from '../game/modes.js';
import {applyRoomDelta} from '../network/delta.js';
import {unpackReplay} from '../network/replay-codec.js';
import { initOnlineMatch } from './online-match.js';
import { HANDSHAKE_MS, retryDelay, reconnectUntil, heartbeatDecision } from '../network/transport.js';
// Only the room lifecycle is separate. Both game modes use the shared arena.
const KEY="pf.privateRoom.v1", CODE=/^[A-HJ-NP-Z2-9]{6}$/, TOKEN=/^[a-f0-9]{64}$/;
export function initPrivateRooms(){
  const $=id=>document.getElementById(id), button=$("private-rooms"), dialog=$("rooms-dialog");
  if(!button||!dialog)return;
  const form=$("rooms-form"), lobby=$("rooms-lobby"), name=$("rooms-name"), code=$("rooms-code"), status=$("rooms-status");
  const create=$("rooms-create"), join=$("rooms-join"), watch=$("rooms-watch"), leave=$("rooms-leave"), copy=$("rooms-copy"), reconnect=$("rooms-reconnect");
  // The offline edition and legacy GitHub Pages do not have a room backend.
  if(!/^https?:$/.test(location.protocol)||location.hostname==="jathu2008.github.io"){
    button.disabled=true;button.querySelector("small").textContent="Internet version only";return;
  }
  const thumbnailCache=new Map();
  function thumbnail(member){const key=[member.model,member.tier||'standard'].join('/');let image=thumbnailCache.get(key);if(image){thumbnailCache.delete(key);thumbnailCache.set(key,image);return image;}image=document.createElement('canvas');image.width=156;image.height=42;paintPenShowcase(image.getContext('2d'),{spec:PEN_TYPES[member.model],tier:member.tier||'standard',colorAccent:'#b9a5f5',player:1},1,true);if(thumbnailCache.size>=16)thumbnailCache.delete(thumbnailCache.keys().next().value);thumbnailCache.set(key,image);return image;}
  let session=null,socket=null,retry=null,retries=0,busy=false,epoch=0,room=null,inMatch=false,closingForMatch=false,handshake=null,heartbeat=null,recoverUntil=0,lastMessage=0,lastPing=0,awaiting=false;
  const tell=value=>{status.textContent=value;status.dataset.state=/reconnect|connection lost/i.test(value)?'reconnect':/creating|joining/i.test(value)?'matchmaking':/connected/i.test(value)?'ready':'notice';const connection=$('rooms-connection');if(connection){connection.textContent=socket?.readyState===WebSocket.OPEN?'Connected':session?'Connecting / reconnecting':'Not connected';connection.dataset.connected=String(socket?.readyState===WebSocket.OPEN);}};
  function clearTransport(){clearTimeout(handshake);clearInterval(heartbeat);handshake=heartbeat=null;awaiting=false;}
  const onlineMatch=initOnlineMatch(cmd=>{if(socket?.readyState!==WebSocket.OPEN){tell("Reconnect before sending actions.");return false;}try{socket.send(JSON.stringify(cmd));return true;}catch{socket.close();return false;}},{
    onLeave:()=>leaveRoom(true),
    onReconnect:()=>{if(session&&(dialog.open||inMatch)&&socket?.readyState!==WebSocket.OPEN)connect();},
    onDisconnect:()=>{if(inMatch&&room?.match?.lab&&room.labAvailable)socket?.close(4000,'Lab simulated drop');},
    onLobby:show=>{
      inMatch=!show;
      if(!show&&dialog.open){closingForMatch=true;dialog.close();}
      else if(show&&!dialog.open)dialog.showModal();
    }
  });
  const setBusy=value=>{busy=value;form.setAttribute('aria-busy',String(value));create.disabled=join.disabled=watch.disabled=leave.disabled=value;};
  function stored(){
    try{
      let raw;try{raw=localStorage.getItem(KEY);}catch{}const s=JSON.parse(raw||sessionStorage.getItem(KEY)||"null");
      return s&&CODE.test(s.code)&&TOKEN.test(s.token)&&/^[a-f0-9]{32}$/.test(s.id)&&s.expiresAt>Date.now()?s:null;
    }catch{return null;}
  }
  function remember(s){for(const storage of ['localStorage','sessionStorage'])try{if(s)window[storage].setItem(KEY,JSON.stringify(s));else window[storage].removeItem(KEY);}catch{}}
  function stop(){clearTransport();onlineMatch.offline();clearTimeout(retry);retry=null;const old=socket;socket=null;if(old)try{old.close(1000,"Lobby closed");}catch{}}
  function reset(message="",show=true){thumbnailCache.clear();epoch++;stop();onlineMatch.reset();inMatch=false;session=null;room=null;recoverUntil=0;reconnect.hidden=true;remember(null);lobby.hidden=true;form.hidden=false;dialog.classList.remove('room-workspace');setBusy(false);tell(message);if(show&&!dialog.open)dialog.showModal();if(!show&&dialog.open)dialog.close();}
  function display(r){
    if(!session||r.code!==session.code||!Array.isArray(r.members)||!r.members.some(m=>m.id===session.id)){reset("Your room session ended.");return;}
    if(room&&r.revision<room.revision)return;
    if(session.expiresAt!==r.expiresAt&&Number.isFinite(r.expiresAt)){session={...session,expiresAt:r.expiresAt};remember(session);}
    room=r;
    // The lobby is hidden during a match; avoid rebuilding 8–12 DOM rows per action.
    if(r.match&&inMatch){onlineMatch.refresh(r,session.id,socket?.readyState===WebSocket.OPEN);return;}
    form.hidden=true;lobby.hidden=false;dialog.classList.add('room-workspace');$("rooms-current-code").textContent=r.code;
    const players=r.members.filter(m=>!m.spectator),spectators=r.members.filter(m=>m.spectator);
    $("rooms-count").textContent=players.length+" / "+r.capacity+" players · "+spectators.length+" watching";
    const readyCount=players.filter(m=>m.ready&&m.online).length;$("rooms-ready-count").textContent=readyCount+" ready";$("rooms-summary").textContent=(r.settings.fillCPU===false?0:Math.max(0,(r.settings.seats||8)-players.length))+" CPU seats";lobby.dataset.teamMode=String(teamMode(r.settings.mode));
    const me=r.members.find(m=>m.id===session.id);$("rooms-role").hidden=!!r.match||r.hostId===session.id;$("rooms-role").textContent=me.spectator?"Join as player":"Switch to spectator";
    $("rooms-role").disabled=socket?.readyState!==WebSocket.OPEN;
    $("rooms-expiry").textContent="Expires at "+new Date(r.expiresAt).toLocaleTimeString()+". Offline seats are held for up to 2 minutes.";
    const teamInfo=$('rooms-team-info');teamInfo.hidden=!teamMode(r.settings.mode);teamInfo.textContent='Teams of two · pairs assigned when the match starts. '+(r.settings.mode==='team-paired'?'Consecutive team turns.':'Randomized initiative for the match.');
    $('rooms-connection').textContent=socket?.readyState===WebSocket.OPEN?'Connected':'Reconnecting';$('rooms-connection').dataset.connected=String(socket?.readyState===WebSocket.OPEN);
    const list=$("rooms-members");list.replaceChildren();
    for(const member of r.members){
      const li=document.createElement("li"), label=document.createElement("span"), badge=document.createElement("small");
      label.textContent=member.name+(member.id===session.id?" (you)":"");
      badge.textContent=(member.id===r.hostId?"Host · ":"")+(member.online?(member.spectator?"Watching":member.ready?"Ready":"Not ready"):"Reconnecting");
      li.dataset.ready=String(!!member.ready);li.dataset.online=String(!!member.online);li.dataset.spectator=String(!!member.spectator);li.dataset.host=String(member.id===r.hostId);label.className="room-member-name";badge.className="room-member-status";const artifact=document.createElement('small');artifact.className='kinetic-room-artifact';artifact.textContent=member.spectator?'Spectator':(member.tier==='mythic'?artifacts[member.model]?.name:PEN_TYPES[member.model]?.name||'Pen')+' · '+(member.tier||'standard');label.append(artifact);if(!member.spectator&&PEN_TYPES[member.model]){const preview=document.createElement('canvas');preview.className='kinetic-room-model';preview.width=156;preview.height=42;preview.setAttribute('aria-hidden','true');preview.getContext('2d').drawImage(thumbnail(member),0,0);li.append(preview);}li.append(label,badge);
      if(!r.match&&r.hostId===session.id&&member.id!==session.id){
        const actions=document.createElement('div');actions.className='member-actions';
        for(const [type,title] of [['transfer-host','Make host'],['kick','Remove']]){
          if(type==='transfer-host'&&(member.spectator||!member.online))continue;
          const b=document.createElement('button');b.type='button';b.textContent=title;b.disabled=socket?.readyState!==WebSocket.OPEN;
          b.onclick=()=>{if(type==='kick'&&!window.confirm('Remove '+member.name+' from the room?'))return;if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type,target:member.id}));};actions.append(b);
        }li.append(actions);
      }list.append(li);
    }
    // Vacant CPU seats are explicitly provisional until the authoritative match starts.
    const cpuCount=r.settings.fillCPU===false?0:Math.max(0,(r.settings.seats||8)-players.length);
    for(let i=0;i<cpuCount;i++){const li=document.createElement('li'),label=document.createElement('span'),badge=document.createElement('small');li.dataset.cpu='true';label.className='room-member-name';label.textContent='CPU seat '+(i+1);badge.className='room-member-status';badge.textContent='Auto-fill on start';li.append(label,badge);list.append(li);}
    onlineMatch.refresh(r,session.id,socket?.readyState===WebSocket.OPEN);
  }
  function connect(){
    if(!session||(!dialog.open&&!inMatch))return;
    if(recoverUntil&&Date.now()>=recoverUntil){reset("Your reconnect window ended. Join again.");return;}
    stop();reconnect.hidden=false;const attempt=epoch, url=new URL("/api/rooms/"+session.code+"/socket",location.href);url.protocol=location.protocol==="https:"?"wss:":"ws:";
    let ws;try{ws=new WebSocket(url,["pentemon.rooms.v1","session."+session.token,"pentemon.delta.v1","pentemon.replay.v1"]);}catch{reset("Unable to open a room connection.");return;}
    socket=ws;tell("Connecting to room…");
    handshake=setTimeout(()=>{if(socket===ws)try{ws.close(4000,"Handshake timeout");}catch{}},HANDSHAKE_MS);
    ws.onopen=()=>{if(socket!==ws||epoch!==attempt)return;lastMessage=Date.now();lastPing=0;awaiting=false;heartbeat=setInterval(()=>{if(socket!==ws||document.hidden)return;const now=Date.now(),decision=heartbeatDecision(now,lastMessage,lastPing,awaiting);if(decision==="close"){ws.close(4000,"Heartbeat timeout");return;}if(decision==="ping"){lastPing=now;awaiting=true;try{ws.send(JSON.stringify({type:"ping",nonce:now}));}catch{ws.close();}}},5000);};
    ws.onmessage=e=>{
      if(socket!==ws||epoch!==attempt)return;
      try{const data=unpackReplay(JSON.parse(e.data));if(!data){onlineMatch.offline();ws.close(4000,'Invalid replay encoding');return;}lastMessage=Date.now();awaiting=false;if(data.type==="lobby"){clearTimeout(handshake);handshake=null;recoverUntil=0;retries=0;reconnect.hidden=true;display(data.room);if(session&&socket===ws){tell('Connected.');if(!lastPing){lastPing=Date.now();try{ws.send(JSON.stringify({type:'ping',nonce:lastPing}));}catch{ws.close();}}}}else if(data.type==="lobby-delta"){const next=applyRoomDelta(room,data);if(next)display(next);else{onlineMatch.offline();ws.close(4000,"Snapshot baseline lost");}}else if(data.type==="error"){tell(data.message);onlineMatch.error(data.message);}else if(data.type==="pong"){onlineMatch.pong(data.nonce);const ms=Date.now()-Number(data.nonce);if(Number.isFinite(ms)&&ms>=0&&ms<30000&&dialog.open&&socket===ws){const el=$("rooms-connection");el.textContent="Connected · "+Math.round(ms)+" ms";}}}catch(e){console.error("Room update failed",e);tell("Invalid lobby response. Resync if the match is open.");onlineMatch.renderError();}
    };
    ws.onclose=e=>{
      if(socket!==ws||epoch!==attempt)return;
      socket=null;clearTransport();onlineMatch.offline();
      if(e.code===4002&&e.reason==='Session replaced'){epoch++;onlineMatch.reset();inMatch=false;session=null;room=null;lobby.hidden=true;form.hidden=false;tell('Room resumed in another tab.');if(!dialog.open)dialog.showModal();return;}
      if(e.code===4001||e.code===4002||e.code===1008){reset("Room ended or session replaced. Join again.");return;}
      if(!dialog.open&&!inMatch)return;
      if(!session)return;
      const now=Date.now();if(!recoverUntil)recoverUntil=reconnectUntil(now,session.expiresAt);
      if(now>=recoverUntil){reset("Your reconnect window ended. Join again.");return;}
      reconnect.hidden=false;const delay=Math.min(retryDelay(retries++),recoverUntil-now);tell("Connection lost. Reconnecting…");retry=setTimeout(connect,delay);
    };
    ws.onerror=()=>{if(socket===ws)tell("Unable to connect. Retrying…");};
  }
  async function request(path,body,token){
    const account=token?null:await roomAccountToken();const response=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{}),...(account?{'X-Pentemon-Account':account}:{})},body:JSON.stringify(body),cache:"no-store",signal:AbortSignal.timeout(10000)});
    const data=await response.json().catch(()=>null);
    if(!response.ok||!data)throw Error(data?.message||"Private Rooms is unavailable on this deployment.");
    return data;
  }
  async function enter(mode){
    if(busy)return;
    const guest=name.value.trim().normalize("NFC"), selected=code.value.trim().toUpperCase();
    if(!guest||[...guest].length>24){tell("Enter a guest name of 1–24 characters.");name.focus();return;}
    if(mode!=="create"&&!CODE.test(selected)){tell("Enter a valid six-character room code.");code.focus();return;}
    setBusy(true);tell(mode==="create"?"Creating room…":"Joining room…");const attempt=++epoch;
    try{
      const data=await request(mode==="create"?"/api/rooms":"/api/rooms/"+selected+"/join",{name:guest,spectator:mode==="watch"});
      if(epoch!==attempt){if(data.code&&data.token)request("/api/rooms/"+data.code+"/leave",{},data.token).catch(()=>{});return;}
      if(!CODE.test(data.code)||!TOKEN.test(data.token)||!data.room)throw Error("Invalid server response.");
      session={code:data.code,token:data.token,id:data.id,expiresAt:data.room.expiresAt};remember(session);room=null;retries=0;display(data.room);connect();
    }catch(e){if(epoch===attempt)tell(e.message==="Failed to fetch"?"Unable to reach the room service.":e.message);}
    finally{if(epoch===attempt)setBusy(false);}
  }
  function open(){
    if(dialog.open)return;
    dialog.classList.remove('room-workspace');dialog.showModal();session=stored();room=null;retries=0;recoverUntil=0;
    if(session){form.hidden=true;lobby.hidden=false;onlineMatch.reset();connect();}
    else{form.hidden=false;lobby.hidden=true;setBusy(false);tell("");name.focus();}
  }
  button.addEventListener("click",open);
  $("rooms-close").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("close",()=>{if(closingForMatch){closingForMatch=false;return;}if(inMatch)return;epoch++;stop();onlineMatch.reset();setBusy(false);});
  dialog.addEventListener("keydown",e=>e.stopPropagation());
  form.addEventListener("submit",e=>{e.preventDefault();enter(e.submitter===create?"create":e.submitter===watch?"watch":"join");});
  code.addEventListener("input",()=>{code.value=code.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g,"");});
  async function leaveRoom(fromMatch=false){
    if(!session||busy)return;
    const old=session,attempt=++epoch;setBusy(true);stop();
    try{await request("/api/rooms/"+old.code+"/leave",{},old.token);if(epoch===attempt)reset("You left the room.",!fromMatch);}
    catch(e){if(epoch===attempt)reset("Disconnected. The server will release your seat automatically.",!fromMatch);}
  }
  leave.addEventListener("click",()=>leaveRoom(false));
  copy.addEventListener("click",async()=>{
    if(!session)return;const link=new URL(location.origin+"/");link.searchParams.set("room",session.code);
    try{await navigator.clipboard.writeText(link.href);tell("Invitation link copied.");copy.dataset.copied="true";copy.querySelector("span").textContent="Link copied";clearTimeout(copy._resetTimer);copy._resetTimer=setTimeout(()=>{delete copy.dataset.copied;copy.querySelector("span").textContent="Copy invitation link";},1800);}catch{tell(link.href);}
  });
  reconnect.onclick=()=>{if(session&&(dialog.open||inMatch))connect();};
  $("rooms-role").onclick=()=>{const me=room?.members.find(m=>m.id===session?.id);if(me&&socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({type:"role",spectator:!me.spectator}));};
  window.addEventListener("online",()=>{if(session&&(dialog.open||inMatch)&&socket?.readyState!==WebSocket.OPEN)connect();});
  document.addEventListener("visibilitychange",()=>{if(document.hidden||!session||(!dialog.open&&!inMatch))return;if(socket?.readyState===WebSocket.OPEN){if(Date.now()-lastPing<5000)return;lastPing=Date.now();awaiting=true;try{socket.send(JSON.stringify({type:"ping",nonce:lastPing}));}catch{socket.close();}}else connect();});
  const invite=new URLSearchParams(location.search).get("room")?.toUpperCase();
  if(invite&&CODE.test(invite)){code.value=invite;open();if(!session)tell("Enter your guest name and select Join as player or Watch match.");}
  else if(stored())open();
  return open;
}
