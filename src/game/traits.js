// Only these rules and the shared physics kernel read passives. Never inspect a skin here.
export function hostileDuration(q, turns) {
  if (q.spec?.passive !== 'phantom' || q.phased) return turns;
  q.phased = true;
  return turns - 1;
}
export function relocated(p) {
  if (p.spec.passive === 'aurora') p.afterglow = true;
  if (p.spec.passive === 'mirage' && !p.feint) {
    p.feint = true;
    p.charged = true;
  }
}
export function credited(p) {
  p.knockouts = (p.knockouts || 0) + 1;
  if (p.spec.passive === 'monarch') p.charged = true;
}
export function penaltyLimit(p) {
  return p.spec?.passive === 'nova' && !p.rekindled && (p.penalty || p.badLuck) ? 0.5 : 0.3;
}
export function flickLimit(p) {
  if (p.weakBorrow || (p.thunderRounds && !p.silence)) return 0.3;
  return p.penalty || p.badLuck ? penaltyLimit(p) : 1;
}
export function resistance(p, world, rest) {
  switch (p.spec.passive) {
    case 'origin':
      return 0.95;
    case 'titan':
      return rest ? 0.85 : 1;
    case 'aurora':
      return p.afterglow ? 0.85 : 1;
    case 'vanguard':
      return Math.min(p.x, p.y, (world.bounds?.w ?? Infinity) - p.x, (world.bounds?.h ?? Infinity) - p.y) <=
        85
        ? 0.82
        : 1;
    case 'sovereign':
      return world.pens.filter((q) => !q.eliminated).length <= 3 ? 0.85 : 1;
    default:
      return 1;
  }
}
