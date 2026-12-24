import { view } from '../runtime.js';
import { model } from './models.js';
import { drawPenMesh } from './pen-mesh-renderer.js';

export function displayPen(c, p, { yaw = -0.12, elevation = 43, progress = 1, small = false, roll = 0, lightAngle, finishFrom, finishMix = 1 } = {}) {
  if (view.renderer === '2d') {
    c.save();
    c.rotate(yaw + (p.spec.rear ? Math.PI : 0));
    model(p, p.spec.length - (p.capless ? p.spec.loss : 0), p.spec.width, c);
    c.restore();
    return;
  }
  const reveal = progress < 1 && !view.reduced;
  const ease = progress * progress * progress * (10 + progress * (-15 + 6 * progress));
  const arc = reveal ? Math.sin(Math.PI * progress) : 0;
  drawPenMesh(c, p, {
    yaw: yaw + (p.spec.rear ? Math.PI : 0),
    elevation,
    roll: roll - 0.22 + (reveal ? 2 * Math.PI * (ease - 1) : -(p.rollAngle || 0)),
    height: 4.5 * arc,
    pitch: -0.23 * arc,
    charge: arc,
    lightAngle,finishFrom,finishMix,
    low: small || (view.economy && reveal),
  });
}

// Scales the same gameplay model into the existing preview canvases.
export function paintPenShowcase(c, p, progress = 1, small = false, options = {}) {
  const { width, height } = c.canvas;
  const scale = Math.min(width / 166, height / 29);
  c.save();
  c.translate(width / 2, height / 2);
  c.scale(scale, scale);
  displayPen(c, p, { progress, small,...options });
  c.restore();
}
