// Proximity is a noisy visual judgement. No hit queries or resolver calls.
import { dist, edgeSpace } from '../physics/body.js';
export function consider(s, p, rivals, random, threshold) {
  let best = null;
  const incoming = rivals.filter((q) => !q.sleepRounds && dist(p, q) < (q.next ? 375 : 230));
  const urgent = edgeSpace(p) < 100 || incoming.some((q) => q.next && q.ready) || rivals.length <= 2;
  const pressure = incoming.length * 9 + (urgent ? 29 : 0);
  threshold -= Math.min(32, pressure * 0.6) + (s.round >= 3 ? 10 : 0);
  for (const spell of s.spells) {
    const { key, weak, policy } = spell;
    let pool = rivals.filter((q) =>
      key === 'silencer'
        ? !q.silence && (q.ready || q.portals || q.phoenix || q.timeTurner || q.thunderRounds)
        : key === 'headstealer'
          ? !q.capless
          : key === 'ringstealer'
            ? q.ready ||
              q.portals ||
              q.phoenix ||
              q.stored ||
              q.thunderRounds ||
              q.timeTurner ||
              q.shieldRounds
            : true,
    );
    if (['collaboration', 'switcheroo', 'telesoul'].includes(key)) pool = pool.filter((t) => !t.anchored);
    if (key === 'telesoul') pool = pool.filter((t) => !t.infinity);
    if (!pool.length) continue;
    const nearby = pool.filter(
      (q) =>
        dist(p, q) <
        (key === 'thunderburst' || key === 'polarity' || key === 'erasure'
          ? 140 + random() * 115
          : 85 + random() * 105),
    );
    let q = pool.find((q) => !q.shieldRounds) || pool[0],
      area = false;
    let score = 35 + (s.compact ? 24 : 0) + (edgeSpace(p) < 100 ? 30 : 0);
    switch (policy) {
      case 'barrier':
        score += pressure * 1.3 + (incoming.length ? 10 : -55);
        break;
      case 'rewind':
        if (!s.previous) continue;
        score += (edgeSpace(s.previous) - edgeSpace(p)) * 0.52 - 25;
        break;
      case 'drift':
        score += nearby.length * 26 + (edgeSpace(p) < 90 ? -65 : 5);
        break;
      case 'predict': {
        const risk = (t) =>
          edgeSpace(t) + (t.timeTurner || t.phoenix || t.portals ? 300 : 0) + (t.anchored ? 145 : 0);
        q = pool.reduce((a, b) => (risk(a) < risk(b) ? a : b));
        score += 65 - risk(q) * 0.33;
        break;
      }
      case 'trade': {
        const value = (t) =>
          !t.spec.passive
            ? 0
            : ['origin', 'titan', 'ronin', 'monarch', 'vanguard'].includes(t.spec.passive)
              ? 3
              : t.flicked && t.spec.passive === 'velocity'
                ? 0
                : 1;
        q = pool.reduce((a, b) =>
          value(a) - Number(!!a.shieldRounds) * 4 >= value(b) - Number(!!b.shieldRounds) * 4 ? a : b,
        );
        if (value(q) <= value(p)) continue;
        score += 24 * (value(q) - value(p));
        break;
      }
      case 'rush':
        if (p.penalty || p.thunderRounds) continue;
        score += pressure + nearby.length * 30;
        break;
      case 'draw':
        score += 45;
        break;
      case 'rage':
        score += pressure + nearby.length * 15 - (p.enraged ? 80 : 0);
        break;
      case 'brace':
        score += pressure + (edgeSpace(p) < 80 ? 55 : -20);
        break;
      case 'gravity':
        score += pressure + (edgeSpace(p) < 140 ? 40 : 12);
        break;
      case 'deceive':
        q = pool.find((t) => t.next && !t.shieldRounds) || q;
        score += q.next ? 55 : 12;
        break;
      case 'priority':
        score += pressure + 18;
        break;
      case 'borrow':
        score += nearby.length * 32 + (rivals.length === 1 ? 52 : 12);
        break;
      case 'gamble':
        score += pressure + 15;
        break;
      case 'sequence':
        score += p.thunderRounds ? -80 : 10;
        break;
      case 'escape':
        if (key === 'switcheroo') q = pool.reduce((a, b) => (edgeSpace(a) > edgeSpace(b) ? a : b));
        score += key === 'switcheroo' ? (edgeSpace(q) - edgeSpace(p)) * 0.3 : nearby.length * 12 - 20;
        break;
      case 'guard':
        score += nearby.length * 16 - 8 + pressure;
        break;
      case 'cluster':
        if (!nearby.some((t) => !t.shieldRounds)) continue;
        area = !weak || key === 'thunderburst' || key === 'polarity' || key === 'erasure';
        q = nearby[0];
        score += nearby.length * 34 + pressure + 33;
        break;
      case 'trap':
        score += pool.some((r) => r.sleepRounds) ? 70 : 9;
        break;
      case 'collect':
      case 'edge':
        area = !weak && nearby.length >= 2;
        score += area ? 55 : 12;
        break;
      case 'deny':
        const urgency = (r) =>
          (r.timeTurner ? 55 : 0) +
          (r.thunderRounds ? 34 : 0) +
          (r.next ? 38 : 0) +
          (r.zone ? 19 : 0) +
          (r.aggression || 0) * 6 -
          (r.shieldRounds ? 100 : 0);
        pool.sort((a, b) => urgency(b) - urgency(a));
        q = pool[0];
        score += pressure + urgency(q) * 0.6;
        break;
      case 'control':
        pool = pool.filter((t) => !t.shieldRounds && dist(p, t) < (weak ? 115 : 205) + random() * 95);
        if (key === 'telesoul') pool = pool.filter((t) => !t.infinity);
        if (!pool.length) continue;
        q = pool.reduce((a, b) => (edgeSpace(a) < edgeSpace(b) ? a : b));
        score += edgeSpace(q) < 110 ? 32 : 4;
        break;
      case 'arrange':
        score += 14;
        break;
    }
    if (['escape', 'arrange', 'control', 'collect', 'sequence', 'trap'].includes(policy))
      score += pressure * 0.65;
    if (weak && spell.single && !nearby.includes(q)) continue;
    if (key !== 'reaper' && q.shieldRounds && spell.single && !area) score -= 28;
    if (s.style === 'Manipulator' && ['control', 'deny', 'collect'].includes(policy)) score += 30;
    if (score > threshold && (!best || best.score < score))
      best = {
        kind: 'cast',
        slot: spell.slot,
        id: q.player,
        ids: key === 'silencer' && !weak ? pool.slice(0, 2).map((t) => t.player) : undefined,
        area,
        score,
      };
  }
  return best;
}
