// Intrinsic traits and temporary Soul Stealer traits. Boost scales benefit, not total value.
export function traitPower(p, k) {
  if (p.traitsDisabled || p.traitSuppression || p.powersLocked || p.silence) return 0;
  return Math.max(
    p.spec?.passive === k ? (p.erasureBoostUntil ? 1.5 : 1) : 0,
    p.stolenTraits?.[k]?.boost || 0,
  );
}
export function traitFlag(p, k, f) {
  return p.spec?.passive === k ? p[f] : p.stolenTraits?.[k]?.flags?.[f];
}
export function setTraitFlag(p, k, f, v) {
  if (p.spec?.passive === k) p[f] = v;
  else if (p.stolenTraits?.[k]) p.stolenTraits[k].flags[f] = v;
}
export function hostileDuration(q, turns) {
  const boost = traitPower(q, 'phantom');
  if (!boost || traitFlag(q, 'phantom', 'phased')) return turns;
  setTraitFlag(q, 'phantom', 'phased', true);
  return Math.max(0, turns - Math.round(boost));
}
export function relocated(p) {
  if (traitPower(p, 'aurora')) setTraitFlag(p, 'aurora', 'afterglow', true);
  if (traitPower(p, 'mirage') && !traitFlag(p, 'mirage', 'feint')) {
    setTraitFlag(p, 'mirage', 'feint', true);
    setTraitFlag(p, 'mirage', 'charged', true);
  }
}
export function credited(p) {
  p.knockouts = (p.knockouts || 0) + 1;
  if (traitPower(p, 'monarch')) setTraitFlag(p, 'monarch', 'charged', true);
}
export function penaltyLimit(p) {
  return traitPower(p, 'nova') && !traitFlag(p, 'nova', 'rekindled') && p.penalty
    ? 0.3 + 0.2 * traitPower(p, 'nova')
    : 0.3;
}
// Only a real Penalty turn spends Rekindle; Roulette Bad Luck is a different status.
export function consumePenaltyTrait(p, servingPenalty) {
  if(servingPenalty && p.penalty && traitPower(p,'nova'))setTraitFlag(p,'nova','rekindled',true);
}
export function permanentCap(p) {
  return p.reborn ? 0.7 : p.timeScar || p.dimensionVulnerable ? 0.8 : 1;
}
export function flickLimit(p) {
  if (p.deathPenalty || p.rebirthDebuff) return 0.2;
  if (p.weakBorrow || (p.thunderRounds && !p.silence)) return 0.3;
  return Math.min(permanentCap(p), p.penalty ? penaltyLimit(p) : p.badLuck ? 0.5 : p.paralyzed ? 0.7 : 1);
}
export function resistance(p, world, rest) {
  let m = 1;
  for (const [k, amount, active] of [
    ['origin', 0.05, true],
    ['titan', 0.15, rest],
    ['aurora', 0.15, traitFlag(p, 'aurora', 'afterglow')],
    [
      'vanguard',
      0.18,
      Math.min(p.x, p.y, (world.bounds?.w ?? Infinity) - p.x, (world.bounds?.h ?? Infinity) - p.y) <= 85,
    ],
    ['sovereign', 0.15, world.pens.filter((q) => !q.eliminated).length + (world.hiddenSurvivors || 0) <= 3],
  ])
    if (active) m *= 1 - amount * traitPower(p, k);
  return m;
}
