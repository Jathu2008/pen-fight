// Rules are functions of the validated cast context. Presentation consumes the emitted events.
import { passive } from '../data/powers.js';
function define(key, target, range, duration, turn, status, counter, cpu, audio, apply, extra = {}) {
  const automatic = target === 'passive';
  return Object.freeze({
    key,
    target,
    range,
    duration,
    turn,
    status,
    counter,
    cpu,
    activation: automatic ? 'event' : 'own live turn from round two',
    uses: 1,
    shield: target === 'self' || automatic ? 'self' : 'consume one block per affected rival',
    stacking: 'one charge per source',
    collision: 'ordinary',
    elimination: 'ends with owner',
    network: ({ area, ids, moves, weak }) => {
      if (automatic) return false;
      if ((area && !(target === 'area' || (target === 'choice' && !weak))) || (!area && target === 'area'))
        return false;
      return (
        ids.length === (!area && ['one', 'choice'].includes(target) ? 1 : 0) &&
        moves.length === (target === 'placement' ? (weak ? 1 : 2) : 0)
      );
    },
    feedback: key,
    audio,
    apply,
    ...extra,
  });
}
export const definitions = Object.freeze({
  freezer: define(
    'freezer',
    'self',
    'self',
    3,
    'extra moves',
    'overdrive',
    'Keep clear of a straight lane',
    'sequence',
    'freezer',
    ({ p, weak }) => {
      p.freezerShotsLeft += weak ? 1 : 2;
      if (!weak) p.overdrive = true;
    },
    { stacking: 'add moves, single boost', collision: 'boost launch only' },
  ),
  thunder: define(
    'thunder',
    'self',
    'self',
    2,
    'decrement at own turn',
    'retaliation',
    'Wait or use a ranged attack',
    'guard',
    'thunder',
    ({ a, weak }) => {
      a.thunderRounds = Math.max(a.thunderRounds, weak ? 1 : 2);
    },
    {
      collision: 'incoming striker only',
      stacking: 'longest',
      elimination: 'credit defender',
      retaliates: (guard, approach, other) =>
        !guard.silence &&
        guard.thunderRounds > 0 &&
        approach > other + 0.001 &&
        approach > 0.01 &&
        approach + other > 0.01,
    },
  ),
  invisible: define(
    'invisible',
    'self',
    'self',
    2,
    'one 30% return flick',
    'away',
    'Finish exposed rivals first',
    'escape',
    'invisible',
    ({ a, p, weak, s }) => {
      a.invisibleTurns = weak ? 1 : 2;
      a.vx = a.vy = a.omega = 0;
      s.contacts.clear();
      p.freezerShotsLeft = 0;
      return 'finish';
    },
    { collision: 'removed', elimination: 'counts as survivor while away' },
  ),
  shield: define(
    'shield',
    'passive',
    'self',
    'charges',
    'no move',
    'blocks',
    'Spend charges with low-value casts',
    'automatic',
    'shield',
    ({ p }) => {
      p.shieldRounds--;
      if (!p.shieldRounds && p.assignedPower === 'shield') p.used = true;
    },
    {
      activation: 'incoming hostile power',
      uses: 3,
      stacking: 'add charges',
      collision: 'resist and reflect while charged',
      elimination: 'falls bypass shield',
      resist: 0.27,
      reflect: 0.2,
    },
  ),
  timeturner: define(
    'timeturner',
    'passive',
    'self',
    'one revive',
    'next two turns capped at 30%, no relocation',
    'Death Penalty',
    'Push again during recovery',
    'automatic',
    'timeturner',
    ({ p }) => {
      p.timeTurner--;
      if (!p.timeTurner && p.assignedPower === 'timeturner') p.used = true;
      p.deathPenalty = 2;
      p.freezerShotsLeft = 0;
      p.overdrive = false;
    },
    {
      activation: 'on elimination',
      elimination: 'replace knockout with respawn',
      stacking: 'add revives',
    },
  ),
  switcheroo: define(
    'switcheroo',
    'one',
    'any',
    0,
    'one move after a successful swap',
    'swap',
    'Stay away from unstable rivals',
    'escape',
    'switcheroo',
    ({ a, hits, s }) => {
      const q = hits[0];
      if (q) {
        for (const f of ['x', 'y', 'angle']) [a[f], q[f]] = [q[f], a[f]];
        s.contacts.clear();
        return 'continue';
      }
      return 'finish';
    },
  ),
  silencer: define(
    'silencer',
    'one',
    'any',
    2,
    'two full rotations',
    'silenced',
    'Shield the cast or reposition',
    'deny',
    'silencer',
    ({ hits, weak, s }) => {
      for (const q of hits) {
        q.silence = weak ? 1 : 2;
        q.silenceUntil = (s.turnSerial || 0) + q.silence * (s.order?.length || 6);
      }
    },
    {
      network: ({ area, ids, moves, weak }) =>
        !area &&
        !moves.length &&
        ids.length >= 1 &&
        ids.length <= (weak ? 1 : 2) &&
        new Set(ids).size === ids.length,
      eligible: (q) => !q.silence,
      stacking: 'exclude silenced',
    },
  ),
  sleeper: define(
    'sleeper',
    'choice',
    'near',
    3,
    'skip target turns',
    'asleep',
    'Spread out before the cast',
    'cluster',
    'sleeper',
    ({ hits, weak }) => {
      for (const q of hits) q.sleepRounds = Math.max(q.sleepRounds, weak ? 1 : 3);
    },
    { stacking: 'longest', collision: 'sleepers remain physical' },
  ),
  thunderburst: define(
    'thunderburst',
    'area',
    'near',
    0,
    'continue',
    'knockout',
    'Spread out or guard',
    'cluster',
    'thunderburst',
    ({ hits, events }) => {
      for (const q of hits) events.push({ type: 'knockout', id: q.player });
    },
    { elimination: 'credit source, revival allowed', reach: 1.3 },
  ),
  melter: define(
    'melter',
    'all',
    'any',
    3000,
    'escape then extra move',
    'heat',
    'Move away before expiry',
    'trap',
    'melter',
    ({ p, hits, weak }) => {
      if (!weak) p.freezerShotsLeft++;
      if (hits.length) return 'heat';
    },
    { elimination: 'resolve all remaining victims at deadline', radius: 90, weakRadius: 54 },
  ),
  headstealer: define(
    'headstealer',
    'choice',
    'any',
    0,
    'roll then continue',
    'uncapped',
    'Keep space along your sides',
    'edge',
    'headstealer',
    ({ hits, a, s, weak }) => {
      for (const q of hits) {
        const dx = Math.cos(q.angle),
          dy = Math.sin(q.angle),
          f = q.spec.capFraction;
        q.capless = true;
        q.hitBy = a;
        q.x -= (dx * 46 * f) / (1 - f);
        q.y -= (dy * 46 * f) / (1 - f);
        const impulse = (Math.sign((q.y - a.y) * dx - (q.x - a.x) * dy) || 1) * (weak ? 3.4 : 6.5);
        q.vx = -dy * impulse;
        q.vy = dx * impulse;
        q.rollAngle = 0;
      }
      if (hits.length) {
        s.contacts.clear();
        return 'roll';
      }
    },
    {
      duration: 'match',
      eligible: (q) => !q.capless,
      collision: 'lighter rolling barrel',
      elimination: 'credit cap remover',
    },
  ),
  collaboration: define(
    'collaboration',
    'placement',
    'board',
    2,
    'extra move',
    'linked',
    'Guard against forced movement',
    'arrange',
    'collaboration',
    ({ p, s, weak, moves, blocked }) => {
      for (const { id, x, y } of moves)
        if (!blocked.includes(id))
          Object.assign(
            s.pens.find((q) => q.player === id),
            { x, y },
          );
      s.contacts.clear();
      if (!weak) {
        p.freezerShotsLeft++;
        p.linked = true;
        p.shieldRounds++;
      }
    },
    { collision: '14% launch boost', stacking: 'single boost, add moves and blocks' },
  ),
  telesoul: define(
    'telesoul',
    'one',
    'any',
    1,
    'substitute shooter',
    'control',
    'Stay away from edges',
    'control',
    'telesoul',
    ({ p, s, hits, weak }) => {
      const q = hits[0];
      if (!q) return;
      if (!weak) p.shieldRounds++;
      s.controlledPlayer = q.player;
      s.limit = weak ? 0.4 : 0.5;
      s.echo =
        !weak && !q.silence && !q.used && !passive(q.assignedPower)
          ? { key: q.assignedPower, weak: true }
          : null;
    },
    { collision: 'controlled flick capped at half', elimination: 'controlled pen can fall' },
  ),
  ringstealer: define(
    'ringstealer',
    'choice',
    'any',
    'until spent',
    'extra move on success',
    'vault',
    'Spend powers early',
    'collect',
    'ringstealer',
    ({ hits, p, weak, area, events }) => {
      let count = 0;
      for (const q of hits) {
        if (area) {
          count += q.bank.length;
          p.bank.push(...q.bank.splice(0));
        } else if (q.bank.length) {
          const item = q.bank.shift();
          p.bank.push(weak ? { ...item, weak: true } : item);
          count++;
          continue;
        }
        if (!weak && q.timeTurner) {
          const n = area ? q.timeTurner : 1;
          p.timeTurner += n;
          q.timeTurner -= n;
          count += n;
          if (q.assignedPower === 'timeturner') q.used = true;
          if (!area) continue;
        }
        if (!weak && q.thunderRounds) {
          p.thunderRounds = Math.max(p.thunderRounds, q.thunderRounds);
          q.thunderRounds = 0;
          count++;
          if (!area) continue;
        }
        if (!q.used && !passive(q.assignedPower)) {
          p.bank.push({ key: q.assignedPower, weak });
          q.used = true;
          count++;
        }
      }
      if (count && !weak) p.freezerShotsLeft++;
      events.push({ type: 'theft', count });
    },
    {
      eligible: (q, w) =>
        q.shieldRounds ||
        q.bank.length ||
        (!q.used && !passive(q.assignedPower)) ||
        (!w && (q.timeTurner || q.thunderRounds)),
      stacking: 'append to vault without recharging',
      collision: 'stolen guard carries remaining duration',
    },
  ),
});
