import { initOnlineMatch } from './online-match.js';
// Only the room lifecycle is separate. Both game modes use the shared arena.
const KEY="pf.privateRoom.v1", CODE=/^[A-HJ-NP-Z2-9]{6}$/, TOKEN=/^[a-f0-9]{64}$/;
export function initPrivateRooms(){
  const $=id=>document.getElementById(id), button=$("private-rooms"), dialog=$("rooms-dialog");
  if(!button||!dialog)return;
  const form=$("rooms-form"), lobby=$("rooms-lobby"), name=$("rooms-name"), code=$("rooms-code"), status=$("rooms-status");
  const create=$("rooms-create"), join=$("rooms-join"), leave=$("rooms-leave"), copy=$("rooms-copy");
  // The offline edition and legacy GitHub Pages do not have a room backend.
  if(!/^https?:$/.test(location.protocol)||location.hostname==="jathu2008.github.io"){
    button.disabled=true;button.querySelector("small").textContent="Internet version only";return;
  }
  let session=null,socket=null,retry=null,retries=0,busy=false,epoch=0,room=null,inMatch=false,closingForMatch=false;
  const tell=value=>{status.textContent=value;};
  const onlineMatch=initOnlineMatch(cmd=>{if(socket?.readyState!==WebSocket.OPEN){tell("Reconnect before sending actions.");return false;}socket.send(JSON.stringify(cmd));return true;},{
    onLeave:()=>leaveRoom(true),
    onDisconnect:()=>{if(inMatch&&room?.match?.lab&&room.labAvailable)socket?.close(4000,'Lab simulated drop');},
    onLobby:show=>{
      inMatch=!show;
      if(!show&&dialog.open){closingForMatch=true;dialog.close();}
      else if(show&&!dialog.open)dialog.showModal();
    }
  });
  const setBusy=value=>{busy=value;create.disabled=join.disabled=leave.disabled=value;};
  function stored(){
    try{
      const s=JSON.parse(sessionStorage.getItem(KEY)||"null");
      return s&&CODE.test(s.code)&&TOKEN.test(s.token)&&/^[a-f0-9]{32}$/.test(s.id)&&s.expiresAt>Date.now()?s:null;
    }catch{return null;}
  }
  function remember(s){try{if(s)sessionStorage.setItem(KEY,JSON.stringify(s));else sessionStorage.removeItem(KEY);}catch{}}
  function stop(){onlineMatch.offline();clearTimeout(retry);retry=null;const old=socket;socket=null;if(old)try{old.close(1000,"Lobby closed");}catch{}}
  function reset(message="",show=true){epoch++;stop();onlineMatch.reset();inMatch=false;session=null;room=null;remember(null);lobby.hidden=true;form.hidden=false;setBusy(false);tell(message);if(show&&!dialog.open)dialog.showModal();if(!show&&dialog.open)dialog.close();}
  function display(r){
    if(!session||r.code!==session.code||!Array.isArray(r.members)||!r.members.some(m=>m.id===session.id)){reset("Your room session ended.");return;}
    if(room&&r.revision<room.revision)return;
    room=r;form.hidden=true;lobby.hidden=false;$("rooms-current-code").textContent=r.code;
    $("rooms-count").textContent=r.members.length+" / "+r.capacity+" players";
    $("rooms-expiry").textContent="Expires at "+new Date(r.expiresAt).toLocaleTimeString()+". Offline seats are held for up to 2 minutes.";
    const list=$("rooms-members");list.replaceChildren();
    for(const member of r.members){
      const li=document.createElement("li"), label=document.createElement("span"), badge=document.createElement("small");
      label.textContent=member.name+(member.id===session.id?" (you)":"");
      badge.textContent=(member.id===r.hostId?"Host · ":"")+(member.online?(member.ready?"Ready":"Online"):"Connecting");
      li.append(label,badge);list.append(li);
    }
    onlineMatch.refresh(r,session.id,socket?.readyState===WebSocket.OPEN);
  }
  function connect(){
    if(!session||(!dialog.open&&!inMatch))return;
    stop();const attempt=epoch, url=new URL("/api/rooms/"+session.code+"/socket",location.href);url.protocol=location.protocol==="https:"?"wss:":"ws:";
    let ws;try{ws=new WebSocket(url,["pentemon.rooms.v1","session."+session.token]);}catch{reset("Unable to open a room connection.");return;}
    socket=ws;tell("Connecting to room…");
    ws.onopen=()=>{if(socket!==ws||epoch!==attempt)return;retries=0;tell("Connected. Invite your friends.");};
    ws.onmessage=e=>{
      if(socket!==ws||epoch!==attempt)return;
      try{const data=JSON.parse(e.data);if(data.type==="lobby"){display(data.room);tell("Connected.");}else if(data.type==="error"){tell(data.message);onlineMatch.error(data.message);}else if(data.type==="pong")onlineMatch.pong(data.nonce);}catch(e){console.error("Room update failed",e);tell("Invalid lobby response. Resync if the match is open.");onlineMatch.renderError();}
    };
    ws.onclose=e=>{
      if(socket!==ws||epoch!==attempt)return;
      socket=null;onlineMatch.offline();
      if(e.code===4001||e.code===4002||e.code===1008){reset("Room ended or session replaced. Join again.");return;}
      if(!dialog.open&&!inMatch)return;
      if(!session||Date.now()>=session.expiresAt||retries>=5){reset("Connection lost. Please join again.");return;}
      const delay=Math.min(10000,1000*2**retries++);tell("Connection lost. Reconnecting…");retry=setTimeout(connect,delay);
    };
    ws.onerror=()=>{if(socket===ws)tell("Unable to connect. Retrying…");};
  }
  async function request(path,body,token){
    const response=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(body),cache:"no-store",signal:AbortSignal.timeout(10000)});
    const data=await response.json().catch(()=>null);
    if(!response.ok||!data)throw Error(data?.message||"Private Rooms is unavailable on this deployment.");
    return data;
  }
  async function enter(mode){
    if(busy)return;
    const guest=name.value.trim().normalize("NFC"), selected=code.value.trim().toUpperCase();
    if(!guest||[...guest].length>24){tell("Enter a guest name of 1–24 characters.");name.focus();return;}
    if(mode==="join"&&!CODE.test(selected)){tell("Enter a valid six-character room code.");code.focus();return;}
    setBusy(true);tell(mode==="create"?"Creating room…":"Joining room…");const attempt=++epoch;
    try{
      const data=await request(mode==="create"?"/api/rooms":"/api/rooms/"+selected+"/join",{name:guest});
      if(epoch!==attempt){if(data.code&&data.token)request("/api/rooms/"+data.code+"/leave",{},data.token).catch(()=>{});return;}
      if(!CODE.test(data.code)||!TOKEN.test(data.token)||!data.room)throw Error("Invalid server response.");
      session={code:data.code,token:data.token,id:data.id,expiresAt:data.room.expiresAt};remember(session);room=null;retries=0;display(data.room);connect();
    }catch(e){if(epoch===attempt)tell(e.message==="Failed to fetch"?"Unable to reach the room service.":e.message);}
    finally{if(epoch===attempt)setBusy(false);}
  }
  function open(){
    if(dialog.open)return;
    dialog.showModal();session=stored();room=null;retries=0;
    if(session){form.hidden=true;lobby.hidden=false;onlineMatch.reset();connect();}
    else{form.hidden=false;lobby.hidden=true;setBusy(false);tell("");name.focus();}
  }
  button.addEventListener("click",open);
  $("rooms-close").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("close",()=>{if(closingForMatch){closingForMatch=false;return;}if(inMatch)return;epoch++;stop();onlineMatch.reset();setBusy(false);});
  dialog.addEventListener("keydown",e=>e.stopPropagation());
  form.addEventListener("submit",e=>{e.preventDefault();enter(e.submitter===create?"create":"join");});
  code.addEventListener("input",()=>{code.value=code.value.toUpperCase().replace(/[^A-Z2-9]/g,"");});
  async function leaveRoom(fromMatch=false){
    if(!session||busy)return;
    const old=session,attempt=++epoch;setBusy(true);stop();
    try{await request("/api/rooms/"+old.code+"/leave",{},old.token);if(epoch===attempt)reset("You left the room.",!fromMatch);}
    catch(e){if(epoch===attempt)reset("Disconnected. The server will release your seat automatically.",!fromMatch);}
  }
  leave.addEventListener("click",()=>leaveRoom(false));
  copy.addEventListener("click",async()=>{
    if(!session)return;const link=new URL(location.origin+"/");link.searchParams.set("room",session.code);
    try{await navigator.clipboard.writeText(link.href);tell("Invitation link copied.");}catch{tell(link.href);}
  });
  const invite=new URLSearchParams(location.search).get("room")?.toUpperCase();
  if(invite&&CODE.test(invite)){code.value=invite;open();if(!session)tell("Enter your guest name and select Join room.");}
  else if(stored())open();
}
