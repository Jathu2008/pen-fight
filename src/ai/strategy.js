import { MAX_PULL, MIN_PULL, center, config, game, pick, view } from '../runtime.js';
import { cpuPower } from './abilities.js';
import { favorites, profiles } from '../data/personalities.js';
import { POWER_KEYS } from '../data/powers.js';
import { finishTurn, phase, result } from '../game/match.js';
import { findSpot, legal } from '../game/placement.js';
import { canSilence, options, stealable } from '../game/powers.js';
import { active, byID, living, owner, seats, shuffle } from '../game/roster.js';
import { dist, edgeSpace, lengthOf, moving, sizeOf, visible } from '../physics/body.js';
import { predictedPull } from '../physics/friction.js';
import { clamp } from '../physics/geometry.js';
import { integrate, launch, shoot } from '../physics/motion.js';
import { strikePoint } from '../ui/input.js';

// Evaluate a visible shot corridor and estimate the cost of missing.
function evaluate(p, q) {
  const d = dist(p, q),
    dir = Math.atan2(q.y - p.y, q.x - p.x);
  const blocked = false;
  const edge = Math.min(q.x, view.DESK_W - q.x, q.y, view.DESK_H - q.y);
  const danger = !!q.thunderRounds && !p.shieldRounds;
  const risk = game.state.round === 1 ? Math.max(0, 145 - edge) * 4 : 0;
  return { q, d, dir, score: d + (blocked ? 650 : 0) + (danger ? 950 : 0) + risk, blocked, danger };
}
// Only CPU-only duels use lookahead. Each trial uses fresh copies
// and the live physics step, without sounds, HUD writes or real KOs.
function duelShot(p, { q, dir, blocked }, m) {
  const edge = (a) => Math.min(a.x, a.y, view.DESK_W - a.x, view.DESK_H - a.y);
  const pressure = Math.min(1, game.state.duelShots++ / 8);
  let best = null,
    attack = null;
  const spread = Math.atan2(38, dist(p, q));
  const offsets = [0, -spread, spread, -0.11, 0.11, -0.36, 0.36];
  if (game.state.duelShots > 4) offsets.push(-spread * 0.5, spread * 0.5, -0.65, 0.65);
  const jitter =
    (Math.random() - 0.5) *
    (game.state.duelShots > 15 ? 0.26 : { easy: 0.16, medium: 0.08, hard: 0.03 }[config.aiDifficulty]);
  const breakout = game.state.duelShots > 6 && !blocked && !q.thunderRounds;
  // Run the off-center alternative through the same simulation before
  // committing. Never override a safe line with a predicted self-KO.
  const reach = Math.min(0.32 * lengthOf(p), 2.5 + Math.max(0, game.state.duelShots - 9) * 1.8);
  const off = breakout ? (Math.random() * 2 - 1) * reach : 0;
  if (breakout) offsets.push(0);
  for (let i = 0; i < offsets.length; i++) {
    const angle = dir + offsets[i] + jitter;
    const targetDistance = dist(p, q) + edge(q) * 1.75 + 120;
    const needed = predictedPull(p, targetDistance, angle);
    const alternate = breakout && i === offsets.length - 1;
    const ratio =
      i === 0 || alternate ? 1 : clamp(needed * (0.79 + 0.4 * Math.random()) + 0.1 * pressure, 0.22, 1);
    const dx = Math.cos(angle) * ratio * MAX_PULL,
      dy = Math.sin(angle) * ratio * MAX_PULL;
    const a = { ...p },
      b = { ...q };
    const trial = { pens: [a, b], contacts: new Set(game.state.contacts) };
    const grab = alternate
      ? strikePoint(p, { x: p.x + Math.cos(p.angle) * off, y: p.y + Math.sin(p.angle) * off })
      : i < 3
        ? p
        : cpuGrab(p, m, i % 2 === 0 ? 0.65 : 1);
    launch(a, grab, dx, dy, 0);
    for (let t = 0; t < 270; t++) {
      integrate(trial);
      if ((a.eliminated || !moving(a)) && (b.eliminated || !moving(b))) break;
    }
    // Prefer a clean KO. Failing that, force the opponent toward an edge
    // or take a new line instead of retreating to center.
    // A regeneration consumes a power without ending the duel.
    let score = a.eliminated
      ? a.timeTurner
        ? b.eliminated && !b.timeTurner
          ? 10000
          : -2000
        : b.eliminated && !b.timeTurner
          ? -5000
          : -10000
      : b.eliminated
        ? b.timeTurner
          ? 2500
          : 10000
        : dist(b, q) * 1.4 * m.pressure -
          edge(b) * (0.75 + 0.32 * m.finish) +
          0.36 * m.safety * edge(a) -
          0.3 * dist(a, b) +
          80 * pressure * ratio;
    const shot = { score, dx, dy, grab };
    if (alternate && !a.eliminated && !moving(a) && (b.eliminated || !moving(b))) attack = shot;

    if (!best || score > best.score) best = shot;
    if (score === 10000) break;
  }
  if (attack && best.score < 2500) best = attack;
  shoot(p, best.grab, best.dx, best.dy);
}
let minds;
function resetMinds() {
  minds = new Map();
  const bots = seats.filter((id) => id > config.humanCount);
  const pool = profiles.filter((row) => !bots.some((id) => config.styles[id] === row[0]));
  for (const id of bots) {
    const row =
      profiles.find((row) => row[0] === config.styles[id]) ||
      pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    const [name, desc, pressure, safety, finish, threat, memory, spin, timing, crowd] = row;
    minds.set(id, {
      name,
      desc,
      pressure,
      safety,
      finish,
      threat,
      memory,
      spin,
      timing,
      crowd,
      side: Math.random() < 0.5 ? -1 : 1,
      grudge: 0,
      when: -10,
      focus: 0,
      misses: 0,
      retreated: false,
    });
  }
}
function wantsCast(p, m) {
  if (game.state.echo || living().length === 2) return true;
  if (
    options().some((s) => s.key === 'silencer') &&
    living().some((q) => q !== p && canSilence(q) && !q.shieldRounds)
  )
    return true;
  if (options().some((s) => s.key === 'switcheroo') && edgeSpace(p) < 130) return true;

  if (
    options().some((s) => s.key === 'sleeper' || s.key === 'freezer') &&
    m.name !== 'Ability Conserver' &&
    Math.random() < 0.46
  )
    return true;
  const danger =
    edgeSpace(p) < 105 ||
    living().some((q) => q !== p && visible(q) && q.thunderRounds && dist(p, q) < 210);
  const rival = nextRival(p);
  const combo =
    options().some((s) => s.key === 'melter') && living().some((q) => q.sleepRounds && !q.shieldRounds);
  if (combo) return true;
  const urgent = rival && !rival.used && rival.assignedPower === 'ringstealer' && !p.shieldRounds;
  if (urgent && Math.random() < 0.72) return true;
  if (m.name === 'Ability Conserver' && !game.state.compact && !danger) return false;
  if (m.name === 'Trickster' && !danger && !game.state.compact && !m.feint && Math.random() < 0.36) {
    m.feint = true;
    return false;
  }
  if (m.name === 'Patient' && !game.state.compact && !danger && game.state.round < 4) return false;
  if (
    m.name === 'Tactician' &&
    options().some((s) => s.key === 'melter') &&
    living().some((q) => q.sleepRounds)
  )
    return true;
  return Math.random() < m.timing + (danger ? 0.35 : game.state.compact ? 0.34 : 0.13);
}
// Every CPU has a preference, but most draws are open to the whole deck.
function dealPowers() {
  const deck = POWER_KEYS.slice(),
    hand = {};
  function give(id, key) {
    hand[id] = deck.splice(deck.indexOf(key), 1)[0];
  }
  for (const id of seats.slice(0, config.humanCount)) {
    const choice = config.humanPowers[id];
    if (deck.includes(choice)) give(id, choice);
  }
  for (const id of shuffle()) {
    if (hand[id]) continue;
    const fav = favorites[minds.get(id)?.name]?.filter((key) => deck.includes(key));
    give(id, pick(fav?.length && Math.random() < 0.4 ? fav : deck));
  }
  return hand;
}
// Estimate each visible threat once per decision. Never ask the resolver.
function readThreats(p) {
  if (p.shieldRounds) return [];
  const blur = { easy: 65, medium: 43, hard: 30 }[config.aiDifficulty];
  const perceived = [];
  for (const q of living()) {
    if (q === p || q.sleepRounds || q.silence) continue;
    const readyKeys = q.used ? [] : [q.assignedPower];
    for (const s of q.bank) readyKeys.push(s.key);
    const risks = {
      thunderburst: 1.35,
      sleeper: 1,
      ringstealer: stealable(p, false) ? 0.66 : 0,
      headstealer: p.capless ? 0 : 0.48,
    };
    const weight = Math.max(q.thunderRounds ? 1.15 : 0, ...readyKeys.map((k) => risks[k] || 0));
    if (!weight) continue;
    const err = () => blur * (Math.random() * 2 - 1);
    perceived.push({ x: q.x + err(), y: q.y + err(), buffer: 200 + err(), weight });
  }
  return perceived;
}
function exposure(pt, threats) {
  return threats.reduce(
    (sum, t) => sum + t.weight * clamp((t.buffer + 73 - dist(pt, t)) / 145, 0, 1),
    0,
  );
}
function observeHit(a, b) {
  if (game.state.phase !== 'moving') return;
  const source = owner();
  if (!source || !visible(source)) return;
  const victim = source === a ? b : source === b ? a : null;
  const m = victim && minds.get(victim.player);
  if (m && victim.hitBy === source) {
    m.grudge = source.player;
    m.when = game.state.round;
    const memory = (m.hits ??= {}),
      events = (memory[source.player] ??= []);
    if (events.at(-1) !== game.state.round) events.push(game.state.round);
    if (events.length > 4) events.shift();
  }
  const acting = minds.get(source.player);
  if (acting && victim && victim.player === acting.focus) acting.misses = 0;
}
function placementFor(p, threats = readThreats(p)) {
  const m = minds.get(p.player);
  if (!m) return findSpot(p);
  const ideal = 125 + 155 * m.safety;
  let best = null,
    cost = Infinity;
  for (let i = 0; i < 14; i++) {
    const spot = findSpot(p);
    if (!spot) continue;
    const gap = Math.min(
      420,
      ...living()
        .filter((q) => q !== p)
        .map((q) => dist(spot, q)),
    );
    const score =
      exposure(spot, threats) * (155 + 210 * m.safety) +
      Math.abs(edgeSpace(spot) - ideal) +
      0.35 * Math.abs(gap - (185 + 210 * m.safety)) +
      Math.random() * 52;
    if (score < cost) {
      cost = score;
      best = spot;
    }
  }
  return best;
}
// Public information only. A shared priority expires when the leader falls
// or the game becomes a three-way fight.
function pressureOf(q) {
  return (
    (q.knockouts || 0) * 2 +
    q.bank.length * 1.6 +
    q.timeTurner +
    q.shieldRounds * 0.32 +
    (!q.used && ['ringstealer', 'thunderburst', 'telesoul'].includes(q.assignedPower) ? 1 : 0)
  );
}
function leader() {
  const list = living().sort((a, b) => pressureOf(b) - pressureOf(a));
  return list.length >= 4 && pressureOf(list[0]) >= 2 && pressureOf(list[0]) > pressureOf(list[1])
    ? list[0]
    : null;
}
function nextRival(p) {
  const i = game.state.order.indexOf(p.player);
  return game.state.order
    .slice(i + 1)
    .concat(game.state.order.slice(0, i))
    .map(byID)
    .find((q) => q && visible(q) && !q.sleepRounds);
}
// Preview a few distinct flicks with the live physics solver on copies.
// The preview never resolves powers or queries the reach of a power.
function planFlick(p, m, choices, threats, angle, ratio, grab) {
  const hard = config.aiDifficulty === 'hard',
    first = game.state.round === 1;
  const next = nextRival(p),
    crowd = living().filter((q) => q !== p),
    main = choices[0];
  const plans = [{ angle, ratio, grab }];
  const count = hard ? 5 : 2;
  for (let i = 0; i < count; i++) {
    const v = choices[i % Math.min(choices.length, 2)];
    if (v.danger || v.blocked) continue;
    const a = v.dir + (i >= 2 ? (i === 2 ? 1 : -1) * Math.atan2(24, v.d) : 0);
    const force = first
      ? Math.min(0.48, predictedPull(p, Math.max(38, v.d - 135), a))
      : i >= 2
        ? 0.68
        : Math.min(1, 0.78 + 0.19 * m.pressure);
    plans.push({ angle: a, ratio: force, grab: p });
    if (p.overdrive && i < 2) {
      // Test a controlled approach on the same line before committing to a boosted flick.
      plans.push({ angle: a, ratio: clamp(predictedPull(p, v.d + 170, a), 0.18, 0.72), grab: p });
    }
  }
  let best = null;
  for (const plan of plans) {
    const a = { ...p },
      near = crowd.slice().sort((j, k) => dist(p, j) - dist(p, k));
    const aimed = choices.find((v) => Math.abs(v.dir - plan.angle) < 0.001)?.q || main.q;
    const targets = [aimed, ...near.filter((q) => q !== aimed)].slice(0, hard ? 4 : 2);
    const others = targets.map((q) => ({ ...q }));
    const trial = { pens: [a, ...others], contacts: new Set() };
    const strength = clamp(plan.ratio, 0.09, 1) * MAX_PULL;
    launch(a, plan.grab, Math.cos(plan.angle) * strength, Math.sin(plan.angle) * strength, 0);
    for (let step = 0; step < (p.overdrive ? 72 : hard ? 62 : 36); step++) {
      integrate(trial, 1);
      if (trial.pens.every((q) => q.eliminated || !moving(q))) break;
    }
    let score = a.eliminated
      ? p.timeTurner
        ? -360
        : -1750
      : Math.min(edgeSpace(a), 200) * m.safety * 0.57 - exposure(a, threats) * (95 + 145 * m.safety);
    if (!a.eliminated && next && !next.sleepRounds && dist(a, next) < 225) score -= 42 * m.safety;
    for (let i = 0; i < others.length; i++) {
      const q = others[i],
        old = targets[i];
      if (q.eliminated) score += first ? -2400 : q.timeTurner ? 865 : 965;
      else if (!first)
        score +=
          clamp(edgeSpace(old) - edgeSpace(q), -165, 190) * m.finish +
          Math.min(100, dist(q, old)) * 0.52;
      if (dist(q, old) > 18 && old === main.q) score += 75;
    }
    if (p.overdrive && !a.eliminated && p.freezerShotsLeft) score += Math.min(edgeSpace(a), 150) * 0.75;
    if (plan === plans[0]) score += 45 + 70 * m.spin;
    if (!best || score > best.score) best = { ...plan, score };
  }
  return best;
}
function priorities(p, opponents, m) {
  const common = leader(),
    next = nextRival(p);
  return opponents
    .map((q) => {
      const v = evaluate(p, q);
      const margin = edgeSpace(q);
      const threat =
        (q.used ? 0 : 60) +
        (q.timeTurner ? 40 : 0) +
        (q.thunderRounds ? 160 : 0) +
        Math.max(0, 250 - v.d) * 0.45;
      const cluster = opponents.filter((o) => o !== q && dist(q, o) < 185).length;
      const grudge = q.player === m.grudge ? Math.max(0, 1 - (game.state.round - m.when) / 3) : 0;
      const opportunity =
        m.name === 'Opportunist'
          ? (q.sleepRounds ? 270 : 0) + (q.capless ? 130 : 0) + (q.used ? 80 : 0)
          : 0;
      const persistence = q.player === m.focus ? (m.misses >= 2 ? 145 : -26) : 0;
      const coalition = q === common ? 145 + 90 * m.threat : 0;
      const reply = q === next && !q.used ? 45 * m.threat : 0;
      const history = (m.hits?.[q.player] || []).reduce(
        (v, round) => v + Math.max(0, 4 + round - game.state.round),
        0,
      );
      const reward =
        (q.recovering ? 300 : q.timeTurner ? 210 : 0) +
        coalition +
        reply +
        Math.min(180, history * 25) * m.memory +
        (game.state.round > 1 ? m.finish * Math.max(0, 215 - margin) : 0) +
        m.threat * threat +
        m.memory * grudge * 275 +
        m.crowd * cluster * 64;
      const risk = (v.danger ? 240 : 0) + (v.blocked ? 130 : 0);
      return { ...v, score: v.score + m.safety * risk + persistence - reward - opportunity };
    })
    .sort((a, b) => a.score - b.score);
}
function cpuGrab(p, m, amplitude) {
  const length = lengthOf(p),
    width = p.spec.width * sizeOf(p);
  const along = length * amplitude * (m.side * m.spin * 0.26 + (Math.random() - 0.5) * 0.1);
  const across = width * (Math.random() - 0.5) * 0.7 * m.spin;
  const c = Math.cos(p.angle),
    s = Math.sin(p.angle);
  return strikePoint(p, { x: p.x + c * along - s * across, y: p.y + s * along + c * across });
}
function cpu() {
  const p = owner();
  if (!p || !p.isCPU || result()) return;
  const m = minds.get(p.player);

  const spells = options();
  if (living().length > 1 && spells.length && (!game.state.aiUsed || game.state.echo)) {
    game.state.aiUsed = true;
    if (wantsCast(p, m) && cpuPower(spells, p)) return;
  }
  const shooter = active();
  if (!shooter) return finishTurn();
  const choices = priorities(
    shooter,
    living().filter((q) => q !== shooter && q !== p && visible(q)),
    m,
  );
  const best = choices[0],
    hard = config.aiDifficulty === 'hard';
  const threats = readThreats(p),
    risk = exposure(p, threats);
  const retreat = risk > 0.2 && Math.random() < Math.min(0.94, risk * (0.36 + 0.53 * m.safety));
  const regroup =
    !m.moved &&
    ((m.name === 'Defensive' && edgeSpace(p) < 130) ||
      (m.name === 'Guardian' && dist(p, center) > view.DESK_H * 0.48) ||
      (m.name === 'Patient' && best && best.d > 440 && dist(p, center) > 150) ||
      (best && (best.blocked || best.danger) && Math.random() < 0.38 * m.safety));
  if (
    p === shooter &&
    !game.state.controlledPlayer &&
    (!best || (!m.moved && game.state.round - (m.lastMove ?? -5) > 1 && (retreat || regroup)))
  ) {
    const spot = placementFor(p, threats);
    if (spot && (!best || exposure(spot, threats) < (retreat ? risk * 0.68 : risk + 0.18))) {
      const angle = Math.atan2(center.y - spot.y, center.x - spot.x);
      m.moved = true;
      m.lastMove = game.state.round;
      game.state.shift = {
        p,
        ...spot,
        angle: legal({ ...p, ...spot, angle }) ? angle : p.angle,
        start: game.clock,
      };
      return phase('ai_move', view.reduced ? 160 : 620);
    }
  }
  m.moved = false;
  if (shooter === p && best?.danger && choices.every((v) => v.danger)) {
    // Wait out contact retaliation instead of deliberately ramming a charged pen.
    const spot = placementFor(p, threats);
    if (spot) {
      game.state.shift = { p, ...spot, angle: p.angle, start: game.clock };
      m.moved = true;
      m.lastMove = game.state.round;
      return phase('ai_move', view.reduced ? 160 : 620);
    }
  }
  if (game.state.round > 1 && shooter === p && best?.q.isCPU && living().length === 2) {
    // Leave ordinary play alone. Escalate a prolonged CPU-only endgame.
    if (hard || game.state.duelShots >= (config.aiDifficulty === 'easy' ? 14 : 10)) {
      return duelShot(p, best, m);
    }
    game.state.duelShots++;
  }
  const [noise, base, range] = {
    easy: [0.25, 0.55, 0.25],
    medium: [0.1, 0.72, 0.22],
    hard: [0.03, 0.85, 0.15],
  }[config.aiDifficulty];
  let ratio = clamp((base + range * Math.random()) * m.pressure, 0.25, 1);
  const inward = Math.atan2(center.y - shooter.y, center.x - shooter.x);
  let angle = inward;
  if (shooter !== p) {
    // The borrowed pen can be flicked toward its nearest open edge.
    const exits = [Math.PI, 0, -Math.PI / 2, Math.PI / 2];
    const gaps = [shooter.x, view.DESK_W - shooter.x, shooter.y, view.DESK_H - shooter.y];
    angle = exits[gaps.indexOf(Math.min(...gaps))];
    // Estimate the best open exit. No range queries or extra force.
    let cost = Infinity;
    for (let i = 0; i < 4; i++) {
      const dir = exits[i],
        risk = living()
          .filter((q) => q !== shooter)
          .reduce((s, q) => {
            const dx = q.x - shooter.x,
              dy = q.y - shooter.y;
            return (
              s +
              (dx * Math.cos(dir) + dy * Math.sin(dir) > 0 &&
              Math.abs(dx * Math.sin(dir) - dy * Math.cos(dir)) < 53
                ? q === p
                  ? 360
                  : 95
                : 0)
            );
          }, 0);
      const effort = gaps[i] * predictedPull(shooter, gaps[i], dir) + risk;
      if (effort < cost) {
        cost = effort;
        angle = dir;
      }
    }
    ratio = game.state.limit;
  } else if (!best || best.danger || best.blocked) {
    angle = inward + m.side * (best?.blocked ? 0.95 : best?.danger ? 1.2 : 0);
    m.side *= -1;
    ratio = predictedPull(shooter, 90 + 70 * m.safety, angle);
  } else {
    if (m.focus !== best.q.player) {
      m.focus = best.q.player;
      m.misses = 0;
    }
    m.misses++;
    if (m.misses > 1) m.side *= -1;
    const close = best.d < 135,
      first = game.state.round === 1;
    angle = best.dir + m.side * Math.atan2((close ? 12 : 24) * m.spin, best.d);
    const extra = (hard ? 390 : 310) * m.pressure;
    const reach = first ? Math.max(32, best.d - 55 - 40 * m.safety) : best.d + extra;
    // For a setup shot, stop short of a dangerous cluster.
    const setupReach =
      first && exposure(best.q, threats) > 0.35
        ? Math.min(reach, Math.max(22, best.d - (175 + Math.random() * 85)))
        : reach;
    const targetPull = predictedPull(shooter, setupReach, angle);
    ratio = Math.min(ratio, targetPull * (hard || first ? 1 : 0.85 + Math.random() * 0.22));
    if (!first && shooter === p && m.safety > 0.9 && edgeSpace(p) < 100) {
      const outward = Math.cos(angle - inward) < 0;
      if (outward) ratio *= 0.84;
    }
  }
  if (game.state.round === 1) ratio = Math.min(0.52, ratio);
  angle += (Math.random() - 0.5) * noise;
  ratio = Math.max((MIN_PULL + 1) / MAX_PULL, ratio);
  let grab = shooter !== p ? shooter : cpuGrab(shooter, m, hard ? 0.7 : 1);
  if (best && shooter === p && config.aiDifficulty !== 'easy') {
    const plan = planFlick(p, m, choices, threats, angle, ratio, grab);
    angle = plan.angle + (Math.random() - 0.5) * noise * 0.62;
    ratio = clamp(plan.ratio * (0.97 + Math.random() * 0.06), 0.09, 1);
    grab = plan.grab;
  }
  shoot(shooter, grab, Math.cos(angle) * ratio * MAX_PULL, Math.sin(angle) * ratio * MAX_PULL);
}

export { cpu, dealPowers, leader, minds, nextRival, observeHit, placementFor, pressureOf, resetMinds };
