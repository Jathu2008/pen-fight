import { definitions as D } from './definitions.js';
import { contact, getPenEndpoints, nearest } from '../physics/geometry.js';
import { dist, lengthOf, visible } from '../physics/body.js';
import { passive } from '../data/powers.js';
import {allies} from '../game/modes.js';
export const actor = (s, id) => s.pens.find((q) => q.player === id && !q.eliminated);
export function inventory(s) {
  const p = actor(s, s.turn);
  if (
    !p ||
    p.silence ||
    p.invisibleTurns ||
    p.sleepRounds ||
    p.anchored ||
    p.badLuck ||
    p.infinity ||
    s.round < 2
  )
    return [];
  if (s.controlledPlayer) return [];
  if(p.team!=null){
    const sources=s.pens.filter(q=>q.team===p.team).sort((a,b)=>a===p?-1:b===p?1:a.player-b.player);
    return sources.flatMap(q=>[
      ...(!q.used&&Object.hasOwn(D,q.assignedPower)&&!passive(q.assignedPower)&&!(q.assignedPower==='roulette'&&p.flipped)?[{key:q.assignedPower,sourceSeat:q.player,bankIndex:-1}]:[]),
      ...(q.bank||[]).flatMap((item,bankIndex)=>Object.hasOwn(D,item.key)&&(item.key!=='roulette'||!p.flipped)?[{...item,sourceSeat:q.player,bankIndex}]:[])
    ]);
  }
  return [
    ...(!p.used &&
    Object.hasOwn(D, p.assignedPower) &&
    !passive(p.assignedPower) &&
    !(p.assignedPower === 'roulette' && p.flipped)
      ? [{ key: p.assignedPower }]
      : []),
    ...p.bank.filter((item) => Object.hasOwn(D, item.key) && (item.key !== 'roulette' || !p.flipped)),
  ];
}
export function eligible(s, key, weak = false) {
  const d = D[key],
    a = actor(s, s.controlledPlayer || s.turn);
  if (!d || !a) return [];
  return s.pens.filter(
    (q) => visible(q) && q.player !== s.turn && q !== a && !allies(a,q) && !allies(actor(s,s.turn),q) && (!d.eligible || d.eligible(q, weak, s)),
  );
}
// Desk units are millimetres. Allow only floating point rounding at tangency.
export function touchesCircle(center, radius, pen) {
  const body = getPenEndpoints(pen);
  return dist(center, nearest(center, body)) <= radius + body.r + 1e-10;
}
export function powerRadius(a, d, weak) {
  if (weak && d.key === 'zero') return lengthOf(a) * 0.55;
  return lengthOf(a) * (weak && d.key === 'thunderburst' ? 0.5 : d.reach || 1);
}
// The collision spine ends one cap radius inside each physical tip.
// Snapshot the pivots before applying any movement, rotation or cap loss.
export function powerField(a, d, weak = false) {
  const body = getPenEndpoints(a);
  const half = lengthOf(a) / 2;
  const dx = Math.cos(a.angle) * half,
    dy = Math.sin(a.angle) * half;
  return {
    left: { x: body.x - dx, y: body.y - dy },
    right: { x: body.x + dx, y: body.y + dy },
    radius: powerRadius(a, d, weak),
  };
}
export function intersectsField(field, q) {
  const { left, right, radius } = field;
  return touchesCircle(left, radius, q) || touchesCircle(right, radius, q);
}
function limited(d, weak, area) {
  return area || d.range === 'near' || (weak && ['choice', 'one'].includes(d.target) && d.range === 'any');
}
// Read-only targeting projection. The same two-circle field and capsule
// intersection used by transition() are used before a human commits a cast.
// Online callers supply the server's allowed pool, never a guessed private bank.
export function targetingPreview(s,spell,area=false,allowed=null){
  const d=spell&&D[spell.key],a=actor(s,s.controlledPlayer||s.turn),p=actor(s,s.turn);
  if(!d||!a||!p||!visible(a))return null;
  const weak=!!spell.weak,targets=['one','choice','all','area'].includes(d.target);
  const isArea=area||d.target==='area';
  const field=limited(d,weak,isArea)?powerField(a,d,weak):null;
  const pool=targets?new Set((allowed??eligible(s,d.key,weak)).map(q=>q.player)):new Set();
  const rows=s.pens.filter(visible).map(q=>{
    let reason='';
    if(!targets)return {player:q.player,eligible:false,reason:'Not a target-selection power'};
    if(q.player===p.player||q.player===a.player)reason='Caster';
    else if(allies(a,q)||allies(p,q))reason='Teammate';
    else if(!pool.has(q.player))reason=
      d.key==='silencer'&&q.silence?'Already silenced':
      d.key==='headstealer'&&q.capless?'Already uncapped':
      d.key==='telesoul'&&q.anchored?'Anchored pen':
      d.key==='telesoul'&&q.infinity?'Absolute Infinity active':
      d.key==='exchange'&&!q.spec.passive?'No eligible trait':
      d.key==='ringstealer'?'No eligible charge to steal':'Not eligible for this ability';
    else if(field&&!intersectsField(field,q))reason='Outside effective range';
    const guarded=!reason&&!!(q.shieldRounds||q.echoShield)&&!['reaper','erasure'].includes(d.key);
    return {player:q.player,eligible:!reason,reason:reason||(guarded?'Shield will block':'Eligible'),guarded};
  });
  return {key:d.key,target:d.target,weak,area:isArea,field,rows,ids:rows.filter(q=>q.eligible).map(q=>q.player)};
}
// Trusted caller supplies authenticated seat. Clients submit IDs and inventory slots only.
// Never accept client-reported hit sets, strengths, durations, shields or weak flags.
export export function validate(s, cmd, seat) {
  if (
    !cmd ||
    !Number.isInteger(seat) ||
    seat !== s.turn ||
    cmd.revision !== s.revision ||
    !Number.isSafeInteger(s.revision) ||
    !['aim', 'select_target', 'collab_move', 'gravity_pick', 'ai_thinking'].includes(s.phase) ||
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
  if (s.pendingPower && (s.pendingPower.key !== spell.key || !!s.pendingPower.weak !== weak)) return null;
  const pool = eligible(s, spell.key, weak);
  if (d.key === 'reaper' && !weak && cmd.ids.length !== Math.min(2, pool.length)) return null;
  let targets = [];
  if (d.target === 'point') {
    const point = cmd.moves[0],
      margin = 0.8 * lengthOf(a);
    if (
      !s.bounds ||
      !point ||
      Object.keys(point).length !== 2 ||
      !Number.isFinite(point.x) ||
      !Number.isFinite(point.y) ||
      Math.min(point.x, point.y, s.bounds.w - point.x, s.bounds.h - point.y) < margin
    )
      return null;
    targets = pool;
  } else if (d.target === 'placement') {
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
        q.anchored ||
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
      targets = cmd.ids.map((id) => pool.find((q) => q.player === id));
      if (targets.some((q) => !q)) return null;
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
  const field = limited(d, weak, area) ? powerField(a, d, weak) : null;
  const events = [{ type: 'cast', key: d.key, id: a.player }],
    blocked = [],
    hits = [];
  if(spell.sourceSeat!==undefined){
    const source=s.pens.find(q=>q.player===spell.sourceSeat);
    if(spell.bankIndex>=0){source.bank.splice(spell.bankIndex,1);if(d.key==='roulette')p.flipped=true;}
    else if(d.key==='roulette'){source.flips=(source.flips||0)+1;source.used=source.flips>=2;p.flipped=true;}
    else source.used=true;
  } else if (s.echo === spell) s.echo = null;
  else if (p.bank.includes(spell)) {
    p.bank.splice(p.bank.indexOf(spell), 1);
    if (d.key === 'roulette') p.flipped = true;
  } else if (d.key === 'roulette') {
    p.flips = (p.flips || 0) + 1;
    p.flipped = true;
    p.used = p.flips >= 2;
  } else p.used = true;
  for (const q of targets) {
    if (field && !intersectsField(field, q)) continue;
    if ((q.shieldRounds || q.echoShield) && !['reaper', 'erasure'].includes(d.key)) {
      if (q.echoShield) q.echoShield = 0;
      else D.shield.apply({ p: q, s });
      blocked.push(q.player);
      events.push({ type: 'block', id: q.player });
    } else hits.push(q);
  }
  const next = d.apply({ ...check, field, s, events, hits, blocked, moves: cmd.moves }) || 'continue';
  if(s.mode==='chaos'&&!weak&&d.key==='blackhole')a.chaosDenseActive=true;
  s.pendingPower = null;
  s.picks = [];
  s.revision++;
  return { next, events, blocked, hits, weak, key: d.key, field };
}
