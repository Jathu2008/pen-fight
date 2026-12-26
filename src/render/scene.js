import {perfEnabled,recordStage,recordBackend} from '../ui/performance.js';
import {visibleInFrame} from './render-budget.js';
import { screenAnchor,screenPoint } from './projection.js';
import {beginGpuScene,finishGpuScene,hideGpuScene,flushGpuOverlay,beginPenBatch,finishPenBatch,isGpuScene} from './gpu-scene.js';
import { launchMultiplier } from '../physics/kernel.js';
import {publicScenery} from './power-scenery.js';
import {actionBusy,animeBlocked,powerSequence} from './power-sequence.js';
import {outcomeIntensity} from './cast-outcome.js';
import {paintPowerTitle} from './power-manifest.js';
import {paintAnimePanel} from './anime-panel.js';
import {cinematicProgress} from '../game/cinematic-clock.js';
import { arena, frostPens } from './arena.js';
import { DT, MAX_PULL, MIN_PULL, canvas, game, view } from '../runtime.js';
import {liveMotionPose,relocationPose} from './motion-pose.js';
import { draftPen, legal } from '../game/placement.js';

import { lengthOf, bodyOffset, moving, sizeOf, visible } from '../physics/body.js';
import { clamp } from '../physics/geometry.js';
import { randomStream } from '../physics/terrain.js';
import { paintDesk } from './desk.js';
import { drawActiveFX, drawParticles, drawPowerPreviewsAndFX, ribbon } from './effects.js';
import { drawPen } from './pens.js';
import {currentPowerPreview} from '../game/powers.js';
import {lightingFrame} from './scene-lighting.js';
import { drawCancelZone } from '../ui/touch-flick.js';
import { contactMark } from '../ui/input.js';
import { labels, paintLabels } from '../ui/status.js';

function vector(x, y, angle, length, power, cpu = false) {
  const c = view.ctx;
  const col = cpu ? '#ffda8b' : power > 0.72 ? '#ff9285' : power > 0.4 ? '#ffe098' : '#8ee6d1';
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  const k = 1 / Math.max(0.72, view.scale);
  c.scale(k, k);
  length = Math.max(17, length / k);
  const grad = c.createLinearGradient(0, 0, length, 0);
  grad.addColorStop(0, col + '4a');
  grad.addColorStop(1, col);
  c.fillStyle = grad;
  c.strokeStyle = '#23324aa6';
  c.lineWidth = 1.25;
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(0, -1);
  c.lineTo(length - 12, -3);
  c.lineTo(length - 15, -7);
  c.lineTo(length, 0);
  c.lineTo(length - 15, 7);
  c.lineTo(length - 12, 3);
  c.lineTo(0, 1);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = '#fff';
  for (let i = 13; i < length - 21; i += 12) c.fillRect(i, -1, 1.5, 2);
  c.restore();
}
function drawAimGuide() {
  if (!game.state.drag.active || !game.state.drag.pen) return;
  const drag = game.state.drag;
  if (drag.touch) drawCancelZone(view.ctx, drag, view.scale);
  const gx = drag.grabWorldX;
  const gy = game.state.drag.grabWorldY;
  const pullX = gx - game.state.drag.currX;
  const pullY = gy - game.state.drag.currY;
  const pullDist = Math.hypot(pullX, pullY);
  const maxPull = MAX_PULL;
  const clampedDist = Math.min(pullDist, maxPull * game.state.limit);
  const powerRatio = Math.min(game.state.limit, clampedDist / maxPull);

  if (pullDist < MIN_PULL) {
    contactMark(gx, gy);
    return;
  }

  const dirX = pullX / pullDist;
  const dirY = pullY / pullDist;
  const arrowLen = 28 + clampedDist * 1.15;
  const c = view.ctx;
  c.save();
  const count = Math.min(18, Math.floor((pullDist * view.scale) / 9));
  for (let i = 1; i <= count; i++) {
    const f = i / count;
    c.fillStyle = i === count ? '#223449' : '#fff9eec4';
    c.beginPath();
    c.arc(gx - pullX * f, gy - pullY * f, (i === count ? 4 : 1.35) / view.scale, 0, 2 * Math.PI);
    c.fill();
  }
  vector(gx, gy, Math.atan2(dirY, dirX), arrowLen, powerRatio);
  contactMark(gx, gy);
  screenAnchor(c,view,gx,gy);
  c.font = '700 12px system-ui';
  c.textAlign = 'center';
  c.fillStyle = '#1c2c42f2';
  if (drag.touch) {
    const top = view.offsetY + screenPoint(view,gx,gy).y;
    c.translate(0, top < 128 ? 98 : -32);
  }
  roundRect(c, -26, -46, 52, 22, 10);
  c.fill();
  c.fillStyle = '#fff';
  const pct =
    (powerRatio * (launchMultiplier(game.state.drag.pen) * 100)).toFixed(game.state.drag.gain < 1 ? 1 : 0) +
    '%';
  c.fillText(pct, 0, -31);
  c.fillStyle='#ffffff30';roundRect(c,-23,-26,46,3,1.5);c.fill();c.fillStyle=powerRatio>1?'#f0bf70':'#9bd8cc';roundRect(c,-23,-26,Math.max(.1,46*Math.min(1,powerRatio/Math.max(1,game.state.limit))),3,1.5);c.fill();
  view.ctx.restore();
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r);
  c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.closePath();
}

// Match the power light on the WebGL desk in the Canvas fallback. Only
// public, visible cast positions enter lightingFrame, with at most two lights.
function castLight(c,light){
 if(!light.lights.length||isGpuScene(c))return;
 const w=view.DESK_W,h=view.DESK_H;
 c.save();c.scale(w,h);c.globalCompositeOperation='screen';
 for(const l of light.lights){
  const rgb=l.color.map(v=>Math.round(v*255)).join(',');
  const pool=c.createRadialGradient(l.x,l.y,0,l.x,l.y,.52);
  pool.addColorStop(0,'rgba('+rgb+',.46)');pool.addColorStop(1,'rgba('+rgb+',0)');
  c.globalAlpha=Math.min(1,l.strength);c.fillStyle=pool;c.fillRect(0,0,1,1);
 }
 c.restore();
}
function renderFrame(direct=true) {
  let stamp=perfEnabled?performance.now():0;
  const mark=name=>{if(perfEnabled){const now=performance.now();recordStage(name,now-stamp);stamp=now;}};
  const dpr = view.pixelRatio;
  view.ctx.save();
  view.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  view.ctx.imageSmoothingQuality = view.economy ? 'low' : 'high';

  const w = canvas.width / dpr;
  const h = canvas.height / dpr;
  view.ctx.clearRect(0, 0, w, h);

  view.ctx.translate(view.offsetX, view.offsetY);
  view.ctx.scale(view.scale, view.scale*view.tilt);

  if (view.vertical) {
    view.ctx.translate(view.DESK_H, 0);
    view.ctx.rotate(Math.PI / 2);
  }

  paintDesk();
  if(direct)beginGpuScene(view.ctx,view,game.state,game.clock);else hideGpuScene();
  const s = game.state,light=lightingFrame(s,game.clock,view);
  if(perfEnabled)recordBackend(isGpuScene(view.ctx)?'WebGL2':view.renderer==='2d'?'Classic 2D':'Canvas mesh');
  castLight(view.ctx,light);
  arena();
  flushGpuOverlay(view.ctx);mark('desk');
  const busy=actionBusy(s,game.keyboard),blocked=animeBlocked(s,game.keyboard);
  const titleEvent=publicScenery(s.casts,game.clock).at(-1);
  const seq=titleEvent&&powerSequence(titleEvent,game.clock,busy,view.cinematics==='hybrid');
  const intro=s.cinematic,progress=cinematicProgress(intro,game.clock);
  const full=!!(intro&&progress>0&&progress<1&&!view.reduced&&view.cinematics==='hybrid');
  const passive=!!(!intro&&!titleEvent?.introPlayed&&titleEvent&&!busy&&!blocked&&seq?.anime!=null&&!view.reduced&&view.cinematics==='hybrid'&&outcomeIntensity(titleEvent)>.25);
  const targetPreview=currentPowerPreview();
  drawPowerPreviewsAndFX(targetPreview);mark('power effects');
  labels.length = 0;
  beginPenBatch(view.ctx);
  for (const pen of game.state.pens) {
    const shift=game.state.shift?.p===pen?game.state.shift:game.state.shifts?.find(a=>a.p===pen);
    if(!shift&&!game.network&&view.playerCamera?.pose.zoom>1.01&&!visibleInFrame(pen,view,screenPoint(view,pen.x,pen.y)))continue;
    if (shift) {
      const t=view.reduced?1:clamp((game.clock-shift.start)/620,0,1);
      const pose=relocationPose(pen,shift,t);
      if(!view.reduced)ribbon(pen,{x:shift.x,y:shift.y},t,'#83ffe5');
      drawPen(pose,light,targetPreview);
    } else {
      const pose=game.network?.visualPose?.(pen);
      drawPen(pose?{...pen,...pose}:!game.network&&!view.reduced?liveMotionPose(pen,s,game.clock,DT,game.accumulator):pen,light,targetPreview);
    }
  }
  finishPenBatch(view.ctx);mark('pen meshes');
  if (game.state.plan && visible(game.state.plan.p)) {
    const { grab, dx, dy, start } = game.state.plan;
    const t = view.reduced ? 1 : clamp((game.clock - start) / 800, 0, 1);
    vector(
      grab.x,
      grab.y,
      Math.atan2(dy, dx),
      24 + Math.min(game.state.limit * MAX_PULL, Math.hypot(dx, dy)) * t,
      0,
      true,
    );
  }
  if (s.redirect) {
    const { grab, dx, dy, angle } = s.redirect;
    const base = Math.atan2(dy, dx),
      len = 24 + Math.min(MAX_PULL * s.limit, Math.hypot(dx, dy));
    view.ctx.save();
    view.ctx.globalAlpha = 0.38;
    vector(grab.x, grab.y, base, len, 0, true);
    view.ctx.restore();
    vector(grab.x, grab.y, base + (angle * Math.PI) / 180, len, 0, true);
  }
  if(s.experiment&&!game.network&&s.sandboxDebug){const c=view.ctx;c.save();c.strokeStyle='#f9d47c';c.lineWidth=1.5/Math.max(view.scale,.001);for(const p of s.pens){if(!visible(p))continue;const l=lengthOf(p),r=p.spec.width/2;c.save();c.translate(p.x,p.y);c.rotate(p.angle);c.beginPath();c.roundRect(bodyOffset(p)-l/2,-r,l,2*r,r);c.stroke();c.restore();c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x+(p.vx||0)*.16,p.y+(p.vy||0)*.16);c.stroke();}c.restore();}
  frostPens();
  paintLabels(targetPreview);
  drawActiveFX();mark('status and targeting');
  const d = game.state.drag;
  if (game.state.edit) {
    const p = draftPen();
    ghost(p, legal(p));
  }
  if (d.active && !d.aim) ghost({ ...d.pen, ...d.point }, d.valid);
  drawParticles();
  if (d.aim) drawAimGuide();
  if (game.keyboard) {
    view.ctx.strokeStyle = '#151515';
    view.ctx.lineWidth = 5 / view.scale;
    view.ctx.beginPath();
    view.ctx.arc(game.keyboard.x, game.keyboard.y, 7 / view.scale, 0, Math.PI * 2);
    view.ctx.stroke();
    view.ctx.strokeStyle = '#fff';
    view.ctx.lineWidth = 2 / view.scale;
    view.ctx.stroke();
  }
  view.ctx.restore();
  // Commit the board and its labels before the opaque foreground card. This
  // prevents native GPU artwork and Canvas HUD from appearing in the wrong order.
  if(full||passive){flushGpuOverlay(view.ctx);paintAnimePanel(view.ctx,full?intro:titleEvent,full?progress:seq.anime,view,false);}
  else if(!intro&&!view.reduced&&titleEvent&&seq?.title&&!blocked)paintPowerTitle(view.ctx,titleEvent,game.clock-titleEvent.start,view);
  mark('particles and HUD');
}
function render(){
  try{renderFrame();finishGpuScene();}catch(error){
    if(!isGpuScene(view.ctx))throw error;
    hideGpuScene();canvas.width=canvas.width;renderFrame(false);finishGpuScene();
  }
}
function ghost(p, valid) {
  view.ctx.save();
  view.ctx.globalAlpha = 0.82;
  drawPen(p);
  view.ctx.translate(p.x, p.y);
  view.ctx.rotate(p.angle);
  const l = lengthOf(p),
    w = p.spec.width * sizeOf(p);
  view.ctx.strokeStyle = valid ? '#82f1d3' : '#ff6b6b';
  view.ctx.lineWidth = 2 / view.scale;
  roundRect(view.ctx, -l / 2 - 4, -w / 2 - 4, l + 8, w + 8, w / 2 + 4);
  view.ctx.stroke();
  view.ctx.restore();
}
const cosmeticRandom = randomStream(991);

export { cosmeticRandom, render, roundRect };
