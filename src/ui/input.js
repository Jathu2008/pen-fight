import { deskPoint, projectedLength, screenAnchor } from '../render/projection.js';
import { touchPull } from './touch-flick.js';
import { syncCameraButton } from '../render/viewport.js';
import { $, MIN_PULL, MAX_PULL, canvas, game, view } from '../runtime.js';
import {launchMultiplier} from '../physics/kernel.js';
import { sfx } from '../audio.js';
import { wake } from '../game/loop.js';
import { legal, movePreview, placeAt } from '../game/placement.js';
import { pickGravity, candidates, pickTarget, resolveCast, inspectPower } from '../game/powers.js';
import { active, byID, living, owner } from '../game/roster.js';
import { bodyOffset, dist, lengthOf, sizeOf, visible } from '../physics/body.js';
import { clack } from '../physics/collisions.js';
import { clamp, getPenEndpoints, nearest } from '../physics/geometry.js';
import { shoot } from '../physics/motion.js';
import { banner, showToast, updateBar } from './hud.js';

function toDesk(e) {
  const b = canvas.getBoundingClientRect();
  return deskPoint(view,e.clientX-b.left-view.offsetX,e.clientY-b.top-view.offsetY);
}
function selectable(p) {
  if (!p || !visible(p) || (game.network && !game.network.selectable(p))) return false;
  switch (game.state.phase) {
    case 'aim':
      return p === active() && !p.infinity && !owner()?.isCPU;
    case 'melter_escape':
      return (
        !p.isCPU &&
        !p.sleepRounds &&
        !p.anchored &&
        game.state.melter.targets.some((t) => t.player === p.player)
      );
    case 'select_target':
      return !game.state.picks.includes(p) && candidates(game.state.pendingPower).includes(p);
    case 'collab_move':
      return visible(p) && !p.anchored && !game.state.collabMovedIds.includes(p.player);
    default:
      return false;
  }
}
// Keep the actual contact in desk coordinates, including the cap, clip
// and nib. Only assisted touches beyond the pen get moved onto its rim.
function strikePoint(p, pt) {
  const c = Math.cos(p.angle),
    s = Math.sin(p.angle),
    scaleFactor = sizeOf(p);
  const dx = pt.x - p.x,
    dy = pt.y - p.y;
  const x = (dx * c + dy * s) / scaleFactor,
    y = (dy * c - dx * s) / scaleFactor;
  const half = lengthOf(p) / (2 * scaleFactor),
    r = p.spec.width / 2;
  const candidates = [];
  function box(left, top, right, bottom) {
    const u = clamp(x, left, right),
      v = clamp(y, top, bottom);
    candidates.push({ u, v, d: Math.hypot(u - x, v - y) });
  }
  box(bodyOffset(p) - half, -r, bodyOffset(p) + half, r);
  const near = candidates.reduce((a, b) => (a.d < b.d ? a : b));
  if (!near.d) return { x: pt.x, y: pt.y };
  return {
    x: p.x + (near.u * c - near.v * s) * scaleFactor,
    y: p.y + (near.u * s + near.v * c) * scaleFactor,
  };
}
function contactMark(x, y) {
  view.ctx.save();
  screenAnchor(view.ctx,view,x,y);
  for (const [r, color] of [
    [7, '#23334ac9'],
    [5, '#f8fbff'],
    [2.4, '#28736d'],
  ]) {
    view.ctx.beginPath();
    view.ctx.arc(0, 0, r, 0, Math.PI * 2);
    view.ctx.fillStyle = color;
    view.ctx.fill();
  }
  view.ctx.restore();
}

function hit(pt,accept=selectable) {
  return living()
    .filter(accept)
    .map((p) => {
      if (game.state.phase === 'aim') {
        const cp = strikePoint(p, pt);
        return {p,cp,d:projectedLength(view,pt.x-cp.x,pt.y-cp.y)};
      }
      const s = getPenEndpoints(p),
        cp = nearest(pt, s);
      const distance=dist(pt,cp);
      return {p,cp,d:distance?projectedLength(view,pt.x-cp.x,pt.y-cp.y)*Math.max(0,distance-s.r)/distance:0};
    })
    .filter((h) => h.d <= (matchMedia('(pointer:coarse)').matches ? 28 : 10))
    .sort((a, b) => a.d - b.d)[0];
}
function flickMeter(d){
 const host=$('flick-meter');if(!host)return;
 const enabled=!!(d?.active&&d.aim&&!(d.touch&&d.cancel));
 host.hidden=!enabled;if(!enabled)return;
 const pull=Math.hypot(d.grabWorldX-d.currX,d.grabWorldY-d.currY),ratio=pull<MIN_PULL?0:Math.min(game.state.limit,pull/MAX_PULL),multiplier=launchMultiplier(d.pen);
 const meter=$('flick-meter-value'),label=$('flick-meter-text'),value=Math.round(ratio*multiplier*100);
 meter.max=Math.max(100,Math.ceil(game.state.limit*multiplier*100));meter.value=value;
 if(label.value!==value+'%')label.value=value+'%';
}
function touchCue(d) {
  const cue = $('touch-aim');
  cue.hidden = false;
  cue.dataset.safe = String(d.cancel);
  cue.textContent = d.cancel ? 'Release to cancel' : 'Flick ready · Return to ring to cancel';
}
function begin(pt, id, pointerType) {
  if (game.paused || game.state.drag.active || (game.network && !game.network.canInput())) return;
  sfx.init();
  wake();
  if (game.state.edit) {
    if (pt.x < 0 || pt.y < 0 || pt.x > view.DESK_W || pt.y > view.DESK_H) return;
    if (id !== 'keys') {
      canvas.setPointerCapture(id);
      game.state.edit.pointer = id;
      syncCameraButton();
    }
    return movePreview(pt);
  }
  if (game.state.phase === 'gravity_pick') return pickGravity(pt);
  const h = hit(pt,game.state.phase==='select_target'?visible:selectable);
  if (!h) return;
  if(game.state.phase==='select_target'&&!selectable(h.p)){
    const reason=game.state.picks.some(q=>q.player===h.p.player)?'Already selected':inspectPower(game.state.pendingPower)?.rows.find(q=>q.player===h.p.player)?.reason;
    if(reason)showToast(reason+' · Choose a highlighted pen');
    return;
  }
  const { p, cp } = h;
  if (game.state.phase === 'select_target') {
    pickTarget(p);
    return;
  }
  if (id !== 'keys') canvas.setPointerCapture(id);
  const touch = pointerType === 'touch' && game.state.phase === 'aim';
  game.state.drag = {
    active: true,
    touch,
    cancel: touch,
    id,
    pen: p,
    start: pt,
    gain: view.sensitivity,
    origin: { x: p.x, y: p.y },
    grabWorldX: cp.x,
    grabWorldY: cp.y,
    currX: cp.x,
    currY: cp.y,
    aim: game.state.phase === 'aim',
    point: { x: p.x, y: p.y },
  };
  if (touch) touchCue(game.state.drag);
  canvas.classList.add('dragging');
  syncCameraButton();
  updateBar();
}
function dragTo(pt, id) {
  const d = game.state.drag;
  if (game.paused) return;
  if (!d.active) {
    if (game.state.edit && (id === 'keys' || game.state.edit.pointer === id)) movePreview(pt);
    return;
  }
  if (d.id !== id) return;
  const dx = pt.x - d.start.x,
    dy = pt.y - d.start.y;
  const wasSafe = d.cancel;
  const gain = d.touch ? touchPull(d, dx, dy, view.scale, MIN_PULL, projectedLength(view,dx,dy)) : d.gain;
  if (d.touch && wasSafe !== d.cancel) touchCue(d);
  d.currX = d.grabWorldX + dx * gain;
  d.currY = d.grabWorldY + dy * gain;
  d.point = { x: d.origin.x + dx, y: d.origin.y + dy };
  if (!d.aim) d.valid = legal({ ...d.pen, ...d.point });
  flickMeter(d);wake();
}
function cancelDrag() {
  const d = game.state.drag;
  game.state.drag = { active: false };flickMeter(null);
  syncCameraButton();
  if (d.id === 'keys') game.keyboard = null;
  if (d.touch) $('touch-aim').hidden = true;
  if (d.active && d.id !== 'keys' && canvas.hasPointerCapture(d.id)) canvas.releasePointerCapture(d.id);
  canvas.classList.remove('dragging');
  if (d.active) {
    updateBar();
    wake();
  }
}
function finishDrag() {
  const d = game.state.drag;
  if (!d.active) return;
  cancelDrag();
  if (d.touch && d.cancel) return;
  if (d.aim && d.id !== 'keys' && projectedLength(view,d.point.x-d.origin.x,d.point.y-d.origin.y) < 3) return;
  if (d.aim)
    return shoot(d.pen, { x: d.grabWorldX, y: d.grabWorldY }, d.grabWorldX - d.currX, d.grabWorldY - d.currY);
  if (dist(d.point, d.origin) < 3) return;
  if (game.state.phase === 'collab_move' && game.state.pendingPower.weak && dist(d.point, d.origin) > 70)
    return showToast('70 mm maximum');
  if (game.network && game.state.phase === 'melter_escape') {
    if (!legal({ ...d.pen, ...d.point })) return showToast('Blocked • Choose a clear spot');
    return game.network.action('escape', d.point);
  }
  if (!placeAt(d.pen, d.point)) return showToast('Blocked • Choose a clear spot');
  clack(4);
  if (game.state.phase === 'collab_move') {
    const s = game.state.pendingPower;
    (game.state.proposals ??= []).push({ id: d.pen.player, x: d.pen.x, y: d.pen.y });
    if (d.pen !== owner() && d.pen.shieldRounds) Object.assign(d.pen, d.origin);
    game.state.collabMovedIds.push(d.pen.player);
    if (game.state.collabMovedIds.length === (s.weak ? 1 : 2)) {
      const moves = game.state.proposals;
      for (const { q, x, y } of game.state.snapshot) Object.assign(q, { x, y });
      game.state.proposals = [];
      game.state.snapshot = null;
      game.state.collabMovedIds = [];
      resolveCast(s, [], moves);
    } else banner('Move one more pen', true);
  }
}

export { begin, cancelDrag, contactMark, dragTo, finishDrag, selectable, strikePoint, toDesk };
