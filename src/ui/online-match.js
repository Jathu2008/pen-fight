import { PEN_TYPES } from '../data/pens.js';
import { surfaces } from '../data/desks.js';
const COLORS=['#6474e8','#e05a65','#22a58c','#d99b35','#a575db','#46a6da','#df75a6','#8ba749'];
export function initOnlineMatch(send){
  const $=id=>document.getElementById('rooms-'+id), canvas=$('arena'), ctx=canvas.getContext('2d');
  let room=null,self=null,connected=false,seq=-1,turnKey='',pending=false,anim=0,playing=false;
  const select=$('model'),tier=$('tier'),desk=$('desk'),diff=$('difficulty');
  for(const [id,p] of Object.entries(PEN_TYPES))select.add(new Option(p.name,id));
  for(const d of surfaces)desk.add(new Option(d.name,d.kind));
  const command=(type,extra={})=>send({type,...extra});
  $('select').onclick=()=>command('select',{model:select.value,tier:tier.value});
  $('settings-save').onclick=()=>command('settings',{difficulty:diff.value,desk:desk.value});
  $('ready').onclick=()=>command('ready',{ready:!room?.members.find(m=>m.id===self)?.ready});
  $('start').onclick=()=>command('start');
  $('rematch').onclick=()=>command('rematch');
  const value=id=>Number($(id).value), rad=()=>value('angle')*Math.PI/180;
  function own(){return room?.match?.pens.find(p=>p.player===room.match.turn&&p.ownerId===self);}
  function canAct(){return connected&&!pending&&!playing&&!!own()&&room.match.phase!=='over';}
  function mode(){return room?.match?.phase==='placement'?'place':$('action-mode').value;}
  function updateControls(){
    const m=room?.match;if(!m)return;
    const mine=canAct(), kind=mode();
    $('actions').hidden=!mine;
    $('action-mode').hidden=m.phase==='placement';
    $('position').hidden=kind==='flick';$('flick-controls').hidden=kind!=='flick';
    $('act').textContent=kind==='flick'?'Flick':kind==='place'?'Place pen':'Relocate';
    $('angle-out').textContent=value('angle')+'°';$('strength-out').textContent=value('strength')+'%';
  }
  function draw(frames=null){
    const m=room?.match;if(!m)return;
    const w=m.bounds.w,h=m.bounds.h, d=surfaces.find(x=>x.kind===m.settings.desk)||surfaces[0];
    const height=Math.round(800*h/w);if(canvas.width!==800)canvas.width=800;if(canvas.height!==height)canvas.height=height;ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    const grad=ctx.createLinearGradient(0,0,w,h);grad.addColorStop(0,d.light);grad.addColorStop(1,d.base);ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#ffffff90';ctx.lineWidth=4;ctx.strokeRect(2,2,w-4,h-4);
    function pen(p,pose,ghost=false){
      const [x,y,a,out]=pose;if(out||!p.placed&&!ghost)return;
      ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.globalAlpha=ghost?.5:1;
      ctx.lineCap='round';ctx.lineWidth=10;ctx.strokeStyle=COLORS[p.player-1];ctx.beginPath();ctx.moveTo(-67.5,0);ctx.lineTo(67.5,0);ctx.stroke();
      ctx.lineWidth=12;ctx.strokeStyle=p.tier==='mythic'?'#ffdf7c':p.tier==='epic'?'#e0ceff':'#303946';ctx.beginPath();ctx.moveTo(-65,0);ctx.lineTo(-38,0);ctx.stroke();ctx.restore();
      ctx.save();ctx.fillStyle='#121820';ctx.font='bold 23px sans-serif';ctx.textAlign='center';ctx.fillText(String(p.player),x,y-18);ctx.restore();
    }
    for(const p of m.pens)pen(p,frames?.[p.player-1]||[p.x,p.y,p.angle,p.eliminated]);
    if(canAct()){
      const p=own(),kind=mode();
      if(kind==='flick'){
        ctx.strokeStyle='#ffffff';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+Math.cos(rad())*value('strength')*2,p.y+Math.sin(rad())*value('strength')*2);ctx.stroke();
        ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(p.x+Math.cos(p.angle)*value('offset'),p.y+Math.sin(p.angle)*value('offset'),8,0,2*Math.PI);ctx.fill();
      }else pen(p,[value('x'),value('y'),rad(),0],true);
    }
  }
  function cancelAnimation(){cancelAnimationFrame(anim);playing=false;}
  function replay(last){
    cancelAnimation();const frames=last?.frames;if(!frames||frames.length<2)return draw();
    // The server sends a bounded, sampled replay; final coordinates always come from its snapshot.
    playing=true;updateControls();let i=0,start=null;
    const step=t=>{if(start===null)start=t;const target=Math.min(frames.length-1,Math.floor((t-start)/45));if(target!==i||i===0){i=target;draw(frames[i]);}
      if(i<frames.length-1)anim=requestAnimationFrame(step);else{playing=false;updateControls();draw();}};
    anim=requestAnimationFrame(step);
  }
  function refresh(r,id,online){
    const prior=room;room=r;self=id;connected=online;
    const m=r?.match, me=r?.members.find(q=>q.id===id),host=r?.hostId===id;
    $('setup').hidden=!!m;$('match').hidden=!m;$('host-settings').hidden=!host;
    $('start').hidden=!host;$('start').disabled=!online||r.members.length<2||r.members.some(q=>!q.online||!q.ready);
    $('ready').disabled=!online;$('ready').textContent=me?.ready?'Unready':'Ready';
    $('select').disabled=$('settings-save').disabled=!online;
    if(!prior||prior.code!==r.code||prior.match&&!m||prior.members.find(q=>q.id===id)?.model!==me?.model||prior.members.find(q=>q.id===id)?.tier!==me?.tier){select.value=me?.model||'normal';tier.value=me?.tier||'standard';}
    if(!prior||prior.settings?.difficulty!==r.settings?.difficulty||prior.settings?.desk!==r.settings?.desk){diff.value=r.settings?.difficulty||'medium';desk.value=r.settings?.desk||'rain';}
    if(!m){cancelAnimation();seq=-1;turnKey='';pending=false;return;}
    $('turn').textContent=m.phase==='over'?(m.winner?'Winner: '+m.pens.find(p=>p.player===m.winner)?.name:'Draw'):(m.phase==='placement'?'Placement':'Round '+m.round)+' · '+(m.pens.find(p=>p.player===m.turn)?.name||'');
    $('action-info').textContent=m.phase==='over'?'Match complete.':own()?'Your turn · choose a legal action (90-second limit).':'Waiting for the active player or CPU.';
    $('rematch').hidden=!(host&&m.phase==='over');$('rematch').disabled=!online;
    const list=$('seats');list.replaceChildren();
    for(const p of m.pens){const li=document.createElement('li');li.textContent=p.player+' · '+p.name+(p.ownerId&&!r.members.some(q=>q.id===p.ownerId)?' (CPU takeover)':'')+' · '+PEN_TYPES[p.model].name+(p.eliminated?' · Out':p.player===m.turn?' · Turn':'');li.style.borderLeft='4px solid '+COLORS[p.player-1];list.append(li);}
    if(m.seq!==seq||prior?.match?.id!==m.id){pending=false;const k=m.phase+':'+m.turn+':'+m.seq;
      if(k!==turnKey){turnKey=k;const p=own();$('x').max=m.bounds.w;$('y').max=m.bounds.h;$('x').value=Math.round(p?.placed?p.x:m.bounds.w/2);$('y').value=Math.round(p?.placed?p.y:m.bounds.h/2);$('angle').value=Math.round(((p?.angle||0)*180/Math.PI%360+360)%360);$('action-mode').value='flick';}
      const animate=prior?.match?.id===m.id&&seq>=0&&m.seq===seq+1&&m.last?.type==='flick'&&prior?.match?.bounds.w===m.bounds.w;seq=m.seq;
      if(animate)replay(m.last);else{cancelAnimation();draw();}
    }
    updateControls();if(!playing)draw();
  }
  for(const id of ['x','y','angle','strength','offset','action-mode'])$(id).oninput=()=>{updateControls();if(!playing)draw();};
  canvas.onclick=e=>{
    if(!canAct())return;const m=room.match,rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)*m.bounds.w/rect.width,y=(e.clientY-rect.top)*m.bounds.h/rect.height;
    if(mode()==='flick'){const p=own();$('angle').value=Math.round((Math.atan2(y-p.y,x-p.x)*180/Math.PI+360)%360);}
    else{$('x').value=Math.round(x);$('y').value=Math.round(y);}updateControls();draw();
  };
  $('act').onclick=()=>{
    if(!canAct())return;
    const kind=mode(),args=kind==='flick'?{angle:rad(),strength:value('strength'),offset:value('offset')}:{x:value('x'),y:value('y'),angle:rad()};
    if(command(kind,{matchId:room.match.id,seq:room.match.seq,...args})){pending=true;updateControls();}
  };
  return {refresh,offline(){connected=false;pending=false;cancelAnimation();updateControls();$('start').disabled=$('ready').disabled=$('select').disabled=$('settings-save').disabled=true;},error(){pending=false;updateControls();},reset(){cancelAnimation();room=null;seq=-1;pending=false;turnKey='';$('match').hidden=true;$('setup').hidden=false;}};
}
