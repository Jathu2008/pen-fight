import { config, game, view, pick, center } from '../runtime.js';
import { previousPose } from '../abilities/rounds.js';
import { profiles, favorites } from '../data/personalities.js';
import { POWER_KEYS, passive } from '../data/powers.js';
import { definitions } from '../abilities/definitions.js';
import { bindSoul, finishTurn, phase } from '../game/match.js';
import { findSpot, legal } from '../game/placement.js';
import { options, resolveCast } from '../game/powers.js';
import { active, byID, living, owner, seats, shuffle } from '../game/roster.js';
import { dist, edgeSpace, lengthOf } from '../physics/body.js';
import { shoot } from '../physics/motion.js';
import { wake } from '../game/loop.js';
import { history, remember } from './memory.js';
import { plan } from './planner.js';
export const minds = new Map();
let worker,
  serial = 0,
  timer,
  failed = false;
export function resetMinds() {
  serial++;
  clearTimeout(timer);
  minds.clear();
  for (const id of seats.filter((i) => i > config.humanCount)) {
    const [name, , safety] = profiles.find((r) => r[0] === config.styles[id]) || pick(profiles);
    minds.set(id, { name, safety });
  }
}
export function observeHit(a, b) {
  remember('hit', a.player, [b.player]);
}
export function placementFor(p) {
  let best,
    score = -Infinity;
  const rivals = living().filter((q) => q !== p);
  for (let i = 0; i < 6; i++) {
    const pt = findSpot(p);
    if (!pt) break;
    const clearance = Math.min(300, ...rivals.map((q) => dist(q, pt)));
    const n = Math.min(180, edgeSpace(pt)) * (minds.get(p.player)?.safety || 1) + clearance;
    if (n > score) {
      score = n;
      best = pt;
    }
  }
  return best;
}
export function dealPowers() {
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
export function snapshot() {
  const s = game.state,
    me = s.turn,
    m = minds.get(me),
    init = s.initiative || s.order,
    i = init.indexOf(me);
  const order = [...init.slice(i), ...init.slice(0, i)],
    pens = living();
  const next = order.slice(1).find((id) => pens.some((q) => q.player === id && !q.sleepRounds));
  const team = owner().team;
  return {
    me,
    canBind: !!s.canBind,
    remainingThisRound: s.pens.filter((q) => !q.eliminated && s.remaining.has(q.player)).length,
    order,
    active: active().player,
    limit: s.limit,
    setupZone:
      !s.controlledPlayer &&
      !owner().silence &&
      !owner().used &&
      ['sleeper', 'thunderburst', 'polarity', 'erasure', 'telesoul'].includes(owner().assignedPower),
    previous: previousPose(s, active()),
    restricted: !!(active().gates || active().penalty || active().badLuck),
    round: s.round,
    revision: s.revision,
    bounds: s.bounds,
    compact: s.compact,
    level: config.aiDifficulty,
    lean: view.economy,
    style: m.name,
    lastMove: m.lastMove,
    focus: m.focus,
    spells:
      s.aiUsed && (!s.echo || s.skipEcho)
        ? []
        : options().map(({ key, weak }, slot) => ({
            key,
            weak,
            slot,
            policy: definitions[key].cpu,
            single: ['one', 'choice'].includes(definitions[key].target),
          })),
    pens: pens.map((q) => {
      const {
        player,
        x,
        y,
        angle,
        vx,
        vy,
        omega,
        spec,
        thunderRounds,
        shieldRounds,
        sleepRounds,
        penalty,
        badLuck,
        paralyzed,
        anchored,
        anchorTail,
        dense,
        spirit,
        magnetic,
        debt,
        silence,
        assignedPower,
        used,
        capless,
        enraged,
        portals,
        timeTurner,

        overdrive,
        charged,
        flicked,
        encore,
        afterglow,
        rekindled,
        knockouts = 0,
      } = q;
      return {
        player,
        x,
        y,
        angle,
        vx,
        vy,
        omega,
        spec,
        thunderRounds: silence ? 0 : thunderRounds,
        shieldRounds,
        sleepRounds,
        penalty,
        badLuck,
        paralyzed,
        anchored,
        anchorTail,
        dense,
        spirit,
        magnetic,
        debt,
        silence,
        assignedPower,
        used,
        capless,
        enraged,
        portals: silence ? 0 : portals,
        timeTurner: silence ? 0 : timeTurner,

        overdrive,
        charged,
        flicked,
        encore,
        afterglow,
        rekindled,
        knockouts,
        phoenix: silence ? 0 : q.phoenix,
        reborn: q.reborn,
        gates: q.gates,
        gateForce: q.gateForce,
        infinity: silence ? 0 : q.infinity,
        drifting: !!q.weightless,
        stored: q.bank.length,
        team: q.team,
        ally: team != null && q.team === team,
        next: player === next,
        ready: !silence && ((!used && !passive(assignedPower)) || q.bank.length > 0),
        zone: [
          'thunderburst',
          'sleeper',
          'headstealer',
          'ringstealer',
          'polarity',
          'erasure',
          'telesoul',
        ].includes(assignedPower),
        ...history(s, player, me),
      };
    }),
  };
}
function execute(move) {
  const s = game.state,
    p = active(),
    m = minds.get(s.turn);
  if (move.kind === 'bind') return bindSoul();
  if (move.kind === 'cast') {
    const spell = options()[move.slot],
      q = byID(move.id);
    s.aiUsed = true;
    if (!spell || !q) {
      s.skipEcho = true;
      return cpu();
    }
    if (spell.weak) s.skipEcho = true;
    const moves = [];
    if (spell.key === 'blackhole') {
      const min = lengthOf(p);
      const bound = (x, max) => Math.max(min, Math.min(max - min, x));
      moves.push({
        x: bound(q.x + (center.x - q.x) * 0.64, s.bounds.w),
        y: bound(q.y + (center.y - q.y) * 0.64, s.bounds.h),
      });
    }
    if (spell.key === 'collaboration') {
      for (const t of spell.weak ? [q] : [q, owner()]) {
        const pt = findSpot(t, center, (v) =>
          spell.weak ? dist(v, t) <= 70 : t === q ? edgeSpace(v) < 85 : dist(v, center) < 160,
        );
        if (!pt) {
          s.skipEcho = true;
          return cpu();
        }
        moves.push({ id: t.player, ...pt });
      }
    }
    return resolveCast({ ...spell, area: move.area }, move.ids ? move.ids.map(byID) : [q], moves);
  }
  m.lastMove = move.kind === 'move';
  if (m.lastMove && !p.penalty && !p.badLuck && legal({ ...p, ...move.pt })) {
    s.shift = { p, ...move.pt, start: game.clock };
    return phase('ai_move', 620);
  }
  if (move.kind === 'shot') {
    m.focus = move.id;
    return shoot(p, move.grab, move.dx, move.dy);
  }
  finishTurn();
}
export function cpu() {
  const s = game.state;
  if (s.prepared) {
    const action = s.prepared;
    s.prepared = null;
    return execute(action);
  }
  const state = snapshot(),
    id = ++serial;
  if (globalThis.PF_SYNC || !globalThis.Worker || failed) {
    const fallback = failed || (!globalThis.Worker && globalThis.document && !document.hidden);
    return execute(plan(fallback ? { ...state, level: 'beginner' } : state));
  }
  const done = (action) => {
    if (serial !== id || game.state !== s || s.revision !== state.revision || s.phase !== 'ai_thinking')
      return;
    clearTimeout(timer);
    serial++;
    s.prepared = action;
    s.due = game.clock;
    wake();
  };
  const fallback = () => {
    if (id !== serial) return;
    worker?.terminate();
    worker = null;
    failed = true;
    done(plan({ ...state, level: 'beginner' }));
  };
  try {
    worker ??= new Worker(globalThis.PFWorker || new URL('./src/ai/worker.js', document.baseURI), {
      type: globalThis.PFWorker ? 'classic' : 'module',
    });
    worker.onmessage = ({ data }) => {
      if (data.id === id) done(data.action);
    };
    worker.onerror = fallback;
    timer = setTimeout(fallback, 2500);
    worker.postMessage({ id, state });
  } catch {
    fallback();
  }
}
