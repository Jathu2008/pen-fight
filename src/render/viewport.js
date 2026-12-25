import { $, canvas, container, game, lean, view } from '../runtime.js';
import { projectionY } from './projection.js';
import { wake } from '../game/loop.js';
import { syncEdit } from '../game/placement.js';
import { film } from '../game/replay.js';
import { cancelDrag } from '../ui/input.js';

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
function resizeCanvas() {
  const previous=[view.scale,view.offsetX,view.offsetY,view.vertical,view.tilt];
  view.tilt=projectionY(view.renderer,view.elevation);
  game.lastStatic = '';
  // Keep large static desk textures within the old high-quality pixel budget.
  view.deskRatio=view.economy?1:Math.min(2,Math.sqrt(5600000/((view.DESK_W+20)*(view.DESK_H+20))));
  const { width: w, height: h } = container.getBoundingClientRect();
  const dpr = (view.pixelRatio = resolution(w, h));
  const pw = Math.max(1, Math.round(w * dpr)),
    ph = Math.max(1, Math.round(h * dpr));
  if (canvas.width !== pw) canvas.width = pw;
  if (canvas.height !== ph) canvas.height = ph;
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  const side = matchMedia('(min-width:1000px), (max-height:520px) and (min-width:560px)').matches;
  // Keep the desk stationary across phase transitions and target selection.
  // Reserve one compact action tray, not nearly half of the viewport.
  const portrait=w<h&&!side;
  const top=h<360?26:36;
  const bottom=side?10:portrait?Math.min(184,Math.max(96,h*.29)):Math.min(190,Math.max(96,h*.30));
  container.style.setProperty('--arena-control-space',Math.max(64,bottom-14)+'px');
  const compact=matchMedia('(max-height:520px) and (min-width:560px)').matches;
  const rail=compact?Math.min(260,Math.max(208,w*.29)):Math.min(320,Math.max(244,w*.23));
  const reserved=side?Math.min(w*.42,rail+26):0;
  const available=Math.max(40,w-reserved);
  // The illustration has its own lower margin. Keep its title above the controls.
  view.sceneWidth = available;
  view.sceneHeight = h - bottom + Math.min(42, bottom * 0.25);
  const inset=portrait?12:20;
  // Modest desktop margin; retain precious mobile playing area.
  const fit=side && !compact ? 0.95 : 1;
  const usableW=Math.max(1,(available-inset)*fit),usableH=Math.max(1,(h-top-bottom)*fit);
  const wide = Math.min(usableW / view.DESK_W, usableH / (view.DESK_H*view.tilt));
  const tall = Math.min(usableW / view.DESK_H, usableH / (view.DESK_W*view.tilt));
  // Portrait favors a vertical desk whenever it provides at least comparable scale.
  view.vertical = portrait ? tall>=wide*.98 : tall>wide*1.05;
  view.scale = Math.max(0.001, view.vertical ? tall : wide) * (game.state.compact ? 0.91 : 1);
  view.offsetX = (available - (view.vertical ? view.DESK_H : view.DESK_W) * view.scale) / 2;
  view.offsetY = top + (h - top - bottom - (view.vertical ? view.DESK_W : view.DESK_H) * view.scale*view.tilt) / 2;
  if (game.state.edit && document.activeElement !== $('angle-value')) syncEdit();
  if(previous.some((x,i)=>Math.abs(Number(x)-Number([view.scale,view.offsetX,view.offsetY,view.vertical,view.tilt][i]))>0.001))cancelDrag();
  wake();
}

export { adapt, resizeCanvas, setTier };
