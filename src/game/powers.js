import { $, canvas, config, game, view } from '../runtime.js';
import { sfx } from '../audio.js';
import { POWER_META, passive } from '../data/powers.js';
import { wake } from './loop.js';
import { finishTurn, kill, phase, ready } from './match.js';
import { placeAt } from './placement.js';
import { captureFrame, startClip } from './replay.js';
import { active, byID, living, owner, tag } from './roster.js';
import { dist, lengthOf, visible } from '../physics/body.js';
import { edges } from '../physics/collisions.js';
import { contact, getPenEndpoints, nearest } from '../physics/geometry.js';
import { spawnSparks } from '../render/effects.js';
import { banner, showToast } from '../ui/hud.js';
import { cancelDrag, finishDrag } from '../ui/input.js';

function castFX(key, p, q = null) {
  game.state.casts.push({
    key,
    x: p.x,
    y: p.y,
    angle: p.angle,
    length: lengthOf(p),
    to: q && { x: q.x, y: q.y },
    start: game.clock,
    duration: view.reduced ? 180 : 960,
  });
  wake();
}
function ward(q) {
  if (!q.shieldRounds) return false;
  q.shieldRounds--;
  if (!q.shieldRounds && q.assignedPower === 'shield') q.used = true;
  castFX('shield', q);
  showToast('🛡 ' + tag(q.player) + ' blocked • ' + q.shieldRounds + ' left');
  return true;
}
function options() {
  const p = owner();
  if (!p || p.silence || p.invisibleTurns || game.state.round < 2) return [];
  if (game.state.controlledPlayer) return game.state.echo ? [game.state.echo] : [];
  return [...(!p.used && !passive(p.assignedPower) ? [{ key: p.assignedPower }] : []), ...p.bank];
}
function consume(spell) {
  const p = owner(),
    k = spell.key;
  if (spell === game.state.echo) game.state.echo = null;
  else if (p.bank.includes(spell)) p.bank.splice(p.bank.indexOf(spell), 1);
  else p.used = true;
  sfx.playPower();
  spawnSparks(active().x, active().y, 12, p.colorAccent);
  showToast(POWER_META[k].icon + ' ' + tag(p.player) + ' • ' + POWER_META[k].name);
  game.state.pendingPower = null;
  game.state.picks = [];
}
function stealable(q, weak) {
  return (
    q.shieldRounds ||
    (!q.used && (!weak || !passive(q.assignedPower))) ||
    q.bank.length ||
    (!weak && (q.thunderRounds || q.invisibleTurns || q.timeTurner))
  );
}
function inCircle(q, s) {
  if (s.key === 'ringstealer' && s.area && !s.weak) {
    const caster = active(),
      segment = getPenEndpoints(q);
    return dist(caster, nearest(caster, segment)) <= lengthOf(caster) + segment.r + 1e-7;
  }
  return dist(active(), q) <= lengthOf(active()) * (s.key === 'thunderburst' ? (s.weak ? 0.5 : 1.3) : 1);
}
const canSilence = (q) => !q.silence && (q.bank.length || (!q.used && !passive(q.assignedPower)));
function canSwap(a, b) {
  if (a.capless === b.capless) return true;
  const longer = a.capless ? b : a,
    shorter = a.capless ? a : b;
  const dest = { ...longer, x: shorter.x, y: shorter.y, angle: shorter.angle };
  return living().every((p) => p === a || p === b || !contact(dest, p, -0.001));
}
function candidates(s, area = false) {
  const k = s.key;
  return living()
    .filter(
      (q) =>
        q !== owner() &&
        q !== active() &&
        (area || visible(q)) &&
        (k !== 'silencer' || canSilence(q)) &&
        (k !== 'switcheroo' || canSwap(active(), q)) &&
        (k !== 'headstealer' || !q.capless) &&
        (k !== 'ringstealer' || stealable(q, s.weak)),
    )
    .sort((a, b) => dist(active(), a) - dist(active(), b));
}
function sweepPowers(p, q) {
  // Drain every usable power without recharging spent abilities.
  const taken = q.bank.splice(0);
  p.bank.push(...taken);
  let count = taken.length;
  if (q.timeTurner) {
    p.timeTurner += q.timeTurner;
    q.timeTurner = 0;
    count++;
  }
  if (q.thunderRounds) {
    p.thunderRounds = Math.max(p.thunderRounds, q.thunderRounds);
    q.thunderRounds = 0;
    count++;
  }
  if (!q.used && !passive(q.assignedPower)) {
    p.bank.push({ key: q.assignedPower });
    count++;
  }
  q.used = true;
  return count;
}
function steal(p, q, weak) {
  if (weak) {
    if (q.bank.length) p.bank.push({ ...q.bank.shift(), weak: true });
    else {
      q.used = true;
      p.bank.push({ key: q.assignedPower, weak: true });
    }
    return;
  }
  if (q.bank.length) {
    p.bank.push(q.bank.shift());
    return;
  }
  if (q.timeTurner) {
    p.timeTurner++;
    q.timeTurner--;
    q.used = true;
    return;
  }
  if (q.thunderRounds) {
    p.thunderRounds = Math.max(p.thunderRounds, q.thunderRounds);
    q.thunderRounds = 0;
    return;
  }
  p.bank.push({ key: q.assignedPower });
  q.used = true;
}
function detach(q, p, weak) {
  const spec = q.spec,
    dir = spec.rear ? -1 : 1,
    dx = dir * Math.cos(q.angle),
    dy = dir * Math.sin(q.angle);
  q.capless = true;
  q.hitBy = p;
  const shift = (spec.capFraction * 46) / (1 - spec.capFraction);
  q.x -= dx * shift;
  q.y -= dy * shift;
  // A sideways tug starts the exposed barrel rolling away from the thief.
  const side = Math.sign((q.y - p.y) * dx - (q.x - p.x) * dy) || 1;
  const impulse = side * (weak ? 3.4 : 6.5);
  q.vx = -dy * impulse;
  q.vy = dx * impulse;
  q.rollAngle = 0;
  game.state.contacts.clear();
  edges(q);
}
function resolveCast(s, targets = []) {
  const p = owner(),
    a = active(),
    k = s.key,
    w = s.weak;
  startClip();
  consume(s);
  // Only the resolver knows the actual reach. A miss costs the cast.
  const limited =
    s.area ||
    k === 'sleeper' ||
    k === 'thunderburst' ||
    (w && ['switcheroo', 'silencer', 'headstealer', 'ringstealer', 'telesoul'].includes(k));
  const reached = limited ? targets.filter((q) => inCircle(q, s)) : targets;
  if (limited && !reached.length) showToast('Missed • No pen in reach');
  const hits = reached.filter((q) => !ward(q));
  if (!hits.length && ['freezer', 'thunder', 'invisible', 'collaboration'].includes(k)) castFX(k, a);
  for (const q of hits) castFX(k, a, q);
  if (k === 'switcheroo') {
    const q = hits[0];
    if (q) {
      if (!view.reduced)
        for (const pen of [a, q])
          pen.swapFrom = { x: pen.x, y: pen.y, angle: pen.angle, time: game.clock };
      for (const axis of ['x', 'y', 'angle']) [a[axis], q[axis]] = [q[axis], a[axis]];
      game.state.contacts.clear();
      if (!view.reduced) return phase('swapping', 440);
    }
    return finishTurn();
  }
  if (k === 'silencer' && hits.length) hits[0].silence = w ? 1 : 3;
  if (k === 'ringstealer' && !w && s.area) {
    let count = 0;
    for (const q of hits) count += sweepPowers(p, q);
    if (count) p.freezerShotsLeft++;
    const blocked = reached.length - hits.length;
    game.state.toastUntil = 0;
    showToast(
      count +
        ' power' +
        (count === 1 ? '' : 's') +
        ' stolen' +
        (blocked ? ' · ' + blocked + ' blocked' : '') +
        (count ? ' · +1 move' : blocked ? '' : ' · No available powers in reach'),
    );
    return ready();
  }
  if (!w && ((k === 'ringstealer' && hits.length) || k === 'collaboration')) p.freezerShotsLeft++;
  if (!w && k === 'collaboration') {
    p.linked = true;
    p.shieldRounds++;
  }
  if (k === 'freezer') {
    p.freezerShotsLeft += w ? 1 : 2;
    if (!w) p.overdrive = true;
  }
  if (k === 'thunder') a.thunderRounds = Math.max(a.thunderRounds, w ? 1 : 2);
  if (k === 'invisible') {
    a.invisibleTurns = w ? 1 : 2;
    a.vx = a.vy = a.omega = 0;
    game.state.contacts.clear();
    p.freezerShotsLeft = 0;
    showToast(tag(a.player) + ' off desk • ' + a.invisibleTurns + ' turn' + (w ? '' : 's'));
    return finishTurn();
  }
  if (k === 'melter') {
    if (!w) p.freezerShotsLeft++;
    if (hits.length) return startLava(a, hits, w);
  }
  for (const q of hits) {
    if (k === 'sleeper') q.sleepRounds = Math.max(q.sleepRounds, w ? 1 : 3);
    if (k === 'thunderburst') {
      bolt(a, q);
      kill(q, 'thunder', p);
    }
    if (k === 'headstealer') detach(q, p, w);
    if (k === 'ringstealer') steal(p, q, w);
    if (k === 'telesoul') {
      if (!w) p.shieldRounds++;
      game.state.controlledPlayer = q.player;
      game.state.limit = w ? 0.4 : 0.5;
      game.state.echo =
        !w && !q.silence && !q.used && !passive(q.assignedPower)
          ? { key: q.assignedPower, weak: true }
          : null;
      showToast(
        'Control ' + tag(q.player) + (game.state.echo ? ' • Optional weaker power' : ' • Flick only'),
      );
    }
  }
  if (k === 'headstealer' && hits.length) {
    game.state.rolling = true;
    phase('moving');
    return;
  }
  ready();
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
    s.area = true;
    return resolveCast(s, qs);
  }
  if (!qs.length) return showToast('No eligible pen • Power kept');

  game.state.pendingPower = s;
  game.state.picks = [];
  phase('select_target');
  banner(POWER_META[k].name + ' • Pick one pen', true);
  canvas.focus({ preventScroll: true });
}
function pickTarget(q) {
  const s = game.state.pendingPower;
  resolveCast(s, [q]);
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
  game.state.collabMovedIds = [];
  game.state.pendingPower = null;
  game.state.picks = [];
  ready();
  canvas.focus({ preventScroll: true });
}
function startLava(p, targets, weak) {
  const delay = { hard: 1050, medium: 1550, easy: 2000 }[config.aiDifficulty];
  game.state.melter = {
    casterId: p.player,
    end: game.clock + 3000,
    targets: targets.map((q) => ({
      player: q.player,
      x: q.x,
      y: q.y,
      r: weak ? 54 : 90,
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
    const d = { easy: 55, medium: 72, hard: 81 }[config.aiDifficulty] + Math.random() * 68;
    const start = Math.random() * Math.PI * 2;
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

export {
  bolt,
  canSilence,
  cancelAction,
  candidates,
  castFX,
  lavaStep,
  options,
  pickTarget,
  resolveCast,
  stealable,
  usePower,
  ward,
};
