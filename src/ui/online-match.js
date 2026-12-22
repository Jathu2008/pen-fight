import { POWER_META, POWER_KEYS, radial } from '../data/powers.js';
import { model } from '../render/models.js';
import { drawDesk } from '../render/desk.js';
import { cutIn, sceneMs, scenes } from '../render/cinematic.js';
import { drawCast } from '../render/effects.js';
import { flourish } from '../render/mythic.js';
import { sfx } from '../audio.js';
import { game,view } from '../runtime.js';
import { PLAYER_COLORS } from '../data/players.js';
import { PEN_TYPES } from '../data/pens.js';
import { surfaces } from '../data/desks.js';
const COLORS=['#6474e8','#e05a65','#22a58c','#d99b35','#a575db','#46a6da','#df75a6','#8ba749'];
export function initOnlineMatch(send){
  const $=id=>document.getElementById('rooms-'+id), canvas=$('arena'), ctx=canvas.getContext('2d');
  let room=null,self=null,connected=false,seq=-1,turnKey='',pending=false,anim=0,playing=false,drag=null,texture=null,textureKey='',fxStart=0,fxList=[],effectAnim=0,reactionPoint=null,reactionKey=null,fxInterrupted=false,reactionTimer=null,clockOffset=0;
  const select=$('model'),tier=$('tier'),desk=$('desk'),diff=$('difficulty');
  for(const [id,p] of Object.entries(PEN_TYPES))select.add(new Option(p.name,id));
  for(const k of POWER_KEYS)$('power').add(new Option(POWER_META[k].name,k));
  for(const d of surfaces)desk.add(new Option(d.name,d.kind));
  const command=(type,extra={})=>send({type,...extra});
  $('select').onclick=()=>command('select',{model:select.value,tier:tier.value,power:$('power').value});
  $('settings-save').onclick=()=>command('settings',{difficulty:diff.value,desk:desk.value,powered:$('powered').checked});
  $('ready').onclick=()=>command('ready',{ready:!room?.members.find(m=>m.id===self)?.ready});
  $('start').onclick=()=>command('start');
  $('rematch').onclick=()=>command('rematch');
  const value=id=>Number($(id).value), rad=()=>value('angle')*Math.PI/180;
  function owner(){return room?.match?.pens.find(p=>p.player===room.match.turn&&p.ownerId===self);}
  function own(){return owner()?room.match.pens.find(p=>p.player===(room.match.active||room.match.turn)):null;}
  function canAct(){return connected&&!pending&&!playing&&!!own()&&['aim','placement','returning'].includes(room.match.phase);}
  function mode(){return room?.match?.phase==='placement'?'place':room?.match?.phase==='returning'?'return':$('action-mode').value;}
  function updateControls(){
    const m=room?.match;if(!m)return;
    const mine=canAct(), p=own();
    const selectMode=$('action-mode');
    selectMode.querySelector('[value=hold]').hidden=!p?.infinity;selectMode.querySelector('[value=bind]').hidden=!m.canBind;
    selectMode.querySelector('[value=flick]').disabled=!!p?.infinity;
    selectMode.querySelector('[value=relocate]').disabled=!!(m.active&&m.active!==m.turn||p?.penalty||p?.deathPenalty||p?.rebirthDebuff||p?.badLuck);
    if(selectMode.selectedOptions[0]?.disabled||selectMode.selectedOptions[0]?.hidden)selectMode.value=p?.infinity?'hold':'flick';
    const kind=mode();
    $('actions').hidden=!mine;
    $('action-mode').hidden=m.phase!=='aim';
    $('position').hidden=!['place','return','relocate'].includes(kind);$('flick-controls').hidden=kind!=='flick';
    $('angle').hidden=['hold','bind'].includes(kind);$('strength').max=Math.max(1,Math.round((m.limit??1)*100));if(value('strength')>Number($('strength').max))$('strength').value=$('strength').max;
    $('offset').min=-(p?.capless?64:70);$('offset').max=p?.capless?64:70;
    $('cast-panel').hidden=!(mine&&m.phase==='aim'&&m.inventory?.length);
    $('act').textContent=kind==='flick'?'Flick':kind==='place'?'Place pen':kind==='return'?'Return to desk':kind==='hold'?'Hold position':kind==='bind'?'Bind soul':'Relocate';
    $('angle-out').textContent=value('angle')+'°';$('strength-out').textContent=value('strength')+'%';
  }
  function draw(frames=null){
    const m=room?.match;if(!m)return;
    const w=m.bounds.w,h=m.bounds.h, d=surfaces.find(x=>x.kind===m.settings.desk)||surfaces[0];
    const height=Math.round(800*h/w);if(canvas.width!==800)canvas.width=800;if(canvas.height!==height)canvas.height=height;ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    const tk=m.id+':'+d.kind+':'+w+':'+h+':'+view.economy;
    if(tk!==textureKey){
      texture=document.createElement('canvas');texture.width=800;texture.height=height;const tc=texture.getContext('2d');
      tc.scale(800/w,height/h);
      const oldState=game.state,old={ctx:view.ctx,DESK_W:view.DESK_W,DESK_H:view.DESK_H};
      try{game.state={surface:{...d,seed:parseInt(m.id,16)||1}};Object.assign(view,{ctx:tc,DESK_W:w,DESK_H:h});drawDesk();}
      finally{game.state=oldState;Object.assign(view,old);}
      textureKey=tk;
    }
    ctx.drawImage(texture,0,0,w,h);
    ctx.strokeStyle='#ffffff90';ctx.lineWidth=4;ctx.strokeRect(2,2,w-4,h-4);
    function pen(p,pose,ghost=false){
      const [x,y,a,out]=pose;if(out||(!ghost&&(!p.placed||p.invisibleTurns))||!Number.isFinite(x)||!Number.isFinite(y))return;
      ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.globalAlpha=ghost?.5:1;
      const spec=PEN_TYPES[p.model], c=PLAYER_COLORS[p.player];
      ctx.shadowColor='#18202c70';ctx.shadowBlur=4;ctx.shadowOffsetY=3;
      model({...p,spec,colorPrimary:c.primary,colorAccent:c.accent,colorDark:c.dark},spec.length-(p.capless?spec.loss:0),spec.width,ctx);
      ctx.shadowBlur=0;ctx.shadowOffsetY=0;
      if(p.tier==='mythic'&&fxStart&&m.last?.seat===p.player&&!view.reduced)flourish(ctx,spec.index,Math.min(1,(performance.now()-fxStart)/1300),m.phase==='over'&&m.winner===p.player);
      ctx.restore();
      ctx.save();ctx.fillStyle='#121820';ctx.font='bold 23px sans-serif';ctx.textAlign='center';ctx.fillText(String(p.player),x,y-18);ctx.restore();
    }
    for(const p of m.pens)pen(p,frames?.[p.player-1]||[p.x,p.y,p.angle,p.eliminated]);
    if(canAct()){
      const p=own(),kind=mode();
      if(kind==='flick'){
        ctx.strokeStyle='#ffffff';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+Math.cos(rad())*value('strength')*2,p.y+Math.sin(rad())*value('strength')*2);ctx.stroke();
        ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(p.x+Math.cos(p.angle)*value('offset'),p.y+Math.sin(p.angle)*value('offset'),8,0,2*Math.PI);ctx.fill();
      }else if(['place','relocate','return'].includes(kind))pen(p,[value('x'),value('y'),rad(),0],true);
    }
    if(m.reaction?.kind==='melter'){
      ctx.save();ctx.fillStyle='#f44a2860';ctx.strokeStyle='#ff743c';ctx.lineWidth=3;
      for(const pool of m.reaction.targets){ctx.beginPath();ctx.arc(pool.x,pool.y,pool.r,0,Math.PI*2);ctx.fill();ctx.stroke();}
      if(reactionPoint){ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(reactionPoint.x,reactionPoint.y,10,0,Math.PI*2);ctx.fill();}ctx.restore();
    }
    if(fxStart){
      const elapsed=performance.now()-fxStart,t=elapsed/sceneMs;
      if(t<1){for(const event of fxList)drawCast(ctx,event,t,800/w,false,view.reduced);
        const sequence=[...new Map(fxList.filter(f=>!f.to&&scenes[f.key]).map(f=>[f.key,f])).values()];const event=sequence[Math.min(sequence.length-1,Math.floor(t*sequence.length))];if(event&&!view.reduced&&!m.reaction&&!drag&&!playing&&!fxInterrupted){
          ctx.save();ctx.setTransform(1,0,0,1,0,0);cutIn(ctx,event.key,(elapsed*sequence.length)%sceneMs,800,height,view.economy,event.heads??event.stolen,false,event.weak);ctx.restore();
        }
      }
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
    const prior=room;room=r;self=id;connected=online;if(Number.isFinite(r.serverTime))clockOffset=r.serverTime-Date.now();
    const m=r?.match, me=r?.members.find(q=>q.id===id),host=r?.hostId===id;
    $('setup').hidden=!!m;$('match').hidden=!m;$('host-settings').hidden=!host;
    $('start').hidden=!host;$('start').disabled=!online||r.members.length<2||r.members.some(q=>!q.online||!q.ready);
    $('ready').disabled=!online;$('ready').textContent=me?.ready?'Unready':'Ready';
    $('select').disabled=$('settings-save').disabled=!online;
    if(!prior||prior.code!==r.code||prior.match&&!m||prior.members.find(q=>q.id===id)?.model!==me?.model||prior.members.find(q=>q.id===id)?.tier!==me?.tier||prior.members.find(q=>q.id===id)?.power!==me?.power){select.value=me?.model||'normal';tier.value=me?.tier||'standard';$('power').value=me?.power||'random';}
    if(!prior||prior.settings?.difficulty!==r.settings?.difficulty||prior.settings?.desk!==r.settings?.desk||prior.settings?.powered!==r.settings?.powered){diff.value=r.settings?.difficulty||'medium';desk.value=r.settings?.desk||'rain';$('powered').checked=!!r.settings?.powered;}
    if(!m){cancelAnimation();cancelAnimationFrame(effectAnim);seq=-1;turnKey='';pending=false;return;}
    $('turn').textContent=m.phase==='over'?(m.winner?'Winner: '+m.pens.find(p=>p.player===m.winner)?.name:'Draw'):(m.phase==='placement'?'Placement':'Round '+m.round)+' · '+(m.pens.find(p=>p.player===m.turn)?.name||'');
    $('action-info').textContent=m.phase==='over'?(m.fault||'Match complete.'):own()?'Your turn · choose a legal action (90-second limit).':'Waiting for the active player or CPU.';
    $('rematch').hidden=!(host&&m.phase==='over');$('rematch').disabled=!online;
    const list=$('seats');list.replaceChildren();
    for(const p of m.pens){const li=document.createElement('li');li.textContent=p.player+' · '+p.name+(p.ownerId&&!r.members.some(q=>q.id===p.ownerId)?' (CPU takeover)':'')+' · '+PEN_TYPES[p.model].name+(p.eliminated?' · Out':p.player===m.turn?' · Turn':'')+(p.assignedPower?' · '+POWER_META[p.assignedPower]?.name:'')+statusText(p);li.style.borderLeft='4px solid '+COLORS[p.player-1];list.append(li);}
    if(m.seq!==seq||prior?.match?.id!==m.id){pending=false;drag=null;const k=m.phase+':'+m.turn+':'+m.seq;
      if(k!==turnKey){turnKey=k;const p=own();$('x').max=m.bounds.w;$('y').max=m.bounds.h;$('x').value=Math.round(p?.placed&&p.x!=null?p.x:m.bounds.w/2);$('y').value=Math.round(p?.placed&&p.y!=null?p.y:m.bounds.h/2);$('angle').value=Math.round(((p?.angle||0)*180/Math.PI%360+360)%360);$('action-mode').value='flick';}
      const animate=prior?.match?.id===m.id&&seq>=0&&m.seq===seq+1&&m.last?.frames?.length>1&&prior?.match?.bounds.w===m.bounds.w;seq=m.seq;
      if(animate)replay(m.last);else{cancelAnimation();draw();}
      if(prior?.match?.id===m.id)present(m.last,m.phase==='over'&&prior?.match?.phase!=='over');
      refreshPower();
    }
    refreshReaction();updateControls();if(!playing)draw();
  }
  for(const id of ['x','y','angle','strength','offset','action-mode'])$(id).oninput=()=>{fxInterrupted=true;updateControls();if(!playing)draw();};
  function statusText(p){
    return Object.entries({shieldRounds:'Shield',thunderRounds:'Thunder',sleepRounds:'Sleep',silence:'Silence',anchored:'Anchor',penalty:'Penalty',deathPenalty:'Death Penalty',rebirthDebuff:'Rebirth Debuff',invisibleTurns:'Away',freezerShotsLeft:'Extra moves'}).filter(([k])=>p[k]).map(([k,label])=>' · '+label+' '+p[k]).join('')+(p.capless?' · Uncapped':'')+(p.paralyzed?' · Paralyzed':'')+(p.spirit?' · Spirit':'')+(p.enraged?' · Enraged':'')+(p.traitSuppression?' · Trait suppressed':'');
  }
  function present(last,won){
    cancelAnimationFrame(effectAnim);fxList=last?.fx||[];fxStart=performance.now();fxInterrupted=false;
    try{if(last?.type==='flick')sfx.playFlick(.7);for(const e of fxList.filter(f=>!f.to).slice(0,3))sfx.playPower(e.key==='block'?'shield':e.key,e.heads??e.stolen);if(won)sfx.playWin();}catch{}
    if(fxList.length||last?.type==='place'||won){const tick=()=>{if(!room?.match)return;if(!playing)draw();if(performance.now()-fxStart<sceneMs)effectAnim=requestAnimationFrame(tick);};effectAnim=requestAnimationFrame(tick);}
  }
  function submit(type,extra={}){
    if(!connected||pending)return;
    fxInterrupted=true;
    if(command(type,{matchId:room.match.id,seq:room.match.seq,...extra})){pending=true;updateControls();$('react').disabled=true;}
  }
  function refreshPower(){
    const m=room?.match;if(!m)return;
    const previous=$('cast-slot').value;$('cast-slot').replaceChildren();
    for(const p of m.inventory||[])$('cast-slot').add(new Option(POWER_META[p.key].name+(p.weak?' (weakened)':''),p.slot));
    if([...$('cast-slot').options].some(o=>o.value===previous))$('cast-slot').value=previous;
    configureCast();
  }
  function spell(){return room?.match?.inventory?.find(p=>p.slot===value('cast-slot'));}
  function configureCast(){
    const p=spell(),m=room?.match;if(!p||!m)return;
    $('cast-desc').textContent=POWER_META[p.key].desc;
    $('area-label').hidden=!(p.target==='area'||p.target==='choice'&&!p.weak&&radial.includes(p.key));
    $('cast-area').checked=p.target==='area';$('cast-area').disabled=p.target==='area';
    $('targets').replaceChildren();
    if(['one','choice'].includes(p.target))for(const id of p.eligible){const q=m.pens.find(x=>x.player===id),label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.value=id;label.append(input,document.createTextNode(' '+q.name+' ('+id+')'));$('targets').append(label);}
    $('moves').hidden=!['point','placement'].includes(p.target);$('second-move').hidden=p.target!=='placement'||p.weak;
    for(const id of ['move-id','move-id2']){$(id).replaceChildren();for(const q of m.pens.filter(q=>!q.eliminated&&!q.invisibleTurns))$(id).add(new Option(q.name,q.player));$(id).hidden=p.target==='point';}
    $('move-x').value=Math.round(m.bounds.w/2);$('move-y').value=Math.round(m.bounds.h/2);$('move-x2').value=Math.round(m.bounds.w*.75);$('move-y2').value=Math.round(m.bounds.h*.75);
  }
  $('cast-slot').onchange=configureCast;
  $('cast').onclick=()=>{
    const p=spell();if(!p||!canAct())return;const area=p.target==='area'||$('cast-area').checked&&!$('area-label').hidden;
    const ids=area?[]:[...$('targets').querySelectorAll('input:checked')].map(x=>Number(x.value)),moves=[];
    if(p.target==='point')moves.push({x:value('move-x'),y:value('move-y')});
    if(p.target==='placement'){moves.push({id:value('move-id'),x:value('move-x'),y:value('move-y')});if(!p.weak)moves.push({id:value('move-id2'),x:value('move-x2'),y:value('move-y2')});}
    submit('cast',{slot:p.slot,area,ids,moves});
  };
  function refreshReaction(){
    const m=room?.match,r=m?.reaction;$('reaction').hidden=!r;if(!r){clearInterval(reactionTimer);reactionTimer=null;return;}
    if(reactionKey!==r.id){reactionKey=r.id;reactionPoint=null;}
    const me=m.pens.find(p=>p.ownerId===self);
    const eligible=r.kind==='puppet'?me?.player===r.caster:r.targets.some(t=>t.player===me?.player)&&!me?.sleepRounds&&!me?.anchored;
    clearInterval(reactionTimer);
    const countdown=()=>{const remaining=Math.max(0,(r.end-(Date.now()+clockOffset))/1000);$('reaction-info').textContent=(r.kind==='puppet'?'Puppet Strings · redirect':'Melter · tap a safe location')+' · '+remaining.toFixed(1)+' s';if(!remaining){clearInterval(reactionTimer);reactionTimer=null;$('react').disabled=true;}};
    countdown();reactionTimer=setInterval(countdown,100);
    $('bend').hidden=$('bend-label').hidden=r.kind!=='puppet';$('bend').min=-r.max||-45;$('bend').max=r.max||45;
    $('react').hidden=!eligible;$('react').disabled=!connected||pending;$('react').textContent=r.kind==='puppet'?'Commit redirect':'Escape to selected location';
  }
  $('react').onclick=()=>{
    const r=room?.match?.reaction;if(!r)return;
    if(r.kind==='puppet')submit('bend',{reactionId:r.id,degrees:value('bend')});
    else if(reactionPoint)submit('escape',{reactionId:r.id,...reactionPoint});
  };
  function point(e){const m=room.match,b=canvas.getBoundingClientRect();return{x:(e.clientX-b.left)*m.bounds.w/b.width,y:(e.clientY-b.top)*m.bounds.h/b.height};}
  canvas.onpointerdown=e=>{
    if(!room?.match)return;fxInterrupted=true;const pt=point(e),r=room.match.reaction;
    if(r?.kind==='melter'){
      const me=room.match.pens.find(p=>p.ownerId===self);
      if(connected&&!pending&&r.targets.some(t=>t.player===me?.player)&&!me?.sleepRounds&&!me?.anchored){reactionPoint=pt;draw();submit('escape',{reactionId:r.id,...pt});}
      return;
    }
    if(!canAct())return;
    if(mode()==='flick'){
      const p=own(),dx=pt.x-p.x,dy=pt.y-p.y,arm=dx*Math.cos(p.angle)+dy*Math.sin(p.angle),perp=-dx*Math.sin(p.angle)+dy*Math.cos(p.angle);
      if(Math.abs(arm)>78||Math.abs(perp)>30){$('angle').value=Math.round((Math.atan2(dy,dx)*180/Math.PI+360)%360);draw();return;}
      drag={id:e.pointerId,origin:pt};$('offset').value=Math.max(Number($('offset').min),Math.min(Number($('offset').max),arm));canvas.setPointerCapture(e.pointerId);e.preventDefault();
    }else if(['place','return','relocate'].includes(mode())){$('x').value=Math.round(pt.x);$('y').value=Math.round(pt.y);draw();}
  };
  canvas.onpointermove=e=>{if(!drag||e.pointerId!==drag.id||!canAct())return;const pt=point(e),dx=drag.origin.x-pt.x,dy=drag.origin.y-pt.y;$('angle').value=Math.round((Math.atan2(dy,dx)*180/Math.PI+360)%360);$('strength').value=Math.max(1,Math.min(Number($('strength').max),Math.hypot(dx,dy)/1.4));updateControls();draw();};
  canvas.onpointerup=e=>{if(!drag||e.pointerId!==drag.id)return;const pt=point(e),distance=Math.hypot(drag.origin.x-pt.x,drag.origin.y-pt.y);drag=null;if(distance>=8&&canAct())submit('flick',{angle:rad(),strength:value('strength'),offset:value('offset')});};
  canvas.onpointercancel=()=>{drag=null;draw();};
  $('act').onclick=()=>{if(!canAct())return;const kind=mode();submit(kind,kind==='flick'?{angle:rad(),strength:value('strength'),offset:value('offset')}:['hold','bind'].includes(kind)?{}:{x:value('x'),y:value('y'),angle:rad()});};
  return {refresh,offline(){connected=false;pending=false;drag=null;clearInterval(reactionTimer);reactionTimer=null;cancelAnimation();cancelAnimationFrame(effectAnim);updateControls();$('start').disabled=$('ready').disabled=$('select').disabled=$('settings-save').disabled=true;},error(){pending=false;refreshReaction();updateControls();},reset(){clearInterval(reactionTimer);reactionTimer=null;cancelAnimation();cancelAnimationFrame(effectAnim);fxStart=0;fxList=[];reactionKey=null;room=null;seq=-1;pending=false;turnKey='';$('match').hidden=true;$('setup').hidden=false;}};
}
