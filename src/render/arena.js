// World coordinates only. Cast snapshots and the simulation clock drive the scenery.
import { nib, at, path, milk, ink, unit } from './ultimates/ink.js';
import { game, view } from '../runtime.js';
import { art } from './ultimate.js';
import {outcomeIntensity} from './cast-outcome.js';
import {publicScenery} from './power-scenery.js';
import {powerSequence,actionBusy,animeBlocked} from './power-sequence.js';
import {paintManifest} from './power-manifest.js';
import {paintScenery,paintStatusScenery} from './arena-scenery.js';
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
  g.addColorStop(0, '#246baa88');
  g.addColorStop(0.45, '#b9f2ff85');
  g.addColorStop(1, '#417cbe88');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < (view.economy ? 12 : 30); i++) {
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
// Short environmental echoes at the cast origin. These never query opponents
// or infer a range. Physical effects and contact receipts come from cast events.
function field(c, w, h, f, t) {
  const [base, col, accent, beat] = art[f.key];
  const light = unit(1 - Math.abs(t - beat) * 2.5);
  const gradient = c.createLinearGradient(0, 0, w, h);
  gradient.addColorStop(0, base + '35');
  gradient.addColorStop(0.5, col + '24');
  gradient.addColorStop(1, base + '45');
  c.fillStyle = gradient;
  c.fillRect(0, 0, w, h);
  if (f.key === 'timeturner') {
    clock(c, w * 0.5, h * 0.5, h * 0.46, t, -1);
    if (!view.economy) for (const u of [0.15, 0.85]) clock(c, w * u, h * (1 - u), h * 0.24, t, -1);
    return;
  }
  at(c, f.x, f.y);
  if (view.vertical) c.rotate(-tau / 4);
  const u = unit((t - 0.42) * 2);
  // Decorative cast-origin pulse only; it is not a gameplay range indicator.
  const pulse=1-(1-unit(t))**3; c.save();c.globalAlpha*=.75*(1-t);c.strokeStyle=accent;c.lineWidth=3/Math.max(.25,view.scale);c.beginPath();c.roundRect(-24-16*pulse,-24-16*pulse,48+32*pulse,48+32*pulse,15+9*pulse);c.stroke();c.restore();
  switch (f.key) {
    case 'blackhole':
      c.rotate(-0.2);
      for (let i = 0; i < 6; i++) {
        c.save();
        c.scale(1, 0.39);
        c.rotate(i * 1.047 - t * 5);
        c.scale(0.5 + u, 0.5 + u);
        path(c, 'M-29 0Q-114 -97 3 -147Q-93 -95 -29 0', i % 2 ? milk : accent);
        c.restore();
      }
      c.fillStyle = ink;
      c.beginPath();
      c.arc(0, 0, 42 * (1 - t) + 15, 0, tau);
      c.fill();
      break;
    case 'thunder':
      for (const side of [-1, 1]) {
        at(c, 0, 0, 0, side, 1);
        line(
          c,
          [0, 18, 32, 9, 18, 33, 59, 8, 47, 25, 83, -6, 61, -15, 67, -30, 34, -12, 38, -28, 0, -18],
          accent,
          3,
        );
        c.restore();
      }
      break;
    case 'anchor':
      for (const side of [-1, 1]) {
        at(c, 0, 0, side * 0.79);
        for (let i = 0; i < 12; i++) {
          const y = 15 * i + 16;
          c.beginPath();
          c.ellipse(0, y, i % 2 ? 3 : 7, 11, 0, 0, tau);
          c.strokeStyle = ink;
          c.lineWidth = 5;
          c.stroke();
          c.strokeStyle = accent;
          c.lineWidth = 2;
          c.stroke();
        }
        c.restore();
      }
      break;
    case 'berserker':
      for (let i = -1; i <= 1; i++) {
        const x = i * 42;
        nib(c, x - 72, -126, x + 80, 148, 15 * (1 - t), accent, 35);
        nib(c, x - 72, -128, x + 80, 144, 5 * (1 - t), ink, 35);
      }
      break;
    case 'invisible':
      for (let i = 0; i < 6; i++) {
        const x = (i - 3) * 29;
        nib(c, x, 13, x + 40, -160 * t, 18 * (1 - t), accent, 50 * Math.sin(i + t * 7));
      }
      break;
    case 'dimension':
      for (let i = 0; i < 4; i++) nib(c, -182, 12 * i, 182, -12 * i, 5 * (1 - t), accent, 28);
      break;
    case 'borrowed':
      clock(c, 0, 0, 98, t, 1);
      break;
    default:
      if (light) nib(c, -130 * light, 0, 130 * light, 0, 4, accent);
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
  const active = publicScenery(s.casts,game.clock);
  const frost = active.findLast((f) => f.key === 'freezer'),
    caster = frozen();
  paintStatusScenery(c,s,view);
  if (!active.length && !caster) return;
  c.save();
  c.beginPath();
  c.rect(0, 0, w, h);
  c.clip();
  if (caster || frost)
    ice(c, w, h, frost || caster, frost ? Math.min(1, (game.clock - frost.start) / 530) : 1);
  for (const f of active) {
    const busy=actionBusy(s,game.keyboard),seq=powerSequence(f,game.clock,busy,view.cinematics==='hybrid'&&!animeBlocked(s,game.keyboard));
    if(!seq)continue;
    c.save();
    c.globalAlpha*=outcomeIntensity(f);
    if(seq.manifest)paintManifest(c,f,seq.intro,view);
    // The ground transformation follows the reveal; immediate hits and ice remain live.
    const t=seq.scenery;
    paintScenery(c,w,h,f,t,{gpu:view.renderer==='25d',low:view.economy,busy});
    c.globalAlpha *= Math.sin(Math.PI*t) ** 0.65 * (busy ? 0.40 : 0.85);
    if(f.key!=='freezer'&&art[f.key])field(c,w,h,f,t);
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
    for(let j=0;j<(view.economy?3:6);j++){const x=-r+12+(2*r-24)*(j+.5)/(view.economy?3:6);line(c,[x-5,-10,x+2,-19,x+8,-10,x,-4],'#dcf9ffc4',1,true);}
    c.restore();
  }
}
