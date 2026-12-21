// World coordinates only. Cast snapshots and the simulation clock drive the scenery.
import { game, view } from '../runtime.js';
import { art, crest } from './ultimate.js';
import { lengthOf, bodyOffset, visible } from '../physics/body.js';
const tau = 2 * Math.PI;
const hash = (i) => Math.abs(Math.sin(i * 93.77 + 21) * 1371) % 1;
function line(c, points, color, width = 2, fill = false) {
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  if (fill) {
    c.fillStyle = color;
    c.fill();
  } else {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
}
function ring(c, x, y, r, col, width = 2) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.strokeStyle = col;
  c.lineWidth = width;
  c.stroke();
}
function ice(c, w, h, source, progress) {
  const r = Math.hypot(w, h) * progress;
  c.save();
  c.beginPath();
  c.arc(source.x, source.y, r, 0, tau);
  c.clip();
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#246baada');
  g.addColorStop(0.45, '#b9f2ffde');
  g.addColorStop(1, '#417cbedb');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < (view.economy ? 24 : 60); i++) {
    const x = hash(i) * w,
      y = hash(i + 111) * h;
    line(c, [x, y, x + 175, y - 80, x + 47, y + 40], i % 2 ? '#eeffff27' : '#2469b01f', 1, true);
  }
  for (let edge = 0; edge < 4; edge++) {
    c.save();
    c.translate(edge === 1 || edge === 2 ? w : 0, edge >= 2 ? h : 0);
    c.rotate((edge * tau) / 4);
    const span = edge % 2 ? h : w;
    for (let i = 0; i < span; i += 34) {
      const n = hash(i + edge),
        l = 26 + 99 * n;
      line(c, [i - 24, 0, i + 14, l, i + 31, 0], '#abedffbb', 1, true);
      line(c, [i - 24, 0, i + 14, l, i, 0], '#f1ffffda', 1, true);
      if (n > 0.77) line(c, [i, 0, i + 14, l, i + 6, l * 1.35, i + 60, l * 2.2], '#ffffff88', 1.7);
    }
    c.restore();
  }
  c.restore();
  ring(c, source.x, source.y, r, '#f7ffff', 5);
}
function clock(c, x, y, r, t, direction) {
  c.save();
  c.translate(x, y);
  if (view.vertical) c.rotate(-tau / 4);
  c.scale(r / 100, r / 100);
  c.fillStyle = '#18153599';
  c.beginPath();
  c.arc(0, 0, 100, 0, tau);
  c.fill();
  ring(c, 0, 0, 100, '#ffc96b', 2);
  ring(c, 0, 0, 95, '#fff3c5', 0.7);
  ring(c, 0, 0, 69, '#ffd88188', 0.5);
  c.fillStyle = '#fff0b4';
  c.font = 'bold 10px Georgia';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (let i = 0; i < 60; i++) {
    const a = (i * tau) / 60;
    if (!(i % 5))
      c.fillText(
        ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'][i / 5],
        78 * Math.sin(a),
        -78 * Math.cos(a),
      );
    c.save();
    c.rotate(a);
    c.fillRect(-0.6, -94, 1.2, i % 5 ? 3 : 9);
    c.restore();
  }
  const angle = direction * tau * (1 - (1 - t) ** 2) * 3;
  for (const [a, len, col] of [
    [angle / 12 + 2, 54, '#ffc34e'],
    [angle, 85, '#fff8e2'],
  ]) {
    c.save();
    c.rotate(a);
    line(c, [-1, 11, -2, -len + 10, 0, -len, 2, -len + 10, 1, 11], col, 1, true);
    c.restore();
  }
  ring(c, 0, 0, 3, '#ffe493', 4);
  c.restore();
}
function field(c, w, h, f, t) {
  const [base, col, shape, count] = art[f.key],
    d = Math.hypot(w, h);
  const gradient = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, d);
  gradient.addColorStop(0, col + '92');
  gradient.addColorStop(0.3, base + 'c4');
  gradient.addColorStop(1, '#080f28db');
  c.fillStyle = gradient;
  c.fillRect(0, 0, w, h);
  if (shape === 'clock') {
    const dir = f.key === 'timeturner' ? -1 : 1;
    for (const [x, y, r] of [
      [0.12, 0.19, 0.275],
      [0.84, 0.77, 0.36],
      [0.74, 0.12, 0.21],
      [0.2, 0.86, 0.19],
      [0.5, 0.5, 0.495],
    ])
      clock(c, w * x, h * y, h * r, t, dir);
    ring(c, f.x, f.y, 128 + 70 * t, col, 5);
    return;
  }
  const pull = ['blackhole', 'ringstealer', 'telesoul'].includes(f.key);
  for (let i = 0; i < (view.economy ? 26 : 68); i++) {
    const u = (hash(i) + t) % 1,
      angle = i * 2.4 + (pull ? u * 1.6 : 0);
    c.save();
    if (shape === 'flame' || shape === 'moon' || shape === 'mist') {
      c.translate(hash(i + 89) * w, h * (1 - u));
      c.rotate(t * 3 + i);
    } else {
      c.translate(f.x, f.y);
      c.rotate(angle);
      c.translate(d * (pull ? 1 - u : u) * 0.78, 0);
    }
    c.globalAlpha *= Math.sin(u * Math.PI);
    line(
      c,
      [0, -4, shape === 'moon' ? 14 : 24 + hash(i + 70) * 87, 0, 0, 4, -9, 0],
      i % 3 ? col : '#fff',
      1,
      true,
    );
    c.restore();
  }
  c.save();
  c.translate(f.x, f.y);
  const k = (h / 215) * (0.54 + 1.29 * (pull ? 1 - t : t));
  c.scale(k, k);
  crest(c, shape, count, t, col, view.economy);
  if (shape === 'void') {
    c.fillStyle = '#060310';
    c.beginPath();
    c.arc(0, 0, 41, 0, tau);
    c.fill();
    ring(c, 0, 0, 41, '#fff4ce', 4);
  }
  c.restore();
  if (['bolt', 'flame', 'wave', 'slash', 'chain', 'hex', 'arrows'].includes(shape)) {
    for (let i = 0; i < 5; i++) {
      c.save();
      c.translate((w * (i + 0.5)) / 5, h * (0.5 + 0.31 * Math.sin(i * 4 + t * 3)));
      c.scale(h / 470, h / 470);
      crest(c, shape, Math.min(count, 5), t, col, true);
      c.restore();
    }
  }
}
// A moving front with chips and perspective trails, unrelated to targeting radii.
function impact(c, f, t, w, h) {
  const [, accent, kind] = art[f.key];
  const inward = ['void', 'spiral', 'rings'].includes(kind);
  const a = inward ? 1 - t : t;
  const distance = Math.hypot(w, h);
  const progress = 1 - (1 - a) ** 3;
  c.save();
  c.translate(f.x, f.y);
  c.globalAlpha *= Math.sin(Math.PI * t) ** 0.7;
  const n = view.economy ? 19 : 43;
  for (let i = 0; i < n; i++) {
    c.save();
    c.rotate(2.4 * i + (inward ? 1.9 * a : 0));
    const r = (0.21 + 0.65 * hash(i + 51)) * progress * distance;
    c.translate(r, 0);
    c.rotate((inward ? 0.72 : 0.13) * Math.sin(i * 2 + t * 4));
    const depth = 0.5 + hash(i + 40) * 1.4;
    c.scale(depth, depth);
    const tail = 12 + hash(i + 2) * 91 * (1 - a);
    line(c, [-tail, 0, -4, -3, 12, 0, -3, 4], i % 2 ? accent : '#fff7dc', 1, true);
    line(c, [-tail, 0, -4, 0, 12, 0, -3, 4], '#0f183580', 1, true);
    c.restore();
  }
  c.restore();
}
function frozen() {
  return game.state.pens.find((p) => p.freezeCount && visible(p));
}
export function arena() {
  if (view.reduced) return;
  const s = game.state,
    c = view.ctx,
    w = view.DESK_W,
    h = view.DESK_H;
  const active = s.casts.filter((f) => !f.to && art[f.key] && game.clock - f.start < f.duration);
  const frost = active.findLast((f) => f.key === 'freezer'),
    caster = frozen();
  if (!active.length && !caster) return;
  c.save();
  c.beginPath();
  c.rect(0, 0, w, h);
  c.clip();
  if (caster || frost)
    ice(c, w, h, frost || caster, frost ? Math.min(1, (game.clock - frost.start) / 530) : 1);
  for (const f of active.slice(-2)) {
    if (f.key === 'freezer') continue;
    const t = (game.clock - f.start) / f.duration;
    c.save();
    c.globalAlpha *= Math.min(1, t * 8, (1 - t) * 4) * (s.drag.active ? 0.42 : 1);
    field(c, w, h, f, t);
    const strike = (game.clock - f.start - 445) / 810;
    if (strike > 0 && strike < 1) impact(c, f, strike, w, h);
    c.restore();
  }
  c.restore();
}
export function frostPens() {
  if (view.reduced) return;
  const caster = frozen();
  if (!caster) return;
  const c = view.ctx,
    fx = game.state.casts.findLast((f) => !f.to && f.key === 'freezer');
  for (const p of game.state.pens) {
    if (!visible(p) || p === caster) continue;
    if (
      fx &&
      Math.hypot(p.x - fx.x, p.y - fx.y) >
        (Math.hypot(view.DESK_W, view.DESK_H) * (game.clock - fx.start)) / 530
    )
      continue;
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.angle);
    c.translate(bodyOffset(p), 0);
    const r = lengthOf(p) / 2 + 5;
    const vertices = [-r, 0, -r + 9, -12, r - 15, -13, r, -3, r - 5, 9, r - 18, 13, -r + 11, 10, -r, 0];
    line(c, vertices, '#5dc7ff83', 1, true);
    line(c, vertices, '#edffff', 1.8);
    line(c, [-r + 8, -10, 10, -11, -r + 22, 6], '#fff9', 1, true);
    line(c, [17, -12, 41, -12, 8, 11, -9, 10], '#fffa', 1, true);
    c.restore();
  }
}
