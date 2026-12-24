// Work in CSS pixels so a desk shrink, display density or sensitivity change
// never changes how far the player has to return to cancel.
import {view} from '../runtime.js';
import {screenAnchor} from '../render/projection.js';
const radius = 28;
const buffer = 6;

export function touchPull(drag, dx, dy, scale, minimum, pixels = Math.hypot(dx, dy) * scale) {
  // A small outward buffer prevents finger jitter from rearming a cancelled shot.
  const threshold = radius + (drag.cancel ? buffer : 0);
  const gain = drag.gain ?? 1;
  const pull = Math.max(0, pixels - radius) * gain;
  drag.cancel = pixels <= threshold || pull < minimum * scale;
  return drag.cancel ? 0 : pull / pixels;
}

export function drawCancelZone(c, drag, scale) {
  c.save();
  screenAnchor(c,view,drag.start.x,drag.start.y);
  c.beginPath();
  c.arc(0, 0, drag.cancel ? radius + buffer : radius, 0, 2 * Math.PI);
  c.fillStyle = drag.cancel ? '#15332980' : '#1e24394a';
  c.fill();
  c.lineWidth = 5;
  c.strokeStyle = '#152238ce';
  c.stroke();
  c.lineWidth = 2.5;
  c.strokeStyle = drag.cancel ? '#95ffdb' : '#fffdf6';
  if (!drag.cancel) c.setLineDash([5, 4]);
  c.stroke();
  c.setLineDash([]);c.font='700 10px system-ui';c.textAlign='center';c.fillStyle=drag.cancel?'#b5ffe6':'#fffdf6';c.fillText(drag.cancel?'CANCEL':'PULL',0,3);
  c.restore();
}
