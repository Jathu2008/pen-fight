import { visible } from '../physics/body.js';
import { contact } from '../physics/geometry.js';

// Two snapshots only. A rewind must never replace the current pen objects,
// inventory, elimination records, initiative, or random stream.
export function recordRound(s) {
  if (s.currentRound?.round === s.round) return;
  s.previousRound = s.currentRound;
  s.currentRound = {
    round: s.round,
    ...s.bounds,
    poses: Object.fromEntries(
      s.pens.filter(visible).map(({ player, x, y, angle }) => [player, { x, y, angle }]),
    ),
  };
}
export function previousPose(s, p) {
  const snap = s.previousRound,
    pose = snap?.poses[p.player];
  if (!pose) return null;
  return { x: (pose.x * s.bounds.w) / snap.w, y: (pose.y * s.bounds.h) / snap.h, angle: pose.angle };
}

// Resolve collisions with fixed shield holders or after the table shrinks.
// Search near the original destination without disturbing unaffected pens.
export function clearPose(s, p, pose, fixed, gap = 0) {
  const trial = { ...p, ...pose };
  const valid = () =>
    trial.x > 0 &&
    trial.y > 0 &&
    trial.x < s.bounds.w &&
    trial.y < s.bounds.h &&
    fixed.every((q) => !contact(trial, q, gap));
  if (!valid()) {
    outer: for (let r = 2; r <= Math.hypot(s.bounds.w, s.bounds.h); r += 2) {
      for (let i = 0; i < 64; i++) {
        trial.x = pose.x + r * Math.cos((i * Math.PI) / 32);
        trial.y = pose.y + r * Math.sin((i * Math.PI) / 32);
        if (valid()) break outer;
      }
    }
    if (!valid()) return false;
  }
  Object.assign(p, {
    x: trial.x,
    y: trial.y,
    angle: pose.angle,
    tip: null,
    vx: 0,
    vy: 0,
    omega: 0,
    hitBy: null,
  });
  return true;
}
export function rewind(s, targets) {
  const fixed = s.pens.filter((q) => visible(q) && (!targets.includes(q) || !previousPose(s, q)));
  for (const q of targets) {
    const pose = previousPose(s, q);
    if (!pose) continue;
    clearPose(s, q, pose, fixed);
    fixed.push(q);
  }
  s.contacts.clear();
}

// Only a permanent exit resolves a contract. A prevented knockout is a save.
export function settleContracts(s, id) {
  for (const p of s.pens) {
    if (p.eliminated || !p.contract) continue;
    if (p.contract.id === id) p.reward = true;
    else p.pendingPenalty = Math.max(p.pendingPenalty || 0, p.contract.weak ? 3 : 2);
    p.contract = null;
  }
}

// Swap the trait and its history together. Shared chassis and cosmetic IDs
// stay untouched, and a spent first-use trait cannot be refreshed by trading.
const traitFlags = ['phased', 'feint', 'charged', 'encore', 'afterglow', 'rekindled', 'flicked', 'glide'];
export function swapTraits(p, q) {
  const left = p.spec.passive,
    right = q.spec.passive;
  p.spec = { ...p.spec, passive: right };
  q.spec = { ...q.spec, passive: left };
  for (const k of traitFlags) [p[k], q[k]] = [q[k], p[k]];
}
export function erase(p, weak) {
  if (!weak) {
    p.spec = { ...p.spec, passive: null };
    for (const k of traitFlags) p[k] = false;
  }
  // A missing cap, an unused passive power and stored casts are physical
  // state or inventory. Erasure only dispels effects already on the target.
  for (const k of [
    'sleepRounds',
    'silence',
    'penalty',
    'pendingPenalty',
    'thunderRounds',
    'anchored',
    'enraged',
  ])
    p[k] = 0;
  for (const k of [
    'overdrive',
    'afterglow',
    'charged',
    'encore',
    'paralyzed',
    'spirit',
    'anchorTail',
    'magnetic',
    'reborn',
    'debt',
    'exhausted',
    'priority',
    'clawBoost',
    'host',
    'hypnosis',
    'strings',
    'infinity',
    'weightless',
    'reward',
    'contract',
  ])
    p[k] = null;
}
