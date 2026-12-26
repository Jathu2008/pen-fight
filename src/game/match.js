import { prepareTeamDraw, revealPairs } from '../ui/team-draw.js';
import { recordRound, clearPose, settleContracts, restoreTraits, expireStolen } from '../abilities/rounds.js';
import { credited, flickLimit, consumePenaltyTrait, setTraitFlag } from './traits.js';
import { support } from '../physics/support.js';
import { definitions as D } from '../abilities/definitions.js';
import { nextRandom } from './random.js';
import {modeOf,teamMode,validCount,shuffleMode,lastSide,friendlyElimination,allies,initializeTeamPassives,chaosRound} from './modes.js';
import {POWER_KEYS} from '../data/powers.js';
import {config} from '../runtime.js';
import { remember } from '../ai/memory.js';
import { $, canvas, center, game, pick, view } from '../runtime.js';
import { dealPowers, minds, resetMinds } from '../ai/strategy.js';
import { sfx } from '../audio.js';
import { FINAL, OPEN, surfaces, arenaFor } from '../data/desks.js';
import { wake } from './loop.js';
import { cpuPlace, findSpot, respawn, startEdit, startPlacement } from './placement.js';
import { castFX } from './powers.js';
import { captureFrame, endPlayback, film, resetFilm, showResult } from './replay.js';
import { active, byID, dealModels, owner, seats, shuffle, survivors, tag, unlockPowers } from './roster.js';
import { dimensionOpen, edgeSpace, visible, lengthOf, bodyOffset } from '../physics/body.js';
import { clack } from '../physics/collisions.js';
import { contact, inside } from '../physics/geometry.js';
import { makeSurface } from '../physics/terrain.js';
import { prepareDesk } from '../render/desk.js';
import { spawnSparks } from '../render/effects.js';
import { resizeCanvas } from '../render/viewport.js';
import { displayOrder, hideBanner, humanSlots, showToast, updateHUD } from '../ui/hud.js';
import { cancelDrag } from '../ui/input.js';
import {recordOut} from './progression-rules.js';
import {masteryPassive,masteryKO,masteryReturn,masteryContract,masteryImmunity,masteryAction} from './mastery-events.js';
import {startProgress,finishLocalProgress,clearMatchStats} from '../ui/progression.js';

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
  if (game.network) return game.network.leave();
  if(game.state?.tutorial)game.paused=false;game.tutorialTick=null;
  const tutorial=$('tutorial-panel');if(tutorial)tutorial.hidden=true;document.body.classList.remove('tutorial-match');
  if(game.sandboxPaused){game.sandboxPaused=false;game.paused=false;}
  if($('sandbox-controls'))$('sandbox-controls').hidden=true;
  if(game.state?.experiment&&game.state.experimentPriorDifficulty)config.aiDifficulty=game.state.experimentPriorDifficulty;
  endPlayback(false);
  resetFilm();
  const mode=practice?'classic':modeOf(config.mode),count=practice?8:validCount(mode,config.seatCount,true)?config.seatCount:8;
  const opening=arenaFor(count);setDesk(opening);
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
    practice,mode,
    randomState: Math.floor(Math.random() * 4294967296),
    bounds: { ...opening },
    revision: 0,
    hand: dealPowers(count),
    picks: [],
    limit: 1,
    models: dealModels(count),
    editions: seats.slice(0,count).map(() => pick(['standard', 'epic', 'mythic'])),
    turnSerial: 0,
    ticks: 0,
    surface,
    order: seats.slice(0,count),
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
  startProgress(game.state);clearMatchStats();
  if(mode==='chaos')for(const id of game.state.order)game.state.hand[id]=POWER_KEYS[Math.floor(nextRandom(game.state)*POWER_KEYS.length)];
  $('game-canvas').classList.remove('close-in');
  document.body.dataset.phase = 'dice_roll';
  document.body.classList.remove('compact');
  $('overlay-result').classList.add('hidden');
  $('practice-tools').hidden = !practice;
  $('overlay-dice').classList.add('hidden');
  $('home').hidden = practice;
  $('shuffle').hidden = true;
  $('skip-draw').onclick = null;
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
    p.direct = false; // Slipstream persists until impact or the next flick.
    p.externalMotion = false;
    p.puppetProtected = false;
  }
}
// Fraction of the physical pen axis in the union of the four edge bands.
export function edgeBandFraction(p, bounds, width = lengthOf(p)) {
  const L = lengthOf(p),
    c = Math.cos(p.angle),
    d = Math.sin(p.angle);
  const x = p.x + bodyOffset(p) * c - (L * c) / 2,
    y = p.y + bodyOffset(p) * d - (L * d) / 2;
  let lo = 0,
    hi = 1;
  for (const [a, v, min, max] of [
    [x, L * c, width, bounds.w - width],
    [y, L * d, width, bounds.h - width],
  ]) {
    if (max <= min) return 1;
    if (Math.abs(v) < 1e-12) {
      if (a < min || a > max) return 1;
      continue;
    }
    const t = (min - a) / v,
      u = (max - a) / v;
    lo = Math.max(lo, Math.min(t, u));
    hi = Math.min(hi, Math.max(t, u));
  }
  return 1 - Math.max(0, hi - lo);
}
export function phoenixPose(s, p) {
  const L = lengthOf(p),
    { w, h } = s.bounds;
  const rivals = s.pens.filter((q) => q !== p && visible(q));
  const valid = (q) =>
    inside(q) && edgeBandFraction(q, s.bounds, L) >= 0.5 - 1e-10 && rivals.every((r) => !contact(q, r, 4));
  for (let i = 0; i < 2048; i++) {
    const angle = nextRandom(s) * Math.PI * 2,
      side = Math.floor(nextRandom(s) * 4);
    const a = nextRandom(s),
      b = nextRandom(s) * L;
    const q = {
      ...p,
      angle,
      x: side === 0 ? b : side === 1 ? w - b : a * w,
      y: side === 2 ? b : side === 3 ? h - b : a * h,
    };
    if (valid(q)) return { x: q.x, y: q.y, angle };
  }
  for (let x = 5; x < w; x += 10)
    for (let y = 5; y < h; y += 10)
      for (let a = 0; a < 16; a++) {
        if (Math.min(x, y, w - x, h - y) > L) continue;
        const q = { ...p, x, y, angle: (a * Math.PI) / 8 };
        if (valid(q)) return { x, y, angle: q.angle };
      }
  return null;
}
function rebirth(p) {
  D.phoenix.apply({ p,s:game.state });
  const s = game.state;
  if (p.player === s.turn) s.servingRebirthDebuff = false;
  const pose = phoenixPose(s, p);
  if (!pose) throw Error('No legal Phoenix edge return');
  Object.assign(p, pose, { tip: null, hitBy: null, vx: 0, vy: 0, omega: 0 });
  s.contacts.clear();
  remember('cast', p.player, [], 'phoenix');masteryPassive(game.state,p,'phoenix');
  castFX('phoenix', p);
  sfx.playPower('phoenix');
  showToast(tag(p.player) + ' reborn · Uncapped · Rebirth Debuff 2 turns');
}
function masteryElimination(source,cause,victim){const s=game.state,keys=masteryKO(s,source,cause,victim)||[],mastered=s.localMastered||[];const key=keys.find(k=>mastered.includes(k));if(key){const player=s.pens.find(q=>q.player===1);if(player)castFX(key,player,victim,{mastery:true,duration:1050});}}
function kill(p, cause, source = p.hitBy) {
  if (!p||p.eliminated) return 'out';
  if(friendlyElimination(game.state,p,source,cause)){if(cause==='ringout'||!support(p).stable)respawn(p);p.hitBy=null;return 'saved';}
  if (
    cause !== 'pandora-cataclysm' &&
    (p.borrowedImmune === game.state.round || (cause === 'ringout' && p.puppetProtected && !p.externalMotion))
  ) {
    if (cause === 'ringout' || !support(p).stable) respawn(p);
    p.hitBy = null;if(p.borrowedImmune===game.state.round)masteryImmunity(game.state,p);
    showToast(
      tag(p.player) +
        (p.borrowedImmune === game.state.round ? ' · Borrowed Time protected' : ' · Redirect protected'),
    );
    return 'saved';
  }
  if (game.state.round === 1 && p.player !== game.state.turn) {
    respawn(p);
    showToast(tag(p.player) + ' returned • Round 1 penalty');
    const shooter = owner();
    if (shooter) {if(game.state.tutorial)game.state.tutorialPenalty=shooter.player;kill(shooter, 'penalty');}
    return 'saved';
  }
  const host = cause !== 'pandora-cataclysm' && p.hostRound === game.state.round && byID(p.host);
  if (host && !allies(p,host) && visible(host) && !p.silence && host.borrowedImmune !== game.state.round) {
    p.host = null;
    const { x, y, angle } = host;
    Object.assign(p, { x, y, angle, tip: null, hitBy: null, vx: 0, vy: 0, omega: 0 });
    if (game.state.round >= 2 && host.phoenix && !host.silence) {
      rebirth(host);
      castFX('telesoul', p);
      sfx.playPower('telesoul');
      return 'saved';
    }
    recordOut(game.state,host);host.eliminated = true;
    settleContracts(game.state, host.player);
    host.fallProgress = 1;
    host.hitBy = null;
    if (game.state.pens.some((q) => q !== p && visible(q) && contact(p, q, 0))) respawn(p);
    credited(p);masteryElimination(p,'telesoul',host);
    game.state.finisher = p;
    remember('out', p.player, [host.player], 'telesoul');
    castFX('telesoul', p);
    sfx.playPower('telesoul');
    showToast(tag(p.player) + ' took ' + tag(host.player) + '’s place');
    return 'saved';
  }
  if (cause !== 'pandora-cataclysm' && p.echoRescue && !p.silence) {
    const echo = p.echoRescue;
    p.echoRescue = null;
    if (
      (echo !== 'dimension' || (cause === 'ringout' && dimensionOpen(game.state, p))) &&
      nextRandom(game.state) < 0.2
    ) {
      respawn(p);
      p.deathPenalty = 3;
      p.timeScar = true;
      p.freezerShotsLeft = 0;
      if (p.player === game.state.turn) game.state.servingDeathPenalty = false;
      showToast(tag(p.player) + ' · Faint soul echo saved');
      return 'saved';
    }
  }
  if (cause !== 'pandora-cataclysm' && game.state.round >= 2 && p.timeTurner && !p.silence) {
    p.hitBy = null;
    D.timeturner.apply({ p,s:game.state });
    remember('cast', p.player, [], 'timeturner');masteryPassive(game.state,p,'timeturner');
    respawn(p);
    const edgeReturn = findSpot(p, p, (v) => edgeSpace(v) < 105);
    if (edgeReturn) Object.assign(p, edgeReturn);
    if (p.player === game.state.turn) game.state.servingDeathPenalty = false;
    p.freezerShotsLeft = 0;
    p.overdrive = false;
    castFX('timeturner', p);
    sfx.playRegen();
    showToast(tag(p.player) + ' revived · Death Penalty · 2 turns','hourglass');
    return 'saved';
  }
  if (cause !== 'pandora-cataclysm' && game.state.round >= 2 && p.phoenix && !p.silence) {
    rebirth(p);
    return 'saved';
  }
  if (game.state.round > 1 && source && source !== p) {
    game.state.finisher = source;
    credited(source);masteryElimination(source,cause,p);
  }
  remember('out', source?.player, [p.player], cause);
  recordOut(game.state,p);p.eliminated = true;
  settleContracts(game.state, p.player);
  p.fallProgress = view.reduced ? 1 : 0;
  p.fall = { vx: p.vx, vy: p.vy, spin: p.omega, rate: p.tip?.rate || 0, pitch: p.tip?.pitch || 0 };
  // Thunder Burst has one strike per cast. Thunder Crush sounds at contact.
  if (cause !== 'thunder') sfx.playFall();
  spawnSparks(p.x, p.y, 16, '#d57e87',{material:'elimination',angle:Math.atan2(p.vy,p.vx)});
  showToast(tag(p.player) + ' out');
  updateHUD();
  return 'out';
}
// Change the playing area only after a complete shot or power resolves.
function finalDesk(left) {
  const ratio = FINAL.w / game.state.bounds.w;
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
    if(dot.impact){dot.impact.x*=ratio;dot.impact.y*=ratio;}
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
  showToast('Final desk • ' + left.length + ' pens left');
}
function result() {
  const left = survivors();
  if (!game.state.practice && left.length > 1 && left.length <= 3 && !game.state.compact) finalDesk(left);
  if (!lastSide(left)) return false;
  game.state.controlledPlayer = null;
  game.state.melter = null;
  game.state.pendingPower = null;
  captureFrame(true);
  phase('match_over');
  const winner = left[0] || game.state.finisher;
  game.state.winner = winner;
  finishLocalProgress(game.state,winner);
  $('overlay-result').classList.toggle('victory', !!winner);
  $('result-badge').textContent = winner ? 'Match victory' : 'Match drawn';
  $('btn-play-again').textContent = game.state.practice ? 'Reset practice' : 'Play again';
  $('result-title').textContent = winner ? (winner.team!=null?'Team '+winner.team:tag(winner.player)) + ' wins!' : 'Draw';
  $('result-subtitle').textContent =
    (left.length ? (winner?.team!=null?'Last team standing':'Last pen standing') : winner ? 'Final blow • Mutual knockout' : 'No surviving pens') +
    ' • Round ' +
    game.state.round;
  $('btn-replay').hidden = !film.frames.length;
  $('overlay-result').classList.toggle('reveal', !view.reduced);
  if (!view.reduced && game.state.pens.some((p) => p.eliminated && p.fallProgress < 1))
    game.state.due = game.clock + (game.state.casts.some((f) => f.stolen === 'cataclysm') ? 1820 : 620);
  else showResult();
  if (winner) sfx.playWin();
  return true;
}
function beginTurn() {
  masteryAction(game.state);
  if (game.state.round >= 2)
    for (const q of survivors()) {
      unlockPowers(q);
      restoreTraits(q, game.state.round);
      expireStolen(q, game.state.round);
      if (q.borrowedImmune !== game.state.round) q.borrowedImmune = null;
    }
  initializeTeamPassives(game.state);
  if(chaosRound(game.state)){sfx.warmPowers(game.state.pens.filter(q=>!q.eliminated).map(q=>q.assignedPower));showToast('Chaos · New powers for every survivor');}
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
  if (p.thunderRounds && --p.thunderRounds === 0) p.thunderStrikes = {};
  if (p.pendingPenalty) {
    if (p.pendingPenalty >= 2)
      showToast(tag(p.player) + ' missed the contract · ' + p.pendingPenalty + ' Penalty turns');
    p.penalty = Math.max(p.penalty || 0, p.pendingPenalty);
    p.pendingPenalty = 0;
  }
  s.servingPenalty = !!p.penalty;
  s.servingDeathPenalty = !!p.deathPenalty;
  s.servingRebirthDebuff = !!p.rebirthDebuff;
  p.afterglow = false;
  setTraitFlag(p, 'aurora', 'afterglow', false);
  p.anchorTail = false;
  s.canBind = false;
  p.paralyzed = false;
  p.spirit = false;

  if (p.anchored || p.debt || p.dimensionSkip) {
    const note = p.anchored ? 'Anchored' : p.dimensionSkip ? 'Dimension Break recovery' : 'Borrowed Time';

    p.dimensionSkip = false;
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
    showToast(tag(p.player) + ' is asleep','sleep');
    phase('sleep', 900);
    return;
  }
  if (p.reward) {
    p.reward = false;masteryContract(game.state,p);
    p.freezerShotsLeft++;
    p.overdrive = true;
    p.finalBoost = true;
    showToast(tag(p.player) + ' won the contract · Two Overdrive moves');
  }
  ready();
}
export function returnToDesk(p) {
  p.spirit = true;masteryReturn(game.state,p);
  castFX('return', p);
  sfx.playPower('return');
  showToast(tag(p.player) + ' · Spirit Realm Protection');
  p.freezerShotsLeft = 0;
  finishTurn();
}
export function bindSoul() {
  if (game.network) return game.network.action('bind');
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
  s.controlFollowup = false;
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
  if (game.network) return game.network.action('hold');
  if (result()) return;
  const p = owner();
  if (p && game.state.controlledPlayer && game.state.controlFollowup) {
    game.state.controlledPlayer = null;
    game.state.controlFollowup = false;
    game.state.canBind = false;
    game.state.controlLimit = null;
    game.state.aiUsed = false;
    return ready();
  }
  if (p && active() && p.freezerShotsLeft) {
    p.freezerShotsLeft--;
    if (p.freezeCount && --p.freezeCount === 1) p.overdrive = false;
    if (p.finalBoost && !p.freezerShotsLeft) p.overdrive = true;

    showToast('↻ ' + tag(p.player) + ' • ' + (1 + p.freezerShotsLeft) + ' extra move(s)');
    return ready();
  }
  if (p) {
    if (p.enraged) p.enraged--;
    if (p.sleepRounds) p.sleepRounds--;
    consumePenaltyTrait(p,game.state.servingPenalty);
    if (game.state.servingPenalty && p.penalty) p.penalty--;
    if (game.state.servingDeathPenalty && p.deathPenalty) p.deathPenalty--;
    if (game.state.servingRebirthDebuff && p.rebirthDebuff) p.rebirthDebuff--;
    if (p.pendingPenalty) {
      p.penalty = Math.max(p.penalty || 0, p.pendingPenalty);
      p.pendingPenalty = 0;
    }
    if (p.silence) p.silence--;
    if (p.hypnosis) p.hypnosis = null;
    if (p.anchored && --p.anchored === 0) p.anchorTail = true;
    p.badLuck = p.luckyBreak = p.flipped = p.finalBoost = p.weakBorrow = false;
    p.freezeCount = 0;

    p.strings = null;
    p.overdrive = false;

    p.freezerShotsLeft = 0;
  }
  game.state.canBind = false;
  game.state.controlLimit = null;
  game.state.echo = null;
  game.state.limit = 1;
  game.state.controlledPlayer = null;
  game.state.controlFollowup = false;
  game.state.aiPreviousSeat=game.state.turn;
  game.state.remaining.delete(game.state.turn);
  const s = game.state;
  if (!survivors().some((q) => s.remaining.has(q.player))) {
    s.round++;
    s.remaining = new Set(survivors().map((q) => q.player));
    if (s.round === 2) showToast('Round 2 • Powers and traits unlocked');
    s.initiative = [...s.order];
    for (const q of survivors()) {
      q.host = null;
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
  game.state.order = shuffleMode(game.state.order,game.state.mode,()=>nextRandom(game.state));
  const teams = teamMode(state.mode);
  const total = teams ? state.order.length / 2 : 12;
  const instant = view.reduced || document.documentElement.dataset.motionSpeed === 'instant'
    || matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('shuffle').classList.toggle('team-draw', teams);
  $('draw-title').textContent = teams ? 'Team Draw' : 'Turn order';
  if (teams) prepareTeamDraw(state);
  state.dice = {winner: state.order[0], teams, total, instant, ticks: instant ? total-1 : 0, next: game.clock};
  $('skip-draw').onclick = () => {
    if (state !== game.state || !state.dice || game.paused) return;
    startPlacement(state.dice.winner);
  };
  $('skip-draw').focus({preventScroll:true});
  wake();
}
function diceStep() {
  const d = game.state.dice;
  if (game.clock < d.next) return;
  if (d.ticks === d.total) return startPlacement(d.winner);
  d.ticks++;
  const done = d.ticks === d.total;
  if (d.teams) {
    revealPairs(d.ticks);
    $('dice-result-text').textContent = 'Team draw ' + d.ticks + ' / ' + d.total;
  } else {
    displayOrder(done ? game.state.order : shuffleMode(game.state.order,game.state.mode));
  }
  if (done) {
    $('btn-roll-dice').textContent = 'Placing pens…';
    $('dice-result-text').textContent = tag(d.winner) + ' leads • ' + humanSlots();
    sfx.playPower();
  } else clack(3);
  d.next = game.clock + (d.instant ? 0 : done ? 650 : d.teams ? 340 : 70);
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
