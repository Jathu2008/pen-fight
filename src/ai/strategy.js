import {rankTargets,hostile,targetingContext} from './targeting.js';
import { config, game, view, pick, center } from '../runtime.js';
import { eligible } from '../abilities/engine.js';
import { previousPose } from '../abilities/rounds.js';
import { profiles, favorites } from '../data/personalities.js';
import { POWER_KEYS, passive } from '../data/powers.js';
import { definitions } from '../abilities/definitions.js';
import { bindSoul, finishTurn, phase } from '../game/match.js';
import { findSpot, legal } from '../game/placement.js';
import { options, resolveCast } from '../game/powers.js';
import { active, byID, living, owner, seats, shuffle } from '../game/roster.js';
import { dimensionOpen, dist, edgeSpace, lengthOf } from '../physics/body.js';
import { shoot } from '../physics/motion.js';
import { wake } from '../game/loop.js';
import { history, remember } from './memory.js';
import { plan, gravityTarget } from './planner.js';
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
    // Independent draws with replacement. Duplicate CPU personalities are intentional.
    const [name, , safety] = pick(profiles);
    minds.set(id, { name, safety });
  }
}
export function observeHit(a, b) {
  remember('hit', a.player, [b.player]);
}
export function placementFor(p) {
  let best,
    score = -Infinity;
  const rivals = living().filter((q) => q !== p && !(p.team!=null&&p.team===q.team));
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
export function dealPowers(count=8) {
  const deck = POWER_KEYS.slice(),
    hand = {};
  function give(id, key) {
    hand[id] = deck.splice(deck.indexOf(key), 1)[0];
  }
  for (const id of seats.slice(0, Math.min(count,config.humanCount))) {
    const choice = config.humanPowers[id];
    if (deck.includes(choice)) give(id, choice);
  }
  for (const id of shuffle(count)) {
    if (hand[id]) continue;
    const fav = favorites[minds.get(id)?.name]?.filter((key) => deck.includes(key));
    give(id, pick(fav?.length && Math.random() < 0.4 ? fav : deck));
  }
  return hand;
}
export function snapshot(observer = game.state.turn) {
  const s = game.state,
    me = observer,
    m = minds.get(me),
    init = s.initiative || s.order,
    i = init.indexOf(s.turn);
  const order = [...init.slice(i), ...init.slice(0, i)],
    pens = living();
  const next = order.slice(1).find((id) => pens.some((q) => q.player === id && !q.sleepRounds));
  const team = pens.find((q) => q.player === me)?.team;
  return {
    me,
    canBind: !!s.canBind,
    hiddenSurvivors: s.pens.filter((q) => !q.eliminated && q.invisibleTurns).length,
    remainingThisRound: s.pens.filter((q) => !q.eliminated && s.remaining.has(q.player)).length,
    order,
    active: active().player,
    limit: s.limit,
    setupZone:
      me === s.turn &&
      !s.controlledPlayer &&
      !owner().silence &&
      ((!owner().used &&
        ['sleeper', 'thunderburst', 'polarity', 'exchange', 'headstealer', 'ringstealer'].includes(
          owner().assignedPower,
        )) ||
        owner().bank.some((item) =>
          ['sleeper', 'thunderburst', 'polarity', 'exchange', 'headstealer', 'ringstealer'].includes(
            item.key,
          ),
        )),
    previous: previousPose(s, active()),
    restricted: !!(
      active().deathPenalty ||
      active().rebirthDebuff ||
      active().penalty ||
      active().badLuck ||
      active().weakBorrow
    ),
    round: s.round,
    revision: s.revision,
    bounds: s.bounds,
    surfaceMu:s.surface?.mu??.23,
    compact: s.compact,
    level: config.aiDifficulty,
    lean: view.economy,
    style: m?.name || 'Calculist',
    lastMove: m?.lastMove,
    focus: m?.focus,
    spells:
      me !== s.turn || (s.aiUsed && (!s.echo || s.skipEcho))
        ? []
        : options().map(({ key, weak }, slot) => ({
            key,
            weak,
            slot,
            policy: definitions[key].cpu,
            single: ['one', 'choice'].includes(definitions[key].target),
            eligibleIds: eligible(s, key, weak).map((q) => q.player),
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
        portals: silence || !dimensionOpen(s, q) ? 0 : portals,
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
        rebirthDebuff: q.rebirthDebuff,
        timeScar: q.timeScar,
        traitSuppression: !!q.traitSuppression,
        stolenTraits: q.stolenTraits ? structuredClone(q.stolenTraits) : undefined,
        deathPenalty: q.deathPenalty,
        dimensionSkip: !!q.dimensionSkip,
        weakBorrow: !!q.weakBorrow,
        powersLocked: !!q.powersLocked,
        // The caster knows their own field; rivals only reveal a visible field-active flag.
        ownField: q.player === me && q.weightless ? structuredClone(q.weightless) : undefined,
        dimensionVulnerable: q.dimensionVulnerable,
        pandoraGrip: q.pandoraGrip,
        luckyBreak: q.luckyBreak,
        externalMotion: q.externalMotion,
        echoShield: q.echoShield,
        erasureBoostUntil: q.erasureBoostUntil,
        freezeCount: q.freezeCount,
        borrowedImmune: q.borrowedImmune,
        thunderStrikes: { ...q.thunderStrikes },

        infinity: silence ? 0 : q.infinity,
        drifting: !!q.weightless,
        stored: q.bank.length,
        team: q.team,
        ally: team != null && q.team === team,
        next: player === next,
        ready: s.round >= 2 && !silence && ((!used && !passive(assignedPower)) || q.bank.length > 0),
        zone: [
          'thunderburst',
          'sleeper',
          'headstealer',
          'ringstealer',
          'exchange',
          'polarity',
          'erasure',
          'telesoul',
        ].includes(assignedPower),
        ...history(s, player, me),
        ...targetingContext(s,me,player),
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
      moves.push(move.destination ?? gravityTarget(snapshot(), p, spell.weak));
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
  if (
    m.lastMove &&
    !p.deathPenalty &&
    !p.rebirthDebuff &&
    !p.penalty &&
    !p.badLuck &&
    legal({ ...p, ...move.pt })
  ) {
    s.shift = { p, ...move.pt, start: game.clock };
    return phase('ai_move', 620);
  }
  if (move.kind === 'shot') {
    m.focus = move.id;
    return shoot(p, move.grab, move.dx, move.dy);
  }
  finishTurn();
}
function emergencyCPU(s){
  if(game.network||game.state!==s||s.phase!=='ai_thinking')return;
  const p=active(),actor=owner()||p,q=p&&rankTargets({...s,style:minds.get(s.turn)?.name},p,living().filter(t=>hostile(actor,t)))[0];
  if(p&&q&&!p.infinity){const a=Math.atan2(q.y-p.y,q.x-p.x);try{shoot(p,{x:p.x,y:p.y},Math.cos(a)*42,Math.sin(a)*42);}catch{}}
  if(game.state===s&&s.phase==='ai_thinking'&&s.due===null)finishTurn();
}
function executeSafe(action){
  const s=game.state,id=serial;
  try{if(action&&action.kind!=='fallback')execute(action);else emergencyCPU(s);}catch{emergencyCPU(s);}
  if(!game.network&&game.state===s&&s.phase==='ai_thinking'&&s.due===null&&id===serial)emergencyCPU(s);
}
export function cpu() {
  if(game.network)return;
  const s = game.state;
  if (s.prepared) {
    const action = s.prepared;
    s.prepared = null;
    return executeSafe(action);
  }
  let state;try{state=snapshot();}catch{return emergencyCPU(s);}
  const id = ++serial;
  if (globalThis.PF_SYNC || !globalThis.Worker || failed) {
    const fallback = failed || (!globalThis.Worker && globalThis.document && !document.hidden);
    try{return executeSafe(plan(fallback ? { ...state, lean: true } : state));}catch{return emergencyCPU(s);}
  }
  const done = (action) => {
    if (serial !== id || game.state !== s || s.revision !== state.revision || s.phase !== 'ai_thinking')
      return;
    clearTimeout(timer);
    serial++;
    s.prepared = action||{kind:'fallback'};
    s.due = game.clock;
    wake();
  };
  const fallback = () => {
    if (id !== serial) return;
    worker?.terminate();
    worker = null;
    failed = true;
    try{done(plan({ ...state, lean: true }));}catch{done({kind:'fallback'});}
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
