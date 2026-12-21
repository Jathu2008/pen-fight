// Power-specific illustrations share a frame and lettering, never gameplay state.
import { POWER_META } from '../data/powers.js';
import { art } from './ultimate.js';
import {
  ink,
  milk,
  gold,
  glow,
  oval,
  path,
  rays,
  sparks,
  noise,
  grad,
  at,
  poly,
  star,
  ease,
  smooth,
} from './ultimates/ink.js';
import { freezer, melter, thunder, thunderburst } from './ultimates/elements.js';
import { telesoul, hypnosis, sleeper, invisible, headstealer } from './ultimates/characters.js';
import { timeturner, borrowed, anchor, ringstealer, shield, roulette } from './ultimates/relics.js';
import { switcheroo, collaboration, silencer, quickclaw, blackhole, polarity } from './ultimates/forces.js';

export const scenes = Object.freeze({
  dimension,
  pandora,
  berserker,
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
function dimension(c, t, lean) {
  const u = smooth((t - 0.11) * 1.5);
  for (const side of [-1, 1]) {
    at(c, side * 119, -9, side * 0.16, 1, ease(t * 5));
    glow(c, 0, 0, 107, '#00dfff96');
    oval(c, 0, 0, 39, 95, '#090728', '#a4ffff', 4);
    for (let i = 0; i < 15; i++) {
      const a = t * 8 + side * i * 0.42;
      star(c, 42 * Math.cos(a), 96 * Math.sin(a), i % 2 ? 6 : 3, milk, a);
    }
    c.restore();
  }
  for (let i = 0; i < (lean ? 8 : 22); i++) {
    const x = 240 * ((t * 2 + noise(i)) % 1) - 120,
      y = 100 * noise(i + 73) - 55;
    poly(c, [x - 45, y, x, y - 2, x, y + 2], '#73faff99');
  }
  at(c, -120 + 240 * u, -12 + 24 * Math.sin(u * 6), u * 6.28);
  path(c, 'M-56 -6H49L63 0L49 6H-56Z', '#79efff', milk, 2);
  path(c, 'M-47 -6H-17V6H-47Z', '#de7dff');
  c.restore();
}
function pandora(c, t, lean) {
  const u = ease((t - 0.18) * 4);
  glow(c, 0, -24, 180, '#ffbc4f');
  rays(c, 0, 0, 220 * u, 24, '#ffdb7866', t);
  at(c, -83, 8, -1.22 * u);
  path(c, 'M0 0V-24Q82 -64 166 -24V0Z', '#761844', gold, 6);
  c.restore();
  for (const s of [-1, 1]) {
    at(c, s * 67 * u, 20 - 74 * u + 7 * Math.sin(t * 12 + s), s * 0.34, 0.24 + 0.76 * u);
    path(c, 'M-30 -42H30V42H-30Z', s === 1 ? '#1c558b' : '#813587', milk, 4);
    star(c, 0, 0, 23, gold, s * t * 4);
    c.restore();
  }
  path(c, 'M-87 3H87L77 78H-77Z', grad(c, 0, 78, '#cb633a', '#611f2e'), gold, 6);
  path(c, 'M-19 6H19V36L0 51L-19 36Z', gold);
  oval(c, 0, 24, 8, 10, ink);
  sparks(c, t, 46, gold, lean);
}
function berserker(c, t, lean) {
  const u = ease(t * 4);
  glow(c, 0, -15, 201, '#ff3800');
  for (let i = -10; i <= 10; i++) {
    const x = i * 21;
    poly(
      c,
      [
        x - 37,
        110,
        x + 17 * Math.sin(i + t * 9),
        -22 - u * (53 + 47 * Math.sin(i * 3 + t * 14)),
        x + 36,
        110,
      ],
      i % 2 ? '#f94d15' : '#ffa117',
    );
  }
  at(c, 0, -10, 0, 0.48 + 0.59 * u);
  for (const s of [-1, 1]) {
    at(c, 0, 0, 0, s, 1);
    path(c, 'M28 -32Q112 -20 125 -103Q138 -8 45 14Z', gold, ink, 3);
    path(c, 'M0 -88L72 -38L57 46L0 91Z', '#50192c', ink, 3);
    path(c, 'M0 -85L34 -57L9 4L0 36Z', '#b62d20');
    path(c, 'M7 6L65 -27L43 9L16 16Z', milk, ink, 4);
    path(c, 'M9 41L34 30L27 63Z', gold);
    star(c, 34, -1, 14);
    c.restore();
  }
  c.restore();
  sparks(c, t, 49, gold, lean);
}
