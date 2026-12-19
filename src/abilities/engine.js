import { definitions as D } from './definitions.js';
import { contact, getPenEndpoints, nearest } from '../physics/geometry.js';
import { dist, lengthOf, visible } from '../physics/body.js';
import { passive } from '../data/powers.js';
export const actor = (s, id) => s.pens.find((q) => q.player === id && !q.eliminated);
export function inventory(s) {
  const p = actor(s, s.turn);
  if (!p || p.silence || p.invisibleTurns || p.sleepRounds || p.recovering || s.round < 2) return [];
  if (s.controlledPlayer) return s.echo ? [s.echo] : [];
  return [...(!p.used && !passive(p.assignedPower) ? [{ key: p.assignedPower }] : []), ...p.bank];
}
export function eligible(s, key, weak = false) {
  const d = D[key],
    a = actor(s, s.controlledPlayer || s.turn);
  if (!d || !a) return [];
  return s.pens.filter(
    (q) =>
      visible(q) &&
      q.player !== s.turn &&
      q !== a &&
      (!d.eligible || d.eligible(q, weak)) &&
      (key !== 'switcheroo' ||
        a.capless === q.capless ||
        [
          [q, a],
          [a, q],
        ].every(([src, to]) =>
          s.pens.every(
            (r) =>
              !visible(r) ||
              r === a ||
              r === q ||
              !contact({ ...src, x: to.x, y: to.y, angle: to.angle }, r, -0.001),
          ),
        )),
  );
}
function reaches(a, q, d, weak, area) {
  if (d.key === 'ringstealer' && area) {
    const line = getPenEndpoints(q);
    return dist(a, nearest(a, line)) <= lengthOf(a) + line.r + 1e-7;
  }
  return (
    (!area && !weak && d.range === 'any') ||
    d.target === 'all' ||
    d.target === 'placement' ||
    dist(a, q) <= lengthOf(a) * (weak && d.key === 'thunderburst' ? 0.5 : d.reach || 1)
  );
}
// Trusted caller supplies authenticated seat. Clients submit IDs and inventory slots only.
// Never accept client-reported hit sets, strengths, durations, shields or weak flags.
export function validate(s, cmd, seat) {
  if (
    !cmd ||
    !Number.isInteger(seat) ||
    seat !== s.turn ||
    cmd.revision !== s.revision ||
    !Number.isSafeInteger(s.revision) ||
    !['aim', 'select_target', 'collab_move', 'ai_thinking'].includes(s.phase) ||
    s.drag?.active ||
    !Number.isInteger(cmd.slot) ||
    typeof cmd.area !== 'boolean' ||
    !Array.isArray(cmd.ids) ||
    !Array.isArray(cmd.moves) ||
    Object.keys(cmd).some((k) => !['slot', 'revision', 'ids', 'area', 'moves'].includes(k))
  )
    return null;
  const spell = inventory(s)[cmd.slot];
  if (!spell || !Object.hasOwn(D, spell.key)) return null;
  const d = D[spell.key],
    weak = !!spell.weak,
    area = cmd.area,
    p = actor(s, seat),
    a = actor(s, s.controlledPlayer || seat);
  if (!a || !visible(a) || !d.network({ ...cmd, weak })) return null;
  if (s.pendingPower && (s.pendingPower.key !== spell.key || !!s.pendingPower.weak !== weak))
    return null;
  const pool = eligible(s, spell.key, weak);
  let targets = [];
  if (d.target === 'placement') {
    if (
      cmd.ids.length ||
      cmd.moves.length !== (weak ? 1 : 2) ||
      new Set(cmd.moves.map((m) => m?.id)).size !== cmd.moves.length
    )
      return null;
    const occupied = s.pens.filter(visible).map((q) => ({ ...q }));
    for (const m of cmd.moves) {
      const q = occupied.find((t) => t.player === m?.id);
      if (
        !q ||
        Object.keys(m).some((k) => !['x', 'y', 'id'].includes(k)) ||
        !Number.isFinite(m.x) ||
        !Number.isFinite(m.y) ||
        (weak && dist(q, m) > 70)
      )
        return null;
      const dest = { ...q, x: m.x, y: m.y },
        line = getPenEndpoints(dest);
      if (
        !s.bounds ||
        ![line.ax, line.bx].every((x) => x >= line.r && x <= s.bounds.w - line.r) ||
        ![line.ay, line.by].every((y) => y >= line.r && y <= s.bounds.h - line.r) ||
        occupied.some((r) => r !== q && contact(dest, r, 4))
      )
        return null;
      if (q.player === seat || !q.shieldRounds) Object.assign(q, { x: m.x, y: m.y });
      if (q.player !== seat) targets.push(actor(s, q.player));
    }
  } else {
    if (cmd.moves.length) return null;
    if (!area && ['one', 'choice'].includes(d.target)) {
      if (cmd.ids.length !== 1) return null;
      const q = pool.find((q) => q.player === cmd.ids[0]);
      if (!q) return null;
      targets = [q];
    } else {
      if (cmd.ids.length) return null;
      if (area || d.target === 'all') targets = pool;
    }
  }
  return { d, spell, p, a, area, weak, targets };
}
export function transition(s, cmd, seat) {
  const check = validate(s, cmd, seat);
  if (!check) return null;
  const { d, spell, p, a, area, weak, targets } = check;
  const events = [{ type: 'cast', key: d.key, id: a.player }],
    blocked = [],
    hits = [];
  if (s.echo === spell) s.echo = null;
  else if (p.bank.includes(spell)) p.bank.splice(p.bank.indexOf(spell), 1);
  else p.used = true;
  for (const q of targets) {
    if (!reaches(a, q, d, weak, area)) continue;
    if (q.shieldRounds) {
      D.shield.apply({ p: q });
      blocked.push(q.player);
      events.push({ type: 'block', id: q.player });
    } else hits.push(q);
  }
  const next = d.apply({ ...check, s, events, hits, blocked, moves: cmd.moves }) || 'continue';
  s.pendingPower = null;
  s.picks = [];
  s.revision++;
  return { next, events, blocked, hits, weak, key: d.key };
}
