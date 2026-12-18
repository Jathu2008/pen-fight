import { game, view } from '../runtime.js';
import { clamp } from '../physics/geometry.js';
import { cosmeticRandom, roundRect } from './scene.js';
import { glyphs, symbol } from '../ui/status.js';

function spawnSparks(x, y, count, color) {
  if (view.reduced) return;
  for (let i = 0; i < count && game.state.particles.length < (view.economy ? 45 : 150); i++) {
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
function drawTerrainCues() {
  if (view.reduced) return;
  for (const f of game.state.surface.features) {
    if (!(f.pulse > game.clock)) continue;
    view.ctx.save();
    view.ctx.translate(f.x, f.y);
    view.ctx.rotate(f.angle);
    view.ctx.globalAlpha = Math.min(0.92, (f.pulse - game.clock) / 300);
    view.ctx.strokeStyle = f.drag < 0 ? '#8ffff2' : '#ffdc88';
    view.ctx.lineWidth = 2 / view.scale;
    const seam = f.style === 'seam';
    view.ctx.beginPath();
    view.ctx.ellipse(seam ? f.contactX : 0, 0, seam ? 62 : f.rx, f.ry, 0, 0, Math.PI * 2);
    view.ctx.stroke();
    view.ctx.restore();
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
  const tau = 2 * Math.PI;
  const arc = (x, y, r, a = 0, b = tau) => {
    view.ctx.beginPath();
    view.ctx.arc(x, y, r, a, b);
  };
  const line = (...coords) => {
    view.ctx.beginPath();
    for (let j = 0; j < coords.length; j += 2) view.ctx.lineTo(coords[j], coords[j + 1]);
  };
  view.ctx.save();
  view.ctx.lineCap = 'round';
  view.ctx.lineJoin = 'round';
  for (const f of game.state.casts) {
    const { key, to } = f,
      col = glyphs[key]?.[0] || '#99fbe4';
    const age = clamp((game.clock - f.start) / f.duration, 0, 1);
    if (view.reduced) {
      if (glyphs[key]) {
        view.ctx.save();
        view.ctx.translate((to || f).x, (to || f).y);
        if (view.vertical) view.ctx.rotate(-tau / 4);
        symbol(key, 0, -32 / view.scale, 21 / view.scale);
        view.ctx.restore();
      }
      continue;
    }
    const t = age,
      u = 1 - (1 - t) ** 3;
    view.ctx.save();
    view.ctx.globalAlpha = Math.min(1, 4 * (1 - t));
    const reverse = key === 'ringstealer' || key === 'headstealer';
    let focus = to || f;
    if (
      to &&
      [
        'switcheroo',
        'silencer',
        'shield',
        'ringstealer',
        'headstealer',
        'relocate',
        'telesoul',
        'collaboration',
        'sleeper',
      ].includes(key)
    ) {
      const b = key === 'relocate' ? 0 : 0.16;
      focus = ribbon(reverse ? to : f, reverse ? f : to, u, col, b);
      if (key === 'collaboration' || key === 'switcheroo') ribbon(to, f, u, col, b);
      if (key === 'telesoul') ribbon(f, to, u, col, -b);
    }
    view.ctx.translate(focus.x, focus.y);
    if (key === 'return' || key === 'invisible' || key === 'thunder') {
      view.ctx.rotate(f.angle);
      const a = key === 'return' ? 1 - u : u;
      for (let i = 0; i < 18; i++) {
        const x = (i / 17 - 0.5) * f.length,
          sign = i % 2 ? 1 : -1;
        if (key === 'thunder') {
          if (i === 17) break;
          const y = (i % 2 ? 1 : -1) * (5 + 9 * Math.sin(16 * t + i * 3));
          for (const s of [-1, 1]) {
            line(x, 13 * s, x + 4, 13 * s + y, x + f.length / 17, 13 * s);
            light(col, 2);
          }
        } else {
          view.ctx.fillStyle = i % 3 ? col : '#ffffff';
          view.ctx.fillRect(
            x + Math.sin(i * 5) * a * 26,
            sign * (6 + a * (28 + (i % 5) * 12)),
            4 + 3 * (1 - a),
            6,
          );
        }
      }
    } else {
      if (view.vertical) view.ctx.rotate(-tau / 4);
      view.ctx.scale(1 / view.scale, 1 / view.scale);
      if (key === 'freezer') {
        for (let i = 0; i < 6; i++) {
          view.ctx.rotate(tau / 6);
          const r = 10 + 30 * u;
          line(0, 0, r, 0);
          light(col, 1.8);
          for (const s of [-1, 1]) {
            line(r * 0.55, 0, r * 0.83, s * r * 0.22);
            light(col, 1.5);
          }
        }
      } else if (key === 'shield') {
        view.ctx.scale(0.65 + 0.35 * u, 0.65 + 0.35 * u);
        view.ctx.fillStyle = '#0b4454bf';
        line(0, -30, 24, -18, 20, 10, 0, 31, -20, 10, -24, -18, 0, -30);
        view.ctx.fill();
        light(col, 2.3);
        line(-11, -1, -3, 8, 13, -9);
        light('#ffffff', 3);
      } else if (key === 'timeturner') {
        arc(0, 0, 26);
        light(col, 1.8);
        for (let j = 0; j < 12; j++) {
          view.ctx.rotate(tau / 12);
          line(0, -24, 0, -21);
          light(col, 1);
        }
        view.ctx.rotate(-tau * u);
        line(0, -17, 0, 0, 12, 0);
        light('#fff6c5', 2.5);
      } else if (key === 'melter' || key === 'thunderburst') {
        for (let i = 0; i < 13; i++) {
          const hot = key === 'melter',
            r = 12 + (i % 4) * 8;
          const x = hot ? (i - 6) * 4 : Math.cos((i * tau) / 13) * r;
          const y = hot ? -r : Math.sin((i * tau) / 13) * r;
          const v = hot ? (t + i * 0.29) % 1 : u;
          line(x * v, y * v, x * v * 0.64 + 3, y * v * 0.64, x * v * 0.38, y * v * 0.38);
          light(i % 2 ? col : '#fff5c9', 1.8);
        }
      } else if (key === 'silencer') {
        const radius = 23 * (1 - 0.34 * u);
        for (let i = -3; i <= 3; i++) {
          const x = i * radius * 0.22,
            y = radius * (0.08 + (1 - u) * (0.4 + 0.36 * Math.cos(i * 7 + t * 15)));
          line(x, -y, x, y);
          light(col, 2);
        }
        arc(0, 0, radius);
        light(col, 2);
        line(-radius * 0.68, radius * 0.68, radius * (1.36 * u - 0.68), radius * (0.68 - 1.36 * u));
        light('#ffefe8', 2);
      } else if (key === 'sleeper') {
        for (let i = 0; i < 3; i++) {
          const y = -7 - u * (17 + i * 9),
            x = (i - 1) * 13 + 5 * Math.sin(i + t * 4);
          line(x - 4, y - 4, x + 4, y - 4, x - 4, y + 4, x + 4, y + 4);
          light(col, 2);
        }
      } else if (key === 'headstealer') {
        view.ctx.rotate(-1.2 + t * 5);
        view.ctx.fillStyle = '#485872';
        roundRect(view.ctx, -12, -4, 24, 8, 3);
        view.ctx.fill();
        line(-10, -2, 9, -2);
        light('#e5f2ff', 1.3);
      } else if (key === 'ringstealer') {
        for (let i = 0; i < 3; i++) {
          arc(Math.sin(t * 7 + i) * 6, -i * 4, 10 + i * 3, 0, tau);
          light(col, 1.4);
        }
      } else if (key === 'switcheroo' || key === 'collaboration') {
        view.ctx.rotate(key === 'switcheroo' ? u * tau : 0);
        symbol(key, 0, 0, 26);
        if (key === 'collaboration') {
          arc(-14, 0, 8);
          light(col, 1.4);
          arc(14, 0, 8);
          light(col, 1.4);
        }
      } else if (key === 'telesoul') {
        for (let i = 0; i < 4; i++) {
          line(-12 + i * 8, -26 + u * 14, -12 + i * 8, 4 + Math.sin(i + t * 7) * 7);
          light(col, 1.2);
        }
        symbol(key, 0, 7, 26);
      } else if (glyphs[key]) {
        arc(0, 0, 14);
        view.ctx.fillStyle = '#101c29';
        view.ctx.fill();
        symbol(key, 0, 0, 20);
        for (let j = 0; j < 3; j++) {
          arc(0, 0, 17 + j * 2, t * 5 + j * 2, t * 5 + j * 2 + 1.3);
          light(col, 1.3);
        }
      }
    }
    view.ctx.restore();
  }
  for (const z of game.state.fxBolts) {
    view.ctx.globalAlpha = z.life;
    const dx = z.x2 - z.x1,
      dy = z.y2 - z.y1;
    view.ctx.beginPath();
    view.ctx.moveTo(z.x1, z.y1);
    for (let i = 1; i <= 9; i++) {
      const j = i === 9 || view.reduced ? 0 : Math.sin(i * 42 + Math.floor(game.clock / 76)) * 0.1;
      view.ctx.lineTo(z.x1 + (dx * i) / 9 - j * dy, z.y1 + (dy * i) / 9 + j * dx);
    }
    light('#8edfff', 2 / view.scale);
  }
  view.ctx.restore();
}

export { drawActiveFX, drawPowerPreviewsAndFX, drawTerrainCues, ribbon, spawnSparks };
