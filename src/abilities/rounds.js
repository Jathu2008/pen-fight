import {masteryContract} from '../game/mastery-events.js';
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
    if ((p.contract.ids || [p.contract.id]).includes(id)){p.reward = true;masteryContract(s,p);}
    else if ((p.contract.remaining = (p.contract.remaining || 1) - 1) > 0) continue;
    else p.pendingPenalty = Math.max(p.pendingPenalty || 0, p.contract.weak ? 3 : 1);
    p.contract = null;
  }
}

// Keep the one-use history with each suppressed or captured trait.
const traitFlags = ['phased', 'feint', 'charged', 'encore', 'afterglow', 'rekindled', 'flicked', 'glide'];
export function suppressTraits(p, until) {
  if (!p.traitSuppression) {
    p.traitSuppression = {
      passive: p.spec.passive,
      flags: Object.fromEntries(traitFlags.map((k) => [k, p[k]])),
      until,
    };
    p.spec = { ...p.spec, passive: null };
    for (const k of traitFlags) p[k] = false;
  } else p.traitSuppression.until = Math.max(p.traitSuppression.until, until);
}
export function restoreTraits(p, round) {
  const t = p.traitSuppression;
  if (!t || round < t.until) return;
  p.spec = { ...p.spec, passive: t.passive };
  for (const k of traitFlags) p[k] = t.flags[k];
  // Turn-local effects do not persist through the suppression period.
  p.afterglow = p.glide = false;
  p.traitSuppression = null;
}
export function stealTraits(p, hits, until, boost) {
  p.stolenTraits ||= {};
  for (const q of hits) {
    const k = q.spec.passive;
    if (!k || q.traitSuppression) continue;
    if (k !== p.spec.passive && (!p.stolenTraits[k] || p.stolenTraits[k].boost < boost))
      p.stolenTraits[k] = { boost, until, flags: Object.fromEntries(traitFlags.map((f) => [f, q[f]])) };
    else if (p.stolenTraits[k]) p.stolenTraits[k].until = Math.max(p.stolenTraits[k].until, until);
    suppressTraits(q, until);
  }
}
export function expireStolen(p, round) {
  if (p.erasureBoostUntil && round >= p.erasureBoostUntil) p.erasureBoostUntil = 0;
  if (p.stolenTraits)
    for (const k of Object.keys(p.stolenTraits))
      if (round >= p.stolenTraits[k].until) delete p.stolenTraits[k];
}
