import {saturationPenalty,recentThreat,tie} from './targeting.js';
import { relocated } from '../game/traits.js';
import { view, MAX_PULL } from '../runtime.js';
import { dimensionOpen, dist, moving, edgeSpace, lengthOf } from '../physics/body.js';
import { predictedPull } from '../physics/friction.js';
import { intersectsField, powerField } from '../abilities/engine.js';
import { definitions as D } from '../abilities/definitions.js';
import { integrate, launch } from '../physics/kernel.js';
import { contact, inside } from '../physics/geometry.js';
import { profiles } from '../data/personalities.js';
import { consider, rescueReady } from './abilities.js';
// shot candidates, reply depth, reply branches, aim spread (radians)
export const budgets = {
  hard: [7, 1, 1, 0.04],
  expert: [10, 2, 1, 0.023],
  grandmaster: [13, 2, 2, 0.015],
};
export function priority(s, p, q, all, rnd) {
  let score =
    100 -
    dist(p, q) * 0.13 +
    q.knockouts * 13 +
    (q.aggression||0) * 7 +
    (q.next ? 22 : 0) + recentThreat(s,p,q) - saturationPenalty(s,p,q) +
    (q.ready ? 10 : 0) -
    (q.borrowedImmune === s.round ? 220 : q.thunderRounds ? 140 : q.infinity ? 100 : 0) -
    (q.anchored || q.anchorTail ? 110 : q.spirit ? 45 : 0) +
    (q.paralyzed ? 45 : 0) +
    (q.rebirthDebuff || q.deathPenalty ? 65 : 0) +
    (q.portals || q.phoenix || q.timeTurner ? 25 : 0);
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
export function trial(pens, id, move, forceCap = Infinity) {
  const world = {
      turn: id,
      teamPassivesReady:pens.some(p=>p.team!=null)&&pens[0]?.simulationRound>=2,
      bounds: { w: view.DESK_W, h: view.DESK_H },
      pens: pens.map((p) => ({
        ...p,
        tip: p.tip ? { ...p.tip } : null,
        thunderStrikes: { ...p.thunderStrikes },
        stolenTraits: p.stolenTraits ? structuredClone(p.stolenTraits) : undefined,
      })),
      round: pens[0]?.simulationRound,
      hiddenSurvivors: pens[0]?.simulationHiddenSurvivors || 0,
      contacts: new Set(),
    },
    p = world.pens.find((q) => q.player === id);
  if (move.kind === 'move') {
    Object.assign(p, move.pt);
    relocated(p);
  } else {
    if (move.kind !== 'settle') launch(p, move.grab, move.dx, move.dy, 0, forceCap);
    const horizon = world.pens.some((q) => q.weightless) ? 240 : 180;
    for (let n = 0; n < horizon; n++) {
      integrate(world);
      if (!world.pens.some((t) => !t.eliminated && moving(t))) break;
    }
  }
  return world.pens;
}
function utility(s, pens, safety, attack) {
  const me = pens.find((t) => t.player === s.me);
  const alive = pens.filter((t) => !t.eliminated);
  if (!me) return 0;
  if (me.eliminated) return rescueReady(me, { ...s, pens }) && s.round >= 2 ? -310 * safety : -1200 * safety;
  if (
    alive.length === 1 &&
    !s.hiddenSurvivors &&
    !pens.some((q) => q !== me && q.eliminated && rescueReady(q, { ...s, pens }))
  )
    return 1800 * attack;
  let score = 0;
  for (const q of pens) {
    if (q === me) continue;
    if (q.eliminated) {
      if (s.round === 1) return -2000;
      score += q.ally ? -900 : attack * (rescueReady(q, { ...s, pens }) ? 240 : 390);
      continue;
    }
    if (q.ally) continue;
    const before = s.pens.find((t) => t.player === q.player);
    if (before?.portals && !q.portals) score += 210 * attack;
    const d = dist(q, me);
    score +=
      Math.max(0, 170 - edgeSpace(q)) *
      (q.rebirthDebuff || q.deathPenalty || q.dimensionVulnerable ? 0.75 : 0.42) *
      attack;
    if (!q.sleepRounds) {
      const risk = (q.next ? 1.65 : 1) * (q.ready ? 1.25 : 1) * (1 + (q.revenge || 0) * 0.16);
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
  const speed = Math.hypot(me.vx || 0, me.vy || 0);
  if (speed > 0.1 && me.floating) {
    const dx = me.vx / speed,
      dy = me.vy / speed;
    const exit = Math.min(
      dx > 0 ? (s.bounds.w - me.x) / dx : dx < 0 ? -me.x / dx : Infinity,
      dy > 0 ? (s.bounds.h - me.y) / dy : dy < 0 ? -me.y / dy : Infinity,
    );
    score -= safety * Math.max(0, 220 - exit) * 0.65;
  }
  return score;
}
function future(s, pens, depth, branch, safety, attack) {
  let value = 0,
    order = s.order.slice(1);
  for (let i = 0; i < depth; i++) {
    const q = order
      .map((id) =>
        pens.find(
          (t) =>
            t.player === id &&
            !t.eliminated &&
            !t.sleepRounds &&
            !t.anchored &&
            !t.debt &&
            !t.dimensionSkip &&
            !t.infinity,
        ),
      )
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
  let [count, depth, branches, spread] = budgets[s.level] || budgets.expert;
  if (s.lean) count = Math.max(1, Math.ceil(count * 0.65));
  const [, , safety, attack, threshold] = profiles.find((r) => r[0] === s.style) || profiles[2];
  s.approach = 245 + rnd() * 85;
  // Estimate the two live fields from public status, never copy the true
  // zone pivots, radius or upcoming outcomes into the worker.
  s.pens = s.pens.map((q) => ({
    ...q,
    simulationRound: s.round,
    simulationMu:s.surfaceMu??.23,
    simulationHiddenSurvivors: s.hiddenSurvivors || 0,
  }));
  for (const q of s.pens) {
    if (q.ownField) q.weightless = structuredClone(q.ownField);
    else if (q.drifting) {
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
  rivals.sort((a, b) => b.rank - a.rank || tie(s,p,b)-tie(s,p,a));

  if (s.canBind && p.player !== s.me) {
    const self = s.pens.find((q) => q.player === s.me);
    if (self && edgeSpace(self) < 100 && edgeSpace(p) > 150 && s.remainingThisRound > 1)
      return { kind: 'bind' };
  }
  const cast = consider(s, p, rivals, rnd, threshold - (s.round > 4 ? 35 : 0));
  if (cast && (p.player !== s.me || s.spells.find((t) => t.slot === cast.slot)?.policy === 'cluster'))
    return cast;
  if (p.player !== s.me) {
    const exits = [
      { x: 0, y: p.y },
      { x: view.DESK_W, y: p.y },
      { x: p.x, y: 0 },
      { x: p.x, y: view.DESK_H },
    ];
    // Compare edge-directed and collision-directed controlled shots with the real cap.
    const goals = [...exits, ...rivals.filter((q) => q !== p && !q.ally)];
    const choices = goals.map((q) => {
      const move = flick(p, q, s.limit ?? 0.5, 0, 0),
        pens = trial(s.pens, p.player, move, s.limit ?? 0.5);
      return { move, value: utility(s, pens, safety, attack) };
    });
    return choices.sort((a, b) => b.value - a.value)[0].move;
  }
  if (!rivals.length) return { kind: 'wait' };
  const choices = [];
  for (let i = 0; i < count; i++) {
    const q = rivals[i % rivals.length];
    const arm =
      (i && i % 3 === 0) || s.style === 'Trickster' || s.style === 'Gambler' ? (rnd() - 0.5) * 65 : 0;
    const direction = Math.atan2(q.y - p.y, q.x - p.x);
    const desired = predictedPull(p, Math.max(20, dist(p, q) - lengthOf(p) * 0.4), direction);
    const drifting = s.pens.some((t) => t.weightless && intersectsField(t.weightless, p));
    const boosted = p.enraged || p.luckyBreak || p.freezeCount || p.overdrive || p.timeScar;
    const power =
      s.round === 1
        ? 0.32 + rnd() * 0.3
        : i < rivals.length
          ? drifting
            ? 0.22 + 0.32 * rnd()
            : boosted
              ? Math.min(1, Math.max(0.18, desired * (1.15 + 0.45 * rnd())))
              : 1
          : drifting
            ? 0.1 + 0.5 * rnd()
            : Math.min(1, Math.max(0.12, desired * (0.8 + 1.0 * rnd())));
    const move = flick(p, q, Math.min(s.limit ?? 1, power), (rnd() - 0.5) * 2 * spread, arm);
    const pens = trial(s.pens, p.player, move);
    const indirect = pens.some((t) => t.eliminated && t.player !== q.player && t.player !== p.player);
    let value =
      utility(s, pens, safety, attack) + q.rank * 0.52 + (indirect && s.style === 'Trickster' ? 100 : 0);
    if (s.style === 'Calculist') value -= Math.abs(arm);
    if (s.style === 'Gambler') value += rnd() * 95;
    choices.push({ move, pens, value });
  }
  if (s.setupZone && !s.lastMove && !s.restricted) {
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
  if (!s.restricted && !s.lastMove && s.round < 12)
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
  // Evaluate representative aim errors without reading the authoritative RNG.
  const uncertainty = (p.enraged ? D.berserker.aimDeviation : 0) + (p.timeScar ? 7.5 : 0);
  if (uncertainty && depth)
    for (const c of top.filter((c) => c.move.kind === 'shot').slice(0, s.lean ? 1 : 2)) {
      const values = [-uncertainty, uncertainty].map((deg) =>
        utility(s, trial(s.pens, p.player, bendMove(c.move, deg)), safety, attack),
      );
      const nominal = utility(s, c.pens, safety, attack);
      c.value += 0.55 * (Math.min(...values) - nominal) + 0.2 * ((values[0] + values[1]) / 2 - nominal);
    }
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
    if (
      !survives ||
      !finish ||
      cast.score > 160 ||
      (s.style === 'Specialist' && cast.score > 110) ||
      edgeSpace(p) < 85
    )
      return cast;
  }
  return best.move;
}

// Estimate post-pull clustering and accessible follow-up lanes from public poses.
export function gravityTarget(s, p, weak = false) {
  const { w, h } = s.bounds,
    margin = 0.8 * lengthOf(p),
    clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const rivals = s.pens.filter(
    (q) => q.player !== p.player && !q.eliminated && !q.shieldRounds && !q.anchored,
  );
  const points = [{ x: w / 2, y: h / 2 }, { x: p.x, y: p.y }, ...rivals.map((q) => ({ x: q.x, y: q.y }))];
  const grid = s.level === 'grandmaster' ? 5 : s.level === 'expert' ? 4 : 3;
  for (let i = 0; i < grid; i++)
    for (let j = 0; j < grid; j++)
      points.push({
        x: margin + ((w - 2 * margin) * i) / (grid - 1),
        y: margin + ((h - 2 * margin) * j) / (grid - 1),
      });
  const ranked = [];
  for (const pt of points) {
    const x = clamp(pt.x, margin, w - margin),
      y = clamp(pt.y, margin, h - margin);
    const projected = rivals.map((q) => {
      const d = Math.hypot(x - q.x, y - q.y) || 1,
        speed = Math.min(weak ? 6 : 28, Math.sqrt(d) * (weak ? 0.8 : 1.45));
      const travel = Math.min(d, (speed * speed) / 1.24);
      return { ...q, x: q.x + ((x - q.x) * travel) / d, y: q.y + ((y - q.y) * travel) / d };
    });
    let v = 0;
    for (const q of projected) {
      const d = dist(q, p),
        old = rivals.find((r) => r.player === q.player);
      v += Math.max(0, 340 - d) * 0.55 + (Math.min(180, edgeSpace(old)) - Math.min(180, edgeSpace(q))) * 0.7;
      for (const r of projected) if (r.player > q.player) v += Math.max(0, 160 - dist(q, r)) * 0.3;
    }
    v -= Math.max(0, 110 - Math.min(...projected.map((q) => dist(q, p)), 999)) * 0.25;
    ranked.push({ x, y, value: v });
  }
  // Recheck a small number of distinct, highest-ranked destinations using the
  // actual pull rule and collision solver. No match state is mutated.
  ranked.sort((a, b) => b.value - a.value);
  const shortlisted = [];
  const n = s.lean ? 1 : s.level === 'grandmaster' ? 4 : s.level === 'expert' ? 3 : 2;
  for (const pt of ranked) {
    if (shortlisted.some((q) => dist(q, pt) < 12)) continue;
    shortlisted.push(pt);
    if (shortlisted.length >= n) break;
  }
  const [, , safety, attack] = profiles.find((r) => r[0] === s.style) || profiles[2];
  let best = shortlisted[0],
    score = -Infinity;
  for (const pt of shortlisted) {
    const pens = s.pens.map((q) => ({
      ...q,
      simulationRound: s.round,
    simulationMu:s.surfaceMu??.23,
      simulationHiddenSurvivors: s.hiddenSurvivors || 0,
      ...(q.ownField ? { weightless: structuredClone(q.ownField) } : {}),
    }));
    const a = pens.find((q) => q.player === p.player);
    const hits = pens.filter((q) => q !== a && !q.eliminated && !q.shieldRounds && !q.echoShield);
    D.blackhole.apply({ p: a, a, hits, moves: [{ x: pt.x, y: pt.y }], weak });
    const after = trial(pens, p.player, { kind: 'settle' });
    const v = utility({ ...s, me: p.player }, after, safety, attack) + pt.value * 0.3;
    if (v > score) {
      score = v;
      best = pt;
    }
  }
  return { x: best.x, y: best.y };
}

// Bounded deterministic trajectory comparison for a committed Puppet Strings shot.
export function bendMove(move, degrees) {
  const a = (degrees * Math.PI) / 180;
  return {
    ...move,
    dx: move.dx * Math.cos(a) - move.dy * Math.sin(a),
    dy: move.dy * Math.cos(a) + move.dx * Math.sin(a),
  };
}
export function chooseBend(s, move, victim, max, limit = 1) {
  view.DESK_W = s.bounds.w;
  view.DESK_H = s.bounds.h;
  const angles = [0, -max, max, -max / 2, max / 2];
  if (s.level === 'grandmaster' && !s.lean) angles.push(-max / 4, max / 4, (-3 * max) / 4, (3 * max) / 4);
  let best = 0,
    value = -Infinity;
  for (const a of angles) {
    const pens = s.pens.map((q) => ({
      ...q,
      simulationRound: s.round,
    simulationMu:s.surfaceMu??.23,
      simulationHiddenSurvivors: s.hiddenSurvivors || 0,
      ...(q.ownField ? { weightless: q.ownField } : {}),
      ...(q.player === victim ? { puppetProtected: a !== 0 } : {}),
    }));
    const shot = bendMove(move, a);
    const ratio = Math.min(1, (MAX_PULL * limit) / Math.hypot(shot.dx, shot.dy));
    shot.dx *= ratio;
    shot.dy *= ratio;
    const result = trial(pens, victim, shot);
    const score = utility(s, result, 1.35, 1) - Math.abs(a) * 0.02;
    if (score > value) {
      best = a;
      value = score;
    }
  }
  return best;
}
