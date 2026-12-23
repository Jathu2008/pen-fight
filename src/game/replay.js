import { finale } from '../render/mythic.js';
import { $, game, view } from '../runtime.js';
import { wake } from './loop.js';

import { render } from '../render/scene.js';

// One bounded clip of the current action, with no screenshots or second simulation.
const film = { frames: [], playing: false, load: 0, slow: 0, fast: 0 };
function resetFilm() {
  film.frames = [];

  film.slow = film.fast = film.load = 0;
}
function startClip() {
  film.frames = [];

  captureFrame();
}
function captureFrame(final = false) {
  if (!game.state.pens.length || film.playing) return;
  if (!final && view.economy && film.frames.length && game.clock - film.frames.at(-1).time < 31) return;
  const pens = game.state.pens.map((p) => ({ ...p, hitBy: null, bank: p.bank.slice() }));
  film.frames.push({
    pens,
    melter: game.state.melter,
    time: game.clock,
    casts: game.state.casts.map((e) => ({ ...e, to: e.to && { ...e.to } })),
    particles: view.economy ? [] : game.state.particles.map((e) => ({ ...e })),
    fxBolts: game.state.fxBolts.map((e) => ({ ...e })),
  });
  if (film.frames.length > 300) film.frames.shift();
}
function advanceFall(p) {
  p.fallProgress = Math.min(1, p.fallProgress + 1 / 32);
}
function showResult() {
  $('overlay-result').classList.remove('hidden');
  finale(game.state.winner);
  $('btn-play-again').focus({ preventScroll: true });
}
function playFrame(t) {
  if (!film.playing) return;
  film.elapsed += film.last ? Math.min(60, t - film.last) : 0;
  film.last = t;
  const at = film.frames[0].time + film.elapsed;
  let index = 0;
  while (index + 1 < film.frames.length && film.frames[index + 1].time <= at) index++;
  const extra = Math.max(0, Math.floor((at - film.frames.at(-1).time) * 0.06));
  if (extra > 52) {
    endPlayback(true);
    return;
  }
  const f = film.frames[Math.min(index, film.frames.length - 1)];
  const live = game.state,
    now = game.clock;
  try {
    const next=film.frames[index+1],fraction=next&&!extra?Math.max(0,Math.min(1,(at-f.time)/Math.max(1,next.time-f.time))):0;
    const pens = f.pens.map((p) => {
      const q=next?.pens.find(q=>q.player===p.player);
      // Never interpolate a teleport, elimination, or visibility transition.
      if(!q||!fraction||q.eliminated!==p.eliminated||q.invisibleTurns!==p.invisibleTurns||Math.hypot(q.x-p.x,q.y-p.y)>90)return {...p};
      return {...p,x:p.x+(q.x-p.x)*fraction,y:p.y+(q.y-p.y)*fraction,angle:p.angle+Math.atan2(Math.sin(q.angle-p.angle),Math.cos(q.angle-p.angle))*fraction,fallProgress:p.fallProgress+(q.fallProgress-p.fallProgress)*fraction};
    });
    if (extra > 0 && !view.reduced)
      for (const p of pens)
        if (p.eliminated) for (let n = 0; n < extra && p.fallProgress < 1; n++) advanceFall(p);
    game.clock = f.time + (extra ? extra*1000/60 : next ? (next.time-f.time)*fraction : 0);
    game.state = {
      ...live,
      phase: 'replay',
      melter: f.melter,
      pens,
      casts: f.casts.filter((e) => game.clock - e.start < e.duration),
      fxBolts: extra > 12 ? [] : f.fxBolts,
      particles: extra ? [] : f.particles,
      drag: { active: false },
      plan: null,
      shift: null,
      edit: null,
    };

    render();
  } finally {
    game.state = live;
    game.clock = now;
  }
  wake();
}
function endPlayback(show) {
  if (!film.playing) return;
  film.playing = false;
  $('practice-tools').inert = false;
  film.last = 0;
  game.lastFrame = null;
  game.accumulator = 0;
  $('playback').hidden = true;
  document.querySelector('header').inert = false;
  if (show) {
    showResult();
    wake();
  }
}
export { advanceFall, captureFrame, endPlayback, film, playFrame, resetFilm, showResult, startClip };
