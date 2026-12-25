import {sandboxSpeed} from './sandbox-tools.js';
import {perfEnabled,recordFrame} from '../ui/performance.js';
import { $, DT, game, view } from '../runtime.js';
import { relocate } from './placement.js';
import { cpu } from '../ai/strategy.js';
import { diceStep, finishTurn } from './match.js';
import { lavaStep,finishCinematicCast } from './powers.js';
import { advanceFall, film, playFrame, showResult, captureFrame } from './replay.js';
import { clack } from '../physics/collisions.js';
import { physics, shoot } from '../physics/motion.js';
import { render } from '../render/scene.js';
import { adapt,stepCamera,stepPlayerCamera } from '../render/viewport.js';
import { cancelDrag } from '../ui/input.js';
import {captureMotion} from '../render/motion-pose.js';

function effects() {
  for (const p of game.state.pens) {
    if (p.eliminated && p.fallProgress < 1) {
      advanceFall(p);
    }
  }
  for (const p of game.state.particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.94;
    p.vy *= 0.94;
    p.life -= p.decay;
  }
  for (const fx of game.state.fxBolts) fx.life -= view.reduced ? 0.08 : 0.028;
  // Avoid creating replacement arrays on every effects tick when nothing expired.
  const casts=game.state.casts;
  if(casts.some(f=>!(game.clock-f.start<f.duration||game.clock<f.showUntil)))
    game.state.casts=casts.filter(f=>game.clock-f.start<f.duration||game.clock<f.showUntil);
  for(const k of ['particles','fxBolts']){
    const list=game.state[k];
    if(list.some(f=>!(f.life>0)))game.state[k]=list.filter(f=>f.life>0);
  }
}
function step(networkFrame=true) {
  game.clock += DT;
  if (game.state.toastUntil && game.clock >= game.state.toastUntil) {
    game.state.messages = [];
    game.state.toastUntil = 0;
    $('power-toast').classList.add('hidden');
  }
  if (++game.state.ticks % 2 === 0) effects();
  if (game.network) { if(networkFrame)game.network.step(); return; }
  if(game.state.phase==='power_cinematic'&&game.state.ticks%8===0)captureFrame();
  if (game.state.dice) diceStep();
  else if (game.state.phase === 'moving') physics();
  else if (game.state.phase === 'melter_escape') lavaStep();
  else if (game.state.due !== null && game.clock >= game.state.due) {
    game.state.due = null;
    if (game.state.phase === 'power_cinematic') finishCinematicCast();
    else if (game.state.phase === 'match_over') showResult();
    else if (['sleep', 'skip', 'away'].includes(game.state.phase)) finishTurn();
    else if (game.state.phase === 'ai_thinking') cpu();
    else if (game.state.phase === 'ai_move') {
      const { p, x, y, angle } = game.state.shift;
      game.state.shift = null;
      relocate(p, { x, y, angle });
      game.state.contacts.clear();
      clack(4);
      finishTurn();
    } else if (game.state.phase === 'ai_lineup') {
      const { p, grab, dx, dy } = game.state.plan;
      game.state.plan = null;
      game.state.phase = 'ai_thinking';
      game.state.releasing = true;
      try { shoot(p, grab, dx, dy); } catch (e) { console.warn('CPU release rejected', e); } finally { game.state.releasing = false; }
      if (game.state.phase === 'ai_thinking' && game.state.due === null) finishTurn();
    }
  }
}
function needsFrame() {
  return (
    view.cameraTransition ||
    view.playerCamera?.settling ||
    (game.projectionDirty && game.state.phase !== 'dice_roll') ||
    game.network?.needsFrame() ||
    game.clock < game.state.introUntil ||
    game.state.dice ||
    game.state.due !== null ||
    game.state.melter ||
    game.state.phase === 'moving' ||
    game.state.toastUntil ||
    game.state.casts.length ||
    game.state.particles.length ||
    game.state.fxBolts.length ||
    game.state.pens.some((p) => p.eliminated && p.fallProgress < 1)
  );
}
function wake() {
  if (!game.frame && !game.paused && !document.hidden) game.frame = requestAnimationFrame(loop);
}
function loop(t) {
  game.frame = 0;
  if (game.paused || document.hidden) {game.lastFrame=null;return;}
  if (film.playing) {
    playFrame(t);
    return;
  }
  const begin=perfEnabled?performance.now():0,rawElapsed=game.lastFrame===null?0:Math.max(0,t-game.lastFrame);let renderMs=null;
  const elapsed=Math.min(250,rawElapsed);
  let cameraChanged=stepCamera(t);
  adapt(elapsed);
  game.accumulator += elapsed*sandboxSpeed(game.state,game.network);
  game.lastFrame = t;
  while (game.accumulator >= DT) {
    game.accumulator -= DT;
    if(!game.network&&!view.reduced&&game.state.phase==='moving')captureMotion(game.state,game.clock);
    step(false);
  }
  // Online motion is presentation-only; interpolate once per display frame.
  if(game.network)game.network.step();
  if(game.state.tutorial&&!game.network)game.tutorialTick?.();
  cameraChanged=stepPlayerCamera(t)||cameraChanged;
  // Keep the simulation clock precise during CPU delays without redrawing an idle desk.
  const idle =
    !(game.clock < game.state.introUntil) &&
    game.state.due !== null &&
    !game.state.casts.length &&
    !game.state.particles.length &&
    !game.state.fxBolts.length &&
    !game.state.pens.some((p) => p.eliminated && p.fallProgress < 1) &&
    ['ai_thinking', 'sleep', 'away'].includes(game.state.phase);
  const stamp = idle ? game.state.phase + '-' + game.state.turn + '-' + game.state.due : '';
  if (
    game.state.phase !== 'dice_roll' &&
    (game.projectionDirty || cameraChanged || !stamp || stamp !== game.lastStatic) &&
    (game.projectionDirty || cameraChanged || !view.economy || t - game.lastPaint >= (game.network ? 15.5 : 31) || !needsFrame())
  ) {
    const renderStart=perfEnabled?performance.now():0;try{render();game.projectionDirty=false;}catch(e){if(!game.network)throw e;console.error('Online render failed',e);game.network.renderError();}if(perfEnabled)renderMs=performance.now()-renderStart;
    game.lastPaint = t;
    game.lastStatic = stamp;
  }
  if(perfEnabled)recordFrame(rawElapsed,renderMs,performance.now()-begin);
  if (needsFrame()) wake();
  else {game.lastFrame = null;game.accumulator=0;}
}
function freeze() {
  cancelAnimationFrame(game.frame);
  game.frame = 0;
  game.lastFrame = null;
  cancelDrag();
}

export { freeze, step, wake };
