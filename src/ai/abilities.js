import {saturationPenalty,recentThreat,tie} from './targeting.js';
// Estimate tactical opportunities from public poses and visible status only.
import { dimensionOpen, dist, edgeSpace } from '../physics/body.js';
import { definitions as D } from '../abilities/definitions.js';
import { powerField, intersectsField } from '../abilities/engine.js';
import { traitPower } from '../game/traits.js';
const shielded = (q) => !!(q.shieldRounds || q.echoShield);
export const rescueReady = (q, world) =>
  !q.silence && !!((q.portals && (!world || dimensionOpen(world, q))) || q.phoenix || q.timeTurner);
export const threat = (q) =>
  (rescueReady(q) ? 65 : 0) +
  (q.ready ? 32 : 0) +
  (q.stored || 0) * 12 +
  (q.zone && q.ready ? 16 : 0) +
  (q.thunderRounds ? 36 : 0) +
  (q.next ? 25 : 0) +
  (q.knockouts || 0) * 8 +
  (q.aggression || 0) * 3;
export function eliminationRisk(s, q, rivals) {
  const edge = Math.max(0, 1 - Math.max(0, edgeSpace(q)) / 240);
  const exposure = rivals
    .filter((t) => t !== q && !t.sleepRounds && !t.anchored && !t.infinity && !t.debt && !t.dimensionSkip)
    .reduce((v, t) => v + Math.max(0, 1 - dist(t, q) / 420) * (t.next ? 1.5 : 1), 0);
  return (
    95 * edge +
    25 * exposure +
    (q.sleepRounds ? 28 : 0) +
    (q.rebirthDebuff || q.deathPenalty ? 45 : 0) +
    (q.dimensionVulnerable ? 26 : 0) +
    (q.timeScar ? 14 : 0) +
    (q.capless ? 12 : 0) -
    (rescueReady(q) ? 85 : 0) -
    (q.anchored || q.infinity ? 75 : 0) -
    (q.thunderRounds ? 32 : 0) -
    (q.borrowedImmune === s.round ? 200 : 0)
  );
}
export function reaperTargets(s, p, rivals) {
  return [...rivals].sort(
    (a, b) =>
      (eliminationRisk(s, b, [p, ...rivals])-saturationPenalty(s,p,b)) - (eliminationRisk(s, a, [p, ...rivals])-saturationPenalty(s,p,a)) || tie(s,p,b)-tie(s,p,a),
  );
}
export function consider(s, p, rivals, random, threshold) {
  let best = null;
  const incoming = rivals.filter((q) => !q.sleepRounds && dist(p, q) < (q.next ? 375 : 230));
  const urgent = edgeSpace(p) < 100 || incoming.some((q) => q.next && q.ready) || rivals.length <= 2;
  const pressure = incoming.length * 9 + (urgent ? 29 : 0);
  threshold -= Math.min(32, pressure * 0.6) + (s.round >= 3 ? 10 : 0);
  for (const spell of s.spells) {
    const { key, weak, policy } = spell;
    let pool = rivals
      .filter((q) => !spell.eligibleIds || spell.eligibleIds.includes(q.player))
      .filter((q) =>
        key === 'silencer'
          ? !q.silence &&
            (q.ready || q.portals || q.phoenix || q.timeTurner || q.thunderRounds || q.spec.passive)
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
    if(weak&&spell.single&&D[key].range==='any')pool=pool.filter(q=>intersectsField(powerField(p,D[key],weak),q));
    if (['collaboration', 'telesoul'].includes(key)) pool = pool.filter((t) => !t.anchored);
    if (key === 'telesoul') pool = pool.filter((t) => !t.infinity);
    if (!pool.length) continue;
    const adjust=q=>recentThreat(s,p,q)-saturationPenalty(s,p,q);
    const ranked=(a,b,score)=>score(b)+adjust(b)-score(a)-adjust(a)||tie(s,p,b)-tie(s,p,a);
    const field = powerField(p, D[key], weak);
    const nearby = pool.filter((q) => intersectsField(field, q));
    const exposed = nearby.filter((q) => !shielded(q));
    let q = pool.find((q) => !shielded(q)) || pool[0],
      area = false;
    let score = 35 + (s.compact ? 24 : 0) + (edgeSpace(p) < 100 ? 30 : 0);
    switch (policy) {
      case 'barrier':
        score += pressure * 1.3 + (incoming.length ? 10 : -55);
        break;
      case 'rewind':
        if (!s.previous) continue;
        score += pressure + 20 + (pool.length > 2 ? 15 : 0);
        break;
      case 'drift':
        score += exposed.length * 26 + (edgeSpace(p) < 120 ? -80 : 5);
        if (!exposed.length && edgeSpace(p) < 240) continue;
        break;
      case 'predict': {
        pool = reaperTargets(s, p, pool);
        q = pool[0];
        score += Math.min(85, Math.max(-25, eliminationRisk(s, q, [p, ...pool]) * 0.65));
        break;
      }
      case 'trade': {
        const candidates = pool.filter(
          (t) => t.spec.passive && traitPower(t, t.spec.passive) > 0 && !shielded(t) && nearby.includes(t),
        );
        if (!candidates.length) continue;
        area = true;
        q = candidates[0];
        score += pressure + 38 * candidates.length;
        break;
      }
      case 'rush':
        if (p.deathPenalty || p.rebirthDebuff || p.penalty || p.thunderRounds) continue;
        score += pressure + nearby.length * 30;
        break;
      case 'draw':
        score += 45;
        break;
      case 'rage':
        score += pressure + exposed.length * 20 + 25 - (p.enraged ? 80 : 0) - (edgeSpace(p) < 110 ? 50 : 0);
        break;
      case 'brace':
        score += pressure + (edgeSpace(p) < 80 ? 55 : -20);
        break;
      case 'erase':
        score +=
          15 * pool.filter((t) => t.spec.passive && traitPower(t, t.spec.passive) > 0).length +
          (p.spec.passive && !p.traitSuppression ? 24 : 0);
        break;
      case 'gravity':
        score +=
          pressure +
          12 * pool.filter((t) => !t.shieldRounds && !t.anchored).length +
          (edgeSpace(p) < 140 ? 40 : 12);
        break;
      case 'deceive':
        pool.sort((a,b)=>ranked(a,b,q=>threat(q)-(shielded(q)?100:0)));
        q = pool[0];
        score += (q.next ? 45 : 12) + Math.min(35, threat(q) * 0.35);
        break;
      case 'borrow':
        score += nearby.length * 32 + (rivals.length === 1 ? 52 : 25);
        break;
      case 'gamble':
        score += pressure + 15;
        break;
      case 'sequence':
        score += p.thunderRounds ? -80 : 10;
        break;
      case 'escape':
        score += nearby.length * 12 - 20;
        break;
      case 'guard':
        score +=
          incoming.filter((t) => !shielded(t) && t.borrowedImmune !== s.round).length * 24 - 12 + pressure;
        if (rivals.length <= 2) score -= 20;
        break;
      case 'cluster':
        if (key === 'sleeper' && !weak && exposed.length < 2) {
          q = [...pool].sort(
            (a, b) =>
              ranked(a,b,q=>threat(q)-(shielded(q)?100:0)-(q.sleepRounds?80:0)),
          )[0];
          area = false;
          score += pressure + 30;
          break;
        }
        if (!exposed.length) continue;
        area = !weak || key === 'thunderburst' || key === 'polarity' || key === 'erasure';
        q = exposed[0];
        score += exposed.filter((t) => t.borrowedImmune !== s.round).length * 34 + pressure + 33;
        if (key === 'thunderburst') score -= exposed.filter((t) => rescueReady(t, s)).length * 18;
        break;
      case 'trap':
        score += pool.some((r) => r.sleepRounds) ? 70 : 9;
        break;
      case 'collect':
      case 'edge':
        area = !weak && exposed.length >= 2;
        if (area) score += 55;
        else {
          pool.sort(
            (a, b) =>
              ranked(a,b,q=>Number(!!q.portals||!!q.phoenix||!!q.timeTurner)*80-edgeSpace(q)),
          );
          q = pool.find((t) => !t.shieldRounds) || pool[0];
          score += 28;
        }
        break;
      case 'deny':
        const urgency = (r) =>
          threat(r) + (r.spec.passive ? 15 : 0) - (shielded(r) ? 115 : 0) - (r.sleepRounds ? 25 : 0);
        pool.sort((a,b)=>ranked(a,b,urgency));
        q = pool[0];
        score += pressure + urgency(q) * 0.6;
        break;
      case 'control':
        pool = pool.filter((t) => !shielded(t) && (!weak || nearby.includes(t)));
        if (key === 'telesoul') pool = pool.filter((t) => !t.infinity);
        if (!pool.length) continue;
        pool.sort(
          (a, b) =>
            ranked(a,b,q=>eliminationRisk(s,q,[p,...pool])+threat(q)*.35),
        );
        q = pool[0];
        score += edgeSpace(q) < 160 ? 65 : 35;
        break;
      case 'arrange':
        score += 14;
        break;
    }
    if (['escape', 'arrange', 'control', 'collect', 'sequence', 'trap'].includes(policy))
      score += pressure * 0.65;
    if (D[key].target === 'area') area = true;
    if (weak && spell.single && !nearby.includes(q)) continue;
    if (!['reaper', 'erasure'].includes(key) && shielded(q) && spell.single && !area) score -= 28;
    if (s.style === 'Manipulator' && ['control', 'deny', 'collect'].includes(policy)) score += 30;
    if (score > threshold && (!best || best.score < score))
      best = {
        kind: 'cast',
        slot: spell.slot,
        id: q.player,
        ids:
          ['silencer', 'reaper'].includes(key) && !weak ? pool.slice(0, 2).map((t) => t.player) : undefined,
        area,
        score,
      };
  }
  return best;
}
