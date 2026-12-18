import { $, DT, game, view } from '../runtime.js';
import { cpu } from '../ai/strategy.js';
import { diceStep, finishTurn } from './match.js';
import { lavaStep } from './powers.js';
import { advanceFall, film, pace, playFrame, showResult } from './replay.js';
import { clack } from '../physics/collisions.js';
import { physics, shoot } from '../physics/motion.js';
import { render } from '../render/scene.js';
import { adapt } from '../render/viewport.js';
import { cancelDrag } from '../ui/input.js';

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
  if (game.state.casts.length)
    game.state.casts = game.state.casts.filter((f) => game.clock - f.start < f.duration);
  for (const k of ['particles', 'fxBolts'])
    if (game.state[k].length) game.state[k] = game.state[k].filter((f) => f.life > 0);
  game.state.shake = game.state.shake > 0.1 ? game.state.shake * 0.85 : 0;
}
function step() {
  game.clock += DT;
  if (game.state.toastUntil && game.clock >= game.state.toastUntil) {
    game.state.messages = [];
    game.state.toastUntil = 0;
    $('power-toast').classList.add('hidden');
  }
  if (++game.state.ticks % 2 === 0) effects();
  if (game.state.dice) diceStep();
  else if (game.state.phase === 'moving') physics();
  else if (game.state.phase === 'melter_escape') lavaStep();
  else if (game.state.due !== null && game.clock >= game.state.due) {
    game.state.due = null;
    if (game.state.phase === 'match_over') showResult();
    else if (['sleep', 'away', 'recover', 'swapping'].includes(game.state.phase)) finishTurn();
    else if (game.state.phase === 'ai_thinking') cpu();
    else if (game.state.phase === 'ai_move') {
      const { p, x, y, angle } = game.state.shift;
      game.state.shift = null;
      Object.assign(p, { x, y, angle });
      game.state.contacts.clear();
      clack(4);
      finishTurn();
    } else if (game.state.phase === 'ai_lineup') {
      const { p, grab, dx, dy } = game.state.plan;
      game.state.plan = null;
      game.state.phase = 'ai_thinking';
      game.state.releasing = true;
      shoot(p, grab, dx, dy);
      game.state.releasing = false;
    }
  }
}
function needsFrame() {
  return (
    (!view.reduced && game.state.surface.features.some((f) => f.pulse > game.clock)) ||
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
  if (game.paused || document.hidden) return;
  if (film.playing) {
    playFrame(t);
    return;
  }
  const elapsed = game.lastFrame === null ? 0 : Math.min(250, Math.max(0, t - game.lastFrame));
  adapt(elapsed);
  game.accumulator += elapsed * pace();
  game.lastFrame = t;
  while (game.accumulator >= DT) {
    game.accumulator -= DT;
    step();
  }
  // Keep the simulation clock precise during CPU delays without redrawing an idle desk.
  const idle =
    game.state.due !== null &&
    !game.state.casts.length &&
    !game.state.particles.length &&
    !game.state.fxBolts.length &&
    !game.state.pens.some((p) => p.eliminated && p.fallProgress < 1) &&
    ['ai_thinking', 'sleep', 'away', 'recover'].includes(game.state.phase) &&
    !game.state.surface.features.some((f) => f.pulse > game.clock);
  const stamp = idle ? game.state.phase + '-' + game.state.turn + '-' + game.state.due : '';
  if (
    game.state.phase !== 'dice_roll' &&
    (!stamp || stamp !== game.lastStatic) &&
    (!view.economy || t - game.lastPaint >= 31 || !needsFrame())
  ) {
    render();
    game.lastPaint = t;
    game.lastStatic = stamp;
  }
  if (needsFrame()) wake();
  else game.lastFrame = null;
}
function freeze() {
  cancelAnimationFrame(game.frame);
  game.frame = 0;
  game.lastFrame = null;
  cancelDrag();
}

export { freeze, step, wake };
