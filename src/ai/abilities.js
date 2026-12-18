import { center, game } from '../runtime.js';
import { leader, nextRival, placementFor, pressureOf } from './strategy.js';
import { radial } from '../data/powers.js';
import { findSpot } from '../game/placement.js';
import { candidates, resolveCast } from '../game/powers.js';
import { active, living } from '../game/roster.js';
import { dist, edgeSpace, visible } from '../physics/body.js';

function cpuPower(spells, p) {
  const common = leader(),
    next = nextRival(p);
  const value = (s) => {
    if (s.key === 'melter' && living().some((q) => q.sleepRounds && !q.shieldRounds)) return 10;
    return (
      { thunderburst: 8, sleeper: 7, ringstealer: 6, telesoul: 5, freezer: 4, invisible: 0 }[s.key] ?? 2
    );
  };
  for (const s of spells.slice().sort((a, b) => value(b) - value(a))) {
    const k = s.key;
    if (s.weak && game.state.controlledPlayer && ['invisible', 'thunder'].includes(k)) continue;
    if (['freezer', 'invisible', 'thunder'].includes(k)) {
      resolveCast(s);
      return true;
    }
    if (k === 'melter') {
      resolveCast(
        s,
        living().filter((q) => q !== p && q !== active()),
      );
      return true;
    }
    if (k === 'collaboration') {
      const q = living()
        .filter((q) => visible(q) && q !== p && !q.shieldRounds && !q.thunderRounds)
        .sort((a, b) => edgeSpace(a) - edgeSpace(b))[0];
      if (!q) continue;
      const old = { x: q.x, y: q.y };
      const to = s.weak
        ? findSpot(q, old, (v) => dist(v, old) <= 70 && edgeSpace(v) < edgeSpace(old))
        : findSpot(q, center, (v) => edgeSpace(v) < 100);
      if (!to) continue;
      Object.assign(q, to);
      if (!s.weak) {
        const mid =
          findSpot(p, center, (v) => edgeSpace(v) > 145 && dist(v, q) < 300) || placementFor(p);
        if (!mid) {
          Object.assign(q, old);
          continue;
        }
        Object.assign(p, mid);
      }
      resolveCast(s, [q]);
      return true;
    }
    // Judge proximity by eye. No hidden targets, exact radii or hit tests here.
    const seen = candidates(s).map((q) => ({
      q,
      gap: dist(active(), q) * (0.76 + Math.random() * 0.48),
    }));
    const reach = (110 + Math.random() * 66) * (k === 'thunderburst' ? (s.weak ? 0.5 : 1.3) : 1);
    const near = seen.filter((v) => v.gap < reach + (k === 'ringstealer' && !s.weak ? 24 : 0));
    const n = k === 'ringstealer' && !s.weak ? 2 : 1;
    if ((k === 'thunderburst' && near.length) || (!s.weak && radial.includes(k) && near.length >= n)) {
      s.area = true;
      resolveCast(s, candidates(s, true));
      return true;
    }
    if (k === 'thunderburst') continue;
    const pool = k === 'sleeper' || s.weak ? near : seen;
    if (k === 'silencer') {
      // Prefer the next immediate threat, especially one with several stored powers.
      const value = (q) =>
        q.bank.length * 3 +
        (q === next ? 4 : 0) +
        (q === common ? 2 : 0) +
        (['telesoul', 'ringstealer', 'freezer', 'melter'].includes(q.assignedPower) ? 3 : 0) -
        dist(q, active()) / 250;
      const target = pool
        .map((v) => v.q)
        .filter((q) => !q.shieldRounds && !q.sleepRounds && !q.recovering)
        .sort((a, b) => value(b) - value(a))[0];
      if (!target) continue;
      resolveCast(s, [target]);
      return true;
    }
    if (k === 'switcheroo') {
      const best = pool
        .filter(({ q }) => !q.shieldRounds)
        .sort((x, y) => edgeSpace(y.q) - edgeSpace(x.q))[0]?.q;
      if (!best || edgeSpace(best) < edgeSpace(active()) + 85 || edgeSpace(active()) > 140) continue;
      if (best === next && living().length > 2) continue;
      resolveCast(s, [best]);
      return true;
    }
    const rank = ({ q, gap }) =>
      gap * 0.22 +
      (q.recovering ? 100 : 0) -
      (q.thunderRounds ? 180 : 0) +
      (q.shieldRounds ? 950 : 0) -
      (q === common ? 220 : 0) -
      (q === next ? 50 : 0) -
      (k === 'ringstealer' ? pressureOf(q) * 85 : 0) -
      (k === 'telesoul' ? Math.max(0, 360 - edgeSpace(q)) * 1.6 + (q.used ? 0 : 90) : 0) -
      (k === 'headstealer' ? Math.max(0, 225 - edgeSpace(q)) : 0);
    // With a half-strength borrowed flick, plan around edges and useful echoes.
    const cost = (v) =>
      rank(v) -
      (k === 'telesoul' && !v.q.used
        ? { freezer: 315, thunderburst: 155, headstealer: 90, melter: 80 }[v.q.assignedPower] || 0
        : 0);
    const qs = pool
      .sort((a, b) => cost(a) - cost(b))
      .slice(0, 1)
      .map((v) => v.q);
    if (qs.length) {
      resolveCast(s, qs);
      return true;
    }
  }
  return false;
}

export { cpuPower };
