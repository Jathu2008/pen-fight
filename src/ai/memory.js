import { game } from '../runtime.js';
import {progressCast} from '../ui/progression.js';
export function remember(kind, actor, targets, key) {
  const s = game.state,
    log = (s.history ??= []);
  if(kind==='cast')progressCast(s,actor,key);
  log.push({ kind, actor, targets, key, round: s.round });
  if (log.length > 64) log.shift();
}
export function history(s, id, me) {
  const events = (s.history || []).filter((e) => e.actor === id);
  const attacks = events.filter((e) => e.kind === 'hit' || (e.kind === 'cast' && e.targets.length));
  const recent = attacks.filter((e) => s.round - e.round <= 1);
  const previous = attacks.filter((e) => [2, 3].includes(s.round - e.round));
  return {
    aggression: recent.length,
    shift: recent.length - previous.length,
    revenge: recent.filter((e) => e.targets.includes(me)).length,
    activations: events.filter((e) => e.kind === 'cast').length,
  };
}
