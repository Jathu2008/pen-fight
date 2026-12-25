import { $, canvas, container, game, lean, view } from '../runtime.js';
import { projectionY, fitProjectedDesk } from './projection.js';
import { wake } from '../game/loop.js';
import { syncEdit } from '../game/placement.js';
import { film } from '../game/replay.js';
import { cancelDrag } from '../ui/input.js';
import {motionDuration} from '../ui/kinetic-tokens.js';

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
  ms=Math.min(150,ms);film.load = film.load ? 0.92 * film.load + 0.08 * ms : ms;
  film.slow = film.load > (game.network?22:28) ? film.slow + 1 : 0;
  film.fast = film.load < 19 ? film.fast + 1 : 0;
  if (game.state.drag.active || game.state.edit) return;
  if ((!view.economy && film.slow > (game.network?12:22)) || (view.economy && !lean && film.fast > 155)) {
    setTier(!view.economy);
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
  const side = matchMedia('(min-width:1000px), (max-height:520px) and (min-width:560px)').matches;
  // Keep the desk stationary across phase transitions and target selection.
  // Reserve one compact action tray, not nearly half of the viewport.
  const portrait=w<h&&!side;
  const top=h<360?26:36;
  const bottom=side?22:portrait?Math.min(184,Math.max(96,h*.29)):Math.min(190,Math.max(96,h*.30));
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
  const fit={width:w,height:h,deskW:view.DESK_W,deskH:view.DESK_H,top,bottom,right:reserved,inset:portrait?6:9,portrait,zoom:view.cameraZoom,compact:game.state.compact};
  // Stable orientation across elevation transitions; select at the tactical default.
  const orientation=fitProjectedDesk({...fit,tilt:projectionY(view.renderer,60)}).vertical;
  const frame=fitProjectedDesk({...fit,tilt:view.tilt,orientation});
  Object.assign(view,frame);
  if (game.state.edit && document.activeElement !== $('angle-value')) syncEdit();
  const projectionChanged=previous.some((x,i)=>Math.abs(Number(x)-Number([view.scale,view.offsetX,view.offsetY,view.vertical,view.tilt][i]))>0.001);
  // A changed projection or cleared backing canvas must be painted even on the
  // economy tier; otherwise pointer coordinates can lead the visible desk.
  if(projectionChanged||canvasChanged)game.projectionDirty=true;
  if(game.state.drag?.active&&projectionChanged)cancelDrag();
  wake();
}

export { adapt, resizeCanvas, setTier };
