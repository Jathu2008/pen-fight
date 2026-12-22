import { rewind, swapTraits, erase } from './rounds.js';
import { hostileDuration } from '../game/traits.js';
import { nextRandom } from '../game/random.js';
import { lengthOf } from '../physics/body.js';
function penalize(p) {
  p.pendingPenalty = Math.max(p.pendingPenalty || 0, 1);
}
function field(p, q, sign, strength) {
  const dx = q.x - p.x,
    dy = q.y - p.y,
    d = Math.hypot(dx, dy) || 1;
  const speed =
    sign * strength * (q.anchored || q.anchorTail ? 0.15 : 1) * (q.spirit ? 0.5 : 1) * (q.magnetic ? 0.9 : 1);
  q.vx += (speed * dx) / d;
  q.vy += (speed * dy) / d;
}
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
  phoenix: define(
    'phoenix',
    'passive',
    'self',
    'match',
    'no extra move',
    'reborn',
    'Silence before a knockout or strike the exposed barrel',
    'automatic',
    'phoenix',
    ({ p }) => {
      p.phoenix--;
      if (!p.phoenix && p.assignedPower === 'phoenix') p.used = true;
      p.capless = p.reborn = true;
      p.rollAngle = 0;
      p.freezerShotsLeft = 0;
      p.gates = 0;
      p.overdrive = false;
    },
    {
      activation: 'on elimination',
      collision: '25% more incoming knockback',
      elimination: 'return near centre once',
    },
  ),
  infinity: define(
    'infinity',
    'self',
    'near',
    1,
    'hold or relocate',
    'slowing field',
    'Use a ranged power or wait out the field',
    'barrier',
    'infinity',
    ({ a, p, weak, s }) => {
      a.infinityCast = s.revision;
      a.infinity = weak ? 0.45 : 1;
      p.freezerShotsLeft = 0;
      if (a !== p) return 'finish';
    },
    {
      reach: 1,
      collision: 'slow approaching bodies, never retreating ones',
      shield: 'block on first approach per cast',
    },
  ),
  rewind: define(
    'rewind',
    'all',
    'board',
    0,
    'keep turn',
    'restore poses',
    'A shield keeps its position',
    'rewind',
    'rewind',
    ({ s, a, hits, weak }) => {
      rewind(s, weak ? [a] : [a, ...hits]);
    },
    {
      collision: 'resolve blocked destinations on the current desk',
      elimination: 'never restore eliminated pens',
    },
  ),
  puppet: define(
    'puppet',
    'one',
    'any',
    1,
    'intercept next committed flick',
    'strings',
    'Relocate or skip the affected turn',
    'deceive',
    'puppet',
    ({ p, hits, weak }) => {
      for (const q of hits) if (hostileDuration(q, 1)) q.strings = { id: p.player, max: weak ? 20 : 45 };
    },
    { stacking: 'latest caster only', collision: 'preserve pull strength and point of contact' },
  ),
  zero: define(
    'zero',
    'self',
    'near',
    1,
    'keep turn',
    'frictionless field',
    'Leave the area or use a light flick',
    'drift',
    'zero',
    ({ a, field }) => {
      a.weightless = { left: { ...field.left }, right: { ...field.right }, radius: field.radius };
    },
    {
      reach: 1,
      collision: 'no desk drag for any body touching the fixed field',
      shield: 'neutral terrain affects everyone',
    },
  ),
  reaper: define(
    'reaper',
    'one',
    'any',
    'next elimination',
    'two moves next turn or two turns of Penalty',
    'contract',
    'Keep the predicted rival alive',
    'predict',
    'reaper',
    ({ p, hits, weak }) => {
      if (hits.length) p.contract = { id: hits[0].player, weak };
    },
    { shield: 'prediction only', elimination: 'first permanent elimination resolves the wager' },
  ),
  gates: define(
    'gates',
    'self',
    'self',
    1,
    'extra flick then skip next turn',
    'exhaustion',
    'Dodge the double attack and punish the skipped turn',
    'rush',
    'gates',
    ({ p, weak }) => {
      p.gates = weak ? 1 : 2;
      p.gateForce = weak ? 1.25 : 1.5;
      if (!weak) p.freezerShotsLeft++;
      p.exhausted = true;
    },
    { collision: 'boost replaces other boosts, respect existing caps' },
  ),
  exchange: define(
    'exchange',
    'one',
    'any',
    'match',
    'keep turn',
    'swap pen traits',
    'Protect an unused trait with a shield',
    'trade',
    'exchange',
    ({ p, hits }) => {
      if (hits.length) swapTraits(p, hits[0]);
    },
    { stacking: 'transfer current traits and their remaining uses' },
  ),
  erasure: define(
    'erasure',
    'area',
    'near',
    'match',
    'keep turn',
    'erase traits and clear applied statuses',
    'Spread out or block with a shield',
    'cluster',
    'erasure',
    ({ hits, weak }) => {
      for (const q of hits) erase(q, weak);
    },
    { reach: 1.5, stacking: 'clear statuses once, keep power inventory' },
  ),
  dimension: define(
    'dimension',
    'passive',
    'edge',
    1,
    'Penalty next turn',
    'cross the desk',
    'Silence it or force another fall',
    'passive',
    'dimension',
    ({ p }) => {
      p.portals--;
      if (!p.portals && p.assignedPower === 'dimension') p.used = true;
      penalize(p);
    },
    { collision: 'retain linear and angular momentum', elimination: 'intercept a fall once' },
  ),
  pandora: define(
    'pandora',
    'self',
    'self',
    'until spent',
    'keep turn',
    'vault',
    'Silence the holder or steal the cards',
    'draw',
    'pandora',
    ({ s, p, weak, events }) => {
      // Only powers with a reduced, standalone variant. No theft, recursion or passive grants.
      const pool = [
        'freezer',
        'silencer',
        'sleeper',
        'headstealer',
        'polarity',
        'blackhole',
        'hypnosis',
        'quickclaw',
        'borrowed',
        'collaboration',
        'berserker',
        'anchor',
      ];
      for (let i = 0; i < (weak ? 1 : 2); i++) {
        const [key] = pool.splice(Math.floor(nextRandom(s) * pool.length), 1);
        p.bank.push({ key, weak: true });
      }
      events.push({ type: 'draw', count: weak ? 1 : 2 });
    },
  ),
  berserker: define(
    'berserker',
    'self',
    'self',
    2,
    'keep turn',
    'enraged',
    'Force long angled shots',
    'rage',
    'berserker',
    ({ a, weak }) => {
      a.enraged = Math.max(a.enraged || 0, weak ? 1 : 2);
    },
    { collision: '15% less knockback', stacking: 'refresh duration, never multiply Overdrive' },
  ),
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
      if (!weak) {
        p.overdrive = true;
        p.freezeCount = 3;
        penalize(p);
      }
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
    'place with protection, end turn',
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
      resist: 0.35,
      reflect: 0.25,
    },
  ),
  timeturner: define(
    'timeturner',
    'passive',
    'self',
    'one revive',
    'next two turns capped at 30%, no relocation',
    'Penalty',
    'Push again during recovery',
    'automatic',
    'timeturner',
    ({ p }) => {
      p.timeTurner--;
      if (!p.timeTurner && p.assignedPower === 'timeturner') p.used = true;
      p.penalty = 2;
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
    ({ a, hits, s, weak }) => {
      const q = hits[0];
      if (q) {
        for (const f of ['x', 'y', 'angle']) [a[f], q[f]] = [q[f], a[f]];
        s.contacts.clear();
        if (!weak) {
          a.overdrive = true;
          a.swapBoost = true;
        }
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
        q.silence = hostileDuration(q, weak ? 1 : 2);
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
      for (const q of hits) q.sleepRounds = Math.max(q.sleepRounds, hostileDuration(q, weak ? 1 : 3));
    },
    { stacking: 'longest', collision: 'sleepers remain physical' },
  ),
  thunderburst: define(
    'thunderburst',
    'area',
    'near',
    1,
    'continue',
    'knockout and paralyzed',
    'Spread out or guard',
    'cluster',
    'thunderburst',
    ({ a, hits, events }) => {
      a.paralyzed = true;
      for (const q of hits) events.push({ type: 'knockout', id: q.player });
    },
    { elimination: 'credit source, revival allowed', reach: 1.8 },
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
    { elimination: 'resolve all remaining victims at deadline', radius: lengthOf, weakRadius: 54 },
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
    3,
    'extra move',
    'final move overdrive',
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
        p.freezerShotsLeft += 2;
        p.finalBoost = true;
      }
    },
    { collision: 'final move 125%', stacking: 'add moves' },
  ),
  telesoul: define(
    'telesoul',
    'one',
    'near',
    1,
    'substitute shooter',
    'control',
    'Stay away from edges',
    'control',
    'telesoul',
    ({ p, s, hits, weak }) => {
      const q = hits[0];
      if (!q) return;
      if (!weak) {
        penalize(p);
        q.pendingPenalty = Math.max(q.pendingPenalty || 0, hostileDuration(q, 1));
        s.canBind = true;
      }
      s.controlledPlayer = q.player;
      s.controlLimit = s.limit = weak ? 0.4 : 0.5;
      s.echo =
        !weak && !q.silence && !q.used && !passive(q.assignedPower)
          ? { key: q.assignedPower, weak: true }
          : null;
    },
    {
      reach: 2,
      eligible: (q) => !q.anchored && !q.infinity,
      collision: 'controlled flick capped at half',
      elimination: 'controlled pen can fall',
    },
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
        if (!weak && q.portals) {
          p.portals = (p.portals || 0) + 1;
          q.portals--;
          count++;
          if (q.assignedPower === 'dimension') q.used = true;
          if (!area) continue;
        }
        if (!weak && q.phoenix) {
          p.phoenix = (p.phoenix || 0) + 1;
          q.phoenix--;
          if (q.assignedPower === 'phoenix') q.used = true;
          count++;
          if (!area) continue;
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
          if (q.assignedPower === 'blackhole') {
            q.dense = false;
            p.dense = true;
          }
          if (q.assignedPower === 'roulette' && !q.flips && !weak)
            p.bank.push({ key: 'roulette', weak: false });
          q.used = true;
          count++;
        }
      }
      if (count && !weak) {
        p.freezerShotsLeft++;
        penalize(p);
      }
      events.push({ type: 'theft', count });
    },
    {
      eligible: (q, w) =>
        q.shieldRounds ||
        q.bank.length ||
        (!q.used && !passive(q.assignedPower)) ||
        (!w && (q.portals || q.phoenix || q.timeTurner || q.thunderRounds)),
      stacking: 'append to vault without recharging',
      collision: 'stolen guard carries remaining duration',
    },
  ),

  polarity: define(
    'polarity',
    'area',
    'near',
    'match',
    'repel then move',
    'magnetic',
    'Stay spread out',
    'cluster',
    'polarity',
    ({ a, hits, weak }) => {
      if (!weak) a.magnetic = true;
      for (const q of hits) {
        field(a, q, 1, weak ? 6 : 14);
        q.hitBy = a;
      }
      if (hits.length) return 'roll';
    },
    {
      reach: 1.5,
      collision: '10% resistance',
      stacking: 'no repeated resistance',
      elimination: 'credit source',
    },
  ),
  anchor: define(
    'anchor',
    'self',
    'self',
    2,
    'skip current and next turn',
    'anchored',
    'Use a hostile power',
    'brace',
    'anchor',
    ({ a, p, weak }) => {
      a.anchored = weak ? 1 : 2;
      p.freezerShotsLeft = 0;
      return 'finish';
    },
    { collision: '85% resistance', elimination: 'edge lock while anchored, vulnerable to powers' },
  ),
  hypnosis: define(
    'hypnosis',
    'one',
    'any',
    1,
    'reverse next turn',
    'concealed',
    'Shield or aim away',
    'deceive',
    'hypnosis',
    ({ p, hits, weak }) => {
      if (!weak) penalize(p);
      for (const q of hits) if (hostileDuration(q, 1)) q.hypnosis = weak ? 'weak' : 'full';
    },
    { stacking: 'refresh only', feedback: 'hypnosis' },
  ),
  blackhole: define(
    'blackhole',
    'point',
    'desk',
    1,
    'pull then move',
    'dense',
    'Block the pull',
    'gravity',
    'blackhole',
    ({ p, a, hits, moves, weak }) => {
      const point = moves[0];
      for (const q of [...hits, a]) {
        field(
          point,
          q,
          -1,
          Math.min(weak ? 6 : 14, Math.sqrt(Math.hypot(q.x - point.x, q.y - point.y)) * 0.8),
        );
        if (q !== a) q.hitBy = p;
      }
      return 'roll';
    },
    {
      network: ({ ids, area, moves }) => !ids.length && !area && moves.length === 1,
      collision: 'owner mass +15%',
      elimination: 'credit caster',
    },
  ),
  quickclaw: define(
    'quickclaw',
    'self',
    'self',
    1,
    'first next round',
    'priority',
    'Prepare for a double turn',
    'priority',
    'quickclaw',
    ({ p, weak }) => {
      p.priority = weak ? 'weak' : 'boost';
    },
  ),
  borrowed: define(
    'borrowed',
    'self',
    'self',
    1,
    'extra move, skip next turn',
    'debt',
    'Retaliate next round',
    'borrow',
    'borrowed',
    ({ p, weak }) => {
      p.freezerShotsLeft++;
      p.debt = true;
      if (weak) p.weakBorrow = true;
    },
  ),
  roulette: define(
    'roulette',
    'self',
    'self',
    1,
    'win two extra moves or take a penalty flick',
    'coin',
    'Keep a safe margin',
    'gamble',
    'roulette',
    ({ p, s, events, weak }) => {
      const win = nextRandom(s) < 0.5;
      if (win) p.freezerShotsLeft += weak ? 1 : 2;
      else p.badLuck = true;
      events.push({ type: 'flip', win });
    },
    { uses: 2, stacking: 'one flip per turn' },
  ),
});
