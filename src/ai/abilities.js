// Proximity is a noisy visual judgement. No hit queries or resolver calls.
import { dist, edgeSpace } from '../physics/body.js';
export function consider(s, p, rivals, random, threshold) {
  let best = null;
  for (const spell of s.spells) {
    const { key, weak, policy } = spell;
    let pool = rivals.filter((q) =>
      key === 'silencer'
        ? q.ready && !q.silence
        : key === 'headstealer'
          ? !q.capless
          : key === 'ringstealer'
            ? q.ready || q.stored || q.thunderRounds || q.timeTurner || q.shieldRounds
            : true,
    );
    if (!pool.length) continue;
    const nearby = pool.filter((q) => dist(p, q) < 85 + random() * 105);
    let q = pool.find((q) => !q.shieldRounds) || pool[0],
      area = false;
    let score = 35 + (s.compact ? 24 : 0) + (edgeSpace(p) < 100 ? 30 : 0);
    switch (policy) {
      case 'sequence':
        score += p.thunderRounds ? -80 : 10;
        break;
      case 'escape':
        if (key === 'switcheroo') q = pool.reduce((a, b) => (edgeSpace(a) > edgeSpace(b) ? a : b));
        score += key === 'switcheroo' ? (edgeSpace(q) - edgeSpace(p)) * 0.3 : nearby.length * 12 - 20;
        break;
      case 'guard':
        score += nearby.length * 16 - 8;
        break;
      case 'cluster':
        if (!nearby.length) continue;
        area = !weak || key === 'thunderburst';
        q = nearby[0];
        score += nearby.length * 25;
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
        q = pool.find((r) => r.next && r.ready) || q;
        score += q.next ? 20 : 0;
        break;
      case 'control':
        q = pool.reduce((a, b) => (edgeSpace(a) < edgeSpace(b) ? a : b));
        score += edgeSpace(q) < 110 ? 32 : 4;
        break;
      case 'arrange':
        score += 14;
        break;
    }
    if (weak && spell.single && !nearby.includes(q)) continue;
    if (q.shieldRounds && spell.single && !area) score -= 28;
    if (s.style === 'Manipulator' && ['control', 'deny', 'collect'].includes(policy)) score += 30;
    if (score > threshold && (!best || best.score < score))
      best = { kind: 'cast', slot: spell.slot, id: q.player, area, score };
  }
  return best;
}
