import { MAX_PULL, MIN_PULL, canvas, game, view } from '../runtime.js';
import { draftPen, legal } from '../game/placement.js';
import { applyCamera } from '../game/replay.js';
import { lengthOf, moving, sizeOf, visible } from '../physics/body.js';
import { clamp } from '../physics/geometry.js';
import { randomStream } from '../physics/terrain.js';
import { paintDesk } from './desk.js';
import { drawActiveFX, drawPowerPreviewsAndFX, drawTerrainCues, ribbon } from './effects.js';
import { drawPen } from './pens.js';
import { contactMark } from '../ui/input.js';
import { labels, paintLabels } from '../ui/status.js';

function drawAimGuide() {
  if (!game.state.drag.active || !game.state.drag.pen) return;
  const gx = game.state.drag.grabWorldX;
  const gy = game.state.drag.grabWorldY;
  const pullX = gx - game.state.drag.currX;
  const pullY = gy - game.state.drag.currY;
  const pullDist = Math.hypot(pullX, pullY);
  const maxPull = MAX_PULL;
  const clampedDist = Math.min(pullDist, maxPull * game.state.limit);
  const powerRatio = Math.min(game.state.limit, clampedDist / maxPull);

  if (pullDist < MIN_PULL) {
    contactMark(gx, gy);
    return;
  }

  const dirX = pullX / pullDist;
  const dirY = pullY / pullDist;
  const arrowLen = 28 + clampedDist * 1.15;
  const endX = gx + dirX * arrowLen;
  const endY = gy + dirY * arrowLen;

  view.ctx.save();
  view.ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  view.ctx.lineWidth = 2;
  view.ctx.setLineDash([4, 4]);
  view.ctx.beginPath();
  view.ctx.moveTo(gx, gy);
  view.ctx.lineTo(game.state.drag.currX, game.state.drag.currY);
  view.ctx.stroke();
  view.ctx.setLineDash([]);

  let color = '#68a795';
  if (powerRatio > 0.72) color = '#d57e87';
  else if (powerRatio > 0.4) color = '#dbab6c';

  view.ctx.strokeStyle = color;
  view.ctx.lineWidth = 3.5;
  view.ctx.lineCap = 'round';
  view.ctx.beginPath();
  view.ctx.moveTo(gx, gy);
  view.ctx.lineTo(endX, endY);
  view.ctx.stroke();

  const headLen = 12;
  const ang = Math.atan2(dirY, dirX);
  view.ctx.fillStyle = color;
  view.ctx.beginPath();
  view.ctx.moveTo(endX, endY);
  view.ctx.lineTo(endX - headLen * Math.cos(ang - 0.42), endY - headLen * Math.sin(ang - 0.42));
  view.ctx.lineTo(endX - headLen * Math.cos(ang + 0.42), endY - headLen * Math.sin(ang + 0.42));
  view.ctx.closePath();
  view.ctx.fill();

  contactMark(gx, gy);

  view.ctx.font = 'bold ' + Math.max(12, 12 / view.scale) + 'px system-ui';
  view.ctx.fillStyle = '#ffffff';
  view.ctx.textAlign = 'center';
  view.ctx.translate(gx, gy);
  if (view.vertical) view.ctx.rotate(-Math.PI / 2);
  view.ctx.strokeStyle = '#152235';
  view.ctx.lineWidth = 3 / view.scale;
  const pct = Math.round(powerRatio * (game.state.drag.pen.overdrive ? 125 : 100)) + '%';
  view.ctx.strokeText(pct, 0, -25 / view.scale);
  view.ctx.fillText(pct, 0, -25 / view.scale);
  view.ctx.restore();
}

function drawParticles() {
  for (const p of game.state.particles) {
    view.ctx.save();
    view.ctx.globalAlpha = clamp(p.life, 0, 1);
    view.ctx.strokeStyle = p.color;
    view.ctx.lineWidth = Math.max(1 / view.scale, p.size * p.life * 0.8);
    view.ctx.lineCap = 'round';
    view.ctx.beginPath();
    view.ctx.moveTo(p.x, p.y);
    view.ctx.lineTo(p.x - p.vx * 3 * p.life, p.y - p.vy * 3 * p.life);
    view.ctx.stroke();
    view.ctx.restore();
  }
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r);
  c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + r, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.closePath();
}

function render() {
  const dpr = view.pixelRatio;
  view.ctx.save();
  view.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  view.ctx.imageSmoothingQuality = 'high';

  const w = canvas.width / dpr;
  const h = canvas.height / dpr;
  view.ctx.clearRect(0, 0, w, h);

  const sx =
    !view.reduced && game.state.phase === 'moving' && game.state.shake
      ? (cosmeticRandom() - 0.5) * game.state.shake
      : 0;
  const sy =
    !view.reduced && game.state.phase === 'moving' && game.state.shake
      ? (cosmeticRandom() - 0.5) * game.state.shake
      : 0;

  view.camera = { x: sx, y: sy };
  view.ctx.translate(view.offsetX + sx, view.offsetY + sy);
  view.ctx.scale(view.scale, view.scale);

  if (view.vertical) {
    view.ctx.translate(view.DESK_H, 0);
    view.ctx.rotate(Math.PI / 2);
  }
  applyCamera();
  paintDesk();
  drawTerrainCues();
  drawPowerPreviewsAndFX();
  labels.length = 0;
  for (const pen of game.state.pens) {
    const old = pen.swapFrom;
    if (old && !view.reduced && game.clock - old.time < 420 && !pen.eliminated && !moving(pen)) {
      const t = clamp((game.clock - old.time) / 420, 0, 1),
        u = t * t * (3 - 2 * t),
        dx = pen.x - old.x,
        dy = pen.y - old.y;
      const bow = 0.16 * Math.sin(u * Math.PI);
      drawPen({
        ...pen,
        x: old.x + dx * u - dy * bow,
        y: old.y + dy * u + dx * bow,
        angle: old.angle + (pen.angle - old.angle) * u,
      });
    } else if (game.state.shift?.p === pen) {
      const { x, y, angle, start } = game.state.shift;
      const t = view.reduced ? 1 : clamp((game.clock - start) / 620, 0, 1),
        u = t * t * (3 - 2 * t);
      if (!view.reduced) ribbon(pen, { x, y }, u, '#83ffe5');
      const d = angle - pen.angle;
      drawPen({
        ...pen,
        x: pen.x + (x - pen.x) * u,
        y: pen.y + (y - pen.y) * u,
        angle: pen.angle + Math.atan2(Math.sin(d), Math.cos(d)) * u,
      });
    } else drawPen(pen);
  }
  if (game.state.plan && visible(game.state.plan.p)) {
    const { grab, dx, dy, start } = game.state.plan;
    const t = view.reduced ? 1 : clamp((game.clock - start) / 800, 0, 1);
    view.ctx.save();
    view.ctx.translate(grab.x, grab.y);
    view.ctx.rotate(Math.atan2(dy, dx));
    view.ctx.globalAlpha = 0.5 + 0.5 * t;
    view.ctx.strokeStyle = '#1b1d25';
    view.ctx.lineWidth = 6;
    const l = 32 + 42 * t;
    view.ctx.beginPath();
    view.ctx.moveTo(0, 0);
    view.ctx.lineTo(l, 0);
    view.ctx.lineTo(l - 10, -7);
    view.ctx.moveTo(l, 0);
    view.ctx.lineTo(l - 10, 7);
    view.ctx.stroke();
    view.ctx.strokeStyle = '#fff1ab';
    view.ctx.lineWidth = 3;
    view.ctx.stroke();
    view.ctx.restore();
  }
  paintLabels();
  drawActiveFX();
  const d = game.state.drag;
  if (game.state.edit) {
    const p = draftPen();
    ghost(p, legal(p));
  }
  if (d.active && !d.aim) ghost({ ...d.pen, ...d.point }, d.valid);
  drawParticles();
  if (d.aim) drawAimGuide();
  if (game.keyboard) {
    view.ctx.strokeStyle = '#151515';
    view.ctx.lineWidth = 5 / view.scale;
    view.ctx.beginPath();
    view.ctx.arc(game.keyboard.x, game.keyboard.y, 7 / view.scale, 0, Math.PI * 2);
    view.ctx.stroke();
    view.ctx.strokeStyle = '#fff';
    view.ctx.lineWidth = 2 / view.scale;
    view.ctx.stroke();
  }
  view.ctx.restore();
}
function ghost(p, valid) {
  view.ctx.save();
  view.ctx.globalAlpha = 0.65;
  drawPen(p);
  view.ctx.translate(p.x, p.y);
  view.ctx.rotate(p.angle);
  const l = lengthOf(p),
    w = p.spec.width * sizeOf(p);
  view.ctx.strokeStyle = valid ? '#fff' : '#ff172a';
  view.ctx.lineWidth = 2 / view.scale;
  roundRect(view.ctx, -l / 2, -w / 2, l, w, w / 2);
  view.ctx.stroke();
  view.ctx.restore();
}
const cosmeticRandom = randomStream(991);

export { cosmeticRandom, render, roundRect };
