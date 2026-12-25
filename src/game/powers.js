import {castOutcome} from '../render/cast-outcome.js';
import {CAST_INTRO_MS} from './cinematic-clock.js';
import { definitions as D } from '../abilities/definitions.js';
import { inventory, transition, validate, targetingPreview, touchesCircle } from '../abilities/engine.js';
import { nextRandom } from './random.js';
import { remember } from '../ai/memory.js';
import {captureMastery,masteryCast,masteryBlock} from './mastery-events.js';
import { $, canvas, config, game, view } from '../runtime.js';
import { sfx } from '../audio.js';
import { POWER_META } from '../data/powers.js';
import { wake } from './loop.js';
import { finishTurn, kill, phase, ready } from './match.js';
import { placeAt, legal } from './placement.js';
import { captureFrame, startClip } from './replay.js';
import { active, byID, living, owner, tag } from './roster.js';
import { lengthOf, edgeSpace } from '../physics/body.js';
import { getPenEndpoints, nearest } from '../physics/geometry.js';
import { edges } from '../physics/collisions.js';

import { banner, showToast } from '../ui/hud.js';
import { cancelDrag, finishDrag } from '../ui/input.js';

function castFX(key, p, q = null, extra = {}) {
  game.state.casts.push({
    key,
    x: p.x,
    y: p.y,
    angle: p.angle,
    player: p.player,
    length: lengthOf(p),
    to: q && { x: q.x, y: q.y, angle: q.angle || 0, player: q.player },
    start: game.clock,
    duration: view.reduced ? 950 : q ? 2520 : 2100,...extra,
  });
  wake();
}
// Both contact retaliation and targeted casts consume the charge before feedback.
function shieldFeedback(q) {
  // Public block receipt and shield animation on every successfully blocked cast.
  castFX('block', q, q);
  remember('cast', q.player, [], 'shield');masteryBlock(game.state,q);
  sfx.playPower(D.shield.audio);
  castFX('shield', q);
}
function ward(q) {
  if (!q.shieldRounds && !q.echoShield) return false;
  if (q.echoShield) q.echoShield = 0;
  else D.shield.apply({ p: q,s:game.state });
  shieldFeedback(q);
  showToast('🛡 ' + tag(q.player) + ' blocked • ' + q.shieldRounds + ' left');
  return true;
}

function options() {
  return game.network ? game.network.options() : inventory(game.state);
}
export function inspectPower(spell,area=false){
  if(!spell)return null;
  return targetingPreview(game.state,spell,area,game.network?game.network.candidates(spell):null);
}
function candidates(s,area=false) {
  const preview=inspectPower(s,area);
  return preview?game.state.pens.filter(q=>preview.ids.includes(q.player)):[];
}
// UI-only state is scoped to the exact live state/turn/revision, not saved or sent.
export function currentPowerPreview(){
  const state=game.state, pending=state.phase==='select_target'?state.pendingPower:null;
  if(pending)return inspectPower(pending);
  const p=game.powerPreview;
  if(!p||p.state!==state||p.revision!==state.revision||state.phase!=='aim'||state.drag.active||owner()?.isCPU||game.network&&!game.network.canAct())return null;
  return inspectPower(p.spell,p.area);
}
export function previewPower(spell,area=false){
  game.powerPreview=spell?{state:game.state,revision:game.state.revision,spell,area}:null;
  wake();
}
function resolveCast(spell, targets = [], moves = [], requestArea=false) {
  const s = game.state,
    p = owner(),
    a = active(),
    key = spell.key,
    d = D[key];
  const list = options(),
    slot = list.includes(spell)
      ? list.indexOf(spell)
      : list.findIndex((o) => o.key === key && !!o.weak === !!spell.weak && o.sourceSeat===spell.sourceSeat && o.bankIndex===spell.bankIndex);
  const area = requestArea || !!spell.area || d.target === 'area';
  const ids = !area && ['one', 'choice'].includes(d.target) ? targets.map((q) => q.player) : [];
  if (game.network) return game.network.action('cast', { slot: spell.slot ?? slot, area, ids, moves });
  const cmd={revision:s.revision,slot,area,ids,moves};
  if(s.cinematic||!validate(s,cmd,s.turn)){if(p?.isCPU)ready();else{cancelAction();showToast('Cast rejected · Power kept');}return false;}
  s.cinematic={key:d.feedback,player:p.player,weak:!!list[slot]?.weak,start:game.clock,priorPhase:s.phase,command:{slot,area,ids:[...ids],moves:moves.map(m=>({...m}))}};
  startClip();phase('power_cinematic',CAST_INTRO_MS);
  if(!['roulette','ringstealer'].includes(key))sfx.playPower(d.audio);
  return true;
}
export function finishCinematicCast(){
  const s=game.state,intro=s.cinematic;if(!intro||s.phase!=='power_cinematic'||game.clock-intro.start<CAST_INTRO_MS-1e-6)return false;
  const p=owner(),a=active(),{slot,area,ids,moves}=intro.command;
  s.cinematic=null;s.phase=intro.priorPhase;
  const list=options(),spell=list[slot],key=spell?.key,d=D[key];
  if(!p||!a||!d){ready();return false;}
  const origin={...a},masteryBefore=captureMastery(s,p,spell);
  const outcome=transition(s,{revision:s.revision,slot,area,ids,moves},s.turn);
  if (!outcome) {
    if (p?.isCPU) ready();
    else {cancelAction();if(s.phase==='aim')ready();showToast('Cast rejected · Power kept');}
    return false;
  }
  const { hits, blocked, events, next, weak } = outcome;
  remember('cast', p.player, key === 'hypnosis' ? [] : hits.map((q) => q.player), key);
  masteryCast(s,p,key,hits,events,masteryBefore);
  if (key !== 'telesoul') s.canBind = false;
  const focus = key === 'blackhole' ? { ...origin, ...moves[0] } : origin;
  const cataclysm = events.some((e) => e.type === 'cataclysm');
  const receipt=castOutcome({hits:hits.length,blocked:blocked.length,expectsTargets:area||ids.length>0,draw:events.find(e=>e.type==='draw')?.count||0,theft:events.find(e=>e.type==='theft')?.count||0,cataclysm});
  const drawKeys=key==='pandora'&&!p.isCPU&&receipt.draw?p.bank.slice(-receipt.draw).map(card=>card.key):undefined;
  castFX(d.feedback, focus,null,{introPlayed:true,outcome:receipt,...(drawKeys?{drawKeys}:{})});
  if (cataclysm) s.casts.at(-1).stolen = 'cataclysm';
  const flip = events.find((e) => e.type === 'flip');
  s.casts.at(-1).weak = weak;
  if (flip) s.casts.at(-1).heads = flip.win;
  const theft = events.find((e) => e.type === 'theft');
  if (theft) s.casts.at(-1).stolen = theft.count;
  if(['roulette','ringstealer'].includes(key))sfx.playPower(d.audio, flip?.win ?? theft?.count);
  if (!p.isCPU && outcome.field && key !== 'hypnosis') {
    const fx = s.casts.at(-1);
    fx.field = outcome.field;
    fx.radius = fx.field.radius;
    fx.showUntil = game.clock + 2700;
    fx.turnSerial = s.turnSerial;
  }
  if (key !== 'hypnosis') for (const q of hits) castFX(key, focus, q);
  if (blocked.length) {
    for (const id of blocked) shieldFeedback(byID(id));
    showToast('Blocked · ' + blocked.map(tag).join(', '));
  } else if (!hits.length && (area || ids.length)) showToast('Missed · No target in reach');
  else showToast(tag(p.player) + ' · ' + POWER_META[key].name);
  for (const e of events) {
    if (e.type === 'flip')
      showToast(
        e.win ? (weak ? 'Two moves' : 'Lucky Break · Three boosted moves') : 'Short Straw-ed · 50% flick',
      );
    if (e.type === 'knockout') kill(byID(e.id), 'thunder', p);
    if (e.type === 'cataclysmKO' && byID(e.id)) kill(byID(e.id), 'pandora-cataclysm', p);
    if (e.type === 'cataclysm') showToast('PANDORA · CATACLYSM');
    if (e.type === 'theft' && e.count) showToast(e.count + ' stolen' + (weak ? '' : ' · +1 move'));
  }
  if (next === 'roll') {
    for (const q of hits) edges(q);
    s.rolling = true;
    phase('moving');
  } else if (next === 'heat') startLava(a, hits, weak);
  else if (next === 'finish') finishTurn();
  else ready();
  captureFrame(true);
  return true;
}
function bolt(a, b) {
  sfx.play('arc');
  game.state.fxBolts.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, life: 1 });
}
function usePower(s = options()[0], area = false) {
  if (game.network && !game.network.canAct()) return;
  const p = owner();
  if (
    !s ||
    p?.silence ||
    game.paused ||
    game.state.phase !== 'aim' ||
    game.state.drag.active ||
    !p ||
    p.isCPU
  )
    return;
  const k = s.key;
  previewPower(null);
  if (k === 'blackhole') {
    game.state.pendingPower = s;
    phase('gravity_pick');
    banner('Choose a point in the highlighted area', true);
    canvas.focus({ preventScroll: true });
    return;
  }
  if (k === 'collaboration') {
    if (living().filter((q) => !q.anchored).length < (s.weak ? 1 : 2))
      return showToast('Wait for a second pen to return');
    game.state.pendingPower = s;
    game.state.snapshot = living().map((q) => ({ q, x: q.x, y: q.y }));
    game.state.proposals = [];
    game.state.collabMovedIds = [];
    phase('collab_move');
    banner(s.weak ? 'Move one pen up to 70 mm' : 'Move two different pens', true);
    return;
  }
  if (D[k].target === 'self') return resolveCast(s);
  if (D[k].target === 'all')
    return resolveCast(
      s,
      living().filter((q) => q !== active() && q !== p),
    );
  const qs = candidates(s, area || k === 'thunderburst');
  if (area || D[k].target === 'area') {
    // Empty fields can still have intentional caster effects. Confirm rather
    // than silently consuming the charge or changing the authoritative rules.
    const key=[s.key,!!s.weak,s.slot,s.sourceSeat,s.bankIndex].join(':');
    const confirmation=game.emptyAreaConfirm;
    if(!qs.length&&(confirmation?.state!==game.state||confirmation.revision!==game.state.revision||confirmation.key!==key)){
      game.emptyAreaConfirm={state:game.state,revision:game.state.revision,key};
      previewPower(s,true);
      return showToast('No opponents in reach · Tap ability again to cast');
    }
    game.emptyAreaConfirm=null;
    return resolveCast(s, qs, [], true);
  }
  if (!qs.length) {const info=inspectPower(s);previewPower(s);return showToast(info?.field?'No eligible opponent in reach · Power kept':'No eligible opponent · Power kept');}

  game.state.pendingPower = s;
  game.state.picks = [];
  phase('select_target');
  banner(
    POWER_META[k].name +
      (['silencer', 'reaper'].includes(k) && !s.weak && qs.length > 1
        ? k === 'reaper'
          ? ' · Pick two pens'
          : ' · Pick up to two pens'
        : ' · Pick one pen') + (inspectPower(s)?.field?' · Inside the marked range':'')+' · '+qs.length+' eligible',
    true,
  );
  canvas.focus({ preventScroll: true });
}
export function pickGravity({ x, y }) {
  const s = game.state,
    a = active();
  if (!a || s.phase !== 'gravity_pick') return;
  if (Math.min(x, y, s.bounds.w - x, s.bounds.h - y) < 0.8 * lengthOf(a))
    return showToast('Choose inside the highlighted area');
  resolveCast(s.pendingPower, [], [{ x, y }]);
}
function pickTarget(q) {
  const s = game.state.pendingPower;
  const picks = game.state.picks;
  if (picks.includes(q) || !candidates(s).includes(q)) return;
  if (['silencer', 'reaper'].includes(s.key) && !s.weak && !picks.length && candidates(s).length > 1) {
    picks.push(q);
    $('cast-one').hidden = s.key === 'reaper';
    banner(tag(q.player) + ' selected · Pick another', true);
    wake();
    return;
  }
  resolveCast(s, [...picks, q]);
}
function cancelAction() {
  game.emptyAreaConfirm=null;
  if(game.powerPreview){previewPower(null);const n=$('ability-preview-info');if(n)n.hidden=true;const b=$('ability-preview-toggle');if(b)b.setAttribute('aria-pressed','false');for(const chip of $('roster-bar')?.children||[]){delete chip.dataset.target;if(chip._baseTitle){chip.title=chip._baseTitle;chip.setAttribute('aria-label',chip.title);}}}
  if (game.network) return game.network.cancel();
  if (game.state.phase === 'relocate') {
    game.state.edit = null;
    phase('aim');
    canvas.focus({ preventScroll: true });
    return;
  }
  if (!['collab_move', 'gravity_pick', 'select_target'].includes(game.state.phase)) return;
  cancelDrag();
  if (game.state.snapshot) for (const { q, x, y } of game.state.snapshot) Object.assign(q, { x, y });
  game.state.snapshot = null;
  game.state.proposals = [];
  game.state.collabMovedIds = [];
  game.state.pendingPower = null;
  game.state.picks = [];
  ready();
  canvas.focus({ preventScroll: true });
}
function startLava(p, targets, weak) {
  const delay = 2000;
  game.state.melter = {
    casterId: p.player,
    showCircles: !owner().isCPU,
    end: game.clock + D.melter.duration,
    targets: targets.map((q) => ({
      player: q.player,
      x: q.x,
      y: q.y,
      r: weak ? D.melter.weakRadius : D.melter.radius(q),
      react: q.isCPU && !q.sleepRounds && !q.anchored ? game.clock + delay : null,
    })),
  };
  phase('melter_escape');
  banner('🌋 Move away from the heat', false);
}
// All three levels wait two seconds. Higher levels sample more safe exits.
export function escapeLava(q, origin, pools, difficulty = config.aiDifficulty) {
  const budget = { hard: 16, expert: 32, grandmaster: 64 }[difficulty] ?? 32;
  let best = null,
    bestScore = -Infinity,
    accepted = 0;
  const evaluate = (pt) => {
    const candidate = { ...q, ...pt };
    if (!legal(candidate)) return;
    accepted++;
    const body = getPenEndpoints(candidate);
    const clearance = Math.min(
      ...pools.map((pool) => {
        const close = nearest(pool, body);
        return Math.hypot(close.x - pool.x, close.y - pool.y) - body.r - pool.r;
      }),
    );
    const score =
      (clearance > 0 ? 10000 : 0) +
      clearance * 2 +
      Math.min(180, edgeSpace(candidate)) * 0.6 +
      (budget >= 32
        ? Math.min(
            200,
            ...living()
              .filter((p) => p !== q)
              .map((p) => Math.hypot(p.x - pt.x, p.y - pt.y)),
          ) * 0.25
        : 0);
    if (score > bestScore) {
      bestScore = score;
      best = pt;
    }
  };
  for (let i = 0; i < budget * 12 && accepted < budget; i++) {
    const a = nextRandom(game.state) * Math.PI * 2;
    const d = 60 + nextRandom(game.state) * 200;
    evaluate({ x: origin.x + d * Math.cos(a), y: origin.y + d * Math.sin(a) });
  }
  if (budget === 64 && (!best || pools.some((pool) => touchesCircle(pool, pool.r, { ...q, ...best })))) {
    // Exhaustive fallback across the legal desk when nearby options are unsafe.
    for (let x = 20; x < view.DESK_W; x += 24)
      for (let y = 20; y < view.DESK_H; y += 24) {
        const pt = { x, y };
        if (!pools.some((pool) => touchesCircle(pool, pool.r, { ...q, ...pt }))) evaluate(pt);
      }
  }
  return best ? placeAt(q, best) : false;
}
function lavaStep() {
  const m = game.state.melter,
    rem = m.end - game.clock;
  const text = '🌋 Escape the heat • ' + Math.max(0, rem / 1000).toFixed(1) + 's';
  if ($('action-banner-text').textContent !== text) $('action-banner-text').textContent = text;
  for (const t of m.targets) {
    if (t.react === null || game.clock < t.react) continue;
    t.react = null;
    const q = byID(t.player);
    if (!q) continue;
    escapeLava(q, t, m.targets);
  }
  if (game.state.ticks % 2 === 0) captureFrame();
  if (rem > 0) return;
  if (game.state.drag.active) finishDrag();
  game.state.melter = null;
  for (const t of m.targets) {
    const p = byID(t.player);
    if (p && m.targets.some((pool) => touchesCircle(pool, pool.r, p))) kill(p, 'lava', byID(m.casterId));
  }
  ready();
}

export { bolt, cancelAction, candidates, castFX, lavaStep, options, pickTarget, resolveCast, usePower, ward };
