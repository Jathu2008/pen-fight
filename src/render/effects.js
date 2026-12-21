import { active } from '../game/roster.js';
import { lengthOf } from '../physics/body.js';
// Only committed human casts carry a reveal radius.
import { game, view } from '../runtime.js';
import { glyphs, symbol } from '../ui/icons.js';
import { cosmeticRandom } from './scene.js';
const pi = Math.PI,
  tau = 2 * pi;
const ease = (t) => 1 - (1 - t) ** 3;
function oval(c, x, y, w, h, color, rotation = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, rotation, 0, tau);
  c.fill();
}
function facet(c, x, y, r, angle, col) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(-r, 0);
  c.lineTo(0, -0.44 * r);
  c.lineTo(r, 0);
  c.lineTo(0, 0.44 * r);
  c.fill();
  c.fillStyle = '#ffffffa0';
  c.beginPath();
  c.moveTo(-r, 0);
  c.lineTo(0, -0.44 * r);
  c.lineTo(0.4 * r, 0);
  c.fill();
  c.restore();
}
export function spawnSparks(x, y, count, color) {
  if (view.reduced) return;
  const out = game.state.particles;
  for (let i = 0; i < count && out.length < (view.economy ? 12 : 45); i++) {
    const a = (tau * (i + cosmeticRandom() * 0.5)) / count,
      v = 1 + cosmeticRandom() * 3.4;
    out.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 1,
      decay: 0.048 + cosmeticRandom() * 0.034,
      size: 2 + v,
      angle: a,
      color: i % 3 ? color : '#fffbee',
    });
  }
}
export function drawParticles() {
  const c = view.ctx;
  c.save();
  for (const p of game.state.particles) {
    c.globalAlpha = Math.max(0, p.life) ** 0.65;
    facet(c, p.x, p.y, p.size * Math.sqrt(p.life), p.angle + 1 - p.life, p.color);
  }
  c.restore();
}
function powerCircle(c, x, y, radius, key, opacity = 1) {
  const color = glyphs[key][0];
  c.save();
  c.globalAlpha *= opacity;
  const glow = c.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, color + '12');
  glow.addColorStop(0.9, color + '30');
  glow.addColorStop(1, color + '72');
  c.beginPath();
  c.arc(x, y, radius, 0, tau);
  c.fillStyle = glow;
  c.fill();
  c.strokeStyle = '#11192fde';
  c.lineWidth = 4 / view.scale;
  c.stroke();
  c.strokeStyle = color;
  c.lineWidth = 2 / view.scale;
  c.stroke();
  c.restore();
}
export function drawPowerPreviewsAndFX() {
  const c = view.ctx;
  if (game.state.phase === 'gravity_pick' && active()) {
    const { w, h } = game.state.bounds,
      m = lengthOf(active());
    c.save();
    c.beginPath();
    c.rect(m, m, w - 2 * m, h - 2 * m);
    c.fillStyle = '#5751de38';
    c.fill();
    c.lineWidth = 5;
    c.strokeStyle = '#382669';
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = '#fff3ad';
    c.setLineDash([15, 6]);
    c.stroke();
    c.restore();
  }
  for (const f of game.state.casts) {
    if (f.radius && game.clock < f.showUntil && f.turnSerial === game.state.turnSerial) {
      const alpha = view.reduced ? 1 : Math.min(1, (f.showUntil - game.clock) / 350);
      powerCircle(c, f.x, f.y, f.radius, f.key, alpha);
    }
  }
  for (const t of game.state.melter?.targets || []) {
    if (game.state.melter.showCircles) powerCircle(c, t.x, t.y, t.r, 'melter');
    const time = view.reduced ? 0 : game.clock * 0.003;
    c.save();
    c.translate(t.x, t.y);
    if (view.vertical) c.rotate(-pi / 2);
    // Arc embers above each visible vent without using its hidden damage radius.
    if (!view.reduced) {
      for (let i = 0; i < (view.economy ? 4 : 10); i++) {
        const u = (time * 0.43 + i * 0.381 + t.player * 0.17) % 1;
        const dx = 74 * Math.sin(i * 2.4 + t.player);
        const height = 40 + 19 * (i % 5);
        const x = dx * u,
          y = -4 * height * u * (1 - u);
        const trail = Math.atan2(4 * height * (2 * u - 1), dx);
        const r = Math.sin(pi * u);
        oval(c, x, y, 14 * r, 4 * r, '#ff5629cc', trail);
        oval(c, x, y, 7 * r, 2 * r, '#fff1af', trail);
      }
    }
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4,
        r = 4 * i;
      oval(c, r * Math.cos(a), 0.72 * r * Math.sin(a), 22 + 3 * Math.sin(a + time), 12, '#d95028ad', a);
      oval(c, r * Math.cos(a), 0.72 * r * Math.sin(a), 14, 6, '#ffa544df', a);
      oval(c, r * Math.cos(a), 0.72 * r * Math.sin(a), 6, 2.4, '#ffe4a1', a);
    }
    c.restore();
  }
}
// A ribbon of travelling beads, linked only to known source and destination.
function arc(c, a, b, u, col, bend) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = Math.hypot(dx, dy) || 1;
  c.save();
  for (let i = 0; i < (view.economy ? 5 : 11); i++) {
    const t = u - i * 0.032;
    if (t < 0 || t > 1) continue;
    const z = bend * 4 * t * (1 - t);
    oval(
      c,
      a.x + dx * t - (dy * z) / len,
      a.y + dy * t + (dx * z) / len,
      5 - i * 0.36,
      2.9 - i * 0.22,
      i ? col : '#fffef6',
      Math.atan2(dy, dx),
    );
  }
  c.restore();
}
export function ribbon(a, b, t, color) {
  arc(view.ctx, a, b, t, color, 13);
}
function electric(c, a, b, t) {
  c.save();
  c.translate(a.x, a.y);
  c.rotate(Math.atan2(b.y - a.y, b.x - a.x));
  const w = Math.hypot(b.x - a.x, b.y - a.y);
  c.beginPath();
  c.moveTo(0, 0);
  for (let i = 1; i < 9; i++) {
    const x = (i * w) / 9,
      y = Math.sin(12 * i * i + Math.floor(t * 6)) * 10;
    c.lineTo(x, y);
    if (i === 5) {
      c.lineTo(x + 8, y + 14);
      c.lineTo(x, y);
    }
  }
  c.lineTo(w, 0);
  c.lineJoin = 'round';
  c.strokeStyle = '#d18238';
  c.lineWidth = 5;
  c.stroke();
  c.strokeStyle = '#fff5b1';
  c.lineWidth = 2.7;
  c.stroke();
  c.restore();
}
function flourish(c, key, t, col) {
  const f = ease(t),
    n = view.economy ? 5 : 10;
  if (key === 'sleeper') {
    for (let i = 0; i < 3; i++)
      symbol('dream', -21 + i * 21, -10 - 26 * t + 6 * Math.sin(t * 5 + i * 2), 12 + 6 * i, c);
  } else if (key === 'silencer') {
    for (let i = -4; i <= 4; i++) {
      const h = (1 - f) * Math.abs(Math.sin(i * 5 + t * 7)) * 20 + 2;
      c.fillStyle = col;
      c.fillRect(i * 7 - 2, -h, 4, 2 * h);
    }
  } else if (key === 'switcheroo' || key === 'collaboration') {
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const a = sign * (f * 2.5 - i * 0.21);
        facet(
          c,
          sign * 29 * Math.cos(a),
          sign * 13 * Math.sin(a),
          5 - 0.55 * i,
          a,
          sign > 0 ? col : '#f9e1b4',
        );
      }
    }
  } else if (key === 'ringstealer') {
    for (let j = 0; j < n; j++) {
      const a = (tau * j) / n + f * pi;
      facet(c, (42 - 28 * f) * Math.cos(a), (42 - 28 * f) * Math.sin(a), 5, a, col);
    }
  } else if (key === 'shield') {
    for (let i = 0; i < 6; i++) {
      const a = (pi * i) / 3,
        r = 12 + f * 17;
      c.save();
      c.rotate(a);
      c.translate(r, 0);
      c.fillStyle = i % 2 ? '#92fae2ac' : '#49bcbde6';
      c.beginPath();
      c.moveTo(-12, -9);
      c.lineTo(0, -15);
      c.lineTo(5, 0);
      c.lineTo(0, 15);
      c.lineTo(-12, 9);
      c.fill();
      c.restore();
    }
  } else if (key === 'timeturner') {
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n - t * 3,
        r = 40 - 26 * f;
      facet(c, Math.cos(a) * r, (i % 2 ? 1 : -1) * (1 - t) * 33, 4, a, col);
    }
  } else if (key === 'thunder') {
    for (let i = 0; i < 3; i++) {
      c.rotate(tau / 3);
      electric(c, { x: 7, y: 0 }, { x: 20 + f * 26, y: 0 }, t);
    }
  } else if (key === 'melter' || key === 'invisible' || key === 'return') {
    for (let i = 0; i < n; i++) {
      const u = (t + i * 0.27) % 1;
      oval(
        c,
        Math.sin(i * 4 + u * 2) * (11 + 2 * i),
        (key === 'return' ? u - 1 : -u) * 39,
        (1 - u) * 5,
        2 + 6 * (1 - u),
        i % 2 ? col : '#fff9d8',
        0.28 * Math.cos(i),
      );
    }
  } else if (key === 'headstealer') {
    c.save();
    c.translate(41 * f, -Math.sin(t * pi) * 48 + 25 * t * t);
    c.rotate(t * 6);
    c.fillStyle = '#2d4367';
    c.beginPath();
    c.roundRect(-14, -6, 28, 12, 4);
    c.fill();
    c.fillStyle = '#dbe7fd';
    c.fillRect(-10, -5, 26, 2);
    c.restore();
  } else {
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n + (key === 'telesoul' ? t * 3 : 0),
        r = 8 + f * (20 + 11 * (i % 2)),
        l = key === 'thunderburst' ? 15 : key === 'freezer' ? 11 : 6;
      facet(c, Math.cos(a) * r, Math.sin(a) * r, l * (1 - 0.48 * t), a, i % 2 ? col : '#fffbe8');
    }
  }
}
export function drawCast(c, event, t, scale = 1, vertical = false, reduced = false) {
  const { key, to } = event,
    col = glyphs[key]?.[0] || '#fdcf82';
  if (t < 0 || t >= 1) return;
  const pos = to || event;
  // A discarded cap follows its barrel axis beyond the desk. It has no hit body.
  const cap = key === 'headstealer' && to && event.length && !reduced;
  c.save();
  c.globalAlpha *= reduced ? 1 : Math.min(1, 0.25 + 9 * t, 3 * (1 - t));
  if (to && !reduced) {
    const u = Math.min(1, t * 1.55);
    if (key === 'thunderburst' || key === 'thunder') electric(c, event, to, t);
    else if (key === 'ringstealer' || key === 'headstealer') {
      if (key === 'ringstealer') arc(c, to, event, u, col, -34);
    } else if (key === 'switcheroo' || key === 'collaboration' || key === 'telesoul') {
      arc(c, event, to, u, col, 28);
      arc(c, to, event, u, '#f8ead1', 28);
    } else arc(c, event, to, u, col, -21);
  }
  if (cap) {
    c.save();
    c.translate(to.x, to.y);
    c.rotate(to.angle);
    const travel = Math.hypot(view.DESK_W, view.DESK_H);
    c.translate(58 + travel * t * t * 2.4, -Math.sin(t * pi) * 39);
    c.rotate(8 * t);
    c.fillStyle = '#264472';
    c.beginPath();
    c.roundRect(-16, -6, 32, 12, 4);
    c.fill();
    c.fillStyle = '#d3e5f6';
    c.fillRect(-15, -5, 26, 2);
    c.restore();
  }
  c.translate(pos.x, pos.y);
  if (vertical) c.rotate(-pi / 2);
  c.scale(1 / scale, 1 / scale);
  const u = reduced ? 1 : Math.sin(pi * t);
  // Keep target markers compact. The main burst scales with the visible desk.
  if (c === view.ctx && !reduced && !game.state.drag.active) {
    const size = Math.min(view.DESK_W, view.DESK_H) * scale;
    const zoom = to ? 1.22 : Math.max(1.65, Math.min(size / 180, 3.4));
    c.scale(zoom, zoom);
  }
  if (!cap && !reduced && (!to || key !== 'switcheroo') && !(key === 'headstealer' && !to))
    flourish(c, key, t, col);
  if (!to || key !== 'switcheroo') {
    const above = vertical ? pos.x : pos.y;
    const y = (above * scale < 96 && c === view.ctx ? 1 : -1) * (26 + u * 9);
    oval(c, 0, y + 1, 14 + 2 * u, 14 + 2 * u, '#19263bea');
    symbol(key, 0, y, 21 + 4 * u, c);
  }
  c.restore();
}
export function drawActiveFX() {
  const c = view.ctx;
  for (const f of game.state.fxBolts) {
    c.save();
    c.globalAlpha = Math.max(0, f.life);
    if (!view.reduced) electric(c, { x: f.x1, y: f.y1 }, { x: f.x2, y: f.y2 }, 1 - f.life);
    c.restore();
  }
  for (const f of game.state.casts)
    drawCast(c, f, (game.clock - f.start) / f.duration, view.scale, view.vertical, view.reduced);
}
