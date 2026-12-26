import {syncRange} from '../ui/expressive-range.js';
import {masteryDisruption,masteryAction} from './mastery-events.js';
import { intro } from '../render/mythic.js';
import { relocated } from '../game/traits.js';
import { nextRandom } from './random.js';
import { $, canvas, center, config, game, view } from '../runtime.js';
import { placementFor } from '../ai/strategy.js';
import { wake } from './loop.js';
import { returnToDesk, beginTurn, finishTurn, phase } from './match.js';
import { createPen, seats, tag } from './roster.js';
import { dist } from '../physics/body.js';
import { bodies, clack } from '../physics/collisions.js';
import { clamp, contact, inside } from '../physics/geometry.js';
import { spawnSparks } from '../render/effects.js';
import { banner, showToast } from '../ui/hud.js';

function legal(p, ignore = [], gap = 4) {
  return (
    inside(p) &&
    !bodies(game.state).some(
      (q) => !q.eliminated && q.player !== p.player && !ignore.includes(q.player) && contact(p, q, gap),
    )
  );
}
function placeAt(p, pt) {
  const candidate = { ...p, x: pt.x, y: pt.y };
  if (!legal(candidate)) return false;
  p.x = pt.x;
  p.y = pt.y;
  return true;
}
function findSpot(p, preferred = center, test = () => true) {
  for (let i = 0; i < 60; i++) {
    const x = 80 + nextRandom(game.state) * (view.DESK_W - 160),
      y = 76 + nextRandom(game.state) * (view.DESK_H - 152);
    const q = { ...p, x, y };
    if (legal(q, [], 9) && test(q)) return { x, y };
  }
  let best = null;
  for (let x = 72; x <= view.DESK_W - 72; x += 18)
    for (let y = 72; y <= view.DESK_H - 72; y += 18) {
      const q = { ...p, x, y };
      if ((!best || dist(q, preferred) < dist(best, preferred)) && legal(q) && test(q)) best = { x, y };
    }
  return best;
}
function respawn(p) {
  const spot = findSpot(p);
  if (!spot) throw Error('No free position on the desk');
  Object.assign(p, spot, { tip: null, vx: 0, vy: 0, omega: 0 });
}
function startPlacement(first) {
  document.body.classList.remove('lobby');
  game.state.dice = null;
  game.state.turn = first;
  game.state.placementQueue = game.state.order.slice();
  $('overlay-dice').classList.add('hidden');
  nextPlacement();
  canvas.focus({ preventScroll: true });
}
function nextPlacement() {
  game.state.hoverDeskPt = null;
  while (game.state.placementQueue.length) {
    const id = game.state.placementQueue[0];
    if (id <= config.humanCount) {
      game.state.placementPlayer = id;
      return startEdit('placement', createPen(id, center.x, center.y, 0));
    }
    const p = createPen(id, 0, 0, 0);
    Object.assign(p, placementFor(p));
    const angle = Math.atan2(center.y - p.y, center.x - p.x) + (nextRandom(game.state) - 0.5) * 0.4;
    if (legal({ ...p, angle })) p.angle = angle;
    game.state.pens.push(p);
    intro(p);
    game.state.placementQueue.shift();
  }
  game.state.remaining = new Set(game.state.order);
  const seat=game.state.turn;
  const yours=game.state.tutorial?seat===game.state.tutorialSeat:!game.state.practice&&config.humanCount===1&&seat===1;
  showToast((yours?'Your turn':tag(seat)+' starts')+' · Round 1');
  beginTurn();
}
// Keep the preview separate from the physics world until confirmed.
function cpuPlace(p) {
  const spot = placementFor(p) || findSpot(p);
  if (!spot) return;
  const angle = Math.atan2(center.y - spot.y, center.x - spot.x);
  if (legal({ ...p, ...spot, angle })) p.angle = angle;
  Object.assign(p, spot);
  game.state.contacts.clear();
}
function startEdit(kind, p) {
  if (game.network && !game.network.canEdit(kind, p)) return;
  if (
    kind === 'relocate' &&
    (p.deathPenalty || p.rebirthDebuff || p.penalty || p.badLuck || p.anchored || game.state.controlledPlayer)
  )
    return;
  const pt =
    kind === 'relocate'
      ? { x: p.x, y: p.y }
      : placementFor(p) || findSpot(p);
  game.state.edit = { p, pt, degrees: ((Math.round((p.angle * 180) / Math.PI) % 360) + 360) % 360 };
  phase(kind);
  if (view.snap) rotateTo(game.state.edit.degrees);
  const verb = kind === 'placement' ? 'Place' : kind === 'returning' ? 'Return' : 'Move';
  banner(tag(p.player) + ' · ' + verb + ' ' + p.spec.name, false);
  canvas.focus({ preventScroll: true });
}
function draftPen() {
  const { p, pt, degrees } = game.state.edit;
  return { ...p, ...pt, angle: (degrees * Math.PI) / 180, invisibleTurns: 0 };
}
function movePreview(pt) {
  game.state.edit.pt = { x: clamp(pt.x, 0, view.DESK_W), y: clamp(pt.y, 0, view.DESK_H) };
  syncEdit();
  wake();
}
function lessonReady(){
  const origin=game.state.tutorialOrigin, edit=game.state.edit;
  return !origin || (Math.hypot(edit.pt.x-origin.x,edit.pt.y-origin.y)>10 && edit.degrees!==origin.angle);
}
function syncEdit() {
  const q = draftPen(),
    valid = legal(q),
    mode = game.state.phase;
  const viewAngle = (game.state.edit.degrees + (view.vertical ? 90 : 0)) % 360;
  $('angle').value = viewAngle;syncRange($('angle'));
  $('angle-value').value = viewAngle;
  $('apply-place').dataset.blocked = String(!valid);
  $('apply-place').disabled = !valid || !lessonReady() || !!(game.network && !game.network.canInput());
  $('apply-place').textContent =
    mode === 'relocate' ? 'Use move' : mode === 'returning' ? 'Return to desk' : 'Place pen';
  $('undo-place').hidden = mode !== 'relocate';
  $('edit-help').textContent = !valid
    ? 'Blocked · Choose a clear spot on the desk'
    : mode === 'relocate'
      ? 'Costs one move'
      : mode === 'returning'
        ? 'Place to gain Spirit Realm Protection and end your turn'
        : 'Tap or drag to place';
  $('edit-help').classList.toggle('invalid', !valid);
}
export function relocate(p, pt) {
  masteryAction(game.state);if (p.hypnosis === 'full') {
    const s = game.state,
      others = s.pens.filter((q) => q !== p && !q.eliminated && !q.invisibleTurns);
    const anchor =
      others.length && nextRandom(s) < 0.5 ? others[Math.floor(nextRandom(s) * others.length)] : center;
    const spot = findSpot(p, anchor, (q) => dist(anchor, q) < 180);
    if (spot) {
      masteryDisruption(s,p,'relocate');pt = { ...spot, angle: p.angle };
      showToast('Hypnosis · Relocation redirected');
    }
  }
  relocated(p);
  Object.assign(p, pt, { vx: 0, vy: 0, omega: 0, tip: null });
  // Confirmed destination only; no animation delay or private target preview.
  spawnSparks(p.x,p.y,8,p.colorAccent);
}
function commitEdit() {
  if (!game.state.edit || game.paused || !legal(draftPen())) return;
  if (!lessonReady()) return;
  const { p } = game.state.edit,
    { x, y, angle } = draftPen(),
    mode = game.state.phase;
  if (game.network) return game.network.action(mode === 'placement' ? 'place' : mode === 'returning' ? 'return' : 'relocate', { x, y, angle });
  if (mode === 'relocate') {relocate(p, { x, y, angle });if(game.state.tutorial)game.state.tutorialAction='relocate';}
  else Object.assign(p, { x, y, angle, invisibleTurns: 0, vx: 0, vy: 0, omega: 0 });
  game.state.edit = null;
  game.state.contacts.clear();
  clack(4);
  if (mode !== 'relocate') spawnSparks(p.x, p.y, 10, p.colorAccent);
  canvas.focus({ preventScroll: true });
  if (mode === 'placement') {
    game.state.pens.push(p);
    intro(p);
    game.state.placementQueue.shift();
    return nextPlacement();
  }
  if (mode === 'returning') {
    return returnToDesk(p);
  }
  finishTurn();
}
function rotateTo(value) {
  if (!game.state.edit || game.paused) return;
  if (!Number.isFinite(value)) return;
  const offset = view.vertical ? 90 : 0;
  const angle = view.snap ? Math.round((value + offset) / view.snap) * view.snap - offset : Math.round(value);
  game.state.edit.degrees = ((angle % 360) + 360) % 360;
  syncEdit();
  wake();
}

export {
  commitEdit,
  cpuPlace,
  draftPen,
  findSpot,
  legal,
  movePreview,
  placeAt,
  respawn,
  rotateTo,
  startEdit,
  startPlacement,
  syncEdit,
};
