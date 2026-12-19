// Authoritative random state lives in the match. Never share it with the planner.
export function nextRandom(s) {
  s.randomState = (Math.imul(s.randomState | 0, 1664525) + 1013904223) >>> 0;
  return s.randomState / 4294967296;
}
