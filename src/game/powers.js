import { definitions as D } from '../abilities/definitions.js';
import { inventory, transition, eligible } from '../abilities/engine.js';
import { nextRandom } from './random.js';
import { remember } from '../ai/memory.js';
import { $, canvas, config, game, view } from '../runtime.js';
import { sfx } from '../audio.js';
import { POWER_META } from '../data/powers.js';
import { wake } from './loop.js';
import { finishTurn, kill, phase, ready } from './match.js';
import { placeAt } from './placement.js';
import { captureFrame, startClip } from './replay.js';
import { active, byID, living, owner, tag } from './roster.js';
import { dist, lengthOf } from '../physics/body.js';
import { edges } from '../physics/collisions.js';

import { banner, showToast } from '../ui/hud.js';
import { cancelDrag, finishDrag } from '../ui/input.js';

function castFX(key, p, q = null) {
  game.state.casts.push({
    key,
    x: p.x,
    y: p.y,
    angle: p.angle,
    length: lengthOf(p),
    to: q && { x: q.x, y: q.y, angle: q.angle || 0 },
    start: game.clock,
    duration: view.reduced ? 210 : 720,
  });
  wake();
}
function ward(q) {
  if (!q.shieldRounds) return false;
  remember('cast', q.player, [], 'shield');
  D.shield.apply({ p: q });
  sfx.playPower(D.shield.audio);
  castFX('shield', q);
  showToast('🛡 ' + tag(q.player) + ' blocked • ' + q.shieldRounds + ' left');
  return true;
}

function options() {
  return inventory(game.state);
}
function candidates(s) {
  return eligible(game.state, s.key, !!s.weak);
}
function resolveCast(spell, targets = [], moves = []) {
  const s = game.state,
    p = owner(),
    a = active(),
    key = spell.key,
    d = D[key];
  const list = options(),
    slot = list.includes(spell)
      ? list.indexOf(spell)
      : list.findIndex((o) => o.key === key && !!o.weak === !!spell.weak);
  const area = !!spell.area || d.target === 'area';
  const ids = !area && ['one', 'choice'].includes(d.target) ? targets.map((q) => q.player) : [];
  const origin = { ...a };
  startClip();
  const outcome = transition(s, { revision: s.revision, slot, area, ids, moves }, s.turn);
  if (!outcome) {
    if (p?.isCPU) ready();
    else cancelAction();
    return false;
  }
  const { hits, blocked, events, next, weak } = outcome;
  remember(
    'cast',
    p.player,
    hits.map((q) => q.player),
    key,
  );
  sfx.playPower(d.audio);
  castFX(d.feedback, origin);
  for (const q of hits) castFX(key, origin, key === 'switcheroo' ? a : q);
  if (blocked.length) {
    for (const id of blocked) {
      remember('cast', id, [], 'shield');
      castFX('shield', byID(id));
    }
    sfx.playPower(D.shield.audio);
    showToast('Blocked · ' + blocked.map(tag).join(', '));
  } else if (!hits.length && (area || ids.length)) showToast('Missed · No target in reach');
  else showToast(tag(p.player) + ' · ' + POWER_META[key].name);
  for (const e of events) {
    if (e.type === 'knockout') kill(byID(e.id), 'thunder', p);
    if (e.type === 'theft' && e.count) showToast(e.count + ' stolen' + (weak ? '' : ' · +1 move'));
  }
  if (next === 'roll') {
    for (const q of hits) edges(q);
    s.rolling = true;
    phase('moving');
  } else if (next === 'heat') startLava(a, hits, weak);
  else if (next === 'finish') finishTurn();
  else ready();
  return true;
}
function bolt(a, b) {
  game.state.fxBolts.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, life: 1 });
}
function usePower(s = options()[0], area = false) {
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
  if (k === 'collaboration') {
    if (!s.weak && living().length < 2) return showToast('Wait for a second pen to return');
    game.state.pendingPower = s;
    game.state.snapshot = living().map((q) => ({ q, x: q.x, y: q.y }));
    game.state.proposals = [];
    game.state.collabMovedIds = [];
    phase('collab_move');
    banner(s.weak ? 'Move one pen up to 70 mm' : 'Move two different pens', true);
    return;
  }
  if (['freezer', 'thunder', 'invisible'].includes(k)) return resolveCast(s);
  if (k === 'melter')
    return resolveCast(
      s,
      living().filter((q) => q !== active() && q !== p),
    );
  const qs = candidates(s, area || k === 'thunderburst');
  if (area || k === 'thunderburst') {
    return resolveCast({ ...s, area: true }, qs);
  }
  if (!qs.length) return showToast('No eligible pen • Power kept');

  game.state.pendingPower = s;
  game.state.picks = [];
  phase('select_target');
  banner(
    POWER_META[k].name +
      (k === 'silencer' && !s.weak && qs.length > 1 ? ' · Pick up to two pens' : ' · Pick one pen'),
    true,
  );
  canvas.focus({ preventScroll: true });
}
function pickTarget(q) {
  const s = game.state.pendingPower;
  const picks = game.state.picks;
  if (picks.includes(q) || !candidates(s).includes(q)) return;
  if (s.key === 'silencer' && !s.weak && !picks.length && candidates(s).length > 1) {
    picks.push(q);
    $('cast-one').hidden = false;
    banner(tag(q.player) + ' selected · Pick another', true);
    wake();
    return;
  }
  resolveCast(s, [...picks, q]);
}
function cancelAction() {
  if (game.state.phase === 'relocate') {
    game.state.edit = null;
    phase('aim');
    canvas.focus({ preventScroll: true });
    return;
  }
  if (!['collab_move', 'select_target'].includes(game.state.phase)) return;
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
  const delay = { beginner: 2400, easy: 2000, medium: 1550, hard: 1050, expert: 900, grandmaster: 800 }[
    config.aiDifficulty
  ];
  game.state.melter = {
    casterId: p.player,
    end: game.clock + D.melter.duration,
    targets: targets.map((q) => ({
      player: q.player,
      x: q.x,
      y: q.y,
      r: weak ? D.melter.weakRadius : D.melter.radius,
      react: q.isCPU && !q.sleepRounds ? game.clock + delay : null,
    })),
  };
  phase('melter_escape');
  banner('🌋 Move away from the heat', false);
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
    const d =
      { beginner: 48, easy: 55, medium: 72, hard: 81, expert: 85, grandmaster: 88 }[config.aiDifficulty] +
      nextRandom(game.state) * 68;
    const start = nextRandom(game.state) * Math.PI * 2;
    for (let i = 0; i < 24; i++) {
      const a = start + (i * Math.PI) / 12;
      if (placeAt(q, { x: t.x + d * Math.cos(a), y: t.y + d * Math.sin(a) })) break;
    }
  }
  if (game.state.ticks % 2 === 0) captureFrame();
  if (rem > 0) return;
  if (game.state.drag.active) finishDrag();
  game.state.melter = null;
  for (const t of m.targets) {
    const p = byID(t.player);
    if (p && dist(p, t) < t.r) kill(p, 'lava', byID(m.casterId));
  }
  ready();
}

export { bolt, cancelAction, candidates, castFX, lavaStep, options, pickTarget, resolveCast, usePower, ward };
