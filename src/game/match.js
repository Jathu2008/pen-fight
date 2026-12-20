import { support } from '../physics/support.js';
import { definitions as D } from '../abilities/definitions.js';
import { nextRandom } from './random.js';
import { remember } from '../ai/memory.js';
import { $, canvas, center, game, pick, view } from '../runtime.js';
import { dealPowers, minds, resetMinds } from '../ai/strategy.js';
import { sfx } from '../audio.js';
import { FINAL, OPEN, surfaces } from '../data/desks.js';
import { wake } from './loop.js';
import { cpuPlace, findSpot, respawn, startEdit, startPlacement } from './placement.js';
import { castFX } from './powers.js';
import { captureFrame, endPlayback, film, resetFilm, showResult } from './replay.js';
import { active, byID, dealModels, owner, seats, shuffle, survivors, tag } from './roster.js';
import { edgeSpace, visible } from '../physics/body.js';
import { clack } from '../physics/collisions.js';
import { contact } from '../physics/geometry.js';
import { makeSurface } from '../physics/terrain.js';
import { prepareDesk } from '../render/desk.js';
import { spawnSparks } from '../render/effects.js';
import { resizeCanvas } from '../render/viewport.js';
import { displayOrder, hideBanner, humanSlots, showToast, updateHUD } from '../ui/hud.js';
import { cancelDrag } from '../ui/input.js';
import { showDeskInfo } from '../ui/lobby.js';

function randomDesk() {
  return makeSurface(pick(surfaces.filter((s) => s.kind !== game.state?.surface?.kind)));
}
function setDesk({ w, h }) {
  view.DESK_W = w;
  view.DESK_H = h;
  center.x = w / 2;
  center.y = h / 2;
  view.cache = null;
}
function startNewMatch(keepPreview = false) {
  endPlayback(false);
  resetFilm();
  setDesk(OPEN);
  const surface =
    keepPreview === true && game.state.phase === 'dice_roll' && !game.state.dice
      ? game.state.surface
      : randomDesk();
  if (game.state) cancelDrag();
  resetMinds();
  game.clock = game.accumulator = 0;
  game.lastFrame = null;
  game.keyboard = null;
  game.hover = false;
  game.state = {
    randomState: Math.floor(Math.random() * 4294967296),
    bounds: { ...OPEN },
    revision: 0,
    hand: dealPowers(),
    picks: [],
    limit: 1,
    models: dealModels(),
    turnSerial: 0,
    ticks: 0,
    surface,
    order: seats.slice(),
    phase: 'dice_roll',
    turn: null,
    round: 1,
    remaining: new Set(),
    pens: [],

    particles: [],
    fxBolts: [],
    casts: [],

    lastClackTime: -100,
    placementQueue: [],
    placementPlayer: null,
    hoverDeskPt: null,
    controlledPlayer: null,
    pendingPower: null,
    collabMovedIds: [],
    snapshot: null,
    melter: null,
    drag: { active: false },
    dice: null,
    due: null,
    toastUntil: 0,
    messages: [],
    contacts: new Set(),
    duelShots: 0,
    aiUsed: false,
  };
  $('game-canvas').classList.remove('close-in');
  $('overlay-result').classList.add('hidden');
  $('overlay-dice').classList.remove('hidden');
  resizeCanvas();
  showDeskInfo();
  $('dice-face').textContent = '';
  $('dice-face').style.transform = '';
  $('venue').disabled = false;
  $('btn-roll-dice').disabled = false;
  $('another-desk').disabled = false;
  $('power-toast').classList.add('hidden');
  hideBanner();
  updateHUD();
  wake();
  $('btn-roll-dice').focus({ preventScroll: true });
}

// The simulation clock is the only source of delayed game actions.
// Replacing state invalidates every pending action, including dice and lava.
function phase(name, delay = null) {
  cancelDrag();
  game.keyboard = null;
  game.state.revision++;
  game.state.phase = name;
  document.body.dataset.phase = name;
  game.state.due = delay === null ? null : game.clock + delay;
  if (!['select_target', 'collab_move', 'placement', 'melter_escape'].includes(name)) hideBanner();
  updateHUD();
  wake();
}
// Keep direct references so a pen can still earn a KO after leaving the desk.
function resetCredit() {
  game.state.finisher = null;
  for (const p of game.state.pens) p.hitBy = null;
}
function kill(p, cause, source = p.hitBy) {
  if (p.eliminated) return 'out';
  if (game.state.round === 1 && p.player !== game.state.turn) {
    respawn(p);
    showToast(tag(p.player) + ' returned • Round 1 penalty');
    const shooter = owner();
    if (shooter) kill(shooter, 'penalty');
    return 'saved';
  }
  if (p.timeTurner && !p.silence) {
    p.hitBy = null;
    D.timeturner.apply({ p });
    remember('cast', p.player, [], 'timeturner');
    respawn(p);
    const edgeReturn = findSpot(p, p, (v) => edgeSpace(v) < 105);
    if (edgeReturn) Object.assign(p, edgeReturn);
    if (p.player === game.state.turn) game.state.servingPenalty = false;
    p.freezerShotsLeft = 0;
    p.overdrive = false;
    castFX('timeturner', p);
    sfx.playRegen();
    showToast('⏳ ' + tag(p.player) + ' revived · Death Penalty · 2 turns');
    return 'saved';
  }
  if (game.state.round > 1 && source && source !== p) {
    game.state.finisher = source;
    source.knockouts = (source.knockouts || 0) + 1;
  }
  remember('out', source?.player, [p.player], cause);
  p.eliminated = true;
  p.fallProgress = view.reduced ? 1 : 0;
  p.fall = { vx: p.vx, vy: p.vy, spin: p.omega, rate: p.tip?.rate || 0, pitch: p.tip?.pitch || 0 };
  if (cause === 'thunder') sfx.playThunder();
  else sfx.playFall();
  spawnSparks(p.x, p.y, 16, '#d57e87');
  showToast(tag(p.player) + ' out');
  updateHUD();
  return 'out';
}
// Change the playing area only after a complete shot or power resolves.
function finalDesk(left) {
  const ratio = FINAL.w / OPEN.w;
  // Keep transient hit effects anchored when a knockout changes the desk.
  for (const fx of game.state.casts) {
    fx.x *= ratio;
    fx.y *= ratio;
    if (fx.to) {
      fx.to.x *= ratio;
      fx.to.y *= ratio;
    }
  }
  for (const b of game.state.fxBolts) {
    b.x1 *= ratio;
    b.y1 *= ratio;
    b.x2 *= ratio;
    b.y2 *= ratio;
  }
  for (const dot of game.state.particles) {
    dot.x *= ratio;
    dot.y *= ratio;
  }
  game.state.bounds = { ...FINAL };
  setDesk(FINAL);
  game.state.compact = true;
  film.frames = [];

  const placed = [];
  for (const p of left.filter(visible)) {
    const x = p.x * ratio,
      y = p.y * ratio;
    const okay = () => support(p).stable && placed.every((q) => !contact(p, q, 1));
    p.x = x;
    p.y = y;
    if (!okay()) {
      search: for (let radius = 4; radius <= 1000; radius += 4)
        for (let i = 0; i < 48; i++) {
          const a = (i * Math.PI) / 24;
          p.x = x + radius * Math.cos(a);
          p.y = y + radius * Math.sin(a);
          if (okay()) break search;
        }
    }
    placed.push(p);
  }
  game.state.contacts.clear();
  resizeCanvas();
  if (!view.reduced) $('game-canvas').classList.add('close-in');
  showToast('Final desk • ' + left.length + ' pens left');
}
function result() {
  const left = survivors();
  if (left.length > 1 && left.length <= 3 && !game.state.compact) finalDesk(left);
  if (left.length > 1) return false;
  game.state.controlledPlayer = null;
  game.state.melter = null;
  game.state.pendingPower = null;
  captureFrame(true);
  phase('match_over');
  const winner = left[0] || game.state.finisher;
  $('result-badge').textContent = winner ? 'Match victory' : 'Match drawn';
  $('result-title').textContent = winner ? tag(winner.player) + ' wins!' : 'Draw';
  $('result-subtitle').textContent =
    (left.length ? 'Last pen standing' : winner ? 'Final blow • Mutual knockout' : 'No surviving pens') +
    ' • Round ' +
    game.state.round;
  $('btn-replay').hidden = !film.frames.length;
  $('overlay-result').classList.toggle('reveal', !view.reduced);
  if (!view.reduced && game.state.pens.some((p) => p.eliminated && p.fallProgress < 1))
    game.state.due = game.clock + 620;
  else showResult();
  if (winner) sfx.playWin();
  return true;
}
function beginTurn() {
  resetCredit();
  game.state.skipEcho = false;
  game.state.aiUsed = false;
  const p = owner();
  if (p?.thunderRounds) p.thunderRounds--;
  if (!p) return finishTurn();
  game.state.servingPenalty = !!p.deathPenalty;
  if (p.invisibleTurns) {
    if (p.invisibleTurns > 1) {
      p.invisibleTurns--;
      phase('away', 700);
      return;
    }
    if (!p.isCPU) return startEdit('returning', p);
    cpuPlace(p);
    p.invisibleTurns = 0;
    showToast(tag(p.player) + ' returned');
    return returnToDesk(p);
  }
  if (p.sleepRounds) {
    showToast('💤 ' + tag(p.player) + ' is asleep');
    phase('sleep', 900);
    return;
  }
  ready();
}
export function returnToDesk(p) {
  p.returnFlick = true;
  castFX('return', p);
  sfx.playPower('return');
  showToast(tag(p.player) + ' · Return flick · 30% max');
  ready();
}
function ready() {
  if (result()) return;
  if (!owner() || !active()) return finishTurn();
  if (owner().deathPenalty || owner().returnFlick || active().deathPenalty)
    game.state.limit = Math.min(0.3, game.state.limit);
  if (owner().isCPU) {
    const m = minds.get(owner().player);
    phase('ai_thinking', 1250 + 590 * m.safety + nextRandom(game.state) * 500);
  } else phase('aim');
}
function finishTurn() {
  if (result()) return;
  const p = owner();
  if (p && active() && p.freezerShotsLeft) {
    p.freezerShotsLeft--;
    showToast('↻ ' + tag(p.player) + ' • ' + (1 + p.freezerShotsLeft) + ' extra move(s)');
    return ready();
  }
  if (p) {
    if (p.sleepRounds) p.sleepRounds--;
    if (game.state.servingPenalty && p.deathPenalty) p.deathPenalty--;
    p.returnFlick = false;
    p.overdrive = false;

    p.freezerShotsLeft = 0;
    p.linked = false;
  }
  game.state.echo = null;
  game.state.limit = 1;
  game.state.controlledPlayer = null;
  game.state.remaining.delete(game.state.turn);
  if (!survivors().some((q) => game.state.remaining.has(q.player))) {
    game.state.remaining = new Set(survivors().map((q) => q.player));
    game.state.round++;
    if (game.state.round === 2) showToast('Round 2 • Powers unlocked');
  }
  for (let i = 1; i <= seats.length; i++) {
    const next = game.state.order[(game.state.order.indexOf(game.state.turn) + i) % game.state.order.length];
    if (game.state.remaining.has(next) && byID(next)) {
      const s = game.state;
      s.turnSerial = (s.turnSerial || 0) + i;
      for (const q of s.pens)
        if (q.silence) q.silence = Math.max(0, Math.ceil((q.silenceUntil - s.turnSerial) / s.order.length));
      game.state.turn = next;
      break;
    }
  }
  beginTurn();
}
function roll() {
  if (game.paused || game.state.phase !== 'dice_roll' || game.state.dice) return;
  sfx.init();
  const state = game.state;
  // Prepare static art while the order is shuffled, before the first playable frame.
  const warm = () => {
    if (game.state === state && state.phase === 'dice_roll' && !view.cache) prepareDesk();
  };
  if (globalThis.requestIdleCallback) requestIdleCallback(warm, { timeout: 500 });
  else setTimeout(warm, 80);
  $('venue').disabled = true;
  $('learn').disabled = true;
  $('another-desk').disabled = true;
  $('btn-roll-dice').disabled = true;
  $('btn-roll-dice').textContent = 'Shuffling…';
  game.state.order = shuffle();
  game.state.dice = { winner: game.state.order[0], ticks: 0, next: game.clock };
  wake();
}
function diceStep() {
  const d = game.state.dice;
  if (game.clock < d.next) return;
  if (d.ticks === 12) return startPlacement(d.winner);
  d.ticks++;
  const done = d.ticks === 12;
  displayOrder(done ? game.state.order : shuffle());
  if (done) {
    $('btn-roll-dice').textContent = 'Placing pens…';
    $('dice-result-text').textContent = tag(d.winner) + ' leads • ' + humanSlots();
    sfx.playPower();
  } else clack(3);
  d.next = game.clock + (done ? 1650 : 70);
}

export {
  beginTurn,
  diceStep,
  finishTurn,
  kill,
  phase,
  randomDesk,
  ready,
  resetCredit,
  result,
  roll,
  startNewMatch,
};
