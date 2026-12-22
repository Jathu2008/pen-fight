import { recordRound, clearPose, settleContracts } from '../abilities/rounds.js';
import { credited, flickLimit } from './traits.js';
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

function randomDesk() {
  return makeSurface(pick(surfaces.filter((s) => s.kind !== game.state?.surface?.kind)));
}
function setDesk({ w, h }) {
  view.DESK_W = w;
  view.DESK_H = h;
  center.x = w / 2;
  center.y = h / 2;
}
function startNewMatch(keepPreview = false, practice = false) {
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
    practice,
    randomState: Math.floor(Math.random() * 4294967296),
    bounds: { ...OPEN },
    revision: 0,
    hand: dealPowers(),
    picks: [],
    limit: 1,
    models: dealModels(),
    editions: seats.map(() => pick(['standard', 'epic', 'mythic'])),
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
  document.body.dataset.phase = 'dice_roll';
  document.body.classList.remove('compact');
  $('overlay-result').classList.add('hidden');
  $('practice-tools').hidden = !practice;
  $('overlay-dice').classList.add('hidden');
  $('home').hidden = practice;
  $('shuffle').hidden = true;
  $('solo-grid').hidden = false;
  $('back-home').hidden = false;
  if (!practice) document.body.classList.add('lobby');
  else document.body.classList.remove('lobby');
  resizeCanvas();
  $('dice-face').textContent = '';
  $('dice-result-text').textContent = '';
  $('dice-face').style.transform = '';
  $('venue').disabled = false;
  $('btn-roll-dice').disabled = false;
  $('learn').disabled = false;
  $('power-toast').classList.add('hidden');
  hideBanner();
  updateHUD();
  wake();
  if (!practice) $('single').focus({ preventScroll: true });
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
  for (const p of game.state.pens) {
    p.hitBy = null;
    p.direct = p.glide = false;
  }
}
function rebirth(p) {
  D.phoenix.apply({ p });
  const s = game.state;
  clearPose(
    s,
    p,
    { x: s.bounds.w / 2, y: s.bounds.h / 2, angle: p.angle },
    s.pens.filter((q) => q !== p && visible(q)),
    4,
  );
  s.contacts.clear();
  remember('cast', p.player, [], 'phoenix');
  castFX('phoenix', p);
  sfx.playPower('phoenix');
  showToast(tag(p.player) + ' reborn · Uncapped · +25% knockback');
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
  const host = p.hostRound === game.state.round && byID(p.host);
  if (host && visible(host) && !p.silence) {
    p.host = null;
    const { x, y, angle } = host;
    Object.assign(p, { x, y, angle, tip: null, hitBy: null, vx: 0, vy: 0, omega: 0 });
    if (host.phoenix && !host.silence) {
      rebirth(host);
      castFX('telesoul', p);
      sfx.playPower('telesoul');
      return 'saved';
    }
    host.eliminated = true;
    settleContracts(game.state, host.player);
    host.fallProgress = 1;
    host.hitBy = null;
    if (game.state.pens.some((q) => q !== p && visible(q) && contact(p, q, 0))) respawn(p);
    credited(p);
    game.state.finisher = p;
    remember('out', p.player, [host.player], 'telesoul');
    castFX('telesoul', p);
    sfx.playPower('telesoul');
    showToast(tag(p.player) + ' took ' + tag(host.player) + '’s place');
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
    showToast('⏳ ' + tag(p.player) + ' revived · Penalty · 2 turns');
    return 'saved';
  }
  if (p.phoenix && !p.silence) {
    rebirth(p);
    return 'saved';
  }
  if (game.state.round > 1 && source && source !== p) {
    game.state.finisher = source;
    credited(source);
  }
  remember('out', source?.player, [p.player], cause);
  p.eliminated = true;
  settleContracts(game.state, p.player);
  p.fallProgress = view.reduced ? 1 : 0;
  p.fall = { vx: p.vx, vy: p.vy, spin: p.omega, rate: p.tip?.rate || 0, pitch: p.tip?.pitch || 0 };
  // Thunder Burst has one strike per cast. Thunder Crush sounds at contact.
  if (cause !== 'thunder') sfx.playFall();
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
    if (fx.field) {
      const scale = ({ x, y }) => ({ x: x * ratio, y: y * ratio });
      fx.radius *= ratio;
      fx.field = { left: scale(fx.field.left), right: scale(fx.field.right), radius: fx.radius };
    }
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
  for (const q of left)
    if (q.weightless) {
      for (const tip of [q.weightless.left, q.weightless.right]) {
        tip.x *= ratio;
        tip.y *= ratio;
      }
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
  if (!game.state.practice && left.length > 1 && left.length <= 3 && !game.state.compact) finalDesk(left);
  if (left.length > 1) return false;
  game.state.controlledPlayer = null;
  game.state.melter = null;
  game.state.pendingPower = null;
  captureFrame(true);
  phase('match_over');
  const winner = left[0] || game.state.finisher;
  game.state.winner = winner;
  $('overlay-result').classList.toggle('victory', !!winner);
  $('result-badge').textContent = winner ? 'Match victory' : 'Match drawn';
  $('btn-play-again').textContent = game.state.practice ? 'Reset practice' : 'Play again';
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
  recordRound(game.state);
  resetCredit();
  game.state.skipEcho = false;
  game.state.aiUsed = false;
  const p = owner();

  if (!p) return finishTurn();
  const s = game.state;
  p.infinity = 0;
  if (p.weightless) {
    p.weightless = null;
    if (s.pens.some((q) => visible(q) && q.floating && (q.vx || q.vy || q.omega))) {
      s.settling = true;
      return phase('moving');
    }
  }
  if (p.thunderRounds) p.thunderRounds--;
  if (p.pendingPenalty) {
    if (p.pendingPenalty >= 2)
      showToast(tag(p.player) + ' missed the contract · ' + p.pendingPenalty + ' Penalty turns');
    p.penalty = Math.max(p.penalty || 0, p.pendingPenalty);
    p.pendingPenalty = 0;
  }
  s.servingPenalty = !!p.penalty;
  p.afterglow = false;
  p.anchorTail = false;
  s.canBind = false;
  p.paralyzed = false;
  p.spirit = false;
  if (p.clawBoost) {
    p.overdrive = true;
    p.clawBoost = false;
  }

  if (p.anchored || p.debt || p.exhausted) {
    const note = p.anchored ? 'Anchored' : p.exhausted ? 'Exhausted' : 'Borrowed Time';
    p.exhausted = false;
    p.debt = false;
    showToast(tag(p.player) + ' · ' + note);
    phase('skip', 850);
    return;
  }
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
  if (p.reward) {
    p.reward = false;
    p.freezerShotsLeft++;
    showToast(tag(p.player) + ' won the contract · Two moves');
  }
  ready();
}
export function returnToDesk(p) {
  p.spirit = true;
  castFX('return', p);
  sfx.playPower('return');
  showToast(tag(p.player) + ' · Spirit Realm Protection');
  p.freezerShotsLeft = 0;
  finishTurn();
}
export function bindSoul() {
  const s = game.state,
    p = owner(),
    q = active();
  if (
    !s.canBind ||
    game.paused ||
    !p ||
    !q ||
    !s.controlledPlayer ||
    s.drag.active ||
    !['aim', 'ai_thinking'].includes(s.phase)
  )
    return;
  p.host = q.player;
  p.hostRound = s.round;
  s.canBind = false;
  p.freezerShotsLeft = 0;
  castFX('telesoul', p, q);
  showToast('Soul bound until round end');
  finishTurn();
}
function ready() {
  if (result()) return;
  if (!owner() || !active()) return finishTurn();
  const s = game.state;
  s.limit = s.controlledPlayer ? s.controlLimit || 0.5 : 1;
  s.limit = Math.min(s.limit, flickLimit(active()), flickLimit(owner()));
  if (owner().isCPU) {
    const m = minds.get(owner().player);
    phase('ai_thinking', 1250 + 590 * m.safety + nextRandom(game.state) * 500);
  } else phase('aim');
}
function finishTurn() {
  if (result()) return;
  const p = owner();
  if (p?.gates) p.gates--;
  if (p && active() && p.freezerShotsLeft) {
    p.freezerShotsLeft--;
    if (p.freezeCount && --p.freezeCount === 1) p.overdrive = false;
    if (p.finalBoost && !p.freezerShotsLeft) p.overdrive = true;
    if (p.swapBoost) {
      p.overdrive = false;
      p.swapBoost = false;
    }
    showToast('↻ ' + tag(p.player) + ' • ' + (1 + p.freezerShotsLeft) + ' extra move(s)');
    return ready();
  }
  if (p) {
    if (p.enraged) p.enraged--;
    if (p.sleepRounds) p.sleepRounds--;
    if (p.spec.passive === 'nova' && (p.badLuck || (game.state.servingPenalty && p.penalty)))
      p.rekindled = true;
    if (game.state.servingPenalty && p.penalty) p.penalty--;
    if (p.pendingPenalty) {
      p.penalty = Math.max(p.penalty || 0, p.pendingPenalty);
      p.pendingPenalty = 0;
    }
    if (p.silence) p.silence--;
    if (p.hypnosis) p.hypnosis = null;
    if (p.anchored && --p.anchored === 0) p.anchorTail = true;
    p.badLuck = p.flipped = p.finalBoost = p.swapBoost = p.weakBorrow = false;
    p.freezeCount = 0;
    p.gates = 0;
    p.strings = null;
    p.overdrive = false;

    p.freezerShotsLeft = 0;
  }
  game.state.canBind = false;
  game.state.controlLimit = null;
  game.state.echo = null;
  game.state.limit = 1;
  game.state.controlledPlayer = null;
  game.state.remaining.delete(game.state.turn);
  const s = game.state;
  if (!survivors().some((q) => s.remaining.has(q.player))) {
    s.round++;
    s.remaining = new Set(survivors().map((q) => q.player));
    if (s.round === 2) showToast('Round 2 • Powers unlocked');
    s.initiative = [...s.order].sort((a, b) => Number(!!byID(b)?.priority) - Number(!!byID(a)?.priority));
    for (const q of survivors()) {
      q.host = null;
      if (q.priority) {
        q.clawBoost = q.priority === 'boost';
        q.priority = null;
      }
    }
    s.turn = s.initiative.find((id) => s.remaining.has(id));
  } else {
    const order = s.initiative || s.order,
      i = order.indexOf(s.turn);
    s.turn = [...order.slice(i + 1), ...order.slice(0, i + 1)].find((id) => s.remaining.has(id) && byID(id));
  }
  s.turnSerial++;
  beginTurn();
}
function roll() {
  if (game.paused || game.state.phase !== 'dice_roll' || game.state.dice) return;
  sfx.init();
  const state = game.state;
  sfx.warmPowers(Object.values(state.hand));
  // Prepare static art while the order is shuffled, before the first playable frame.
  const warm = () => {
    if (game.state === state && state.phase === 'dice_roll' && !view.cache) prepareDesk();
  };
  if (globalThis.requestIdleCallback) requestIdleCallback(warm, { timeout: 500 });
  else setTimeout(warm, 80);
  $('venue').disabled = true;
  $('learn').disabled = true;
  $('back-home').hidden = true;
  $('solo-grid').hidden = true;
  $('shuffle').hidden = false;
  $('btn-roll-dice').disabled = true;
  $('btn-roll-dice').textContent = 'Shuffling…';
  game.state.order = shuffle();
  game.state.dice = { winner: game.state.order[0], ticks: view.reduced ? 11 : 0, next: game.clock };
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
