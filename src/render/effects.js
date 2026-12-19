import { game, view } from '../runtime.js';
import { clamp } from '../physics/geometry.js';
import { cosmeticRandom, roundRect } from './scene.js';
import { glyphs, symbol } from '../ui/status.js';

function spawnSparks(x, y, count, color) {
  if (view.reduced) return;
  for (let i = 0; i < count && game.state.particles.length < (view.economy ? 14 : 48); i++) {
    const ang = cosmeticRandom() * Math.PI * 2;
    const spd = 1.5 + cosmeticRandom() * 4.5;
    game.state.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      life: 1.0,
      decay: 0.04 + cosmeticRandom() * 0.04,
      size: 2 + cosmeticRandom() * 3,
      color,
    });
  }
}
function drawPowerPreviewsAndFX() {
  // Show the heat source only, never the actual escape boundary.
  if (game.state.melter)
    for (const t of game.state.melter.targets) {
      view.ctx.save();
      view.ctx.translate(t.x, t.y);
      const pulse = view.reduced ? 0 : Math.sin(game.clock / 180);
      const g = view.ctx.createRadialGradient(0, 0, 1, 0, 0, 48 + pulse * 4);
      g.addColorStop(0, '#ffe377ed');
      g.addColorStop(0.38, '#ff522bc9');
      g.addColorStop(1, '#dd241000');
      view.ctx.fillStyle = g;
      view.ctx.fillRect(-56, -56, 112, 112);
      for (let i = 0; i < 8; i++) {
        view.ctx.rotate(2.4);
        view.ctx.fillStyle = '#ffe69e';
        view.ctx.fillRect(13 + i * 2 + pulse * 3, 0, 6, 2);
      }
      view.ctx.restore();
    }
}

function light(color, w) {
  view.ctx.strokeStyle = color + '40';
  view.ctx.lineWidth = w * 3.6;
  view.ctx.stroke();
  view.ctx.strokeStyle = color;
  view.ctx.lineWidth = w;
  view.ctx.stroke();
}
function ribbon(a, b, t, color, bend = 0) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  view.ctx.save();
  view.ctx.lineCap = 'round';
  let pt;
  for (let i = 0; i <= 12; i++) {
    const u = Math.max(0, t - (12 - i) * 0.03),
      k = 4 * bend * u * (1 - u);
    const next = { x: a.x + dx * u - dy * k, y: a.y + dy * u + dx * k };
    if (pt) {
      view.ctx.beginPath();
      view.ctx.moveTo(pt.x, pt.y);
      view.ctx.lineTo(next.x, next.y);
      light(color, (i * 0.18) / view.scale);
    }
    pt = next;
  }
  view.ctx.restore();
  return pt;
}
function drawActiveFX() {
  const c = view.ctx;
  for (const f of game.state.casts) {
    const key = glyphs[f.key] ? f.key : f.key === 'return' ? 'invisible' : 'switcheroo';
    const col = glyphs[key][0],
      t = clamp((game.clock - f.start) / f.duration, 0, 1);
    const anchor = f.to || f;
    c.save();
    c.globalAlpha = view.reduced ? 1 : Math.min(1, (1 - t) * 3);
    if (f.to && !view.reduced) {
      const back = key === 'ringstealer' || key === 'telesoul';
      const a = back ? anchor : f,
        b = back ? f : anchor;
      c.strokeStyle = col;
      c.lineWidth = 1.7 / view.scale;
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.globalAlpha *= 0.52;
      c.stroke();
      c.globalAlpha *= 1.8;
      const u = 1 - (1 - t) ** 3;
      c.fillStyle = col;
      c.beginPath();
      c.arc(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, 3 / view.scale, 0, Math.PI * 2);
      c.fill();
    }
    c.translate(anchor.x, anchor.y);
    c.scale(1 / view.scale, 1 / view.scale);
    if (view.vertical) c.rotate(-Math.PI / 2);
    const lift = view.reduced ? 0 : 10 * Math.sin((t * Math.PI) / 2);
    c.translate(0, -21 - lift);
    c.fillStyle = '#191d2cef';
    c.strokeStyle = col;
    c.lineWidth = 1.5;
    roundRect(c, -13, -13, 26, 26, 8);
    c.fill();
    c.stroke();
    symbol(key, 0, 0, 17);
    if (!view.economy && !view.reduced && !f.to) {
      c.fillStyle = col;
      for (let j = 0; j < 4; j++) {
        c.rotate(Math.PI / 2);
        c.fillRect(16 + t * 9, -1, 5 * (1 - t), 2);
      }
    }
    c.restore();
  }
  for (const b of game.state.fxBolts) {
    c.save();
    c.globalAlpha = b.life;
    c.strokeStyle = '#ffe5a6';
    c.lineWidth = 2 / view.scale;
    c.beginPath();
    c.moveTo(b.x1, b.y1);
    c.lineTo((b.x1 + b.x2) / 2 + 5, (b.y1 + b.y2) / 2 - 6);
    c.lineTo(b.x2, b.y2);
    c.stroke();
    c.restore();
  }
}
export { drawActiveFX, drawPowerPreviewsAndFX, ribbon, spawnSparks };
