import * as fates from './ultimates/fates.js';
// Stateless cuts. The only outcome inputs are already public presentation data.
import { POWER_META } from '../data/powers.js';
import { art, sceneMs } from './ultimate.js';
import { at, grad, ink, milk, nib, poly, ease, smooth, noise, unit } from './ultimates/ink.js';
import { freezer, melter, thunder, thunderburst } from './ultimates/elements.js';
import { telesoul, hypnosis, sleeper, invisible, headstealer } from './ultimates/characters.js';
import { ringstealer } from './ultimates/gauntlet.js';
import { timeturner, borrowed, anchor, shield, roulette } from './ultimates/relics.js';
import { collaboration, silencer, blackhole, polarity } from './ultimates/forces.js';
import { dimension, pandora, berserker } from './ultimates/legends.js';
export const scenes = Object.freeze({
  ...fates,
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
  collaboration,
  silencer,
  blackhole,
  polarity,
});
export { sceneMs };

// Dry-brush mattes expose the action, then peel away diagonally.
function matte(c, b, y, sign, rim, lean) {
  at(c, 0, 0, 0, sign, sign);
  poly(c, [-b, y + 10, -b, y - 3, 55, y + 1, -30, y - 3, b, y - 8, b, y + 10], ink);
  nib(c, -b, y - 5, b * 0.53, y - 1, 1.8, rim);
  for (let i = 0; i < (lean ? 3 : 11); i++) {
    const x = -b + noise(i) * b * 1.4;
    nib(c, x, y - noise(i + 7) * 10, x + b * 0.56, y - 2, noise(i + 98) * 3, ink);
  }
  c.restore();
}
export function cutIn(c, key, ms, w, h, lean = false, result, backdrop = false, weak = false) {
  const draw = scenes[key];
  if (!draw || ms <= 0 || ms >= sceneMs || w <= 0 || h <= 0) return;
  const t = ms / sceneMs,
    [sky, horizon, rim, beat, dx, dy] = art[key];
  const enter = ease(t / 0.19),
    leave = smooth((t - 0.695) / 0.305),
    open = enter * (1 - leave);
  const z = Math.min(w / 362, h / 252),
    b = w / (2 * z) + 1,
    height = Math.min(153, h / (2 * z) - 1);
  const y = height * open;
  // A short held drawing on impact, while the camera and reveal keep moving.
  const u = t < beat ? t : beat + Math.max(0, t - beat - 0.038) * ((1 - beat) / (1 - beat - 0.038));
  const impact = key === 'ringstealer' && result === 0 ? 0 : unit(1 - Math.abs(t - beat) / 0.058);
  const push = 0.87 + 0.15 * enter + 0.067 * impact + 0.05 * leave;
  at(c, w / 2, h / 2, 0, z);
  c.globalAlpha *= Math.min(1, open * 3) * (backdrop ? 0.85 : 1);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.beginPath();
  c.rect(-b, -y, b * 2, 2 * y);
  c.clip();
  c.fillStyle = grad(c, -height, height, sky, horizon, sky);
  c.fillRect(-b, -height, b * 2, height * 2);
  if (impact > 0) {
    c.save();
    c.globalAlpha *= impact * 0.46;
    c.fillStyle = rim;
    c.fillRect(-b, -y, b * 2, y * 2);
    c.restore();
  }
  at(c, dx * (1 - enter), dy * (1 - enter) - 5, (1 - enter) * dx * 0.0015, push);
  draw(c, u, lean, result, weak);
  c.restore();
  const shade = c.createLinearGradient(-b, 0, b, 0);
  shade.addColorStop(0, ink + 'ba');
  shade.addColorStop(0.24, ink + '00');
  shade.addColorStop(0.76, ink + '00');
  shade.addColorStop(1, ink + 'ba');
  c.fillStyle = shade;
  c.fillRect(-b, -y, b * 2, y * 2);
  for (const s of [-1, 1]) matte(c, b, y, s, rim, lean);
  if (!backdrop && t > 0.31) {
    const show = ease((t - 0.31) * 6);
    at(c, -Math.min(b - 17, 235) - 36 * (1 - show), height - 26, -0.035);
    c.globalAlpha *= show;
    c.font = 'italic 900 19px Montserrat,system-ui,sans-serif';
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    const title =
        key === 'roulette' && typeof result === 'boolean' && t >= 0.58
          ? result
            ? weak
              ? 'EXTRA MOVE'
              : 'LUCKY BREAK'
            : 'SHORT STRAW-ED'
          : POWER_META[key].name.toUpperCase(),
      width = c.measureText(title).width;
    poly(c, [-76, -13, width + 21, -15, width + 3, -9, width + 29, -10, width + 2, 12, -78, 17], ink);
    nib(c, -14, 15, width + 36, 10, 2, rim);
    c.fillStyle = milk;
    c.fillText(title, 0, 0);
    c.restore();
  }
  c.restore();
}
