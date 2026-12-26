import { $, canvas, container, game, lean, view } from '../runtime.js';
import {timingTier} from './render-budget.js';
import { projectionY, fitProjectedDesk } from './projection.js';
import { wake } from '../game/loop.js';
import { syncEdit } from '../game/placement.js';
import { film } from '../game/replay.js';
import { cancelDrag } from '../ui/input.js';
import {motionDuration} from '../ui/kinetic-tokens.js';
import {relocationPose} from './motion-pose.js';
import {cameraSubject,canFollow,trackingPoint,framePose,poseFrame,targetPlayerPose,projectPlayerFrame,smoothPlayerPose} from './player-camera.js';

function setTier(low) {
  if(view.economy===low&&view.cache)return;
  view.economy = low;
  globalThis.document?.body?.classList.toggle('economy-ui', !!low);
  view.deskRatio = low ? 1 : 2;
  view.cache = null;
  film.load = film.fast = film.slow = 0;
}
function resolution(w, h) {
  const adaptiveOnline=!!game.network&&view.quality!=='high';
  return Math.max(
    1,
    Math.min(
      Math.max(window.devicePixelRatio || 1, view.economy ? 1.2 : 1.5),
      adaptiveOnline?(view.economy?1.5:2.5):(view.economy ? 2 : 3),
      Math.sqrt((adaptiveOnline?(view.economy?1100000:3200000):(view.economy ? 1900000 : 5600000)) / Math.max(1, w * h)),
    ),
  );
}
function adapt(ms) {
  if (
    view.quality !== 'auto' ||
    ms <= 0 ||
    ms > 1000 ||
    (game.state.phase !== 'moving' && !game.state.casts.length)
  )
    return;
  const next=timingTier(film,Math.min(150,ms),view.economy,!!game.network,lean);
  film.load=next.load;film.slow=next.slow;film.fast=next.fast;
  if (game.state.drag.active || game.state.edit) return;
  if (next.change!==null) {
    setTier(next.change);
    resizeCanvas();
  }
}
export function requestCameraElevation(angle){
 const from=view.cameraTransition?.current??view.elevation;
 view.elevation=angle;
 if(view.reduced||view.renderer==='2d'||!motionDuration(320)||Math.abs(from-angle)<.001){view.cameraTransition=null;resizeCanvas();return;}
 view.cameraTransition={from,current:from,to:angle,start:null};
 wake();
}
export function stepCamera(now){
 const tr=view.cameraTransition;
 if(!tr)return false;
 // Preserve the projection throughout a committed drag or edit. Timed
 // reactions and replay take precedence over decorative motion.
 if(game.state.drag?.active||game.state.edit?.pointer!=null){tr.from=tr.current;tr.start=null;return false;}
 const duration=motionDuration(320);
 if(view.reduced||!duration||view.renderer==='2d'||game.state.melter||game.state.redirect){view.cameraTransition=null;resizeCanvas();return true;}
 if(tr.start===null)tr.start=now;
 const t=Math.min(1,Math.max(0,(now-tr.start)/duration));
 tr.current=tr.from+(tr.to-tr.from)*t*t*(3-2*t);
 if(t===1)view.cameraTransition=null;
 resizeCanvas();return true;
}
// One view transform is consumed by Canvas, WebGL, input and labels.
// No extra rendering loop or network traffic is introduced.
function cameraLocked(s){
 return !!(s?.drag?.active||s?.edit?.pointer!=null||(game.keyboard&&s?.phase==='aim'));
}
export function syncCameraButton(){
 const button=$('camera-toggle');if(!button)return;
 const visible=canFollow(game.state)&&!film.playing;
 if(button.hidden===visible)button.hidden=!visible;
 const locked=cameraLocked(game.state);
 if(button.disabled!==locked)button.disabled=locked;
 if(button.dataset.mode===view.cameraMode)return;
 button.dataset.mode=view.cameraMode;
 const follow=view.cameraMode==='focus';
 const label=follow?'Full table':'Follow turn';
 $('camera-label').textContent=label;
 button.title=follow?'Show the full table':'Follow the active pen';
 button.setAttribute('aria-label',label+' · '+button.title);
}
export function setCameraMode(mode){
 if(cameraLocked(game.state))return;
 view.cameraMode=mode==='overview'?'overview':'focus';
 const select=$('camera-mode');if(select)select.value=view.cameraMode;
 try{localStorage.setItem('pf.cameraMode',view.cameraMode);}catch{}
 syncCameraButton();
 if(view.reduced||!motionDuration(320))stepPlayerCamera(performance.now());
 wake();
}
const neutral=()=>({zoom:1,x:0,y:0});
export function stepPlayerCamera(now){
 const layout=view.cameraLayout,s=game.state;if(!layout||!s)return false;
 const {fit,frame}=layout;
 const follow=view.playerCamera??={pose:neutral(),seat:null,last:null,velocity:{},settling:false};
 syncCameraButton();
 if(cameraLocked(s)){
  follow.last=null;follow.settling=false;follow.velocity={};follow.previous=null;
  return false;
 }
 const subject=view.cameraMode==='focus'&&!film.playing?cameraSubject(s):null;
 const dt=follow.last==null?16:Math.max(0,now-follow.last);
 follow.last=now;
 const moving=subject&&(s.phase==='moving'||s.phase==='ai_move');
 const speed=motionDuration(1000)/1000;
 const instant=view.reduced||!speed||s.melter||s.redirect||
  ['redirect','melter_escape','replay','match_over','dice_roll'].includes(s.phase);
 let goal=neutral();
 if(subject){
  const p=subject.subject;
  const visual=s.shift?.p===p?relocationPose(p,s.shift,(game.clock-s.shift.start)/620):
   game.network?.visualPose?.(p)??p;
  const displayed={player:p.player,x:visual.x,y:visual.y};
  const point=moving&&!instant?trackingPoint(displayed,follow.previous,dt,view.scale):displayed;
  follow.previous=displayed;
  const target=targetPlayerPose(fit,frame,point);
  goal=framePose(frame,projectPlayerFrame(fit,frame,target));
 }else follow.previous=null;
 follow.seat=subject?.seat??null;
 // A shot needs tighter tracking than a change of turn. A sleeping loop
 // must never consume its entire idle interval on the first animation frame.
 const elapsed=dt>100?16:dt;
 const tau=moving?30:58*speed;
 const pose=smoothPlayerPose(follow.pose,goal,elapsed,instant,follow.velocity,tau||58);
 follow.pose=pose;
 follow.settling=pose.zoom!==goal.zoom||pose.x!==goal.x||pose.y!==goal.y;
 const candidate=poseFrame(frame,pose);
 // Never publish a non-finite transform to rendering or pointer input.
 const valid=[candidate.scale,candidate.offsetX,candidate.offsetY,candidate.projectedW,candidate.projectedH].every(Number.isFinite)&&candidate.scale>0;
 if(!valid){follow.pose=neutral();follow.velocity={};follow.settling=false;}
 const next=valid?candidate:frame;
 const changed=![view.scale,view.offsetX,view.offsetY].every(Number.isFinite)||Math.abs(next.scale-view.scale)>.000001||Math.abs(next.offsetX-view.offsetX)>.01||Math.abs(next.offsetY-view.offsetY)>.01;
 if(changed){Object.assign(view,next);game.projectionDirty=true;game.lastStatic='';}
 return changed;
}
function resizeCanvas() {
  const previous=[view.scale,view.offsetX,view.offsetY,view.vertical,view.tilt];
  view.renderElevation=view.cameraTransition?.current??view.elevation;
  view.tilt=projectionY(view.renderer,view.renderElevation);
  game.lastStatic = '';
  // Keep large static desk textures within the old high-quality pixel budget.
  view.deskRatio=view.economy?1:Math.min(2,Math.sqrt(5600000/((view.DESK_W+20)*(view.DESK_H+20))));
  const { width: w, height: h } = container.getBoundingClientRect();
  if(w<1||h<1)return;
  const dpr = (view.pixelRatio = resolution(w, h));
  const pw = Math.max(1, Math.round(w * dpr)),
    ph = Math.max(1, Math.round(h * dpr));
  const canvasChanged=canvas.width!==pw||canvas.height!==ph;
  if (canvas.width !== pw) canvas.width = pw;
  if (canvas.height !== ph) canvas.height = ph;
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  const side = matchMedia('(max-height:520px) and (min-width:560px)').matches;
  // Keep the desk stationary across phase transitions and target selection.
  // Reserve one compact action tray, not nearly half of the viewport.
  const portrait=w<h&&!side;
  const top=h<360?26:36;
  const bottom=side?22:portrait?Math.min(184,Math.max(150,h*.29)):Math.min(190,Math.max(162,h*.30));
  container.style.setProperty('--arena-control-space',Math.max(64,bottom-14)+'px');
  const compact=matchMedia('(max-height:520px) and (min-width:560px)').matches;
  const rail=compact?Math.min(260,Math.max(208,w*.29)):Math.min(320,Math.max(244,w*.23));
  const reserved=side?Math.min(w*.42,rail+26):0;
  const available=Math.max(40,w-reserved);
  // The illustration has its own lower margin. Keep its title above the controls.
  view.sceneWidth = available;
  view.sceneHeight = h - bottom + Math.min(42, bottom * 0.25);
  // Reserve a small clearance around every projected edge, including the
  // decorative underside. Never stretch the board to compensate for tilt.
  const fit={width:w,height:h,deskW:view.DESK_W,deskH:view.DESK_H,tilt:view.tilt,top,bottom,right:reserved,inset:portrait?6:9,portrait,zoom:view.cameraZoom,compact:game.state.compact};
  // Stable orientation across elevation transitions; select at the tactical default.
  const orientation=fitProjectedDesk({...fit,tilt:projectionY(view.renderer,60)}).vertical;
  const frame=fitProjectedDesk({...fit,tilt:view.tilt,orientation});
  const old=view.cameraLayout;
  if(!old||old.fit.deskW!==fit.deskW||old.fit.deskH!==fit.deskH||old.frame.vertical!==frame.vertical)view.playerCamera=null;
  view.cameraLayout={fit,frame};
  if(film.playing||game.state.phase==='dice_roll'||game.state.phase==='match_over')view.playerCamera=null;
  Object.assign(view,view.playerCamera?poseFrame(frame,view.playerCamera.pose):frame);
  syncCameraButton();
  if (game.state.edit && document.activeElement !== $('angle-value')) syncEdit();
  const projectionChanged=previous.some((x,i)=>Math.abs(Number(x)-Number([view.scale,view.offsetX,view.offsetY,view.vertical,view.tilt][i]))>0.001);
  // A changed projection or cleared backing canvas must be painted even on the
  // economy tier; otherwise pointer coordinates can lead the visible desk.
  if(projectionChanged||canvasChanged)game.projectionDirty=true;
  if(game.state.drag?.active&&projectionChanged)cancelDrag();
  wake();
}

export { adapt, resizeCanvas, setTier };
