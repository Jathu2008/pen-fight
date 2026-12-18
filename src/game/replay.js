import { $, center, game, view } from '../runtime.js';
import { wake } from './loop.js';
import { living } from './roster.js';
import { render } from '../render/scene.js';

// One bounded clip of the current action, with no screenshots or second simulation.
const film = { frames: [], playing: false, focus: null, near: false, load: 0, slow: 0, fast: 0 };
function resetFilm() {
  film.frames = [];
  film.focus = null;
  film.near = false;
  film.slow = film.fast = film.load = 0;
}
function startClip() {
  film.frames = [];
  film.focus = null;
  film.near = false;
  captureFrame();
}
function captureFrame(final = false) {
  if (!game.state.pens.length || film.playing) return;
  const pens = game.state.pens.map((p) => ({ ...p, hitBy: null, bank: p.bank.slice() }));
  film.frames.push({
    pens,
    melter: game.state.melter,
    time: game.clock,
    casts: game.state.casts.map((e) => ({ ...e })),
    fxBolts: game.state.fxBolts.map((e) => ({ ...e })),
    focus: film.focus && { ...film.focus },
  });
  if (film.frames.length > 300) film.frames.shift();
  if (final) film.near = false;
}
function advanceFall(p) {
  p.fallProgress = Math.min(1, p.fallProgress + 0.035);
  p.x += p.vx * 0.36;
  p.y += p.vy * 0.36;
  p.angle += p.fallSpin || 0.045;
  p.vx *= 0.88;
  p.vy *= 0.88;
}
function showResult() {
  $('overlay-result').classList.remove('hidden');
  $('btn-play-again').focus({ preventScroll: true });
}
function playFrame(t) {
  if (!film.playing) return;
  film.elapsed += film.last ? Math.min(60, t - film.last) : 0;
  film.last = t;
  const at = film.elapsed * (view.reduced ? 1 : 0.68),
    index = Math.floor((at * 60) / 1000);
  const extra = index - film.frames.length + 1;
  if (extra > 52) {
    endPlayback(true);
    return;
  }
  const f = film.frames[Math.min(index, film.frames.length - 1)];
  const live = game.state,
    now = game.clock;
  try {
    const pens = f.pens.map((p) => ({
      ...p,
      spriteOwner: live.pens.find((q) => q.player === p.player),
    }));
    if (extra > 0 && !view.reduced)
      for (const p of pens)
        if (p.eliminated) for (let n = 0; n < extra && p.fallProgress < 1; n++) advanceFall(p);
    game.clock = f.time + (Math.max(0, extra) * 1000) / 60;
    game.state = {
      ...live,
      phase: 'replay',
      melter: f.melter,
      pens,
      casts: f.casts.filter((e) => game.clock - e.start < e.duration),
      fxBolts: extra > 12 ? [] : f.fxBolts,
      particles: [],
      drag: { active: false },
      plan: null,
      shift: null,
      edit: null,
    };
    film.screenFocus = f.focus;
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
function pace() {
  if (!view.cinema || view.reduced || game.state.phase !== 'moving') {
    film.focus = null;
    return 1;
  }
  const group = living();
  let target = null,
    top = 0,
    near = false;
  for (const p of group) {
    const speed = Math.hypot(p.vx, p.vy);
    const exit = Math.min(
      p.vx > 0 ? (view.DESK_W - p.x) / p.vx : p.vx < 0 ? -p.x / p.vx : Infinity,
      p.vy > 0 ? (view.DESK_H - p.y) / p.vy : p.vy < 0 ? -p.y / p.vy : Infinity,
    );
    const tipping = group.length <= 3 && speed > 2 && exit < 7 && game.state.round > 1;
    if (tipping) near = true;
    const score = speed + (tipping ? 85 : 0);
    if (score > top) {
      target = p;
      top = score;
    }
  }
  if (target) {
    const point = (film.focus ??= { x: center.x, y: center.y, zoom: 0 });
    point.x += (target.x - point.x) * 0.18;
    point.y += (target.y - point.y) * 0.18;
    point.zoom += ((near ? 0.095 : top > 8 ? 0.043 : 0) - point.zoom) * 0.16;
  }
  return near ? 0.38 : 1;
}
function applyCamera() {
  const p = film.playing ? film.screenFocus : film.focus;
  if (!view.cinema || view.reduced || !p || (!film.playing && game.state.phase !== 'moving')) return;
  view.ctx.translate(p.x, p.y);
  view.ctx.scale(1 + p.zoom, 1 + p.zoom);
  view.ctx.translate(-p.x, -p.y);
}

export {
  advanceFall,
  applyCamera,
  captureFrame,
  endPlayback,
  film,
  pace,
  playFrame,
  resetFilm,
  showResult,
  startClip,
};
