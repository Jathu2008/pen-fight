import { relocated } from '../game/traits.js';
import { view, MAX_PULL } from '../runtime.js';
import { dist, moving, edgeSpace } from '../physics/body.js';
import { integrate, launch } from '../physics/kernel.js';
import { contact, inside } from '../physics/geometry.js';
import { profiles } from '../data/personalities.js';
import { consider } from './abilities.js';
// shot candidates, reply depth, reply branches, aim spread (radians)
export const budgets = {
  beginner: [1, 0, 1, 0.34],
  easy: [2, 0, 1, 0.16],
  medium: [5, 0, 1, 0.07],
  hard: [7, 1, 1, 0.04],
  expert: [10, 2, 1, 0.023],
  grandmaster: [13, 2, 2, 0.015],
};
function priority(s, p, q, all, rnd) {
  let score =
    100 -
    dist(p, q) * 0.13 +
    q.knockouts * 13 +
    q.aggression * 7 +
    (q.next ? 22 : 0) +
    (q.ready ? 10 : 0) -
    (q.thunderRounds ? 140 : q.infinity ? 100 : 0) -
    (q.anchored || q.anchorTail ? 110 : q.spirit ? 45 : 0) +
    (q.paralyzed ? 45 : 0);
  switch (s.style) {
    case 'Guardian':
      score += all.some((t) => t.ally && dist(t, q) < 210) ? 120 : 0;
      break;
    case 'Avenger':
      score += q.revenge * 150;
      break;
    case 'Opportunist':
      score += (q.sleepRounds ? 65 : 0) - edgeSpace(q) * 0.45;
      break;
    case 'Diplomat':
      score += q.aggression * 30 + q.revenge * 50;
      break;
    case 'Assassin':
      score +=
        Math.min(500, ...all.filter((t) => t !== p && t !== q).map((t) => dist(t, q))) * 0.25 +
        (q.player === s.focus ? 80 : 0);
      break;
    case 'Kingmaker':
      score += q.knockouts * 145;
      break;
    case 'Manipulator':
      score += (q.next ? 75 : 0) + (q.ready ? 40 : 0);
      break;
    case 'Gambler':
      score += rnd() * 120;
      break;
    case 'Adaptive':
      score += q.shift * 30 + q.activations * 7 + q.revenge * 36;
      break;
  }
  return score;
}
function flick(p, q, power, error, arm) {
  const angle = Math.atan2(q.y - p.y, q.x - p.x) + error;
  return {
    kind: 'shot',
    id: q.player,
    grab: { x: p.x + arm * Math.cos(p.angle), y: p.y + arm * Math.sin(p.angle) },
    dx: Math.cos(angle) * power * MAX_PULL,
    dy: Math.sin(angle) * power * MAX_PULL,
  };
}
function trial(pens, id, move) {
  const world = {
      turn: id,
      bounds: { w: view.DESK_W, h: view.DESK_H },
      pens: pens.map((p) => ({ ...p })),
      contacts: new Set(),
    },
    p = world.pens.find((q) => q.player === id);
  if (move.kind === 'move') {
    Object.assign(p, move.pt);
    relocated(p);
  } else {
    launch(p, move.grab, move.dx, move.dy, 0);
    for (let n = 0; n < 180; n++) {
      integrate(world);
      if (!world.pens.some((t) => !t.eliminated && moving(t))) break;
    }
  }
  return world.pens;
}
function utility(s, pens, safety, attack) {
  const me = pens.find((t) => t.player === s.me);
  const alive = pens.filter((t) => !t.eliminated);
  if (me.eliminated) return me.timeTurner || me.phoenix ? -185 : -900 * safety;
  let score = 0;
  for (const q of pens) {
    if (q === me) continue;
    if (q.eliminated) {
      if (s.round === 1) return -2000;
      score += q.ally ? -900 : attack * (q.timeTurner || q.phoenix ? 95 : 340);
      continue;
    }
    if (q.ally) continue;
    const d = dist(q, me);
    score += Math.max(0, 150 - edgeSpace(q)) * 0.42 * attack;
    if (!q.sleepRounds) {
      const risk = (q.next ? 1.65 : 1) * (q.ready ? 1.25 : 1) * (1 + q.revenge * 0.16);
      score -= risk * safety * Math.max(0, 340 - d) * 0.17;
      if (q.ready && q.zone) score -= Math.max(0, 225 - d) * 0.55 * safety;
    }
    if (s.setupZone && !q.shieldRounds) {
      // Prefer an approachable cluster with room to escape. This is a visual estimate.
      const closeness = Math.max(0, 1 - d / s.approach);
      score += closeness * (s.round === 1 ? 215 : 152) * (q.next && q.ready ? 0.65 : 1);
      if (q.thunderRounds || (q.zone && q.ready)) score -= closeness * 140;
    }
    if (s.style === 'Coward') score += Math.min(350, d) * 0.18;
  }
  const shrink = !s.compact && alive.length <= 4;
  const margin = edgeSpace(me) * (shrink ? 0.73 : 1);
  score += Math.min(215, margin) * safety * (s.style === 'Guardian' || s.style === 'Survivor' ? 0.61 : 0.32);
  if (me.tip) score -= 170;
  return score;
}
function future(s, pens, depth, branch, safety, attack) {
  let value = 0,
    order = s.order.slice(1);
  for (let i = 0; i < depth; i++) {
    const q = order
      .map((id) => pens.find((t) => t.player === id && !t.eliminated && !t.sleepRounds))
      .find(Boolean);
    if (!q) break;
    order = order.slice(order.indexOf(q.player) + 1);
    const targets = pens.filter((t) => !t.eliminated && t !== q && !(q.team != null && q.team === t.team));
    if (!targets.length) break;
    const cost = (t) =>
      dist(q, t) -
      (t.player === s.me ? (branch ? 380 : 80) + q.revenge * 45 : 0) +
      (t.thunderRounds ? 300 : 0);
    targets.sort((a, b) => cost(a) - cost(b));
    pens = trial(pens, q.player, flick(q, targets[0], branch ? 0.79 : 1, 0, 0));
    value += utility(s, pens, safety, attack) * (0.33 / (i + 1));
  }
  return value;
}
export function plan(s) {
  view.DESK_W = s.bounds.w;
  view.DESK_H = s.bounds.h;
  let seed = s.round * 319 + s.me * 31 + s.revision * 17;
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  let [count, depth, branches, spread] = budgets[s.level] || budgets.medium;
  if (s.lean) count = Math.max(1, Math.ceil(count * 0.65));
  const [, , safety, attack, threshold] = profiles.find((r) => r[0] === s.style) || profiles[2];
  s.approach = 245 + rnd() * 85;
  // Estimate the two live fields from public status, never copy the true
  // zone pivots, radius or upcoming outcomes into the worker.
  s.pens = s.pens.map((q) => ({ ...q }));
  for (const q of s.pens) {
    if (q.drifting) {
      const pivot = { x: q.x + 60 * rnd() - 30, y: q.y + 60 * rnd() - 30 };
      q.weightless = { left: pivot, right: pivot, radius: 125 + 80 * rnd() };
    }
    if (q.infinity) {
      q.estimatedReach = 0.7 + rnd() * 0.6;
      q.infinityCast = q.player;
    }
  }
  const p = s.pens.find((q) => q.player === s.active);
  if (p.infinity) {
    if (s.restricted || edgeSpace(p) > 135) return { kind: 'wait' };
    for (let i = 0; i < 8; i++) {
      const pt = { x: s.bounds.w * (0.3 + 0.4 * rnd()), y: s.bounds.h * (0.3 + 0.4 * rnd()), angle: p.angle };
      if (s.pens.every((q) => q === p || !contact({ ...p, ...pt }, q, 6))) return { kind: 'move', pt };
    }
    return { kind: 'wait' };
  }
  const rivals = s.pens.filter((q) => q !== p && !q.ally && q.player !== s.me);
  for (const q of rivals) q.rank = priority(s, p, q, s.pens, rnd);
  rivals.sort((a, b) => b.rank - a.rank);
  const mistake = s.level === 'beginner' && rnd() < 0.4;
  if (s.canBind && !mistake && p.player !== s.me) {
    const self = s.pens.find((q) => q.player === s.me);
    if (self && edgeSpace(self) < 100 && edgeSpace(p) > 150 && s.remainingThisRound > 1)
      return { kind: 'bind' };
  }
  const cast = !mistake && consider(s, p, rivals, rnd, threshold - (s.round > 4 ? 35 : 0));
  if (cast && (p.player !== s.me || s.spells.find((t) => t.slot === cast.slot)?.policy === 'cluster'))
    return cast;
  if (p.player !== s.me) {
    const exits = [
      { x: 0, y: p.y },
      { x: view.DESK_W, y: p.y },
      { x: p.x, y: 0 },
      { x: p.x, y: view.DESK_H },
    ];
    return flick(p, exits.sort((a, b) => dist(p, a) - dist(p, b))[0], s.limit, 0, 0);
  }
  if (!rivals.length) return { kind: 'wait' };
  const choices = [];
  for (let i = 0; i < count; i++) {
    const q = rivals[mistake ? Math.floor(rnd() * rivals.length) : i % rivals.length];
    const arm =
      (i && i % 3 === 0) || s.style === 'Trickster' || s.style === 'Gambler' ? (rnd() - 0.5) * 65 : 0;
    const power = mistake
      ? 0.33
      : s.round === 1
        ? 0.32 + rnd() * 0.3
        : i < rivals.length
          ? 1
          : 0.52 + 0.46 * rnd();
    const move = flick(p, q, Math.min(s.limit ?? 1, power), (rnd() - 0.5) * 2 * spread, arm);
    const pens = trial(s.pens, p.player, move);
    const indirect = pens.some((t) => t.eliminated && t.player !== q.player && t.player !== p.player);
    let value =
      utility(s, pens, safety, attack) + q.rank * 0.52 + (indirect && s.style === 'Trickster' ? 100 : 0);
    if (s.style === 'Calculist') value -= Math.abs(arm);
    if (s.style === 'Gambler') value += rnd() * 95;
    choices.push({ move, pens, value });
  }
  if (s.setupZone && !s.lastMove && !s.restricted && !mistake) {
    const pool = rivals.filter((q) => !q.shieldRounds && !q.thunderRounds);
    const budget = Math.min(s.lean ? 6 : 12, count + 4);
    for (let i = 0; i < budget && pool.length; i++) {
      const q = pool[i % pool.length],
        r = pool.find((a) => a !== q && dist(q, a) < s.approach);
      const a =
        (r ? Math.atan2(r.y - q.y, r.x - q.x) : Math.atan2(view.DESK_H / 2 - q.y, view.DESK_W / 2 - q.x)) +
        (rnd() - 0.5) * 1.45;
      const span = 65 + rnd() * 65;
      const pt = {
        x: q.x + Math.cos(a) * span,
        y: q.y + Math.sin(a) * span,
        angle: q.angle + (rnd() - 0.5) * 0.6,
      };
      const dest = { ...p, ...pt };
      if (edgeSpace(dest) < 65 || !inside(dest) || s.pens.some((q) => q !== p && contact(dest, q, 5)))
        continue;
      const move = { kind: 'move', pt },
        pens = trial(s.pens, p.player, move);
      choices.push({ move, pens, value: utility(s, pens, safety, attack) - 8 });
    }
  }
  if (!s.restricted && !s.lastMove && !mistake && s.round < 12)
    for (let i = 0; i < Math.min(count, 5); i++) {
      const pt = {
        x: 80 + rnd() * (view.DESK_W - 160),
        y: 80 + rnd() * (view.DESK_H - 160),
        angle: rnd() * Math.PI,
      };
      const dest = { ...p, ...pt };
      if (!inside(dest) || s.pens.some((q) => q !== p && contact(dest, q, 4))) continue;
      const move = { kind: 'move', pt },
        pens = trial(s.pens, p.player, move);
      choices.push({
        move,
        pens,
        value: utility(s, pens, safety, attack) - (s.style === 'Coward' ? 0 : 20),
      });
    }
  choices.sort((a, b) => b.value - a.value);
  const top = choices.slice(0, depth ? (s.lean ? 2 : 3) : 1);
  if (depth)
    for (const c of top)
      for (let k = 0; k < branches; k++) c.value += future(s, c.pens, depth, k, safety, attack) / branches;
  const best = top.sort((a, b) => b.value - a.value)[0];
  // Keep a single-use power when an ordinary flick can safely finish a rival.
  if (cast) {
    const survives = best.pens.some((q) => q.player === s.me && !q.eliminated);
    const finish = best.pens.some(
      (q) => q.player !== s.me && !q.ally && q.eliminated && !q.timeTurner && !q.phoenix,
    );
    if (!survives || !finish || cast.score > 95 || s.style === 'Specialist' || edgeSpace(p) < 85) return cast;
  }
  return best.move;
}
