// Power-specific illustrations share a frame and lettering, never gameplay state.
import { POWER_META } from '../data/powers.js';
import { art } from './ultimate.js';
import { ink, milk, grad, at, poly, star, ease, smooth } from './ultimates/ink.js';
import { freezer, melter, thunder, thunderburst } from './ultimates/elements.js';
import { telesoul, hypnosis, sleeper, invisible, headstealer } from './ultimates/characters.js';
import { timeturner, borrowed, anchor, ringstealer, shield, roulette } from './ultimates/relics.js';
import { switcheroo, collaboration, silencer, quickclaw, blackhole, polarity } from './ultimates/forces.js';

export const scenes = Object.freeze({
  freezer,
  melter,
  thunder,
  thunderburst,
  telesoul,
  hypnosis,
  sleeper,
  invisible,
  headstealer,
  timeturner,
  borrowed,
  anchor,
  ringstealer,
  shield,
  roulette,
  switcheroo,
  collaboration,
  silencer,
  quickclaw,
  blackhole,
  polarity,
});
export const sceneMs = 1500;

function title(c, key, t, col, half) {
  const entry = ease((t - 0.13) * 6);
  if (!entry) return;
  at(c, 0, 106 + 24 * (1 - entry), -0.025, 1 + 0.09 * (1 - entry));
  c.globalAlpha *= entry;
  const name = POWER_META[key].name.toUpperCase();
  c.font = 'italic 1000 36px Montserrat,system-ui,sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const limit = Math.min(half * 1.44, 342);
  const width = Math.min(c.measureText(name).width, limit);
  const b = width / 2 + 20;
  poly(c, [-b - 53, 17, -b + 8, -22, b + 51, -22, b - 6, 18, -b, 24], ink);
  poly(c, [-b - 54, 17, -b + 9, -22, b + 49, -22, -b + 16, -19], col);
  poly(c, [b + 54, -22, b - 10, 22, -b - 22, 22, b - 16, 17], col);
  c.strokeStyle = ink;
  c.lineWidth = 5;
  c.strokeText(name, 0, 1, limit);
  c.fillStyle = grad(c, -17, 17, milk, '#fff', col);
  c.fillText(name, 0, 1, limit);
  star(c, b, 1, 8, col);
  star(c, -b, 1, 8, col);
  c.restore();
}

// The optional coin face comes from the resolved flip. It never rolls its own result.
export function cutIn(c, key, ms, w, h, lean = false, heads, backdrop = false) {
  const draw = scenes[key];
  if (ms <= 0 || ms >= sceneMs || !draw || !w || !h) return;
  const t = ms / sceneMs,
    [base, col] = art[key];
  const zoom = Math.min(w / 392, h / 310);
  const half = w / (2 * zoom) + 1;
  const open = Math.min(ease(t * 7), 1 - smooth((t - 0.81) / 0.19));
  const y = 135 * open;
  at(c, w / 2, h * 0.465, 0, zoom);
  c.lineJoin = 'round';
  c.beginPath();
  c.rect(-half, -y, 2 * half, y * 2);
  c.clip();
  c.fillStyle = grad(c, -135, 135, ink, base, ink);
  c.fillRect(-half, -135, half * 2, 270);
  at(c, 0, 0, 0, 0.94 + 0.06 * ease(t * 4));
  draw(c, t, lean, heads);
  c.restore();
  const edge = c.createLinearGradient(-half, 0, half, 0);
  edge.addColorStop(0, ink + 'ea');
  edge.addColorStop(0.21, ink + '00');
  edge.addColorStop(0.79, ink + '00');
  edge.addColorStop(1, ink + 'ea');
  c.fillStyle = edge;
  c.fillRect(-half, -135, half * 2, 270);
  if (!backdrop) title(c, key, t, col, half);
  c.fillStyle = col;
  c.fillRect(-half, -y, half * 2, 1.7);
  c.fillRect(-half, y - 1.7, half * 2, 1.7);
  c.restore();
}
